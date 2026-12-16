import { QueryTypes } from 'sequelize';
import sequelize from '../config/database';
import { Filiere } from '../models';
import { escapeLikePattern } from '../utils/sanitize';
import { formatEventMedia } from './events.service';

export interface SearchDriveResult {
  filiereId: number;
  abbreviation: string;
  filiereName: string;
  level: string;
  label: string;
  url: string;
  semester?: string;
  module?: string;
}

export interface GlobalSearchResult {
  news: Array<{
    id: number;
    title: string;
    date: string;
    category: string | null;
    organizer: string | null;
    image: string | null;
  }>;
  events: Array<{
    id: number;
    title: string;
    date: string;
    time: string;
    location: string;
    category: string | null;
    organizer: string | null;
    image: string | null;
  }>;
  clubs: Array<{
    id: number;
    club: string;
    president: string;
    image: string;
    description: string;
  }>;
  drives: SearchDriveResult[];
}

export async function searchAll(rawQuery: string, rawLimit = 8): Promise<GlobalSearchResult> {
  const query = rawQuery.trim().slice(0, 100);
  if (query.length < 2) {
    return { news: [], events: [], clubs: [], drives: [] };
  }

  const limit = Math.min(20, Math.max(1, rawLimit));
  const like = `%${escapeLikePattern(query)}%`;
  const lowerQ = query.toLowerCase();

  const [news, events, clubs, activeFilieres] = await Promise.all([
    sequelize.query<GlobalSearchResult['news'][number]>(
      `SELECT "id", "title", "date", "category", "organizer", "image"
       FROM "news"
       WHERE (
         to_tsvector('french', coalesce("title", '') || ' ' || coalesce("content", '') || ' ' || coalesce("organizer", ''))
           @@ plainto_tsquery('french', :query)
         OR "title" ILIKE :like
         OR "category" ILIKE :like
         OR "organizer" ILIKE :like
       )
       ORDER BY "date" DESC, "id" DESC
       LIMIT :limit`,
      { replacements: { query, like, limit }, type: QueryTypes.SELECT }
    ),
    sequelize.query<GlobalSearchResult['events'][number]>(
      `SELECT "id", "title", "date", "time", "location", "category", "organizer", "image"
       FROM "events"
       WHERE "status" = 'approved'
         AND (
           to_tsvector('french', coalesce("title", '') || ' ' || coalesce("description", '') || ' ' || coalesce("location", '') || ' ' || coalesce("organizer", ''))
             @@ plainto_tsquery('french', :query)
           OR "title" ILIKE :like
           OR "location" ILIKE :like
           OR "organizer" ILIKE :like
         )
       ORDER BY "date" DESC, "id" DESC
       LIMIT :limit`,
      { replacements: { query, like, limit }, type: QueryTypes.SELECT }
    ),
    sequelize.query<GlobalSearchResult['clubs'][number]>(
      `SELECT "id", "club", "president", "image", "description"
       FROM "clubs"
       WHERE (
         to_tsvector('french', coalesce("club", '') || ' ' || coalesce("description", '') || ' ' || coalesce("president", ''))
           @@ plainto_tsquery('french', :query)
         OR "club" ILIKE :like
         OR "president" ILIKE :like
       )
       ORDER BY "club" ASC
       LIMIT :limit`,
      { replacements: { query, like, limit }, type: QueryTypes.SELECT }
    ),
    Filiere.findAll({
      where: { isActive: true },
      order: [['order_display', 'ASC'], ['name', 'ASC']]
    })
  ]);

  const drives: SearchDriveResult[] = [];
  for (const f of activeFilieres) {
    const filiereMatches =
      f.name.toLowerCase().includes(lowerQ) ||
      f.abbreviation.toLowerCase().includes(lowerQ);

    const drivesObj = (f.drives || {}) as Record<
      string,
      Array<{ label: string; url: string; semester?: string; module?: string }>
    >;

    for (const [level, links] of Object.entries(drivesObj)) {
      if (!Array.isArray(links)) continue;
      for (const item of links) {
        if (!item?.url) continue;
        const text = `${item.label || ''} ${item.semester || ''} ${item.module || ''} ${level}`.toLowerCase();
        if (filiereMatches || text.includes(lowerQ)) {
          drives.push({
            filiereId: f.id,
            abbreviation: f.abbreviation,
            filiereName: f.name,
            level,
            label: item.label || `Drive ${level}`,
            url: item.url,
            semester: item.semester,
            module: item.module
          });
        }
        if (drives.length >= limit) break;
      }
      if (drives.length >= limit) break;
    }

    if (drives.length < limit && f.drive && filiereMatches) {
      drives.push({
        filiereId: f.id,
        abbreviation: f.abbreviation,
        filiereName: f.name,
        level: 'Général',
        label: `Drive ${f.abbreviation}`,
        url: f.drive
      });
    }

    if (drives.length >= limit) break;
  }

  return { news, events: events.map((event) => formatEventMedia(event) as GlobalSearchResult['events'][number]), clubs, drives };
}
