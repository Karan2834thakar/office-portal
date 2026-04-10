import express from "express";
import jwt from "jsonwebtoken";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { env } from "../../config/env.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { User } from "../users/user.model.js";
import { Role } from "../roles/role.model.js";

const registerSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().optional(),
  email: z.string().email(),
  password: z.string().min(8),
  roleName: z.string().default("developer"),
  department: z.string().optional(),
  designation: z.string().optional(),
  managerId: z.string().optional()
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

export const authRouter = express.Router();

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const payload = registerSchema.parse(req.body);
    const role = await Role.findOne({ name: payload.roleName });
    if (!role) throw new AppError("Invalid role", StatusCodes.BAD_REQUEST);
    const user = await User.create({
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      password: payload.password,
      roleId: role._id,
      department: payload.department,
      designation: payload.designation,
      managerId: payload.managerId ?? null
    });
    res.status(StatusCodes.CREATED).json({ success: true, data: { id: user._id } });
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const payload = loginSchema.parse(req.body);
    const user = await User.findOne({ email: payload.email }).select("+password");
    if (!user) throw new AppError("Invalid credentials", StatusCodes.UNAUTHORIZED);
    const isValid = await user.comparePassword(payload.password);
    if (!isValid) throw new AppError("Invalid credentials", StatusCodes.UNAUTHORIZED);
    const role = await Role.findById(user.roleId).lean();
    const token = jwt.sign({ sub: user._id.toString(), role: role?.name }, env.jwtAccessSecret, {
      expiresIn: env.jwtExpiresIn
    });
    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user._id,
          name: `${user.firstName} ${user.lastName ?? ""}`.trim(),
          email: user.email,
          role: role?.name ?? "unknown",
          permissions: role?.permissions ?? []
        }
      }
    });
  })
);
