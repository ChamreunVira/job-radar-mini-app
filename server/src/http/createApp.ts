import fs from 'node:fs';
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../lib/errors';
import { createAuthMiddleware, type AuthOptions } from './auth';
import { jobRoutes } from './routes/jobRoutes';
import { meRoutes } from './routes/meRoutes';
import { sourceRoutes } from './routes/sourceRoutes';

const WEB_BUILD_DIRECTORY = path.resolve(__dirname, '../../../web/dist');

const handleErrors: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) return void response.status(error.status).json({ message: error.message });
  if (error instanceof ZodError)
    return void response
      .status(400)
      .json({ message: error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ') });
  console.error('[http] unexpected error:', error);
  response.status(500).json({ message: 'Something went wrong on our side.' });
};

export function createApp(authOptions: AuthOptions): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.use('/api', createAuthMiddleware(authOptions));
  app.use('/api/me', meRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/sources', sourceRoutes);
  app.use('/api', (_request, _response, next) => next(new HttpError(404, 'Unknown API route.')));

  // In production the same server also serves the built Mini App, so one HTTPS address is enough.
  if (fs.existsSync(WEB_BUILD_DIRECTORY)) {
    app.use(express.static(WEB_BUILD_DIRECTORY));
    app.use((_request, response) => response.sendFile(path.join(WEB_BUILD_DIRECTORY, 'index.html')));
  }

  app.use(handleErrors);
  return app;
}
