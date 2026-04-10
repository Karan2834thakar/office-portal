import jwt from "jsonwebtoken";
import { StatusCodes } from "http-status-codes";
import { env } from "../config/env.js";
import { AppError } from "../shared/AppError.js";
import { User } from "../modules/users/user.model.js";
import { Role } from "../modules/roles/role.model.js";

export const authenticate = async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    return next(new AppError("Missing authentication token", StatusCodes.UNAUTHORIZED));
  }

  try {
    const token = authHeader.slice(7);
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub).lean();
    if (!user) {
      return next(new AppError("Invalid user", StatusCodes.UNAUTHORIZED));
    }
    const role = await Role.findById(user.roleId).lean();
    req.user = {
      id: user._id.toString(),
      name: `${user.firstName} ${user.lastName ?? ""}`.trim(),
      email: user.email,
      role: role?.name ?? "unknown",
      permissions: role?.permissions ?? []
    };
    return next();
  } catch (error) {
    return next(new AppError("Invalid or expired token", StatusCodes.UNAUTHORIZED));
  }
};
