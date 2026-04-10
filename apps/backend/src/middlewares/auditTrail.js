import { AuditLog } from "../modules/audit/audit.model.js";

export const auditTrail = (action, resource) => async (req, _res, next) => {
  try {
    await AuditLog.create({
      userId: req.user?.id ?? null,
      action,
      resource,
      resourceId: req.params.id ?? null,
      payload: req.body ?? {},
      ipAddress: req.ip ?? ""
    });
  } catch (error) {
    // Auditing should never block the request pipeline.
  }
  return next();
};
