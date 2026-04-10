import { StatusCodes } from "http-status-codes";
import { AppError } from "../shared/AppError.js";

export const authorize = (...requiredPermissions) => (req, _res, next) => {
  const userPermissions = req.user?.permissions ?? [];
  const allowed = requiredPermissions.every((permission) => userPermissions.includes(permission));
  if (!allowed) {
    return next(new AppError("Insufficient permissions", StatusCodes.FORBIDDEN));
  }
  return next();
};
