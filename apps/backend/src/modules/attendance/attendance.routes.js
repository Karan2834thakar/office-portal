import express from "express";
import dayjs from "dayjs";
import { Attendance } from "./attendance.model.js";
import { authorize } from "../../middlewares/authorize.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { auditTrail } from "../../middlewares/auditTrail.js";
import { getHandler, listHandler, updateHandler } from "../../utils/crudHandlers.js";

export const attendanceRouter = express.Router();

attendanceRouter.get("/", authorize("attendance:read"), listHandler(Attendance, [{ path: "userId", select: "firstName lastName email" }]));
attendanceRouter.get("/:id", authorize("attendance:read"), getHandler(Attendance, [{ path: "userId", select: "firstName lastName" }]));

attendanceRouter.post(
  "/punch-in",
  authorize("attendance:create"),
  auditTrail("punch_in", "attendance"),
  asyncHandler(async (req, res) => {
    const today = dayjs().startOf("day").toDate();
    const record = await Attendance.findOneAndUpdate(
      { userId: req.user.id, date: today },
      { $setOnInsert: { userId: req.user.id, date: today }, $set: { loginTime: new Date() } },
      { upsert: true, new: true }
    );
    res.json({ success: true, data: record });
  })
);

attendanceRouter.post(
  "/punch-out",
  authorize("attendance:create"),
  auditTrail("punch_out", "attendance"),
  asyncHandler(async (req, res) => {
    const today = dayjs().startOf("day").toDate();
    const record = await Attendance.findOne({ userId: req.user.id, date: today });
    if (!record || !record.loginTime) {
      return res.status(400).json({ success: false, message: "Punch-in first" });
    }
    record.logoutTime = new Date();
    record.totalHours = Number(((record.logoutTime - record.loginTime) / 36e5).toFixed(2));
    await record.save();
    res.json({ success: true, data: record });
  })
);

attendanceRouter.patch("/:id", authorize("attendance:update"), auditTrail("update", "attendance"), updateHandler(Attendance));
