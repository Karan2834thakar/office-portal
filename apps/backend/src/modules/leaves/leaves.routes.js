import express from "express";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { Leave } from "./leave.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";

export const leavesRouter = express.Router();
const leavePopulate = [
  { path: "userId", select: "firstName lastName email" },
  { path: "approvedBy", select: "firstName lastName" }
];

const createLeaveSchema = z.object({
  type: z.enum(["casual", "sick", "earned", "unpaid"]),
  fromDate: z.string().datetime(),
  toDate: z.string().datetime(),
  reason: z.string().trim().max(2000).optional()
});

const updateLeaveSchema = z
  .object({
    status: z.enum(["pending", "approved", "rejected"]).optional(),
    reason: z.string().trim().max(2000).optional()
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "No valid fields provided for update"
  });

const toPublicLeave = async (leaveId) => {
  const query = Leave.findById(leaveId);
  leavePopulate.forEach((entry) => query.populate(entry));
  const leave = await query.lean();
  if (!leave) throw new AppError("Leave request not found", StatusCodes.NOT_FOUND);
  return leave;
};

leavesRouter.get(
  "/",
  authorize("leaves:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const canApprove = req.user.permissions.includes("leaves:approve");
    const filter = canApprove ? {} : { userId: req.user.id };
    const query = Leave.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 });
    leavePopulate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Leave.countDocuments(filter)]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

leavesRouter.get(
  "/:id",
  authorize("leaves:read"),
  asyncHandler(async (req, res) => {
    const leave = await toPublicLeave(req.params.id);
    const canApprove = req.user.permissions.includes("leaves:approve");
    const ownerId = leave.userId?._id?.toString?.() ?? leave.userId?.toString?.();
    if (!canApprove && ownerId !== req.user.id) {
      throw new AppError("You do not have access to this leave request", StatusCodes.FORBIDDEN);
    }
    res.json({ success: true, data: leave });
  })
);

leavesRouter.post(
  "/",
  authorize("leaves:create"),
  auditTrail("create", "leave"),
  asyncHandler(async (req, res) => {
    const payload = createLeaveSchema.parse(req.body);
    const fromDate = new Date(payload.fromDate);
    const toDate = new Date(payload.toDate);
    if (toDate < fromDate) {
      throw new AppError("To date cannot be before from date", StatusCodes.BAD_REQUEST);
    }
    const leave = await Leave.create({
      userId: req.user.id,
      type: payload.type,
      fromDate,
      toDate,
      reason: payload.reason ?? "",
      status: "pending"
    });
    const responseLeave = await toPublicLeave(leave._id);
    res.status(StatusCodes.CREATED).json({ success: true, data: responseLeave });
  })
);

leavesRouter.patch(
  "/:id",
  authorize("leaves:update"),
  auditTrail("update", "leave"),
  asyncHandler(async (req, res) => {
    const payload = updateLeaveSchema.parse(req.body);
    const leave = await Leave.findById(req.params.id).lean();
    if (!leave) throw new AppError("Leave request not found", StatusCodes.NOT_FOUND);
    const canApprove = req.user.permissions.includes("leaves:approve");
    if (!canApprove && leave.userId?.toString?.() !== req.user.id) {
      throw new AppError("You can only update your own leave request", StatusCodes.FORBIDDEN);
    }
    if ("status" in payload && !canApprove) {
      throw new AppError("Only approvers can update leave status", StatusCodes.FORBIDDEN);
    }
    const updates = {};
    if ("reason" in payload) updates.reason = payload.reason ?? "";
    if ("status" in payload) {
      updates.status = payload.status;
      updates.approvedBy = payload.status === "pending" ? null : req.user.id;
    }
    const updated = await Leave.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!updated) throw new AppError("Leave request not found", StatusCodes.NOT_FOUND);
    const responseLeave = await toPublicLeave(updated._id);
    res.json({ success: true, data: responseLeave });
  })
);
