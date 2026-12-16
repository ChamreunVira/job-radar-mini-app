import type { NextFunction, Request, RequestHandler, Response } from "express";

/** Express 4 does not catch errors thrown inside async handlers. This wrapper forwards them to the error handler. */
export const asyncHandler =
  (handler: (request: Request, response: Response) => Promise<void>): RequestHandler =>
  (request: Request, response: Response, next: NextFunction) => {
    handler(request, response).catch(next);
  };
