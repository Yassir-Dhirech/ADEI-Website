import { DriveLinkReport, Filiere, User } from '../models';
import type { DriveReportStatus } from '../models/DriveLinkReport';
import { pickFields } from '../utils/sanitize';

export async function listFilieres(): Promise<Filiere[]> {
  return Filiere.findAll({
    order: [['order_display', 'ASC'], ['abbreviation', 'ASC']]
  });
}

function parseDrives(value: unknown): Record<string, Array<{ label: string; url: string }>> {
  if (!value) return {};
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, Array<{ label: string; url: string }>>;
  }
  try {
    const parsed = JSON.parse(String(value));
    return typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export async function createFiliere(body: Record<string, unknown>): Promise<Filiere> {
  const data = pickFields(body, 'filieres');
  if (data.drives !== undefined) {
    data.drives = parseDrives(data.drives);
  }
  return Filiere.create(data);
}

export async function updateFiliere(id: string | number, body: Record<string, unknown>): Promise<Filiere | null> {
  const data = pickFields(body, 'filieres');
  if (data.drives !== undefined) {
    data.drives = parseDrives(data.drives);
  }
  const [updated] = await Filiere.update(data, { where: { id } });
  return updated ? Filiere.findByPk(id) : null;
}

export async function deleteFiliere(id: string | number): Promise<boolean> {
  return (await Filiere.destroy({ where: { id } })) > 0;
}

export async function reportBrokenDriveLink(
  filiereId: string | number,
  reportedBy: number | null,
  input: {
    level: string;
    label: string;
    url: string;
    semester?: string | null;
    module?: string | null;
    reason?: string | null;
  }
): Promise<{ ok: boolean; status?: number; message?: string; report?: DriveLinkReport; filiere?: Filiere; deduplicated?: boolean }> {
  const filiere = await Filiere.findByPk(filiereId);
  if (!filiere) {
    return { ok: false, status: 404, message: 'Filière non trouvée' };
  }

  const trimmedUrl = input.url.trim();
  const existingOpen = await DriveLinkReport.findOne({
    where: {
      filiereId: filiere.id,
      url: trimmedUrl,
      status: 'open'
    }
  });

  if (existingOpen) {
    if (input.reason && !existingOpen.reason) {
      await existingOpen.update({ reason: input.reason.trim() });
    }
    return { ok: true, report: existingOpen, filiere, deduplicated: true };
  }

  const report = await DriveLinkReport.create({
    filiereId: filiere.id,
    level: input.level.trim(),
    label: input.label.trim(),
    url: trimmedUrl,
    semester: input.semester ? input.semester.trim() : null,
    module: input.module ? input.module.trim() : null,
    reason: input.reason ? input.reason.trim() : null,
    reportedBy,
    status: 'open'
  });

  return { ok: true, report, filiere };
}

export async function listDriveLinkReports(): Promise<DriveLinkReport[]> {
  return DriveLinkReport.findAll({
    include: [
      { model: Filiere, as: 'filiere', attributes: ['id', 'name', 'abbreviation'] },
      { model: User, as: 'reporter', attributes: ['id', 'username', 'email'], required: false }
    ],
    order: [
      ['status', 'ASC'],
      ['createdAt', 'DESC']
    ]
  });
}

export async function updateDriveLinkReportStatus(
  reportId: string | number,
  adminId: number,
  status: Exclude<DriveReportStatus, 'open'>
): Promise<DriveLinkReport | null> {
  const report = await DriveLinkReport.findByPk(reportId);
  if (!report) return null;

  await report.update({
    status,
    resolvedBy: adminId,
    resolvedAt: new Date()
  });

  return report;
}
