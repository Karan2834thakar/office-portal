import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { TableView } from "../components/TableView";

const roleColumns = [
  { key: "name", label: "Role" },
  { key: "description", label: "Description" },
  { key: "permissions", label: "Permission Count", render: (row) => row.permissions?.length ?? 0 }
];

export const RolesPage = () => {
  const { auth, can } = useAuth();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const canReadRoles = can("roles:read");
  const canUpdateRoles = can("roles:update");
  const isMasterAdmin = auth.user?.role === "master_admin";
  const canManagePermissions = canUpdateRoles && isMasterAdmin;

  const selectedRole = useMemo(() => roles.find((role) => role._id === selectedRoleId) ?? null, [roles, selectedRoleId]);

  const loadRolesData = async () => {
    try {
      setLoading(true);
      setError("");
      const [rolesRes, permsRes] = await Promise.all([api.get("/roles"), api.get("/roles/permissions/all")]);
      const roleItems = rolesRes.data.data.items ?? [];
      const allPermissions = permsRes.data.data ?? [];
      setRoles(roleItems);
      setPermissions(allPermissions);

      const firstRoleId = roleItems[0]?._id ?? "";
      const nextRoleId = roleItems.find((role) => role._id === selectedRoleId)?._id ?? firstRoleId;
      setSelectedRoleId(nextRoleId);
      const currentRole = roleItems.find((role) => role._id === nextRoleId);
      setSelectedPermissions(currentRole?.permissions ?? []);
    } catch (err) {
      setError(err.response?.data?.message ?? "Failed to load roles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canReadRoles) {
      setLoading(false);
      setError("Insufficient permissions");
      return;
    }
    loadRolesData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canReadRoles]);

  const onSelectRole = (event) => {
    const roleId = event.target.value;
    setSelectedRoleId(roleId);
    const role = roles.find((entry) => entry._id === roleId);
    setSelectedPermissions(role?.permissions ?? []);
    setStatusMessage("");
  };

  const onTogglePermission = (permission) => {
    setSelectedPermissions((prev) =>
      prev.includes(permission) ? prev.filter((item) => item !== permission) : [...prev, permission]
    );
  };

  const onSavePermissions = async () => {
    if (!selectedRole) return;
    setStatusMessage("");
    try {
      await api.patch(`/roles/${selectedRole._id}`, { permissions: selectedPermissions });
      setStatusMessage("Permissions updated successfully.");
      await loadRolesData();
    } catch (err) {
      setStatusMessage(err.response?.data?.message ?? "Failed to update role permissions.");
    }
  };

  return (
    <div className="grid">
      <section className="panel reveal">
        <div className="tableHeader">
          <h2>Role Authorities</h2>
          <p>{canManagePermissions ? "Master admin controls role authorities" : "View-only mode"}</p>
        </div>

        <div className="roleEditorRow">
          <select value={selectedRoleId} onChange={onSelectRole} disabled={!roles.length || !canManagePermissions}>
            {roles.map((role) => (
              <option key={role._id} value={role._id}>
                {role.name}
              </option>
            ))}
          </select>
          <button type="button" onClick={onSavePermissions} disabled={!canManagePermissions || !selectedRole}>
            Save Role Permissions
          </button>
        </div>

        <div className="permissionsGrid">
          {permissions.map((permission) => (
            <label key={permission} className="permissionItem">
              <input
                type="checkbox"
                checked={selectedPermissions.includes(permission)}
                onChange={() => onTogglePermission(permission)}
                disabled={!canManagePermissions}
              />
              <span>{permission}</span>
            </label>
          ))}
        </div>

        {statusMessage ? <p className={statusMessage.includes("success") ? "successText" : "error"}>{statusMessage}</p> : null}
      </section>

      <TableView title="Roles & Permissions" columns={roleColumns} rows={roles} loading={loading} error={error} />
    </div>
  );
};
