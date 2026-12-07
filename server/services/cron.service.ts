import { Op } from 'sequelize';
import { Event, EventRegistration, GuestClubApplication, News, User } from '../models';
import { getCurrentAcademicYear } from './permissions.service';
import {
  buildDigestUnsubscribeToken,
  escapeEmailHtml,
  PORTAL_URL,
  sendInstitutionalEmail,
  verifyDigestUnsubscribeToken
} from './notification.service';

/**
 * Purge les candidatures invitées après la fin de leur année de mandat.
 * Seul le job planifié protégé par CRON_SECRET déclenche cette suppression.
 */
export async function cleanupExpiredGuestClubApplications(): Promise<{
  academicYear: string;
  checked: number;
  deleted: number;
  skippedInvalidYear: number;
}> {
  const academicYear = getCurrentAcademicYear();
  const currentStartYear = Number(academicYear.slice(0, 4));
  const applications = await GuestClubApplication.findAll({
    attributes: ['id', 'academicYear']
  });
  let skippedInvalidYear = 0;
  const expiredIds = applications.flatMap((application) => {
    const range = application.academicYear.match(/^\d{4}[/-](\d{4})$/);
    if (!range) {
      skippedInvalidYear += 1;
      return [];
    }
    return Number(range[1]) <= currentStartYear ? [application.id] : [];
  });

  const deleted = expiredIds.length
    ? await GuestClubApplication.destroy({ where: { id: { [Op.in]: expiredIds } } })
    : 0;

  return { academicYear, checked: applications.length, deleted, skippedInvalidYear };
}
/**
 * Analyse date ('YYYY-MM-DD') et heure ('HH:MM') en heure locale du Maroc (UTC+1).
 */
export function parseMoroccoEventDateTime(dateStr: string, timeStr: string): Date | null {
  if (!dateStr) return null;
  const cleanTime = (timeStr || '10:00')
    .trim()
    .replace(/h/i, ':')
    .replace(/^(\d):/, '0$1:');
  const hhmm = /^\d{2}:\d{2}$/.test(cleanTime) ? cleanTime : '10:00';
  const parsed = new Date(`${dateStr}T${hhmm}:00+01:00`);
  return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Job serverless 1 : Envoi des rappels 24h avant les événements approuvés.
 * Conçu pour être idempotent via reminderSentAt (aucun doublon d'envoi).
 */
export async function runEventReminders(): Promise<{
  eventsChecked: number;
  remindersSent: number;
  failed: number;
}> {
  const now = Date.now();
  const windowEnd = now + 26 * 60 * 60 * 1000;

  const minDate = new Date(now - 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const maxDate = new Date(windowEnd + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const candidateEvents = await Event.findAll({
    where: {
      status: 'approved',
      date: {
        [Op.between]: [minDate, maxDate]
      }
    }
  });

  const upcomingEvents = candidateEvents.filter((ev) => {
    const start = parseMoroccoEventDateTime(ev.date, ev.time);
    if (!start) return false;
    const ms = start.getTime();
    return ms > now && ms <= windowEnd;
  });

  if (upcomingEvents.length === 0) {
    return { eventsChecked: 0, remindersSent: 0, failed: 0 };
  }

  let remindersSent = 0;
  let failed = 0;

  for (const ev of upcomingEvents) {
    const pendingRegs = await EventRegistration.findAll({
      where: {
        eventId: ev.id,
        reminderSentAt: null
      },
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'email', 'status'],
          required: false
        }
      ]
    });

    for (const reg of pendingRegs) {
      const linkedUser = (reg as unknown as { user?: { username: string; email: string; status: string } }).user;
      const targetEmail = linkedUser?.email || reg.guestEmail;
      const targetName = linkedUser?.username || reg.guestName || 'Participant(e)';

      if (!targetEmail || (linkedUser && linkedUser.status !== 'active')) {
        continue;
      }

      const content = `
        <p>Bonjour <strong>${escapeEmailHtml(targetName)}</strong>,</p>
        <p>Petit rappel : l'événement auquel vous êtes inscrit(e) approche à grands pas :</p>
        <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin: 16px 0;">
          <p style="margin: 0 0 6px; font-weight: 700; color: #0f172a;">${escapeEmailHtml(ev.title)}</p>
          <p style="margin: 0 0 4px; font-size: 13px; color: #475569;">Date : <strong>${escapeEmailHtml(ev.date)}</strong> à <strong>${escapeEmailHtml(ev.time)}</strong></p>
          <p style="margin: 0; font-size: 13px; color: #475569;">Lieu : <strong>${escapeEmailHtml(ev.location)}</strong></p>
        </div>
        <p>Pensez à vous présenter quelques minutes avant le début de la séance.</p>
      `;

      const ok = await sendInstitutionalEmail({
        to: targetEmail,
        subject: `Rappel J-1 : ${ev.title} (${ev.date} à ${ev.time})`,
        title: 'Rappel de votre événement',
        bodyContent: content,
        actionButton: {
          label: "Voir la fiche de l'événement",
          url: `${PORTAL_URL}/events/${ev.id}`
        }
      });

      if (ok) {
        await reg.update({ reminderSentAt: new Date() });
        remindersSent += 1;
      } else {
        failed += 1;
      }
    }
  }

  return {
    eventsChecked: upcomingEvents.length,
    remindersSent,
    failed
  };
}

/**
 * Job serverless 2 : Digest hebdomadaire des actualités récentes et prochains événements
 * pour les étudiants abonnés, avec lien de désinscription signé.
 */
export async function runWeeklyDigest(): Promise<{
  skipped?: boolean;
  reason?: string;
  newsCount: number;
  eventsCount: number;
  recipients: number;
  sent: number;
}> {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const todayStr = new Date().toISOString().slice(0, 10);
  const twoWeeksStr = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [recentNews, upcomingEvents] = await Promise.all([
    News.findAll({
      where: { createdAt: { [Op.gte]: sevenDaysAgo } },
      order: [['date', 'DESC']],
      limit: 5
    }),
    Event.findAll({
      where: {
        status: 'approved',
        date: { [Op.between]: [todayStr, twoWeeksStr] }
      },
      order: [['date', 'ASC'], ['time', 'ASC']],
      limit: 6
    })
  ]);

  if (recentNews.length === 0 && upcomingEvents.length === 0) {
    return {
      skipped: true,
      reason: 'no_recent_news_or_upcoming_events',
      newsCount: 0,
      eventsCount: 0,
      recipients: 0,
      sent: 0
    };
  }

  const subscribers = await User.findAll({
    where: {
      status: 'active',
      digestSubscribed: true
    },
    attributes: ['id', 'username', 'email']
  });

  if (subscribers.length === 0) {
    return {
      newsCount: recentNews.length,
      eventsCount: upcomingEvents.length,
      recipients: 0,
      sent: 0
    };
  }

  const eventsHtml = upcomingEvents.length
    ? `
      <h3 style="margin: 18px 0 8px; font-size: 14px; color: #0f172a;">Prochains événements à l'ENSA Fès</h3>
      <ul style="padding-left: 18px; margin: 0 0 16px;">
        ${upcomingEvents
          .map(
            (ev) =>
              `<li style="margin-bottom: 8px;"><a href="${PORTAL_URL}/events/${ev.id}" style="color: #dc2626; font-weight: 600; text-decoration: none;">${escapeEmailHtml(ev.title)}</a> — ${escapeEmailHtml(ev.date)} à ${escapeEmailHtml(ev.time)} (${escapeEmailHtml(ev.location)})</li>`
          )
          .join('')}
      </ul>
    `
    : '';

  const newsHtml = recentNews.length
    ? `
      <h3 style="margin: 18px 0 8px; font-size: 14px; color: #0f172a;">Dernières actualités du campus</h3>
      <ul style="padding-left: 18px; margin: 0 0 16px;">
        ${recentNews
          .map(
            (n) =>
              `<li style="margin-bottom: 8px;"><a href="${PORTAL_URL}/news/${n.id}" style="color: #0f172a; font-weight: 600; text-decoration: none;">${escapeEmailHtml(n.title)}</a> (${escapeEmailHtml(n.date)})</li>`
          )
          .join('')}
      </ul>
    `
    : '';

  let sent = 0;

  for (const subscriber of subscribers) {
    const unsubToken = buildDigestUnsubscribeToken(subscriber.email);
    const unsubUrl = `${PORTAL_URL}/unsubscribe?token=${encodeURIComponent(unsubToken)}`;

    const bodyContent = `
      <p>Bonjour <strong>${escapeEmailHtml(subscriber.username)}</strong>,</p>
      <p>Voici le récapitulatif de la vie étudiante et associative cette semaine à l'ENSA Fès :</p>
      ${eventsHtml}
      ${newsHtml}
    `;

    const footerHtml = `
      <p style="margin: 10px 0 0;">
        Vous recevez ce récapitulatif hebdomadaire car vous êtes inscrit(e) sur le portail ADEI.
        <a href="${unsubUrl}" style="color: #64748b; text-decoration: underline;">Se désabonner du digest</a>
      </p>
    `;

    const ok = await sendInstitutionalEmail({
      to: subscriber.email,
      subject: `[ADEI ENSA Fès] Récapitulatif de la semaine (${upcomingEvents.length} événement(s), ${recentNews.length} actu(s))`,
      title: 'Votre récapitulatif hebdomadaire',
      bodyContent,
      actionButton: {
        label: 'Ouvrir le portail ADEI',
        url: `${PORTAL_URL}/news`
      },
      footerHtml
    });

    if (ok) sent += 1;
  }

  return {
    newsCount: recentNews.length,
    eventsCount: upcomingEvents.length,
    recipients: subscribers.length,
    sent
  };
}

/**
 * Désabonnement sécurisé du digest via jeton signé.
 */
export async function unsubscribeWeeklyDigest(token: string): Promise<{ ok: boolean; email?: string }> {
  const email = verifyDigestUnsubscribeToken(token);
  if (!email) {
    return { ok: false };
  }

  await User.update({ digestSubscribed: false }, { where: { email } });
  return { ok: true, email };
}
