import express from "express";
import { Role } from "./role.model.js";
import { FLAT_PERMISSIONS } from "./permissions.js";
import { listHandler, getHandler, createHandler, updateHandler, removeHandler } from "../../utils/crudHandlers.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { requireMasterAdmin } from "../../middlewares/requireMasterAdmin.js";

export const rolesRouter = express.Router();

rolesRouter.get("/permissions/all", authorize("roles:read"), (_req, res) => {
  res.json({ success: true, data: FLAT_PERMISSIONS });
});

rolesRouter.get("/", authorize("roles:read"), listHandler(Role));
rolesRouter.get("/:id", authorize("roles:read"), getHandler(Role));
rolesRouter.post("/", authorize("roles:create"), requireMasterAdmin, auditTrail("create", "role"), createHandler(Role));
rolesRouter.patch("/:id", authorize("roles:update"), requireMasterAdmin, auditTrail("update", "role"), updateHandler(Role));
rolesRouter.delete("/:id", authorize("roles:delete"), requireMasterAdmin, auditTrail("delete", "role"), removeHandler(Role));
