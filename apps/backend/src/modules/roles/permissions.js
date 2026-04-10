export const PERMISSIONS = {
  users: ["create", "read", "update", "delete"],
  roles: ["create", "read", "update", "delete"],
  tasks: ["create", "read", "update", "delete", "assign"],
  projects: ["create", "read", "update", "delete"],
  attendance: ["create", "read", "update", "approve"],
  leaves: ["create", "read", "update", "approve"],
  clients: ["create", "read", "update", "delete"],
  chat: ["create", "read"],
  reports: ["read"],
  notifications: ["read", "create"],
  tickets: ["create", "read", "update", "assign"],
  worklogs: ["create", "read", "approve"],
  calendar: ["create", "read", "update", "delete"],
  audit: ["read"]
};

export const FLAT_PERMISSIONS = Object.entries(PERMISSIONS).flatMap(([resource, actions]) =>
  actions.map((action) => `${resource}:${action}`)
);

export const DEFAULT_ROLES = {
  master_admin: FLAT_PERMISSIONS,
  admin: FLAT_PERMISSIONS.filter((perm) => !perm.startsWith("roles:delete")),
  hr: [
    "users:create",
    "users:read",
    "users:update",
    "attendance:read",
    "attendance:update",
    "attendance:approve",
    "leaves:read",
    "leaves:approve",
    "reports:read",
    "worklogs:read",
    "worklogs:approve"
  ],
  manager: [
    "tasks:create",
    "tasks:read",
    "tasks:update",
    "tasks:assign",
    "projects:read",
    "projects:update",
    "leaves:read",
    "leaves:approve",
    "worklogs:read",
    "worklogs:approve",
    "reports:read"
  ],
  bde: ["clients:create", "clients:read", "clients:update", "reports:read"],
  ba: [
    "projects:read",
    "projects:update",
    "tasks:read",
    "tasks:update",
    "clients:read",
    "reports:read"
  ],
  developer: ["tasks:read", "tasks:update", "worklogs:create", "worklogs:read", "chat:create", "chat:read", "reports:read"],
  designer: ["tasks:read", "tasks:update", "worklogs:create", "worklogs:read", "chat:create", "chat:read", "reports:read"]
};
