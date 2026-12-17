import { Router } from 'express';
import { HttpError } from '../../lib/errors';
import { asyncHandler } from '../asyncHandler';
import { getAuth } from '../auth';
import { toJobDetail, toJobSummary } from '../serializers';
import { listMatchingJobs } from '../../modules/jobs/feedService';
import * as jobRepository from '../../modules/jobs/jobRepository';
import * as userRepository from '../../modules/users/userRepository';

const FEED_LIMIT = 50;

export const jobRoutes = Router();

export function parseId(value: string | string[]): number {
  if (typeof value !== 'string') throw new HttpError(400, 'Invalid id.');
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'Invalid id.');
  return id;
}

jobRoutes.get(
  '/',
  asyncHandler(async (request, response) => {
    const { user } = getAuth(response);
    const jobs =
      request.query.view === 'saved'
        ? await jobRepository.listSaved(user.id)
        : await listMatchingJobs(await userRepository.getSubscription(user.id), FEED_LIMIT);
    const savedIds = await jobRepository.getSavedJobIds(
      user.id,
      jobs.map((job) => job.id),
    );
    response.json(jobs.map((job) => toJobSummary(job, savedIds.has(job.id))));
  }),
);

jobRoutes.get(
  '/:id',
  asyncHandler(async (request, response) => {
    const { user } = getAuth(response);
    const job = await jobRepository.getById(parseId(request.params.id));
    if (!job) throw new HttpError(404, 'Job not found.');
    const savedIds = await jobRepository.getSavedJobIds(user.id, [job.id]);
    response.json(toJobDetail(job, savedIds.has(job.id)));
  }),
);

jobRoutes.put(
  '/:id/saved',
  asyncHandler(async (request, response) => {
    await jobRepository.saveJob(getAuth(response).user.id, parseId(request.params.id));
    response.status(204).end();
  }),
);

jobRoutes.delete(
  '/:id/saved',
  asyncHandler(async (request, response) => {
    await jobRepository.unsaveJob(getAuth(response).user.id, parseId(request.params.id));
    response.status(204).end();
  }),
);
