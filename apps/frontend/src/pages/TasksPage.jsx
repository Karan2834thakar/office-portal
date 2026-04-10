import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  title: "",
  description: "",
  projectId: "",
  assignedTo: "",
  priority: "medium",
  status: "todo",
  deadline: "",
  tags: ""
};

const defaultDraft = (task) => ({
  status: task.status ?? "todo",
  priority: task.priority ?? "medium",
  assignedTo: task.assignedTo?._id ?? "",
  deadline: task.deadline ? new Date(task.deadline).toISOString().slice(0, 10) : ""
});

const userLabel = (user) => `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "Unknown";

export const TasksPage = () => {
  const { can } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [drafts, setDrafts] = useState({});

  const canCreateTask = can("tasks:create");
  const canUpdateTask = can("tasks:update");
  const canAssignTask = can("tasks:assign");
  const canDeleteTask = can("tasks:delete");
  const canReadUsers = can("users:read");
  const canReadProjects = can("projects:read");

  const loadTasks = async () => {
    const response = await api.get("/tasks");
    const items = response.data.data?.items ?? [];
    setTasks(items);
    setDrafts((prev) => {
      const next = {};
      items.forEach((task) => {
        next[task._id] = prev[task._id] ?? defaultDraft(task);
      });
      return next;
    });
  };

  const loadPageData = async () => {
    try {
      setLoading(true);
      setError("");
      const requests = [loadTasks()];
      if (canAssignTask) {
        requests.push(
          api.get("/tasks/meta/assignees").then((response) => {
            setUsers(response.data.data ?? []);
          })
        );
      } else if (canReadUsers) {
        requests.push(
          api.get("/users").then((response) => {
            setUsers(response.data.data?.items ?? []);
          })
        );
      }
      if (canReadProjects) {
        requests.push(
          api.get("/projects").then((response) => {
            setProjects(response.data.data?.items ?? []);
          })
        );
      }
      await Promise.all(requests);
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPageData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onCreateInputChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onDraftChange = (taskId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [taskId]: {
        ...(prev[taskId] ?? {}),
        [field]: value
      }
    }));
  };

  const onCreateTask = async (event) => {
    event.preventDefault();
    setFormMessage("");
    if (!form.title.trim()) {
      setFormMessage("Task title is required.");
      return;
    }

    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        projectId: form.projectId || null,
        assignedTo: form.assignedTo || null,
        priority: form.priority,
        status: form.status,
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
        tags: form.tags
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      };
      await api.post("/tasks", payload);
      setForm(initialForm);
      setFormMessage("Task created successfully.");
      await loadTasks();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create task.");
    }
  };

  const onSaveTask = async (task) => {
    const draft = drafts[task._id] ?? defaultDraft(task);
    setRowMessage("");
    try {
      const updates = {
        status: draft.status,
        priority: draft.priority,
        deadline: draft.deadline ? new Date(draft.deadline).toISOString() : null
      };
      await api.patch(`/tasks/${task._id}`, updates);
      if (canAssignTask) {
        await api.patch(`/tasks/${task._id}/assign`, { assignedTo: draft.assignedTo || null });
      }
      setRowMessage("Task updated successfully.");
      await loadTasks();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update task.");
    }
  };

  const onDeleteTask = async (taskId) => {
    setRowMessage("");
    try {
      await api.delete(`/tasks/${taskId}`);
      setRowMessage("Task deleted successfully.");
      await loadTasks();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to delete task.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "title", label: "Task" },
      { key: "project", label: "Project", render: (row) => row.projectId?.name ?? "-" },
      { key: "createdBy", label: "Created By", render: (row) => userLabel(row.createdBy ?? {}) },
      { key: "assignedTo", label: "Assigned To", render: (row) => userLabel(row.assignedTo ?? {}) },
      {
        key: "status",
        label: "Status",
        render: (row) =>
          canUpdateTask ? (
            <select value={drafts[row._id]?.status ?? row.status} onChange={(event) => onDraftChange(row._id, "status", event.target.value)}>
              <option value="todo">Todo</option>
              <option value="in_progress">In Progress</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done</option>
            </select>
          ) : (
            row.status
          )
      },
      {
        key: "priority",
        label: "Priority",
        render: (row) =>
          canUpdateTask ? (
            <select value={drafts[row._id]?.priority ?? row.priority} onChange={(event) => onDraftChange(row._id, "priority", event.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          ) : (
            row.priority
          )
      },
      {
        key: "deadline",
        label: "Deadline",
        render: (row) =>
          canUpdateTask ? (
            <input
              type="date"
              value={drafts[row._id]?.deadline ?? ""}
              onChange={(event) => onDraftChange(row._id, "deadline", event.target.value)}
            />
          ) : row.deadline ? (
            new Date(row.deadline).toLocaleDateString()
          ) : (
            "-"
          )
      }
    ];

    if (canAssignTask || canUpdateTask || canDeleteTask) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {canAssignTask ? (
              <select value={drafts[row._id]?.assignedTo ?? ""} onChange={(event) => onDraftChange(row._id, "assignedTo", event.target.value)}>
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user._id} value={user._id}>
                    {userLabel(user)}
                  </option>
                ))}
              </select>
            ) : null}
            {canUpdateTask ? (
              <button type="button" onClick={() => onSaveTask(row)}>
                Save
              </button>
            ) : null}
            {canDeleteTask ? (
              <button type="button" onClick={() => onDeleteTask(row._id)}>
                Delete
              </button>
            ) : null}
          </div>
        )
      });
    }

    return base;
  }, [canAssignTask, canDeleteTask, canUpdateTask, drafts, users]);

  return (
    <div className="grid">
      {canCreateTask ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Task</h2>
            <p>Project-linked assignment workflow</p>
          </div>
          <form className="tasksForm" onSubmit={onCreateTask}>
            <input name="title" placeholder="Title *" value={form.title} onChange={onCreateInputChange} />
            <input name="description" placeholder="Description" value={form.description} onChange={onCreateInputChange} />
            <select name="projectId" value={form.projectId} onChange={onCreateInputChange}>
              <option value="">No Project</option>
              {projects.map((project) => (
                <option key={project._id} value={project._id}>
                  {project.name}
                </option>
              ))}
            </select>
            <select name="assignedTo" value={form.assignedTo} onChange={onCreateInputChange} disabled={!canAssignTask}>
              <option value="">Unassigned</option>
              {users.map((user) => (
                <option key={user._id} value={user._id}>
                  {userLabel(user)}
                </option>
              ))}
            </select>
            <select name="status" value={form.status} onChange={onCreateInputChange}>
              <option value="todo">Todo</option>
              <option value="in_progress">In Progress</option>
              <option value="blocked">Blocked</option>
              <option value="done">Done</option>
            </select>
            <select name="priority" value={form.priority} onChange={onCreateInputChange}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <input name="deadline" type="date" value={form.deadline} onChange={onCreateInputChange} />
            <input name="tags" placeholder="Tags (comma separated)" value={form.tags} onChange={onCreateInputChange} />
            <button type="submit">Create Task</button>
          </form>
          {formMessage ? <p className={formMessage.includes("success") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}

      {rowMessage ? <p className={rowMessage.includes("success") ? "successText" : "error"}>{rowMessage}</p> : null}

      <TableView title="Tasks" columns={columns} rows={tasks} loading={loading} error={error} />
    </div>
  );
};
