import { StatusCodes } from "http-status-codes";
import { AppError } from "../shared/AppError.js";

export const requireMasterAdmin = (req, _res, next) => {
  if (req.user?.role !== "master_admin") {
    return next(new AppError("Only master admin can manage role permissions", StatusCodes.FORBIDDEN));
  }
  next();
};
