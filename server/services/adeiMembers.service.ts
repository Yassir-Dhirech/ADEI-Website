import { ADEIMember, AdeiRole } from '../models';
import { pickFields } from '../utils/sanitize';
import { storageService } from './storage.service';

function currentAcademicMandate(): string {
  const parts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Casablanca', year: 'numeric', month: 'numeric' }).formatToParts(new Date());
  const year = Number(parts.find((part) => part.type === 'year')?.value);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const start = month >= 9 ? year : year - 1;
  return `${start}/${start + 1}`;
}

async function attachRoleId(data: Record<string, unknown>): Promise<void> {
  if (typeof data.role === 'string' && !data.roleId) {
    const matched = await AdeiRole.findOne({ where: { name: data.role } });
    if (matched) data.roleId = matched.id;
  }
}

export async function listMembers(): Promise<ADEIMember[]> {
  return ADEIMember.findAll({
    include: [{ model: AdeiRole, as: 'roleInfo', attributes: ['id', 'name', 'tier', 'position'] }],
    order: [
      ['mandate', 'DESC'],
      [{ model: AdeiRole, as: 'roleInfo' }, 'tier', 'ASC'],
      [{ model: AdeiRole, as: 'roleInfo' }, 'position', 'ASC'],
      ['id', 'ASC']
    ]
  });
}

export async function createMember(body: Record<string, unknown>, file?: Express.Multer.File): Promise<ADEIMember> {
  const data = pickFields(body, 'adei-members');
  if (!data.mandate) data.mandate = currentAcademicMandate();
  await attachRoleId(data);
  if (file) {
    const res = await storageService.saveFile(file, 'adei-members');
    data.photo = res.url;
  }
  return ADEIMember.create(data);
}

export async function updateMember(id: string | number, body: Record<string, unknown>, file?: Express.Multer.File): Promise<ADEIMember | null> {
  const member = await ADEIMember.findByPk(id);
  if (!member) return null;

  const data = pickFields(body, 'adei-members');
  await attachRoleId(data);
  if (file) {
    if (member.photo) await storageService.deleteFile(member.photo);
    const res = await storageService.saveFile(file, 'adei-members');
    data.photo = res.url;
  }
  await member.update(data);
  return member;
}

export async function deleteMember(id: string | number): Promise<boolean> {
  const member = await ADEIMember.findByPk(id);
  if (!member) return false;
  if (member.photo) await storageService.deleteFile(member.photo);
  await member.destroy();
  return true;
}
