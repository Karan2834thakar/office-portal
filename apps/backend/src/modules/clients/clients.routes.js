import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Client } from "./client.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const clientsRouter = express.Router();
const clientPopulate = [{ path: "ownerId", select: "firstName lastName email" }];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const clientBaseSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  contactPerson: z.string().trim().max(120).optional(),
  email: z.string().trim().email().or(z.literal("")).optional(),
  phone: z.string().trim().max(40).optional(),
  stage: z.enum(["lead", "qualified", "converted", "lost"]).optional(),
  source: z.string().trim().max(120).optional(),
  ownerId: objectIdSchema.nullable().optional()
});

const createClientSchema = clientBaseSchema;
const updateClientSchema = clientBaseSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});

const normalizeCreatePayload = (payload) => ({
  ...payload,
  contactPerson: payload.contactPerson ?? "",
  email: payload.email ?? "",
  phone: payload.phone ?? "",
  source: payload.source ?? "",
  ownerId: payload.ownerId ?? null
});

const normalizeUpdatePayload = (payload) => {
  const updates = {};
  if ("companyName" in payload) updates.companyName = payload.companyName;
  if ("contactPerson" in payload) updates.contactPerson = payload.contactPerson ?? "";
  if ("email" in payload) updates.email = payload.email ?? "";
  if ("phone" in payload) updates.phone = payload.phone ?? "";
  if ("stage" in payload) updates.stage = payload.stage;
  if ("source" in payload) updates.source = payload.source ?? "";
  if ("ownerId" in payload) updates.ownerId = payload.ownerId ?? null;
  return updates;
};

const ensureOwnerExists = async (ownerId) => {
  if (!ownerId) return;
  const user = await User.findOne({ _id: ownerId, status: "active" }).select("_id").lean();
  if (!user) throw new AppError("Selected owner must be an active user", StatusCodes.BAD_REQUEST);
};

const toPublicClient = async (clientId) => {
  const query = Client.findById(clientId);
  clientPopulate.forEach((entry) => query.populate(entry));
  const client = await query.lean();
  if (!client) throw new AppError("Client not found", StatusCodes.NOT_FOUND);
  return client;
};

clientsRouter.get(
  "/",
  authorize("clients:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const query = Client.find().skip(skip).limit(limit).sort({ createdAt: -1 });
    clientPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Client.countDocuments()]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

clientsRouter.get(
  "/:id",
  authorize("clients:read"),
  asyncHandler(async (req, res) => {
    const client = await toPublicClient(req.params.id);
    res.json({ success: true, data: client });
  })
);

clientsRouter.post(
  "/",
  authorize("clients:create"),
  auditTrail("create", "client"),
  asyncHandler(async (req, res) => {
    const payload = normalizeCreatePayload(createClientSchema.parse(req.body));
    if (!payload.ownerId) payload.ownerId = req.user.id;
    await ensureOwnerExists(payload.ownerId);
    const client = await Client.create(payload);
    const responseClient = await toPublicClient(client._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseClient });
  })
);

clientsRouter.patch(
  "/:id",
  authorize("clients:update"),
  auditTrail("update", "client"),
  asyncHandler(async (req, res) => {
    const updates = normalizeUpdatePayload(updateClientSchema.parse(req.body));
    await ensureOwnerExists(updates.ownerId);
    const client = await Client.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!client) throw new AppError("Client not found", StatusCodes.NOT_FOUND);
    const responseClient = await toPublicClient(client._id);
    res.json({ success: true, data: responseClient });
  })
);

clientsRouter.delete(
  "/:id",
  authorize("clients:delete"),
  auditTrail("delete", "client"),
  asyncHandler(async (req, res) => {
    const client = await Client.findByIdAndDelete(req.params.id).lean();
    if (!client) throw new AppError("Client not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, message: "Deleted successfully" });
  })
);
