import { queryRows } from "../../db";
import type { HtmlSelectors, Source, SourceKind } from "../../types";

const SOURCE_COLUMNS = "id, name, kind, url, selectors, enabled, status, last_scan_at, last_error";

export const listSources = () => queryRows<Source>(`SELECT ${SOURCE_COLUMNS} FROM sources ORDER BY id`);

export const listEnabledSources = () => queryRows<Source>(`SELECT ${SOURCE_COLUMNS} FROM sources WHERE enabled ORDER BY id`);

export async function getSource(id: number): Promise<Source | null> {
  const [source] = await queryRows<Source>(`SELECT ${SOURCE_COLUMNS} FROM sources WHERE id = $1`, [id]);
  return source ?? null;
}

export async function createSource(input: { name: string; kind: SourceKind; url: string }): Promise<Source | null> {
  const [source] = await queryRows<Source>(
    `INSERT INTO sources (name, kind, url) VALUES ($1, $2, $3) ON CONFLICT (url) DO NOTHING RETURNING ${SOURCE_COLUMNS}`,
    [input.name, input.kind, input.url],
  );
  return source ?? null; // null means this url already exists
}

export async function updateSource(id: number, patch: { name?: string; enabled?: boolean; selectors?: HtmlSelectors }): Promise<Source | null> {
  const [source] = await queryRows<Source>(
    `UPDATE sources SET
       name = COALESCE($2, name),
       enabled = COALESCE($3, enabled),
       selectors = COALESCE($4, selectors),
       status = CASE WHEN $4::jsonb IS NULL THEN status ELSE 'pending' END,
       last_error = CASE WHEN $4::jsonb IS NULL THEN last_error ELSE NULL END
     WHERE id = $1 RETURNING ${SOURCE_COLUMNS}`,
    [id, patch.name ?? null, patch.enabled ?? null, patch.selectors ? JSON.stringify(patch.selectors) : null],
  );
  return source ?? null;
}

export async function deleteSource(id: number): Promise<boolean> {
  return (await queryRows(`DELETE FROM sources WHERE id = $1 RETURNING id`, [id])).length > 0;
}

export const recordScanSuccess = (id: number) =>
  queryRows(`UPDATE sources SET status = 'ok', last_scan_at = now(), last_error = NULL WHERE id = $1`, [id]);

export const recordScanFailure = (id: number, message: string) =>
  queryRows(`UPDATE sources SET status = 'failing', last_scan_at = now(), last_error = $2 WHERE id = $1`, [id, message]);

export interface SourceWithStats extends Source {
  newJobsLast24Hours: number;
}

export const listSourcesWithStats = () =>
  queryRows<SourceWithStats>(
    `SELECT ${SOURCE_COLUMNS.split(", ").map((column) => `s.${column}`).join(", ")},
            (SELECT count(*)::int FROM jobs j WHERE j.source_id = s.id AND j.scraped_at >= now() - interval '24 hours') AS new_jobs_last_24_hours
     FROM sources s ORDER BY s.id`,
  );
