import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard" },
  { to: "/users", label: "Users", permissions: ["users:read"] },
  { to: "/roles", label: "Roles", permissions: ["roles:read"] },
  { to: "/projects", label: "Projects", permissions: ["projects:read"] },
  { to: "/tasks", label: "Tasks", permissions: ["tasks:read"] },
  { to: "/attendance", label: "Attendance", permissions: ["attendance:read"] },
  { to: "/leaves", label: "Leaves", permissions: ["leaves:read"] },
  { to: "/clients", label: "CRM", permissions: ["clients:read"] },
  { to: "/chat", label: "Chat", permissions: ["chat:read"] },
  { to: "/reports", label: "Reports", permissions: ["reports:read"] },
  { to: "/tickets", label: "Tickets", permissions: ["tickets:read"] },
  { to: "/worklogs", label: "Worklogs", permissions: ["worklogs:read"] },
  { to: "/calendar", label: "Calendar", permissions: ["calendar:read"] },
  { to: "/notifications", label: "Notifications", permissions: ["notifications:read"] },
  { to: "/audit", label: "Audit Logs", permissions: ["audit:read"] }
];

export const AppLayout = () => {
  const { auth, logout, can } = useAuth();
  const visibleNavItems = NAV_ITEMS.filter((item) => !item.permissions || item.permissions.some((permission) => can(permission)));

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <h1>Office Portal</h1>
          <p>Enterprise Workspace</p>
        </div>
        <div className="profileChip">
          <p>{auth.user?.name}</p>
          <p className="role">{auth.user?.role}</p>
        </div>
        <nav>
          {visibleNavItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button type="button" onClick={logout}>
          Sign out
        </button>
        <Link to="/login">Switch account</Link>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
};
