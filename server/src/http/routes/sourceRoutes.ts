import { Router, type Response } from "express";
import { HttpError, toErrorMessage } from "../../lib/errors";
import { asyncHandler } from "../asyncHandler";
import { getAuth } from "../auth";
import { addSourceSchema, htmlSelectorsSchema, updateSourceSchema } from "../schemas";
import { parseId } from "./jobRoutes";
import { parseSourceUrl } from "../../modules/sources/sourceUrl";
import * as sourceRepository from "../../modules/sources/sourceRepository";
import * as userRepository from "../../modules/users/userRepository";
import { HtmlListingScraper } from "../../modules/sources/scrapers/htmlListingScraper";

export const sourceRoutes = Router();

function requireAdmin(response: Response): void {
  if (!getAuth(response).isAdmin) throw new HttpError(403, "Only admins can change the list of sources.");
}

sourceRoutes.get("/", asyncHandler(async (_request, response) => {
  const { user, isAdmin } = getAuth(response);
  const { disabledSourceIds } = await userRepository.getSubscription(user.id);
  const sources = await sourceRepository.listSourcesWithStats();

  response.json({
    canManage: isAdmin,
    sources: sources.map((source) => ({
      id: source.id,
      name: source.name,
      kind: source.kind,
      url: source.url,
      selectors: source.selectors,
      status: source.status,
      lastScanAt: source.lastScanAt?.toISOString() ?? null,
      lastError: source.lastError,
      newJobsLast24Hours: source.newJobsLast24Hours,
      isEnabledForMe: source.enabled && !disabledSourceIds.includes(source.id),
    })),
  });
}));

/** A user switches a source on or off for themselves only. */
sourceRoutes.put("/:id/enabled", asyncHandler(async (request, response) => {
  const { user } = getAuth(response);
  const sourceId = parseId(request.params.id);
  const isEnabled = Boolean(request.body?.enabled);

  const { disabledSourceIds } = await userRepository.getSubscription(user.id);
  const withoutThisSource = disabledSourceIds.filter((id) => id !== sourceId);
  await userRepository.updateSubscription(user.id, { disabledSourceIds: isEnabled ? withoutThisSource : [...withoutThisSource, sourceId] });
  response.status(204).end();
}));

sourceRoutes.post("/", asyncHandler(async (request, response) => {
  requireAdmin(response);
  const { url } = addSourceSchema.parse(request.body);
  const parsed = parseSourceUrl(url);
  if (!parsed.ok) throw new HttpError(400, parsed.error);

  const source = await sourceRepository.createSource(parsed.value);
  if (!source) throw new HttpError(409, "This source is already in the list.");
  response.status(201).json({ id: source.id });
}));

/** Admins fix a broken website by updating its CSS selectors, no code change needed. */
sourceRoutes.patch("/:id", asyncHandler(async (request, response) => {
  requireAdmin(response);
  const source = await sourceRepository.updateSource(parseId(request.params.id), updateSourceSchema.parse(request.body));
  if (!source) throw new HttpError(404, "Source not found.");
  response.status(204).end();
}));

/** Checks selectors against the live listing page without saving them or inserting jobs. */
sourceRoutes.post("/:id/test-selectors", asyncHandler(async (request, response) => {
  requireAdmin(response);
  const source = await sourceRepository.getSource(parseId(request.params.id));
  if (!source) throw new HttpError(404, "Source not found.");
  if (source.kind !== "html") throw new HttpError(400, "Selectors only apply to website sources.");

  const selectors = htmlSelectorsSchema.parse(request.body);
  let jobs;
  try {
    jobs = await new HtmlListingScraper(source.url, selectors).scrapeListing();
  } catch (error) {
    throw new HttpError(422, toErrorMessage(error));
  }
  response.json({ count: jobs.length, samples: jobs.slice(0, 3).map(({ title, url }) => ({ title, url })) });
}));

sourceRoutes.delete("/:id", asyncHandler(async (request, response) => {
  requireAdmin(response);
  if (!(await sourceRepository.deleteSource(parseId(request.params.id)))) throw new HttpError(404, "Source not found.");
  response.status(204).end();
}));
