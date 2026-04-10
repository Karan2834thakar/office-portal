import express from "express";
import mongoose from "mongoose";
import { StatusCodes } from "http-status-codes";
import { z } from "zod";
import { authorize } from "../../middlewares/authorize.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { AppError } from "../../shared/AppError.js";
import { Conversation, Message } from "./chat.model.js";
import { User } from "../users/user.model.js";
import { buildPagination, pagedResponse } from "../../shared/pagination.js";
import { publishRealtimeEvent } from "../../shared/realtime.js";

export const chatRouter = express.Router();

const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), "Invalid identifier");

const conversationSchema = z.object({
  type: z.enum(["direct", "group"]).optional(),
  title: z.string().trim().max(120).optional(),
  participants: z.array(objectIdSchema).max(30)
});

const updateConversationSchema = z
  .object({
    title: z.string().trim().max(120).optional(),
    participants: z.array(objectIdSchema).min(1).max(30).optional()
  })
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "No valid fields provided for update"
  });

const messageSchema = z.object({
  conversationId: objectIdSchema,
  content: z.string().trim().min(1).max(4000),
  attachmentUrl: z.string().trim().max(500).optional()
});

const ensureParticipantsExist = async (participants) => {
  const uniqueIds = [...new Set(participants)];
  const count = await User.countDocuments({ _id: { $in: uniqueIds }, status: "active" });
  if (count !== uniqueIds.length) throw new AppError("Some participants are invalid or inactive", StatusCodes.BAD_REQUEST);
};

const getConversationForUser = async (conversationId, userId) => {
  const conversation = await Conversation.findById(conversationId).lean();
  if (!conversation) throw new AppError("Conversation not found", StatusCodes.NOT_FOUND);
  const isParticipant = conversation.participants.some((participantId) => participantId.toString() === userId);
  if (!isParticipant) throw new AppError("You are not part of this conversation", StatusCodes.FORBIDDEN);
  return conversation;
};

chatRouter.get(
  "/contacts",
  authorize("chat:read"),
  asyncHandler(async (req, res) => {
    const contacts = await User.find({ _id: { $ne: req.user.id }, status: "active" })
      .select("firstName lastName email")
      .sort({ firstName: 1, lastName: 1 })
      .lean();
    res.json({ success: true, data: contacts });
  })
);

chatRouter.get(
  "/conversations",
  authorize("chat:read"),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = buildPagination(req.query);
    const filter = { participants: req.user.id };
    const query = Conversation.find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ updatedAt: -1 })
      .populate("participants", "firstName lastName email");
    const [items, total] = await Promise.all([query.lean(), Conversation.countDocuments(filter)]);
    res.json({ success: true, data: pagedResponse({ items, total, page, limit }) });
  })
);

chatRouter.post(
  "/conversations",
  authorize("chat:create"),
  asyncHandler(async (req, res) => {
    const payload = conversationSchema.parse(req.body);
    const participants = [...new Set([req.user.id, ...payload.participants])];
    await ensureParticipantsExist(participants);
    const type = payload.type ?? (participants.length > 2 ? "group" : "direct");

    if (type === "direct" && participants.length === 2) {
      const existing = await Conversation.findOne({
        type: "direct",
        participants: { $all: participants },
        $expr: { $eq: [{ $size: "$participants" }, 2] }
      })
        .populate("participants", "firstName lastName email")
        .lean();
      if (existing) return res.status(StatusCodes.OK).json({ success: true, data: existing });
    }

    const conversation = await Conversation.create({
      type,
      title: payload.title ?? "",
      participants
    });
    const response = await Conversation.findById(conversation._id).populate("participants", "firstName lastName email").lean();
    res.status(StatusCodes.CREATED).json({ success: true, data: response });
  })
);

chatRouter.get(
  "/conversations/:id",
  authorize("chat:read"),
  asyncHandler(async (req, res) => {
    await getConversationForUser(req.params.id, req.user.id);
    const conversation = await Conversation.findById(req.params.id).populate("participants", "firstName lastName email").lean();
    res.json({ success: true, data: conversation });
  })
);

chatRouter.patch(
  "/conversations/:id",
  authorize("chat:create"),
  asyncHandler(async (req, res) => {
    const payload = updateConversationSchema.parse(req.body);
    const conversation = await getConversationForUser(req.params.id, req.user.id);
    const updates = {};
    if ("title" in payload) updates.title = payload.title ?? "";
    if ("participants" in payload) {
      const participants = [...new Set([req.user.id, ...payload.participants])];
      await ensureParticipantsExist(participants);
      updates.participants = participants;
      if (conversation.type === "direct" && participants.length !== 2) {
        updates.type = "group";
      }
    }
    const updated = await Conversation.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
      .populate("participants", "firstName lastName email")
      .lean();
    res.json({ success: true, data: updated });
  })
);

chatRouter.get(
  "/messages/:conversationId",
  authorize("chat:read"),
  asyncHandler(async (req, res) => {
    await getConversationForUser(req.params.conversationId, req.user.id);
    const messages = await Message.find({ conversationId: req.params.conversationId })
      .sort({ createdAt: 1 })
      .populate("senderId", "firstName lastName")
      .lean();
    res.json({ success: true, data: messages });
  })
);

chatRouter.post(
  "/messages",
  authorize("chat:create"),
  asyncHandler(async (req, res) => {
    const payload = messageSchema.parse(req.body);
    const conversation = await getConversationForUser(payload.conversationId, req.user.id);
    const message = await Message.create({
      conversationId: payload.conversationId,
      senderId: req.user.id,
      content: payload.content,
      attachmentUrl: payload.attachmentUrl ?? "",
      deliveredTo: conversation.participants.filter((id) => id.toString() !== req.user.id),
      seenBy: [req.user.id]
    });
    const response = await Message.findById(message._id).populate("senderId", "firstName lastName").lean();
    await Conversation.findByIdAndUpdate(payload.conversationId, { $set: { updatedAt: new Date() } });
    await publishRealtimeEvent(`conversation:${payload.conversationId}`, "chat-message", response);
    res.status(StatusCodes.CREATED).json({ success: true, data: response });
  })
);

chatRouter.patch(
  "/messages/:id/seen",
  authorize("chat:read"),
  asyncHandler(async (req, res) => {
    const message = await Message.findById(req.params.id).lean();
    if (!message) throw new AppError("Message not found", StatusCodes.NOT_FOUND);
    await getConversationForUser(message.conversationId.toString(), req.user.id);
    const updated = await Message.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { seenBy: req.user.id } },
      { new: true, runValidators: true }
    )
      .populate("senderId", "firstName lastName")
      .lean();
    await publishRealtimeEvent(`conversation:${message.conversationId.toString()}`, "message-seen", {
      messageId: updated?._id,
      seenBy: req.user.id
    });
    res.json({ success: true, data: updated });
  })
);
