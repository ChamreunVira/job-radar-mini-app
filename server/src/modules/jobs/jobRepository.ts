import { queryRows } from '../../db';
import type { Job, JobCategory, JobLevel } from '../../types';

const JOB_SELECT = `
  SELECT j.id, j.source_id, s.name AS source_name, s.status AS source_status, s.last_scan_at AS source_last_scan_at,
         j.url, j.title, j.company, j.location, j.level, j.category, j.tags, j.description, j.posted_at, j.scraped_at
  FROM jobs j JOIN sources s ON s.id = j.source_id`;

const NEWEST_FIRST = 'ORDER BY COALESCE(j.posted_at, j.scraped_at) DESC';

export interface NewJob {
  sourceId: number;
  url: string;
  title: string;
  company: string | null;
  location: string | null;
  level: JobLevel;
  category: JobCategory;
  tags: string[];
  description: string | null;
  postedAt: Date | null;
  dedupeHash: string;
}

/** Returns true when the job was new, false when it already existed (same url or same title + company). */
export async function insertIfNew(job: NewJob): Promise<boolean> {
  const inserted = await queryRows(
    `INSERT INTO jobs (source_id, url, title, company, location, level, category, tags, description, posted_at, dedupe_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) ON CONFLICT DO NOTHING RETURNING id`,
    [
      job.sourceId,
      job.url,
      job.title,
      job.company,
      job.location,
      job.level,
      job.category,
      job.tags,
      job.description,
      job.postedAt,
      job.dedupeHash,
    ],
  );
  return inserted.length > 0;
}

export async function findKnownUrls(urls: string[]): Promise<Set<string>> {
  const rows = await queryRows<{ url: string }>(`SELECT url FROM jobs WHERE url = ANY($1::text[])`, [urls]);
  return new Set(rows.map((row) => row.url));
}

export const listRecent = (since: Date, limit: number) =>
  queryRows<Job>(`${JOB_SELECT} WHERE j.scraped_at >= $1 ${NEWEST_FIRST} LIMIT $2`, [since, limit]);

export async function getById(id: number): Promise<Job | null> {
  const [job] = await queryRows<Job>(`${JOB_SELECT} WHERE j.id = $1`, [id]);
  return job ?? null;
}

export const listSaved = (userId: number) =>
  queryRows<Job>(
    `${JOB_SELECT} JOIN saved_jobs sj ON sj.job_id = j.id WHERE sj.user_id = $1 ORDER BY sj.saved_at DESC`,
    [userId],
  );

export async function getSavedJobIds(userId: number, jobIds: number[]): Promise<Set<number>> {
  const rows = await queryRows<{ jobId: number }>(
    `SELECT job_id FROM saved_jobs WHERE user_id = $1 AND job_id = ANY($2::bigint[])`,
    [userId, jobIds],
  );
  return new Set(rows.map((row) => row.jobId));
}

export const saveJob = (userId: number, jobId: number) =>
  queryRows(`INSERT INTO saved_jobs (user_id, job_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [userId, jobId]);

export const unsaveJob = (userId: number, jobId: number) =>
  queryRows(`DELETE FROM saved_jobs WHERE user_id = $1 AND job_id = $2`, [userId, jobId]);

export async function getDeliveredJobIds(userId: number, jobIds: number[]): Promise<Set<number>> {
  const rows = await queryRows<{ jobId: number }>(
    `SELECT job_id FROM deliveries WHERE user_id = $1 AND job_id = ANY($2::bigint[])`,
    [userId, jobIds],
  );
  return new Set(rows.map((row) => row.jobId));
}

export const recordDeliveries = (userId: number, jobIds: number[]) =>
  queryRows(`INSERT INTO deliveries (user_id, job_id) SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING`, [
    userId,
    jobIds,
  ]);

export async function countDeliveriesSince(userId: number, since: Date): Promise<number> {
  const [row] = await queryRows<{ total: number }>(
    `SELECT count(*)::int AS total FROM deliveries WHERE user_id = $1 AND sent_at >= $2`,
    [userId, since],
  );
  return row.total;
}

/** Keeps the database small: removes old jobs that nobody saved. */
export const deleteOlderThan = (cutoff: Date) =>
  queryRows(
    `DELETE FROM jobs WHERE scraped_at < $1 AND NOT EXISTS (SELECT 1 FROM saved_jobs sj WHERE sj.job_id = jobs.id)`,
    [cutoff],
  );
