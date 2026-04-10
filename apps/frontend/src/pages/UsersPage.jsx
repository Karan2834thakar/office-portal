import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { TableView } from "../components/TableView";

const defaultForm = {
  firstName: "",
  lastName: "",
  email: "",
  password: "",
  department: "",
  designation: "",
  roleId: "",
  managerId: ""
};

const baseColumns = [
  { key: "firstName", label: "First Name" },
  { key: "lastName", label: "Last Name" },
  { key: "email", label: "Email" },
  { key: "department", label: "Department" },
  { key: "designation", label: "Designation" },
  { key: "role", label: "Role", render: (row) => row.roleId?.name ?? "-" },
  { key: "status", label: "Status" }
];

export const UsersPage = () => {
  const { auth, can } = useAuth();
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [updateMessage, setUpdateMessage] = useState("");
  const [draftRoles, setDraftRoles] = useState({});
  const [form, setForm] = useState(defaultForm);

  const canCreateUser = can("users:create");
  const canUpdateUser = can("users:update");
  const canReadRoles = can("roles:read");
  const isMasterAdmin = auth.user?.role === "master_admin";
  const canAssignRoles = canUpdateUser && canReadRoles && isMasterAdmin;

  const loadUsers = async () => {
    const usersRes = await api.get("/users");
    setUsers(usersRes.data.data.items ?? []);
  };

  const loadPageData = async () => {
    try {
      setLoading(true);
      setError("");
      await loadUsers();
      if (canReadRoles) {
        const rolesRes = await api.get("/roles");
        const roleItems = rolesRes.data.data.items ?? [];
        setRoles(roleItems);
        setForm((prev) => ({
          ...prev,
          roleId: prev.roleId || roleItems[0]?._id || ""
        }));
      }
    } catch (err) {
      setError(err.response?.data?.message ?? "Failed to load users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPageData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setDraftRoles((prev) => {
      const next = {};
      users.forEach((user) => {
        next[user._id] = prev[user._id] ?? user.roleId?._id ?? "";
      });
      return next;
    });
  }, [users]);

  const onInputChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const canSubmit = useMemo(
    () => form.firstName && form.email && form.password && form.roleId,
    [form.email, form.firstName, form.password, form.roleId]
  );

  const onCreateUser = async (event) => {
    event.preventDefault();
    setSubmitMessage("");
    if (!canSubmit) {
      setSubmitMessage("Please fill required fields: first name, email, password, and role.");
      return;
    }
    try {
      await api.post("/users", {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        roleId: form.roleId,
        department: form.department.trim() || "General",
        designation: form.designation.trim(),
        managerId: form.managerId.trim() || null
      });
      setSubmitMessage("User created successfully.");
      setForm((prev) => ({
        ...defaultForm,
        roleId: prev.roleId
      }));
      await loadUsers();
    } catch (err) {
      setSubmitMessage(err.response?.data?.message ?? "Failed to create user.");
    }
  };

  const onRoleDraftChange = (userId, roleId) => {
    setDraftRoles((prev) => ({ ...prev, [userId]: roleId }));
  };

  const onAssignRole = async (userId) => {
    const roleId = draftRoles[userId];
    if (!roleId) {
      setUpdateMessage("Please select a role before saving.");
      return;
    }
    setUpdateMessage("");
    try {
      await api.patch(`/users/${userId}`, { roleId });
      setUpdateMessage("User role updated successfully.");
      await loadUsers();
    } catch (err) {
      setUpdateMessage(err.response?.data?.message ?? "Failed to update user role.");
    }
  };

  const columns = useMemo(() => {
    if (!canAssignRoles) return baseColumns;
    return [
      ...baseColumns,
      {
        key: "actions",
        label: "Role Assignment",
        render: (row) => (
          <div className="rowAction">
            <select value={draftRoles[row._id] ?? row.roleId?._id ?? ""} onChange={(event) => onRoleDraftChange(row._id, event.target.value)}>
              {roles.map((role) => (
                <option key={role._id} value={role._id}>
                  {role.name}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => onAssignRole(row._id)}>
              Save
            </button>
          </div>
        )
      }
    ];
  }, [canAssignRoles, draftRoles, roles]);

  return (
    <div className="grid">
      {canCreateUser ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Employee</h2>
            <p>Assign role during creation</p>
          </div>
          <form className="usersForm" onSubmit={onCreateUser}>
            <input name="firstName" placeholder="First name *" value={form.firstName} onChange={onInputChange} />
            <input name="lastName" placeholder="Last name" value={form.lastName} onChange={onInputChange} />
            <input name="email" type="email" placeholder="Email *" value={form.email} onChange={onInputChange} />
            <input
              name="password"
              type="password"
              placeholder="Temporary password *"
              value={form.password}
              onChange={onInputChange}
            />
            <input name="department" placeholder="Department" value={form.department} onChange={onInputChange} />
            <input name="designation" placeholder="Designation" value={form.designation} onChange={onInputChange} />
            <input name="managerId" placeholder="Manager user ID (optional)" value={form.managerId} onChange={onInputChange} />
            <select name="roleId" value={form.roleId} onChange={onInputChange} disabled={!roles.length}>
              {roles.map((role) => (
                <option key={role._id} value={role._id}>
                  {role.name}
                </option>
              ))}
            </select>
            <button type="submit">Create User</button>
          </form>
          {submitMessage ? <p className={submitMessage.includes("success") ? "successText" : "error"}>{submitMessage}</p> : null}
        </section>
      ) : null}

      {canAssignRoles && updateMessage ? <p className={updateMessage.includes("success") ? "successText" : "error"}>{updateMessage}</p> : null}

      <TableView title="Employees" columns={columns} rows={users} loading={loading} error={error} />
    </div>
  );
};
