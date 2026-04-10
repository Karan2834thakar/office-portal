import express from "express";
import { authRouter } from "./auth/auth.routes.js";
import { usersRouter } from "./users/users.routes.js";
import { rolesRouter } from "./roles/roles.routes.js";
import { projectsRouter } from "./projects/projects.routes.js";
import { tasksRouter } from "./tasks/tasks.routes.js";
import { attendanceRouter } from "./attendance/attendance.routes.js";
import { leavesRouter } from "./leaves/leaves.routes.js";
import { clientsRouter } from "./clients/clients.routes.js";
import { chatRouter } from "./chat/chat.routes.js";
import { reportsRouter } from "./reports/reports.routes.js";
import { notificationsRouter } from "./notifications/notifications.routes.js";
import { ticketsRouter } from "./tickets/tickets.routes.js";
import { worklogsRouter } from "./worklogs/worklogs.routes.js";
import { calendarRouter } from "./calendar/calendar.routes.js";
import { auditRouter } from "./audit/audit.routes.js";
import { authenticate } from "../middlewares/authenticate.js";
import { env } from "../config/env.js";

export const apiRouter = express.Router();

apiRouter.get("/health", (_req, res) => res.json({ success: true, message: "Office Portal API healthy", data: { dbProvider: env.dbProvider } }));
apiRouter.use("/auth", authRouter);

apiRouter.use(authenticate);
apiRouter.use("/users", usersRouter);
apiRouter.use("/roles", rolesRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/tasks", tasksRouter);
apiRouter.use("/attendance", attendanceRouter);
apiRouter.use("/leaves", leavesRouter);
apiRouter.use("/clients", clientsRouter);
apiRouter.use("/chat", chatRouter);
apiRouter.use("/reports", reportsRouter);
apiRouter.use("/notifications", notificationsRouter);
apiRouter.use("/tickets", ticketsRouter);
apiRouter.use("/worklogs", worklogsRouter);
apiRouter.use("/calendar", calendarRouter);
apiRouter.use("/audit", auditRouter);
