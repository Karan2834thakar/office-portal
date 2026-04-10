import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Project } from "./project.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { Client } from "../clients/client.model.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const projectsRouter = express.Router();
const projectPopulate = [
  { path: "clientId", select: "companyName stage" },
  { path: "managerId", select: "firstName lastName" },
  { path: "teamMembers", select: "firstName lastName email" }
];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const projectSchema = z.object({
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().min(1).max(32),
  description: z.string().trim().max(4000).optional(),
  clientId: objectIdSchema.nullable().optional(),
  managerId: objectIdSchema.nullable().optional(),
  teamMembers: z.array(objectIdSchema).max(50).optional(),
  status: z.enum(["planned", "active", "on_hold", "completed"]).optional(),
  progress: z.number().min(0).max(100).optional(),
  startDate: z.string().datetime().nullable().optional(),
  endDate: z.string().datetime().nullable().optional()
});

const createProjectSchema = projectSchema;
const updateProjectSchema = projectSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});

const normalizeProjectCreate = (payload) => ({
  ...payload,
  description: payload.description ?? "",
  clientId: payload.clientId ?? null,
  managerId: payload.managerId ?? null,
  teamMembers: payload.teamMembers ?? [],
  startDate: payload.startDate ? new Date(payload.startDate) : null,
  endDate: payload.endDate ? new Date(payload.endDate) : null
});

const normalizeProjectUpdate = (payload) => {
  const updates = {};
  if ("name" in payload) updates.name = payload.name;
  if ("code" in payload) updates.code = payload.code;
  if ("description" in payload) updates.description = payload.description ?? "";
  if ("clientId" in payload) updates.clientId = payload.clientId ?? null;
  if ("managerId" in payload) updates.managerId = payload.managerId ?? null;
  if ("teamMembers" in payload) updates.teamMembers = payload.teamMembers ?? [];
  if ("status" in payload) updates.status = payload.status;
  if ("progress" in payload) updates.progress = payload.progress;
  if ("startDate" in payload) updates.startDate = payload.startDate ? new Date(payload.startDate) : null;
  if ("endDate" in payload) updates.endDate = payload.endDate ? new Date(payload.endDate) : null;
  return updates;
};

const ensureClientExists = async (clientId) => {
  if (!clientId) return;
  const exists = await Client.exists({ _id: clientId });
  if (!exists) throw new AppError("Selected client does not exist", StatusCodes.BAD_REQUEST);
};

const ensureUsersExist = async (userIds) => {
  if (!userIds?.length) return;
  const uniqueIds = [...new Set(userIds)];
  const count = await User.countDocuments({ _id: { $in: uniqueIds }, status: "active" });
  if (count !== uniqueIds.length) throw new AppError("Some selected users are invalid or inactive", StatusCodes.BAD_REQUEST);
};

const toPublicProject = async (projectId) => {
  const query = Project.findById(projectId);
  projectPopulate.forEach((entry) => query.populate(entry));
  const project = await query.lean();
  if (!project) throw new AppError("Project not found", StatusCodes.NOT_FOUND);
  return project;
};

projectsRouter.get(
  "/",
  authorize("projects:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const query = Project.find().skip(skip).limit(limit).sort({ createdAt: -1 });
    projectPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Project.countDocuments()]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

projectsRouter.get(
  "/meta/users",
  authorize("projects:update"),
  asyncHandler(async (_req, res) => {
    const users = await User.find({ status: "active" })
      .select("firstName lastName email")
      .sort({ firstName: 1, lastName: 1 })
      .lean();
    res.json({ success: true, data: users });
  })
);

projectsRouter.get(
  "/meta/clients",
  authorize("projects:update"),
  asyncHandler(async (_req, res) => {
    const clients = await Client.find()
      .select("companyName stage")
      .sort({ companyName: 1 })
      .lean();
    res.json({ success: true, data: clients });
  })
);

projectsRouter.get(
  "/:id",
  authorize("projects:read"),
  asyncHandler(async (req, res) => {
    const project = await toPublicProject(req.params.id);
    res.json({ success: true, data: project });
  })
);

projectsRouter.post(
  "/",
  authorize("projects:create"),
  auditTrail("create", "project"),
  asyncHandler(async (req, res) => {
    const payload = normalizeProjectCreate(createProjectSchema.parse(req.body));
    await Promise.all([ensureClientExists(payload.clientId), ensureUsersExist([payload.managerId, ...(payload.teamMembers ?? [])].filter(Boolean))]);
    const existingCode = await Project.exists({ code: payload.code });
    if (existingCode) throw new AppError("Project code already exists", StatusCodes.CONFLICT);
    const project = await Project.create(payload);
    const responseProject = await toPublicProject(project._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseProject });
  })
);

projectsRouter.patch(
  "/:id",
  authorize("projects:update"),
  auditTrail("update", "project"),
  asyncHandler(async (req, res) => {
    const updates = normalizeProjectUpdate(updateProjectSchema.parse(req.body));
    await Promise.all([ensureClientExists(updates.clientId), ensureUsersExist([updates.managerId, ...(updates.teamMembers ?? [])].filter(Boolean))]);
    if (updates.code) {
      const existingCode = await Project.exists({ code: updates.code, _id: { $ne: req.params.id } });
      if (existingCode) throw new AppError("Project code already exists", StatusCodes.CONFLICT);
    }
    const project = await Project.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!project) throw new AppError("Project not found", StatusCodes.NOT_FOUND);
    const responseProject = await toPublicProject(project._id);
    res.json({ success: true, data: responseProject });
  })
);

projectsRouter.delete(
  "/:id",
  authorize("projects:delete"),
  auditTrail("delete", "project"),
  asyncHandler(async (req, res) => {
    const project = await Project.findByIdAndDelete(req.params.id).lean();
    if (!project) throw new AppError("Project not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, message: "Deleted successfully" });
  })
);
