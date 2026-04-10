import express from "express";
import { authorize } from "../../middlewares/authorize.js";
import { asyncHandler } from "../../shared/asyncHandler.js";
import { Task } from "../tasks/task.model.js";
import { Attendance } from "../attendance/attendance.model.js";
import { Project } from "../projects/project.model.js";

export const reportsRouter = express.Router();

reportsRouter.get(
  "/dashboard",
  authorize("reports:read"),
  asyncHandler(async (_req, res) => {
    const [taskSummary, attendanceCount, projectsSummary] = await Promise.all([
      Task.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Attendance.countDocuments(),
      Project.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    ]);
    res.json({
      success: true,
      data: {
        tasksByStatus: taskSummary,
        attendanceRecords: attendanceCount,
        projectsByStatus: projectsSummary
      }
    });
  })
);
