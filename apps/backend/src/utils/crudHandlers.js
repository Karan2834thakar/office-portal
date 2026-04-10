import { StatusCodes } from "http-status-codes";
import { asyncHandler } from "../shared/asyncHandler.js";
import { AppError } from "../shared/AppError.js";
import { buildPagination, pagedResponse } from "../shared/pagination.js";

export const listHandler = (Model, populate = []) =>
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const query = Model.find().skip(skip).limit(limit).sort({ createdAt: -1 });
    populate.forEach((entry) => query.populate(entry));
    const [items, total] = await Promise.all([query.lean(), Model.countDocuments()]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  });

export const getHandler = (Model, populate = []) =>
  asyncHandler(async (req, res) => {
    const query = Model.findById(req.params.id);
    populate.forEach((entry) => query.populate(entry));
    const item = await query.lean();
    if (!item) throw new AppError("Resource not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, data: item });
  });

export const createHandler = (Model) =>
  asyncHandler(async (req, res) => {
    const item = await Model.create(req.body);
    res.status(StatusCodes.CREATED).json({ success: true, data: item });
  });

export const updateHandler = (Model) =>
  asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) throw new AppError("Resource not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, data: item });
  });

export const removeHandler = (Model) =>
  asyncHandler(async (req, res) => {
    const item = await Model.findByIdAndDelete(req.params.id);
    if (!item) throw new AppError("Resource not found", StatusCodes.NOT_FOUND);
    res.json({ success: true, message: "Deleted successfully" });
  });
