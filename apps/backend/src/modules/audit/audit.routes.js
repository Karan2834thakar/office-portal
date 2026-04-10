import express from "express";
import { AuditLog } from "./audit.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { listHandler, getHandler } from "../../utils/crudHandlers.js";

export const auditRouter = express.Router();

auditRouter.get("/", authorize("audit:read"), listHandler(AuditLog, [{ path: "userId", select: "firstName lastName email" }]));
auditRouter.get("/:id", authorize("audit:read"), getHandler(AuditLog, [{ path: "userId", select: "firstName lastName email" }]));
