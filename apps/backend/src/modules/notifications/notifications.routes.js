import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Notification } from "./notification.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";
import { publishRealtimeEvent } from "../../shared/realtime.js";

export const notificationsRouter = express.Router();

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const createNotificationSchema = z.object({
  userId: objectIdSchema.nullable().optional(),
  title: z.string().trim().min(1).max(160),
  body: z.string().trim().min(1).max(4000),
  type: z.string().trim().max(60).optional(),
  link: z.string().trim().max(400).optional()
});

const updateNotificationSchema = z
  .object({
    isRead: z.boolean().optional(),
    title: z.string().trim().min(1).max(160).optional(),
    body: z.string().trim().min(1).max(4000).optional(),
    type: z.string().trim().max(60).optional(),
    link: z.string().trim().max(400).optional()
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "No valid fields provided for update"
  });

const ensureNotificationUser = async (userId) => {
  if (!userId) return;
  const user = await User.findOne({ _id: userId, status: "active" }).select("_id").lean();
  if (!user) throw new AppError("Selected user is invalid or inactive", StatusCodes.BAD_REQUEST);
};

notificationsRouter.get(
  "/",
  authorize("notifications:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const canCreate = req.user.permissions.includes("notifications:create");
    const filter = canCreate ? {} : { userId: req.user.id };
    const [items, total] = await Promise.all([
      Notification.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 }).lean(),
      Notification.countDocuments(filter)
    ]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

notificationsRouter.get(
  "/:id",
  authorize("notifications:read"),
  asyncHandler(async (req, res) => {
    const item = await Notification.findById(req.params.id).lean();
    if (!item) throw new AppError("Notification not found", StatusCodes.NOT_FOUND);
    const canCreate = req.user.permissions.includes("notifications:create");
    if (!canCreate && item.userId?.toString?.() !== req.user.id) {
      throw new AppError("You do not have access to this notification", StatusCodes.FORBIDDEN);
    }
    res.json({ success: true, data: item });
  })
);

notificationsRouter.post(
  "/",
  authorize("notifications:create"),
  asyncHandler(async (req, res) => {
    const payload = createNotificationSchema.parse(req.body);
    const userId = payload.userId ?? req.user.id;
    await ensureNotificationUser(userId);
    const item = await Notification.create({
      userId,
      title: payload.title,
      body: payload.body,
      type: payload.type ?? "general",
      link: payload.link ?? ""
    });
    await publishRealtimeEvent(`user:${userId}`, "notification-created", item.toObject?.() ?? item);
    res.status(StatusCodes.CREATED).json({ success: true, data: item });
  })
);

notificationsRouter.patch(
  "/:id",
  authorize("notifications:read"),
  asyncHandler(async (req, res) => {
    const payload = updateNotificationSchema.parse(req.body);
    const item = await Notification.findById(req.params.id).lean();
    if (!item) throw new AppError("Notification not found", StatusCodes.NOT_FOUND);
    const canCreate = req.user.permissions.includes("notifications:create");
    if (!canCreate && item.userId?.toString?.() !== req.user.id) {
      throw new AppError("You can only update your own notifications", StatusCodes.FORBIDDEN);
    }
    const updated = await Notification.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true }).lean();
    res.json({ success: true, data: updated });
  })
);
