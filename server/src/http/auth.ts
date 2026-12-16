import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../lib/errors";
import { validateInitData, type TelegramUser } from "../telegram/validateInitData";
import * as userRepository from "../modules/users/userRepository";
import type { User } from "../types";

export interface AuthOptions {
  botToken: string;
  adminTelegramIds: number[];
  /** Development only: trust the `x-dev-telegram-id` header instead of Telegram's signature. */
  allowDevAuth: boolean;
}

/** What the auth middleware stores for the route handlers. */
export interface AuthenticatedLocals {
  user: User;
  isAdmin: boolean;
}

export const getAuth = (response: Response): AuthenticatedLocals => response.locals as AuthenticatedLocals;

function readTelegramUser(request: Request, options: AuthOptions): TelegramUser | null {
  const devId = request.header("x-dev-telegram-id");
  if (options.allowDevAuth && devId) return { id: Number(devId), first_name: "Dev User" };

  const [scheme, initData] = (request.header("authorization") ?? "").split(" ");
  return scheme === "tma" && initData ? validateInitData(initData, options.botToken) : null;
}

/** Every /api request must prove it comes from a real Telegram user. */
export const createAuthMiddleware = (options: AuthOptions) => async (request: Request, response: Response, next: NextFunction) => {
  try {
    const telegramUser = readTelegramUser(request, options);
    if (!telegramUser) throw new HttpError(401, "Open this app from Telegram.");

    const locals: AuthenticatedLocals = {
      user: await userRepository.upsertUser(telegramUser),
      isAdmin: options.adminTelegramIds.includes(telegramUser.id),
    };
    Object.assign(response.locals, locals);
    next();
  } catch (error) {
    next(error);
  }
};
