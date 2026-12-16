import { Router } from "express";
import { asyncHandler } from "../asyncHandler";
import { getAuth } from "../auth";
import { subscriptionPatchSchema } from "../schemas";
import * as userRepository from "../../modules/users/userRepository";

export const meRoutes = Router();

meRoutes.get("/", asyncHandler(async (_request, response) => {
  const { user, isAdmin } = getAuth(response);
  response.json({ firstName: user.firstName, isAdmin, subscription: await userRepository.getSubscription(user.id) });
}));

meRoutes.put("/subscription", asyncHandler(async (request, response) => {
  const patch = subscriptionPatchSchema.parse(request.body);
  response.json(await userRepository.updateSubscription(getAuth(response).user.id, patch));
}));
