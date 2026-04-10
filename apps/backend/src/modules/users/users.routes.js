import express from "express";
import { User } from "./user.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { createHandler, getHandler, listHandler, removeHandler, updateHandler } from "../../utils/crudHandlers.js";

export const usersRouter = express.Router();
const userPopulate = [{ path: "roleId", select: "name permissions" }, { path: "managerId", select: "firstName lastName" }];

usersRouter.get("/", authorize("users:read"), listHandler(User, userPopulate));
usersRouter.get("/:id", authorize("users:read"), getHandler(User, userPopulate));
usersRouter.post("/", authorize("users:create"), auditTrail("create", "user"), createHandler(User));
usersRouter.patch("/:id", authorize("users:update"), auditTrail("update", "user"), updateHandler(User));
usersRouter.delete("/:id", authorize("users:delete"), auditTrail("delete", "user"), removeHandler(User));
