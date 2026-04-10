import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { CalendarEvent } from "./calendar.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { Project } from "../projects/project.model.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const calendarRouter = express.Router();
const calendarPopulate = [{ path: "userId projectId", select: "firstName lastName name" }];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const eventBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
  type: z.enum(["task_deadline", "meeting", "leave", "general"]).optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().nullable().optional(),
  userId: objectIdSchema.nullable().optional(),
  projectId: objectIdSchema.nullable().optional()
});

const createEventSchema = eventBaseSchema;
const updateEventSchema = eventBaseSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});

const normalizeCreatePayload = (payload) => ({
  ...payload,
  description: payload.description ?? "",
  startsAt: new Date(payload.startsAt),
  endsAt: payload.endsAt ? new Date(payload.endsAt) : null,
  userId: payload.userId ?? null,
  projectId: payload.projectId ?? null
});

const normalizeUpdatePayload = (payload) => {
  const updates = {};
  if ("title" in payload) updates.title = payload.title;
  if ("description" in payload) updates.description = payload.description ?? "";
  if ("type" in payload) updates.type = payload.type;
  if ("startsAt" in payload) updates.startsAt = new Date(payload.startsAt);
  if ("endsAt" in payload) updates.endsAt = payload.endsAt ? new Date(payload.endsAt) : null;
  if ("userId" in payload) updates.userId = payload.userId ?? null;
  if ("projectId" in payload) updates.projectId = payload.projectId ?? null;
  return updates;
};

const ensureReferences = async (userId, projectId) => {
  if (userId) {
    const user = await User.findOne({ _id: userId, status: "active" }).select("_id").lean();
    if (!user) throw new AppError("Selected user is invalid or inactive", StatusCodes.BAD_REQUEST);
  }
  if (projectId) {
    const project = await Project.exists({ _id: projectId });
    if (!project) throw new AppError("Selected project does not exist", StatusCodes.BAD_REQUEST);
  }
};

const toPublicEvent = async (eventId) => {
  const query = CalendarEvent.findById(eventId);
  calendarPopulate.forEach((entry) => query.populate(entry));
  const event = await query.lean();
  if (!event) throw new AppError("Calendar event not found", StatusCodes.NOT_FOUND);
  return event;
};

calendarRouter.get(
  "/",
  authorize("calendar:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const query = CalendarEvent.find().skip(skip).limit(limit).sort({ startsAt: 1, createdAt: -1 });
    calendarPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), CalendarEvent.countDocuments()]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

calendarRouter.get(
  "/:id",
  authorize("calendar:read"),
  asyncHandler(async (req, res) => {
    const event = await toPublicEvent(req.params.id);
    res.json({ success: true, data: event });
  })
);

calendarRouter.post(
  "/",
  authorize("calendar:create"),
  asyncHandler(async (req, res) => {
    const payload = normalizeCreatePayload(createEventSchema.parse(req.body));
    if (payload.endsAt && payload.endsAt < payload.startsAt) {
      throw new AppError("End time cannot be before start time", StatusCodes.BAD_REQUEST);
    }
    await ensureReferences(payload.userId, payload.projectId);
    const event = await CalendarEvent.create(payload);
    const responseEvent = await toPublicEvent(event._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseEvent });
  })
);

calendarRouter.patch(
  "/:id",
  authorize("calendar:update"),
  asyncHandler(async (req, res) => {
    const updates = normalizeUpdatePayload(updateEventSchema.parse(req.body));
    await ensureReferences(updates.userId, updates.projectId);
    const nextStartsAt = updates.startsAt;
    const nextEndsAt = updates.endsAt;
    if (nextStartsAt && nextEndsAt && nextEndsAt < nextStartsAt) {
      throw new AppError("End time cannot be before start time", StatusCodes.BAD_REQUEST);
    }
    const event = await CalendarEvent.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!event) throw new AppError("Calendar event not found", StatusCodes.NOT_FOUND);
    const responseEvent = await toPublicEvent(event._id);
    res.json({ success: true, data: responseEvent });
  })
);

calendarRouter.delete(
  "/:id",
  authorize("calendar:delete"),
  asyncHandler(async (req, res) => {
    const event = await CalendarEvent.findByIdAndDelete(req.params.id).lean();
    if (!event) throw new AppError("Calendar event not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, message: "Deleted successfully" });
  })
);
