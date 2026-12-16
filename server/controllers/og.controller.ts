import { Request, Response } from 'express';
import { News, Event } from '../models';
import { decodePrivateEventFileReference } from '../services/storage.service';

const PORTAL_URL = (process.env.FRONTEND_URL || 'https://adei-ensa.vercel.app').replace(/\/$/, '');

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateText(text: string, maxLen = 160): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

function optimizeOgImageUrl(rawImage: string | null | undefined): string {
  if (!rawImage) return `${PORTAL_URL}/images/ADEI.png`;
  if (rawImage.includes('res.cloudinary.com') && rawImage.includes('/image/upload/')) {
    return rawImage.replace('/image/upload/', '/image/upload/f_auto,q_auto,c_limit,w_1200/');
  }
  if (rawImage.startsWith('http://') || rawImage.startsWith('https://')) {
    return rawImage;
  }
  const normalizedPath = rawImage.startsWith('/') ? rawImage : `/${rawImage}`;
  return `${PORTAL_URL}${normalizedPath}`;
}

function renderOgHtml(meta: {
  title: string;
  description: string;
  imageUrl: string;
  canonicalUrl: string;
  type?: 'article' | 'website';
}): string {
  const safeTitle = escapeHtml(meta.title);
  const safeDescription = escapeHtml(meta.description);
  const safeImage = escapeHtml(meta.imageUrl);
  const safeUrl = escapeHtml(meta.canonicalUrl);
  const ogType = meta.type || 'article';

  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle} — ADEI ENSA Fès</title>
  <meta name="description" content="${safeDescription}" />
  <link rel="canonical" href="${safeUrl}" />
  <meta property="og:site_name" content="ADEI ENSA Fès" />
  <meta property="og:type" content="${ogType}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDescription}" />
  <meta property="og:image" content="${safeImage}" />
  <meta property="og:url" content="${safeUrl}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDescription}" />
  <meta name="twitter:image" content="${safeImage}" />
  <meta http-equiv="refresh" content="0;url=${safeUrl}" />
</head>
<body>
  <p>Redirection vers <a href="${safeUrl}">${safeTitle}</a>...</p>
</body>
</html>`;
}

export const getNewsOg = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).type('html').send(
        renderOgHtml({
          title: 'Actualités ADEI ENSA Fès',
          description: "Suivez les actualités de l'Association des Étudiants Ingénieurs de l'ENSA Fès.",
          imageUrl: `${PORTAL_URL}/images/ADEI.png`,
          canonicalUrl: `${PORTAL_URL}/news`,
          type: 'website'
        })
      );
    }

    const news = await News.findByPk(id);
    if (!news) {
      return res.status(404).type('html').send(
        renderOgHtml({
          title: 'Actualité introuvable — ADEI ENSA Fès',
          description: "Découvrez les dernières actualités étudiantes de l'ENSA Fès.",
          imageUrl: `${PORTAL_URL}/images/ADEI.png`,
          canonicalUrl: `${PORTAL_URL}/news`,
          type: 'website'
        })
      );
    }

    const html = renderOgHtml({
      title: news.title,
      description: truncateText(news.content || 'Actualité campus ENSA Fès'),
      imageUrl: optimizeOgImageUrl(news.image),
      canonicalUrl: `${PORTAL_URL}/news/${news.id}`
    });

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    return res.status(200).type('html').send(html);
  } catch {
    return res.status(200).type('html').send(
      renderOgHtml({
        title: 'ADEI ENSA Fès — Actualités & Campus',
        description: "Association des Étudiants Ingénieurs de l'ENSA Fès",
        imageUrl: `${PORTAL_URL}/images/ADEI.png`,
        canonicalUrl: `${PORTAL_URL}/news`,
        type: 'website'
      })
    );
  }
};

export const getEventOg = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(404).type('html').send(
        renderOgHtml({
          title: 'Événements ADEI ENSA Fès',
          description: "Participez aux conférences, forums et événements de l'ENSA Fès.",
          imageUrl: `${PORTAL_URL}/images/ADEI.png`,
          canonicalUrl: `${PORTAL_URL}/news?tab=events`,
          type: 'website'
        })
      );
    }

    // Ne jamais exposer les événements en brouillon, en attente ou rejetés dans les aperçus
    const event = await Event.findOne({ where: { id, status: 'approved' } });
    if (!event) {
      return res.status(404).type('html').send(
        renderOgHtml({
          title: 'Événement — ADEI ENSA Fès',
          description: "Découvrez les événements étudiants et activités associatives de l'ENSA Fès.",
          imageUrl: `${PORTAL_URL}/images/ADEI.png`,
          canonicalUrl: `${PORTAL_URL}/news?tab=events`,
          type: 'website'
        })
      );
    }

    const prefix = [event.date, event.location].filter(Boolean).join(' · ');
    const summary = prefix ? `${prefix} — ${event.description}` : event.description;

    const html = renderOgHtml({
      title: event.title,
      description: truncateText(summary || 'Événement étudiant à l’ENSA Fès'),
      imageUrl: decodePrivateEventFileReference(event.image)
        ? `${PORTAL_URL}/api/events/${event.id}/attachments/image`
        : optimizeOgImageUrl(event.image),
      canonicalUrl: `${PORTAL_URL}/events/${event.id}`
    });

    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
    return res.status(200).type('html').send(html);
  } catch {
    return res.status(200).type('html').send(
      renderOgHtml({
        title: 'ADEI ENSA Fès — Événements',
        description: "Association des Étudiants Ingénieurs de l'ENSA Fès",
        imageUrl: `${PORTAL_URL}/images/ADEI.png`,
        canonicalUrl: `${PORTAL_URL}/news?tab=events`,
        type: 'website'
      })
    );
  }
};
