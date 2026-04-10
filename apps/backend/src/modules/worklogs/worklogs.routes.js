import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Worklog } from "./worklog.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { Task } from "../tasks/task.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const worklogsRouter = express.Router();
const worklogPopulate = [{ path: "userId taskId", select: "firstName lastName title" }];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const createWorklogSchema = z.object({
  taskId: objectIdSchema.nullable().optional(),
  date: z.string().datetime(),
  hours: z.number().min(0).max(24),
  update: z.string().trim().min(1).max(3000)
});

const selfUpdateWorklogSchema = createWorklogSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});

const approveWorklogSchema = z
  .object({
    managerReview: z.string().trim().max(3000).optional(),
    status: z.enum(["submitted", "reviewed"]).optional()
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "No valid fields provided for approval update"
  });

const normalizeCreatePayload = (payload) => ({
  taskId: payload.taskId ?? null,
  date: new Date(payload.date),
  hours: payload.hours,
  update: payload.update
});

const normalizeSelfUpdatePayload = (payload) => {
  const updates = {};
  if ("taskId" in payload) updates.taskId = payload.taskId ?? null;
  if ("date" in payload) updates.date = new Date(payload.date);
  if ("hours" in payload) updates.hours = payload.hours;
  if ("update" in payload) updates.update = payload.update;
  return updates;
};

const normalizeApprovalPayload = (payload) => {
  const updates = {};
  if ("managerReview" in payload) updates.managerReview = payload.managerReview ?? "";
  if ("status" in payload) updates.status = payload.status;
  return updates;
};

const ensureTaskExists = async (taskId) => {
  if (!taskId) return;
  const task = await Task.exists({ _id: taskId });
  if (!task) throw new AppError("Selected task does not exist", StatusCodes.BAD_REQUEST);
};

const toPublicWorklog = async (worklogId) => {
  const query = Worklog.findById(worklogId);
  worklogPopulate.forEach((entry) => query.populate(entry));
  const worklog = await query.lean();
  if (!worklog) throw new AppError("Worklog not found", StatusCodes.NOT_FOUND);
  return worklog;
};

const canAccessWorklog = (worklog, userId, canApprove) => {
  if (canApprove) return true;
  return worklog.userId?.toString?.() === userId || worklog.userId?._id?.toString?.() === userId;
};

worklogsRouter.get(
  "/",
  authorize("worklogs:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const canApprove = req.user.permissions.includes("worklogs:approve");
    const filter = canApprove ? {} : { userId: req.user.id };
    const query = Worklog.find(filter).skip(skip).limit(limit).sort({ date: -1, createdAt: -1 });
    worklogPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Worklog.countDocuments(filter)]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

worklogsRouter.get(
  "/:id",
  authorize("worklogs:read"),
  asyncHandler(async (req, res) => {
    const worklog = await toPublicWorklog(req.params.id);
    const canApprove = req.user.permissions.includes("worklogs:approve");
    if (!canAccessWorklog(worklog, req.user.id, canApprove)) {
      throw new AppError("You do not have access to this worklog", StatusCodes.FORBIDDEN);
    }
    res.json({ success: true, data: worklog });
  })
);

worklogsRouter.post(
  "/",
  authorize("worklogs:create"),
  auditTrail("create", "worklog"),
  asyncHandler(async (req, res) => {
    const payload = normalizeCreatePayload(createWorklogSchema.parse(req.body));
    await ensureTaskExists(payload.taskId);
    const worklog = await Worklog.create({
      ...payload,
      userId: req.user.id
    });
    const responseWorklog = await toPublicWorklog(worklog._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseWorklog });
  })
);

worklogsRouter.patch(
  "/:id/self",
  authorize("worklogs:create"),
  auditTrail("update", "worklog"),
  asyncHandler(async (req, res) => {
    const updates = normalizeSelfUpdatePayload(selfUpdateWorklogSchema.parse(req.body));
    await ensureTaskExists(updates.taskId);
    const existing = await Worklog.findById(req.params.id).lean();
    if (!existing) throw new AppError("Worklog not found", StatusCodes.NOT_FOUND);
    if (existing.userId?.toString?.() !== req.user.id) {
      throw new AppError("You can only edit your own worklogs", StatusCodes.FORBIDDEN);
    }
    if (existing.status === "reviewed") {
      throw new AppError("Reviewed worklogs can no longer be edited", StatusCodes.FORBIDDEN);
    }
    const worklog = await Worklog.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!worklog) throw new AppError("Worklog not found", StatusCodes.NOT_FOUND);
    const responseWorklog = await toPublicWorklog(worklog._id);
    res.json({ success: true, data: responseWorklog });
  })
);

worklogsRouter.patch(
  "/:id",
  authorize("worklogs:approve"),
  auditTrail("update", "worklog"),
  asyncHandler(async (req, res) => {
    const updates = normalizeApprovalPayload(approveWorklogSchema.parse(req.body));
    const worklog = await Worklog.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!worklog) throw new AppError("Worklog not found", StatusCodes.NOT_FOUND);
    const responseWorklog = await toPublicWorklog(worklog._id);
    res.json({ success: true, data: responseWorklog });
  })
);
