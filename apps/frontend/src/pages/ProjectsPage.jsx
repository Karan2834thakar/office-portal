import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  name: "",
  code: "",
  description: "",
  clientId: "",
  managerId: "",
  status: "planned",
  progress: 0,
  startDate: "",
  endDate: ""
};

const labelUser = (user) => `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "Unknown";

const defaultDraft = (project) => ({
  status: project.status ?? "planned",
  progress: project.progress ?? 0,
  managerId: project.managerId?._id ?? "",
  startDate: project.startDate ? new Date(project.startDate).toISOString().slice(0, 10) : "",
  endDate: project.endDate ? new Date(project.endDate).toISOString().slice(0, 10) : ""
});

export const ProjectsPage = () => {
  const { can } = useAuth();
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [drafts, setDrafts] = useState({});

  const canCreate = can("projects:create");
  const canUpdate = can("projects:update");
  const canDelete = can("projects:delete");

  const loadProjects = async () => {
    const response = await api.get("/projects");
    const items = response.data.data?.items ?? [];
    setProjects(items);
    setDrafts((prev) => {
      const next = {};
      items.forEach((item) => {
        next[item._id] = prev[item._id] ?? defaultDraft(item);
      });
      return next;
    });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      const requests = [loadProjects()];
      if (canUpdate || canCreate) {
        requests.push(
          api.get("/projects/meta/users").then((response) => {
            setUsers(response.data.data ?? []);
          })
        );
        requests.push(
          api.get("/projects/meta/clients").then((response) => {
            setClients(response.data.data ?? []);
          })
        );
      }
      await Promise.all(requests);
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load projects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onFormChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: name === "progress" ? Number(value) : value }));
  };

  const onDraftChange = (projectId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [projectId]: {
        ...(prev[projectId] ?? {}),
        [field]: field === "progress" ? Number(value) : value
      }
    }));
  };

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    if (!form.name.trim() || !form.code.trim()) {
      setFormMessage("Project name and code are required.");
      return;
    }
    try {
      await api.post("/projects", {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        clientId: form.clientId || null,
        managerId: form.managerId || null,
        status: form.status,
        progress: Number(form.progress),
        startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
        endDate: form.endDate ? new Date(form.endDate).toISOString() : null
      });
      setForm(initialForm);
      setFormMessage("Project created successfully.");
      await loadProjects();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create project.");
    }
  };

  const onSave = async (project) => {
    const draft = drafts[project._id] ?? defaultDraft(project);
    setRowMessage("");
    try {
      await api.patch(`/projects/${project._id}`, {
        status: draft.status,
        progress: Number(draft.progress),
        managerId: draft.managerId || null,
        startDate: draft.startDate ? new Date(draft.startDate).toISOString() : null,
        endDate: draft.endDate ? new Date(draft.endDate).toISOString() : null
      });
      setRowMessage("Project updated successfully.");
      await loadProjects();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update project.");
    }
  };

  const onDelete = async (projectId) => {
    setRowMessage("");
    try {
      await api.delete(`/projects/${projectId}`);
      setRowMessage("Project deleted successfully.");
      await loadProjects();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to delete project.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "name", label: "Project" },
      { key: "code", label: "Code" },
      { key: "client", label: "Client", render: (row) => row.clientId?.companyName ?? "-" },
      { key: "manager", label: "Manager", render: (row) => labelUser(row.managerId ?? {}) },
      {
        key: "status",
        label: "Status",
        render: (row) =>
          canUpdate ? (
            <select value={drafts[row._id]?.status ?? row.status} onChange={(event) => onDraftChange(row._id, "status", event.target.value)}>
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
            </select>
          ) : (
            row.status
          )
      },
      {
        key: "progress",
        label: "Progress",
        render: (row) =>
          canUpdate ? (
            <input
              type="number"
              min="0"
              max="100"
              value={drafts[row._id]?.progress ?? row.progress ?? 0}
              onChange={(event) => onDraftChange(row._id, "progress", event.target.value)}
            />
          ) : (
            `${row.progress ?? 0}%`
          )
      }
    ];

    if (canUpdate || canDelete) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {canUpdate ? (
              <>
                <select value={drafts[row._id]?.managerId ?? ""} onChange={(event) => onDraftChange(row._id, "managerId", event.target.value)}>
                  <option value="">No Manager</option>
                  {users.map((user) => (
                    <option key={user._id} value={user._id}>
                      {labelUser(user)}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => onSave(row)}>
                  Save
                </button>
              </>
            ) : null}
            {canDelete ? (
              <button type="button" onClick={() => onDelete(row._id)}>
                Delete
              </button>
            ) : null}
          </div>
        )
      });
    }

    return base;
  }, [canDelete, canUpdate, drafts, users]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Project</h2>
            <p>Track delivery with clean ownership</p>
          </div>
          <form className="projectsForm" onSubmit={onCreate}>
            <input name="name" placeholder="Project name *" value={form.name} onChange={onFormChange} />
            <input name="code" placeholder="Project code *" value={form.code} onChange={onFormChange} />
            <input name="description" placeholder="Description" value={form.description} onChange={onFormChange} />
            <select name="clientId" value={form.clientId} onChange={onFormChange}>
              <option value="">No Client</option>
              {clients.map((client) => (
                <option key={client._id} value={client._id}>
                  {client.companyName}
                </option>
              ))}
            </select>
            <select name="managerId" value={form.managerId} onChange={onFormChange}>
              <option value="">No Manager</option>
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {labelUser(user)}
                </option>
              ))}
            </select>
            <select name="status" value={form.status} onChange={onFormChange}>
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="completed">Completed</option>
            </select>
            <input type="number" name="progress" min="0" max="100" value={form.progress} onChange={onFormChange} />
            <input type="date" name="startDate" value={form.startDate} onChange={onFormChange} />
            <input type="date" name="endDate" value={form.endDate} onChange={onFormChange} />
            <button type="submit">Create Project</button>
          </form>
          {formMessage ? <p className={formMessage.includes("success") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}

      {rowMessage ? <p className={rowMessage.includes("success") ? "successText" : "error"}>{rowMessage}</p> : null}

      <TableView title="Projects" columns={columns} rows={projects} loading={loading} error={error} />
    </div>
  );
};
