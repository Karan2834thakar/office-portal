import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Ticket } from "./ticket.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { User } from "../users/user.model.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const ticketsRouter = express.Router();
const ticketPopulate = [{ path: "raisedBy assignedTo", select: "firstName lastName email" }];

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const ticketBaseSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(4000).optional(),
  assignedTo: objectIdSchema.nullable().optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  status: z.enum(["open", "in_progress", "resolved", "closed"]).optional(),
  category: z.enum(["it", "hr", "admin", "other"]).optional()
});

const createTicketSchema = ticketBaseSchema;
const updateTicketSchema = ticketBaseSchema.partial().refine((payload) => Object.keys(payload).length > 0, {
  message: "No valid fields provided for update"
});
const assignSchema = z.object({ assignedTo: objectIdSchema.nullable() });

const normalizeTicketCreate = (payload) => ({
  ...payload,
  description: payload.description ?? "",
  assignedTo: payload.assignedTo ?? null
});

const normalizeTicketUpdate = (payload) => {
  const updates = {};
  if ("title" in payload) updates.title = payload.title;
  if ("description" in payload) updates.description = payload.description ?? "";
  if ("assignedTo" in payload) updates.assignedTo = payload.assignedTo ?? null;
  if ("priority" in payload) updates.priority = payload.priority;
  if ("status" in payload) updates.status = payload.status;
  if ("category" in payload) updates.category = payload.category;
  return updates;
};

const ensureAssigneeExists = async (userId) => {
  if (!userId) return;
  const user = await User.findOne({ _id: userId, status: "active" }).select("_id").lean();
  if (!user) throw new AppError("Assignee must be an active user", StatusCodes.BAD_REQUEST);
};

const toPublicTicket = async (ticketId) => {
  const query = Ticket.findById(ticketId);
  ticketPopulate.forEach((entry) => query.populate(entry));
  const ticket = await query.lean();
  if (!ticket) throw new AppError("Ticket not found", StatusCodes.NOT_FOUND);
  return ticket;
};

const canAccessTicket = (ticket, userId, canAssign) => {
  if (canAssign) return true;
  const raisedBy = ticket.raisedBy?.toString?.() ?? ticket.raisedBy?._id?.toString?.();
  const assignedTo = ticket.assignedTo?.toString?.() ?? ticket.assignedTo?._id?.toString?.();
  return raisedBy === userId || assignedTo === userId;
};

ticketsRouter.get(
  "/",
  authorize("tickets:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const canAssign = req.user.permissions.includes("tickets:assign");
    const filter = canAssign
      ? {}
      : {
          $or: [{ raisedBy: req.user.id }, { assignedTo: req.user.id }]
        };
    const query = Ticket.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 });
    ticketPopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Ticket.countDocuments(filter)]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

ticketsRouter.get(
  "/meta/assignees",
  authorize("tickets:assign"),
  asyncHandler(async (_req, res) => {
    const users = await User.find({ status: "active" })
      .select("firstName lastName email")
      .sort({ firstName: 1, lastName: 1 })
      .lean();
    res.json({ success: true, data: users });
  })
);

ticketsRouter.get(
  "/:id",
  authorize("tickets:read"),
  asyncHandler(async (req, res) => {
    const ticket = await toPublicTicket(req.params.id);
    const canAssign = req.user.permissions.includes("tickets:assign");
    if (!canAccessTicket(ticket, req.user.id, canAssign)) {
      throw new AppError("You do not have access to this ticket", StatusCodes.FORBIDDEN);
    }
    res.json({ success: true, data: ticket });
  })
);

ticketsRouter.post(
  "/",
  authorize("tickets:create"),
  auditTrail("create", "ticket"),
  asyncHandler(async (req, res) => {
    const payload = normalizeTicketCreate(createTicketSchema.parse(req.body));
    const canAssign = req.user.permissions.includes("tickets:assign");
    await ensureAssigneeExists(payload.assignedTo);
    if (payload.assignedTo && !canAssign && payload.assignedTo !== req.user.id) {
      throw new AppError("You can only self-assign tickets", StatusCodes.FORBIDDEN);
    }
    const ticket = await Ticket.create({
      ...payload,
      raisedBy: req.user.id
    });
    const responseTicket = await toPublicTicket(ticket._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseTicket });
  })
);

ticketsRouter.patch(
  "/:id",
  authorize("tickets:update"),
  auditTrail("update", "ticket"),
  asyncHandler(async (req, res) => {
    const updates = normalizeTicketUpdate(updateTicketSchema.parse(req.body));
    const ticket = await Ticket.findById(req.params.id).lean();
    if (!ticket) throw new AppError("Ticket not found", StatusCodes.NOT_FOUND);
    const canAssign = req.user.permissions.includes("tickets:assign");
    if (!canAccessTicket(ticket, req.user.id, canAssign)) {
      throw new AppError("You do not have access to this ticket", StatusCodes.FORBIDDEN);
    }
    if ("assignedTo" in updates && !canAssign) {
      throw new AppError("Ticket assignment requires additional permission", StatusCodes.FORBIDDEN);
    }
    await ensureAssigneeExists(updates.assignedTo);
    const updated = await Ticket.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!updated) throw new AppError("Ticket not found", StatusCodes.NOT_FOUND);
    const responseTicket = await toPublicTicket(updated._id);
    res.json({ success: true, data: responseTicket });
  })
);

ticketsRouter.patch(
  "/:id/assign",
  authorize("tickets:assign"),
  auditTrail("update", "ticket_assignment"),
  asyncHandler(async (req, res) => {
    const payload = assignSchema.parse(req.body);
    await ensureAssigneeExists(payload.assignedTo);
    const ticket = await Ticket.findByIdAndUpdate(req.params.id, { assignedTo: payload.assignedTo }, { new: true, runValidators: true });
    if (!ticket) throw new AppError("Ticket not found", StatusCodes.NOT_FOUND);
    const responseTicket = await toPublicTicket(ticket._id);
    res.json({ success: true, data: responseTicket });
  })
);
