import { Op } from 'sequelize';
const logger = require('../utils/logger');
import { Club, ClubMember, Filiere, GuestClubApplication, User } from '../models';
import { pickFields } from '../utils/sanitize';
import { clearCache } from '../utils/cache';
import { storageService } from './storage.service';
import { getCurrentAcademicYear } from './permissions.service';

export const NOT_ASSIGNED_PRESIDENT = 'Non assigné pour le moment';

function parseJsonList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return typeof value === 'string'
      ? value.split(',').map((item) => item.trim()).filter(Boolean)
      : [];
  }
}

export interface PresidentMembershipInfo {
  userId: number;
  user?: {
    id: number;
    username: string;
    email: string;
  } | null;
}

export function formatClub(club: Club, presidentMembership?: PresidentMembershipInfo | null, includePrivate = false) {
  return {
    id: club.id,
    club: club.club,
    president: club.president || NOT_ASSIGNED_PRESIDENT,
    annees_etude: club.annees_etude || 'Non spécifié',
    tel: club.tel || '—',
    email: club.email || 'contact@adei-ensaf.ma',
    website: club.website || '',
    image: club.image || '',
    description: club.description || '',
    activities: parseJsonList(club.activities),
    achievements: parseJsonList(club.achievements),
    members: club.members || 0,
    facebook: club.facebook || '',
    instagram: club.instagram || '',
    linkedin: club.linkedin || '',
    ...(includePrivate ? {
      pendingUpdates: club.pendingUpdates || null,
      pendingUpdatesSubmittedBy: club.pendingUpdatesSubmittedBy || null,
      pendingUpdatesAt: club.pendingUpdatesAt || null,
      presidentId: presidentMembership?.userId || null,
      presidentUser: presidentMembership?.user || null
    } : {}),
    createdAt: club.createdAt,
    updatedAt: club.updatedAt,
    socialMedia: {
      facebook: club.facebook || '',
      instagram: club.instagram || '',
      linkedin: club.linkedin || ''
    }
  };
}

async function normalizeClubInput(
  body: Record<string, unknown>,
  file?: Express.Multer.File,
  existing?: Club | null
): Promise<Record<string, unknown>> {
  const data = pickFields(body, 'clubs');
  if (file) {
    if (existing?.image) await storageService.deleteFile(existing.image);
    const res = await storageService.saveFile(file, 'clubs');
    data.image = res.url;
  }
  if (data.members !== undefined) data.members = parseInt(String(data.members), 10) || 0;
  if (data.activities !== undefined) data.activities = parseJsonList(data.activities);
  if (data.achievements !== undefined) data.achievements = parseJsonList(data.achievements);
  return data;
}

/**
 * Gère l'assignation ou la désassignation du président d'un club
 */
export async function handlePresidentAssignment(club: Club, presidentIdRaw: unknown) {
  const currentYear = getCurrentAcademicYear();

  // Cas : Désassignation (Non assigné pour le moment)
  if (
    presidentIdRaw === 'none' ||
    presidentIdRaw === '' ||
    presidentIdRaw === null ||
    presidentIdRaw === 0 ||
    presidentIdRaw === '0'
  ) {
    try {
      const oldPresidents = await ClubMember.findAll({
        where: {
          clubId: club.id,
          role: 'president',
          status: 'active'
        }
      });

      if (oldPresidents.length > 0) {
        await ClubMember.update(
          { status: 'left' },
          {
            where: {
              clubId: club.id,
              role: 'president',
              status: 'active'
            }
          }
        );

        for (const m of oldPresidents) {
          const otherCount = await ClubMember.count({
            where: {
              userId: m.userId,
              role: 'president',
              status: 'active'
            }
          });
          if (otherCount === 0) {
            await User.update({ is_president: false }, { where: { id: m.userId } });
          }
        }
      }
    } catch (err) {
      logger.warn('[handlePresidentAssignment:unassign] ClubMember error', err);
    }

    await club.update({ president: NOT_ASSIGNED_PRESIDENT });
    return;
  }

  // Cas : Assignation d'un utilisateur
  const parsedId = Number(presidentIdRaw);
  if (!Number.isNaN(parsedId) && parsedId > 0) {
    const user = await User.findByPk(parsedId);
    if (user) {
      try {
        // 1. Désactiver les anciens présidents de ce club
        const previousActive = await ClubMember.findAll({
          where: {
            clubId: club.id,
            role: 'president',
            status: 'active',
            userId: { [Op.ne]: user.id }
          }
        });

        if (previousActive.length > 0) {
          await ClubMember.update(
            { status: 'left' },
            {
              where: {
                clubId: club.id,
                role: 'president',
                status: 'active',
                userId: { [Op.ne]: user.id }
              }
            }
          );

          for (const prev of previousActive) {
            const otherCount = await ClubMember.count({
              where: {
                userId: prev.userId,
                role: 'president',
                status: 'active'
              }
            });
            if (otherCount === 0) {
              await User.update({ is_president: false }, { where: { id: prev.userId } });
            }
          }
        }

        // 2. Créer ou activer l'adhésion président
        const [membership] = await ClubMember.findOrCreate({
          where: {
            userId: user.id,
            clubId: club.id,
            academicYear: currentYear
          },
          defaults: {
            userId: user.id,
            clubId: club.id,
            role: 'president',
            status: 'active',
            academicYear: currentYear
          }
        });

        if (membership.role !== 'president' || membership.status !== 'active') {
          await membership.update({ role: 'president', status: 'active' });
        }

        // 3. Activer le drapeau is_president sur le compte utilisateur
        if (!user.is_president) {
          await user.update({ is_president: true });
        }
      } catch (err) {
      logger.warn('[handlePresidentAssignment:assign] ClubMember error', err);
      }

      // 4. Mettre à jour les informations du club avec le nom et coordonnées du président
      await club.update({
        president: user.username,
        email: user.email,
        tel: user.phone || (club.tel && club.tel !== '—' ? club.tel : '—')
      });
    }
  }
}

export async function listClubs(includePrivate = false) {
  const clubs = await Club.findAll({ order: [['createdAt', 'DESC']] });
  const currentYear = getCurrentAcademicYear();
  const currentYears = [currentYear, currentYear.replace('/', '-')];

  const memberByClubId = new Map<number, PresidentMembershipInfo>();
  try {
    const memberships = await ClubMember.findAll({
      where: {
        role: 'president',
        status: 'active',
        academicYear: { [Op.in]: currentYears }
      },
      include: [{ model: User, as: 'user', attributes: ['id', 'username', 'email'] }]
    });

    memberships.forEach((m) => {
      memberByClubId.set(m.clubId, m as unknown as PresidentMembershipInfo);
    });
  } catch (err) {
    logger.warn('[listClubs] ClubMember query warning', err);
  }

  return clubs.map((c) => formatClub(c, memberByClubId.get(c.id), includePrivate));
}

export async function createClub(body: Record<string, unknown>, file?: Express.Multer.File): Promise<Club> {
  const input = await normalizeClubInput(body, file);

  // Valeurs par défaut pour respecter les contraintes de base
  if (!input.club || String(input.club).trim() === '') {
    input.club = 'Nouveau Club';
  }
  if (!input.president || String(input.president).trim() === '') {
    input.president = NOT_ASSIGNED_PRESIDENT;
  }
  if (!input.annees_etude || String(input.annees_etude).trim() === '') {
    input.annees_etude = '2026/2027';
  }
  if (!input.tel || String(input.tel).trim() === '') {
    input.tel = '—';
  }
  if (!input.email || String(input.email).trim() === '') {
    input.email = 'contact@adei-ensaf.ma';
  }

  const presidentIdRaw = body.presidentId ?? (input as Record<string, unknown>).presidentId;
  delete (input as Record<string, unknown>).presidentId;

  const club = await Club.create(input);

  if (presidentIdRaw !== undefined) {
    await handlePresidentAssignment(club, presidentIdRaw);
  }

  return club;
}

export async function updateClub(
  id: string | number,
  body: Record<string, unknown>,
  file?: Express.Multer.File
): Promise<Club | null> {
  const club = await Club.findByPk(id);
  if (!club) return null;

  const input = await normalizeClubInput(body, file, club);
  const presidentIdRaw = body.presidentId ?? (input as Record<string, unknown>).presidentId;
  delete (input as Record<string, unknown>).presidentId;

  await club.update(input);

  if (presidentIdRaw !== undefined) {
    await handlePresidentAssignment(club, presidentIdRaw);
  }

  return club;
}

export async function deleteClub(id: string | number): Promise<boolean> {
  const club = await Club.findByPk(id);
  if (!club) return false;
  if (club.image) await storageService.deleteFile(club.image);
  await ClubMember.destroy({ where: { clubId: club.id } });
  await club.destroy();
  return true;
}

/**
 * Retrouve le club associé à un utilisateur président ou gestionnaire.
 * S'appuie exclusivement sur une adhésion active dans club_members
 * (aucune correspondance approximative sur user.classe ni auto-promotion via requested_role).
 */
export async function findClubForUser(userId: number): Promise<Club | null> {
  const user = await User.findByPk(userId, { attributes: ['id', 'status', 'is_president'] });
  if (!user || user.status !== 'active') {
    return null;
  }

  const membership = await ClubMember.findOne({
    where: {
      userId,
      academicYear: { [Op.in]: [getCurrentAcademicYear(), getCurrentAcademicYear().replace('/', '-')] },
      role: { [Op.in]: ['president', 'manager'] },
      status: 'active'
    },
    order: [['updatedAt', 'DESC']]
  });

  if (!membership) {
    return null;
  }

  // Un président révoqué (is_president = false) conserve uniquement l'accès s'il est manager explicite
  if (membership.role === 'president' && !user.is_president) {
    return null;
  }

  return Club.findByPk(membership.clubId);
}

/**
 * Lie un président fraîchement approuvé à son club si son champ classe se termine par "(Nom exact du club)".
 * N'est exécuté que lors d'une approbation explicite par un administrateur ADEI.
 */
export async function assignRequestedClubIfExact(user: User): Promise<void> {
  if (!user.is_president || user.status !== 'active' || !user.classe) {
    return;
  }

  const existing = await ClubMember.findOne({
    where: {
      userId: user.id,
      role: { [Op.in]: ['president', 'manager'] },
      status: 'active'
    }
  });
  if (existing) {
    return;
  }

  const normalizedClasse = user.classe.trim().toLowerCase();
  const allClubs = await Club.findAll();
  // Trier du nom le plus long au plus court pour éviter tout conflit de suffixe
  allClubs.sort((a, b) => b.club.length - a.club.length);
  const exactClub = allClubs.find((c) => {
    const exactSuffix = `(${c.club.trim().toLowerCase()})`;
    return normalizedClasse.endsWith(exactSuffix);
  });
  if (exactClub) {
    await handlePresidentAssignment(exactClub, user.id);
  }
}

/**
 * Enregistre les modifications proposées par le président (statut en attente)
 */
export async function proposeClubUpdate(
  clubId: string | number,
  userId: number,
  body: Record<string, unknown>,
  file?: Express.Multer.File
): Promise<{ ok: boolean; status?: number; message?: string; club?: Club }> {
  const club = await Club.findByPk(clubId);
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  const input = await normalizeClubInput(body, file, club);
  await club.update({
    pendingUpdates: input,
    pendingUpdatesSubmittedBy: userId,
    pendingUpdatesAt: new Date()
  });

  clearCache('clubs');

  return { ok: true, club };
}

/**
 * Validation par l'Admin ADEI : applique les modifications en attente
 */
export async function approveClubUpdate(
  clubId: string | number
): Promise<{ ok: boolean; status?: number; message?: string; club?: Club; presidentUser?: User | null }> {
  const club = await Club.findByPk(clubId);
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  if (!club.pendingUpdates) {
    return { ok: false, status: 400, message: 'Aucune modification en attente pour ce club' };
  }

  const updates = club.pendingUpdates;
  const submitterId = club.pendingUpdatesSubmittedBy;

  await club.update({
    ...updates,
    pendingUpdates: null,
    pendingUpdatesSubmittedBy: null,
    pendingUpdatesAt: null
  });

  clearCache('clubs');

  const presidentUser = submitterId ? await User.findByPk(submitterId) : null;
  return { ok: true, club, presidentUser };
}

/**
 * Rejet par l'Admin ADEI : annule les modifications en attente
 */
export async function rejectClubUpdate(
  clubId: string | number
): Promise<{ ok: boolean; status?: number; message?: string; club?: Club; presidentUser?: User | null }> {
  const club = await Club.findByPk(clubId);
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  const submitterId = club.pendingUpdatesSubmittedBy;

  await club.update({
    pendingUpdates: null,
    pendingUpdatesSubmittedBy: null,
    pendingUpdatesAt: null
  });

  clearCache('clubs');

  const presidentUser = submitterId ? await User.findByPk(submitterId) : null;
  return { ok: true, club, presidentUser };
}

/**
 * Soumission d'une candidature étudiante pour rejoindre un club.
 */
export async function applyToClub(
  clubId: string | number,
  userId: number,
  input: { motivation: string; pole?: string | null; requestedPosition: 'member' | 'bureau' }
): Promise<{ ok: boolean; status?: number; message?: string; application?: ClubMember; club?: Club }> {
  const club = await Club.findByPk(clubId);
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  const user = await User.findByPk(userId);
  if (!user || user.status !== 'active') {
    return { ok: false, status: 403, message: 'Votre compte étudiant doit être actif pour postuler.' };
  }

  const academicYear = getCurrentAcademicYear();
  const existing = await ClubMember.findOne({
    where: {
      userId,
      clubId: club.id,
      academicYear
    }
  });

  if (existing) {
    if (existing.status === 'active') {
      return { ok: false, status: 409, message: 'Vous êtes déjà membre actif de ce club pour cette année.' };
    }
    if (existing.status === 'pending') {
      return { ok: false, status: 409, message: "Votre demande d'adhésion est déjà en cours d'examen." };
    }
    await existing.update({
      status: 'pending',
      role: 'member',
      requestedPosition: input.requestedPosition,
      motivation: input.motivation.trim(),
      pole: input.pole ? input.pole.trim() : null
    });
    return { ok: true, application: existing, club };
  }

  const application = await ClubMember.create({
    userId,
    clubId: club.id,
    role: 'member',
    requestedPosition: input.requestedPosition,
    academicYear,
    status: 'pending',
    motivation: input.motivation.trim(),
    pole: input.pole ? input.pole.trim() : null
  });

  return { ok: true, application, club };
}

export interface GuestClubApplicationInput {
  firstName: string;
  lastName: string;
  phone: string;
  filiereId: number;
  classLevel: 'CP1' | 'CP2' | '1A' | '2A' | '3A';
  motivation: string;
  requestedPosition: 'member' | 'bureau';
}

export async function applyToClubAsGuest(
  clubId: string | number,
  input: GuestClubApplicationInput
): Promise<{ ok: boolean; status?: number; message?: string; club?: Club }> {
  const club = await Club.findByPk(clubId);
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  const filiere = await Filiere.findByPk(input.filiereId);
  if (!filiere || !filiere.isActive) {
    return { ok: false, status: 400, message: 'La filière sélectionnée n’est plus disponible.' };
  }
  const validLevels = filiere.type === 'prepa' ? ['CP1', 'CP2'] : ['1A', '2A', '3A'];
  if (!validLevels.includes(input.classLevel)) {
    return { ok: false, status: 400, message: 'La classe ne correspond pas à la filière sélectionnée.' };
  }

  const phone = input.phone.replace(/[()\s.-]/g, '');
  const academicYear = getCurrentAcademicYear();
  const existing = await GuestClubApplication.findOne({ where: { clubId: club.id, phone, academicYear } });
  if (existing?.status === 'pending') {
    return { ok: false, status: 409, message: 'Une candidature avec ce numéro est déjà en attente pour ce club.' };
  }
  if (existing?.status === 'active') {
    return { ok: false, status: 409, message: 'Une candidature associée à ce numéro a déjà été acceptée pour ce club.' };
  }

  const values = {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    phone,
    filiereId: filiere.id,
    classLevel: input.classLevel,
    motivation: input.motivation.trim(),
    requestedPosition: input.requestedPosition,
    consentedAt: new Date(),
    status: 'pending' as const
  };
  if (existing) {
    await existing.update(values);
  } else {
    await GuestClubApplication.create({ clubId: club.id, academicYear, ...values });
  }

  return { ok: true, club };
}

export async function listMyClubApplications(userId: number): Promise<ClubMember[]> {
  return ClubMember.findAll({
    where: { userId },
    include: [
      {
        model: Club,
        as: 'club',
        attributes: ['id', 'club', 'image', 'president']
      }
    ],
    order: [['updatedAt', 'DESC']]
  });
}

export async function listClubApplications(clubId: string | number): Promise<{ ok: boolean; status?: number; message?: string; applications?: Array<Record<string, unknown>> }> {
  const club = await Club.findByPk(clubId, { attributes: ['id'] });
  if (!club) return { ok: false, status: 404, message: 'Club non trouvé' };

  const memberApplications = await ClubMember.findAll({
    where: { clubId: club.id },
    include: [
      {
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'email', 'phone', 'filiere', 'classe']
      }
    ],
    order: [['createdAt', 'DESC']]
  });

  const guestApplications = await GuestClubApplication.findAll({
    where: { clubId: club.id },
    include: [{ model: Filiere, as: 'filiereInfo', attributes: ['id', 'name', 'abbreviation'] }],
    order: [['createdAt', 'DESC']]
  });

  const applications = [
    ...memberApplications.map((application) => ({ ...application.toJSON(), applicationType: 'account' })),
    ...guestApplications.map((application) => {
      const guest = application.toJSON() as GuestClubApplication & { filiereInfo?: { id: number; name: string; abbreviation: string } | null };
      return {
        id: guest.id,
        clubId: guest.clubId,
        userId: null,
        role: 'member',
        requestedPosition: guest.requestedPosition,
        academicYear: guest.academicYear,
        status: guest.status,
        pole: null,
        motivation: guest.motivation,
        createdAt: guest.createdAt,
        applicationType: 'guest',
        user: null,
        guestApplicant: {
          firstName: guest.firstName,
          lastName: guest.lastName,
          phone: guest.phone,
          classLevel: guest.classLevel,
          filiere: guest.filiereInfo
        }
      };
    })
  ].sort((a, b) => new Date(String(b.createdAt)).getTime() - new Date(String(a.createdAt)).getTime());

  return { ok: true, applications };
}

export async function reviewGuestClubApplication(
  clubId: string | number,
  applicationId: string | number,
  status: 'active' | 'rejected'
): Promise<{ ok: boolean; status?: number; message?: string; application?: GuestClubApplication; club?: Club }> {
  const numericClubId = Number(clubId);
  const application = await GuestClubApplication.findOne({ where: { id: Number(applicationId), clubId: numericClubId } });
  if (!application) return { ok: false, status: 404, message: 'Candidature externe introuvable pour ce club.' };

  const wasActive = application.status === 'active';
  await application.update({ status });
  const club = await Club.findByPk(numericClubId);
  if (club && !wasActive && status === 'active') {
    await club.increment('members');
    clearCache('clubs');
  }
  return { ok: true, application, club: club || undefined };
}

export async function reviewClubApplication(
  clubId: string | number,
  memberId: string | number,
  decision: { status: 'active' | 'rejected'; role?: 'member' | 'manager' }
): Promise<{ ok: boolean; status?: number; message?: string; application?: ClubMember; club?: Club }> {
  const numericClubId = Number(clubId);
  const application = await ClubMember.findOne({
    where: { id: Number(memberId), clubId: numericClubId },
    include: [
      {
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'email']
      }
    ]
  });

  if (!application) {
    return { ok: false, status: 404, message: 'Candidature introuvable pour ce club' };
  }

  if (application.role === 'president') {
    return { ok: false, status: 400, message: 'Le rôle du président ne peut pas être modifié via cet écran.' };
  }

  const wasActive = application.status === 'active';
  await application.update({
    status: decision.status,
    ...(decision.role ? { role: decision.role } : {})
  });

  const club = await Club.findByPk(numericClubId);
  if (club && !wasActive && decision.status === 'active') {
    await club.increment('members');
    clearCache('clubs');
  }

  return { ok: true, application, club: club || undefined };
}
