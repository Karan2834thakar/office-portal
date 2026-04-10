import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Task } from "./task.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { Project } from "../projects/project.model.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const tasksRouter = express.Router();
const taskPopulate = [
  { path: "projectId", select: "name code status" },
  { path: "createdBy", select: "firstName lastName" },
  { path: "assignedTo", select: "firstName lastName" }
];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const taskBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional(),
  projectId: objectIdSchema.nullable().optional(),
  assignedTo: objectIdSchema.nullable().optional(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  deadline: z.string().datetime().nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(15).optional()
});

const taskCreateSchema = taskBaseSchema;
const taskUpdateSchema = taskBaseSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});

const assignSchema = z.object({
  assignedTo: objectIdSchema.nullable()
});

const normalizeTaskCreatePayload = (payload) => ({
  ...payload,
  description: payload.description ?? "",
  projectId: payload.projectId ?? null,
  assignedTo: payload.assignedTo ?? null,
  deadline: payload.deadline ? new Date(payload.deadline) : null,
  tags: payload.tags ?? []
});

const normalizeTaskUpdatePayload = (payload) => {
  const updates = {};
  if ("title" in payload) updates.title = payload.title;
  if ("description" in payload) updates.description = payload.description ?? "";
  if ("projectId" in payload) updates.projectId = payload.projectId ?? null;
  if ("assignedTo" in payload) updates.assignedTo = payload.assignedTo ?? null;
  if ("status" in payload) updates.status = payload.status;
  if ("priority" in payload) updates.priority = payload.priority;
  if ("deadline" in payload) updates.deadline = payload.deadline ? new Date(payload.deadline) : null;
  if ("tags" in payload) updates.tags = payload.tags ?? [];
  return updates;
};

const ensureProjectExists = async (projectId) => {
  if (!projectId) return;
  const project = await Project.exists({ _id: projectId });
  if (!project) throw new AppError("Selected project does not exist", StatusCodes.BAD_REQUEST);
};

const ensureAssigneeExists = async (userId) => {
  if (!userId) return;
  const user = await User.findOne({ _id: userId, status: "active" }).select("_id").lean();
  if (!user) throw new AppError("Assignee must be an active user", StatusCodes.BAD_REQUEST);
};

const toPublicTask = async (taskId) => {
  const query = Task.findById(taskId);
  taskPopulate.forEach((entry) => query.populate(entry));
  const task = await query.lean();
  if (!task) throw new AppError("Task not found", StatusCodes.NOT_FOUND);
  return task;
};

const canAccessTask = (task, userId, canAssign) => {
  if (canAssign) return true;
  const creator = task.createdBy?.toString?.() ?? task.createdBy?._id?.toString?.();
  const assignee = task.assignedTo?.toString?.() ?? task.assignedTo?._id?.toString?.();
  return creator === userId || assignee === userId;
};

tasksRouter.get(
  "/",
  authorize("tasks:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const canAssign = req.user.permissions.includes("tasks:assign");
    const filter = canAssign
      ? {}
      : {
          $or: [{ createdBy: req.user.id }, { assignedTo: req.user.id }]
        };

    const query = Task.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 });
    taskPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Task.countDocuments(filter)]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

tasksRouter.get(
  "/meta/assignees",
  authorize("tasks:assign"),
  asyncHandler(async (_req, res) => {
    const users = await User.find({ status: "active" })
      .select("firstName lastName email")
      .sort({ firstName: 1, lastName: 1 })
      .lean();
    res.json({ success: true, data: users });
  })
);

tasksRouter.get(
  "/:id",
  authorize("tasks:read"),
  asyncHandler(async (req, res) => {
    const task = await toPublicTask(req.params.id);
    const canAssign = req.user.permissions.includes("tasks:assign");
    if (!canAccessTask(task, req.user.id, canAssign)) {
      throw new AppError("You do not have access to this task", StatusCodes.FORBIDDEN);
    }
    res.json({ success: true, data: task });
  })
);

tasksRouter.post(
  "/",
  authorize("tasks:create"),
  auditTrail("create", "task"),
  asyncHandler(async (req, res) => {
    const payload = normalizeTaskCreatePayload(taskCreateSchema.parse(req.body));
    const canAssign = req.user.permissions.includes("tasks:assign");

    await Promise.all([ensureProjectExists(payload.projectId), ensureAssigneeExists(payload.assignedTo)]);
    if (payload.assignedTo && !canAssign && payload.assignedTo !== req.user.id) {
      throw new AppError("You can only self-assign tasks", StatusCodes.FORBIDDEN);
    }

    const task = await Task.create({
      ...payload,
      createdBy: req.user.id
    });

    const responseTask = await toPublicTask(task._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseTask });
  })
);

tasksRouter.patch(
  "/:id",
  authorize("tasks:update"),
  auditTrail("update", "task"),
  asyncHandler(async (req, res) => {
    const updates = normalizeTaskUpdatePayload(taskUpdateSchema.parse(req.body));
    const existingTask = await Task.findById(req.params.id).lean();
    if (!existingTask) throw new AppError("Task not found", StatusCodes.NOT_FOUND);

    const canAssign = req.user.permissions.includes("tasks:assign");
    if (!canAccessTask(existingTask, req.user.id, canAssign)) {
      throw new AppError("You do not have access to this task", StatusCodes.FORBIDDEN);
    }

    if ("assignedTo" in updates && !canAssign) {
      throw new AppError("Task assignment requires additional permission", StatusCodes.FORBIDDEN);
    }

    await Promise.all([ensureProjectExists(updates.projectId), ensureAssigneeExists(updates.assignedTo)]);
    const updatedTask = await Task.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!updatedTask) throw new AppError("Task not found", StatusCodes.NOT_FOUND);
    const responseTask = await toPublicTask(updatedTask._id);
    res.json({ success: true, data: responseTask });
  })
);

tasksRouter.patch(
  "/:id/assign",
  authorize("tasks:assign"),
  auditTrail("update", "task_assignment"),
  asyncHandler(async (req, res) => {
    const payload = assignSchema.parse(req.body);
    await ensureAssigneeExists(payload.assignedTo);
    const task = await Task.findByIdAndUpdate(req.params.id, { assignedTo: payload.assignedTo }, { new: true, runValidators: true });
    if (!task) throw new AppError("Task not found", StatusCodes.NOT_FOUND);
    const responseTask = await toPublicTask(task._id);
    res.json({ success: true, data: responseTask });
  })
);

tasksRouter.delete(
  "/:id",
  authorize("tasks:delete"),
  auditTrail("delete", "task"),
  asyncHandler(async (req, res) => {
    const task = await Task.findByIdAndDelete(req.params.id).lean();
    if (!task) throw new AppError("Task not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, message: "Deleted successfully" });
  })
);
