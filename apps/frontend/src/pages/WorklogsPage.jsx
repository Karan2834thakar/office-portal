import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  taskId: "",
  date: "",
  hours: 8,
  update: ""
};

const labelUser = (user) => `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "Unknown";

const defaultDraft = (worklog) => ({
  date: worklog.date ? new Date(worklog.date).toISOString().slice(0, 10) : "",
  hours: worklog.hours ?? 0,
  update: worklog.update ?? "",
  status: worklog.status ?? "submitted",
  managerReview: worklog.managerReview ?? ""
});

export const WorklogsPage = () => {
  const { can } = useAuth();
  const [worklogs, setWorklogs] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [drafts, setDrafts] = useState({});

  const canCreate = can("worklogs:create");
  const canApprove = can("worklogs:approve");
  const canReadTasks = can("tasks:read");

  const loadWorklogs = async () => {
    const response = await api.get("/worklogs");
    const items = response.data.data?.items ?? [];
    setWorklogs(items);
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
      const requests = [loadWorklogs()];
      if (canReadTasks) {
        requests.push(
          api.get("/tasks").then((response) => {
            setTasks(response.data.data?.items ?? []);
          })
        );
      }
      await Promise.all(requests);
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load worklogs.");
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
    setForm((prev) => ({ ...prev, [name]: name === "hours" ? Number(value) : value }));
  };

  const onDraftChange = (worklogId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [worklogId]: {
        ...(prev[worklogId] ?? {}),
        [field]: field === "hours" ? Number(value) : value
      }
    }));
  };

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    if (!form.date || !form.update.trim()) {
      setFormMessage("Date and update text are required.");
      return;
    }
    try {
      await api.post("/worklogs", {
        taskId: form.taskId || null,
        date: new Date(form.date).toISOString(),
        hours: Number(form.hours),
        update: form.update.trim()
      });
      setForm(initialForm);
      setFormMessage("Worklog submitted successfully.");
      await loadWorklogs();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to submit worklog.");
    }
  };

  const onSelfSave = async (worklog) => {
    const draft = drafts[worklog._id] ?? defaultDraft(worklog);
    setRowMessage("");
    try {
      const payload = {
        hours: Number(draft.hours),
        update: draft.update
      };
      if (draft.date) payload.date = new Date(draft.date).toISOString();
      await api.patch(`/worklogs/${worklog._id}/self`, payload);
      setRowMessage("Worklog updated successfully.");
      await loadWorklogs();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update worklog.");
    }
  };

  const onApproveSave = async (worklog) => {
    const draft = drafts[worklog._id] ?? defaultDraft(worklog);
    setRowMessage("");
    try {
      await api.patch(`/worklogs/${worklog._id}`, {
        status: draft.status,
        managerReview: draft.managerReview
      });
      setRowMessage("Worklog review saved.");
      await loadWorklogs();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to save review.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "user", label: "Employee", render: (row) => labelUser(row.userId ?? {}) },
      { key: "task", label: "Task", render: (row) => row.taskId?.title ?? "-" },
      { key: "date", label: "Date", render: (row) => new Date(row.date).toLocaleDateString() },
      { key: "hours", label: "Hours" },
      { key: "update", label: "Update" },
      { key: "status", label: "Status", render: (row) => row.status ?? "submitted" }
    ];

    if (canCreate || canApprove) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {row.status !== "reviewed" && canCreate ? (
              <button type="button" onClick={() => onSelfSave(row)}>
                Update
              </button>
            ) : null}
            {canApprove ? (
              <>
                <select value={drafts[row._id]?.status ?? row.status} onChange={(event) => onDraftChange(row._id, "status", event.target.value)}>
                  <option value="submitted">Submitted</option>
                  <option value="reviewed">Reviewed</option>
                </select>
                <input
                  value={drafts[row._id]?.managerReview ?? ""}
                  placeholder="Manager review"
                  onChange={(event) => onDraftChange(row._id, "managerReview", event.target.value)}
                />
                <button type="button" onClick={() => onApproveSave(row)}>
                  Save Review
                </button>
              </>
            ) : null}
          </div>
        )
      });
    }

    return base;
  }, [canApprove, canCreate, drafts]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Submit Worklog</h2>
            <p>Daily progress tracking</p>
          </div>
          <form className="worklogsForm" onSubmit={onCreate}>
            <select name="taskId" value={form.taskId} onChange={onFormChange}>
              <option value="">No Task</option>
              {tasks.map((task) => (
                <option key={task._id} value={task._id}>
                  {task.title}
                </option>
              ))}
            </select>
            <input type="date" name="date" value={form.date} onChange={onFormChange} />
            <input type="number" name="hours" min="0" max="24" step="0.25" value={form.hours} onChange={onFormChange} />
            <input name="update" placeholder="What did you complete today?" value={form.update} onChange={onFormChange} />
            <button type="submit">Submit Worklog</button>
          </form>
          {formMessage ? <p className={formMessage.includes("success") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}

      {rowMessage ? <p className={rowMessage.includes("success") ? "successText" : "error"}>{rowMessage}</p> : null}

      <TableView title="Daily Work Logs" columns={columns} rows={worklogs} loading={loading} error={error} />
    </div>
  );
};
