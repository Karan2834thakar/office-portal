import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  title: "",
  description: "",
  category: "other",
  priority: "medium",
  status: "open",
  assignedTo: ""
};

const labelUser = (user) => `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email || "Unknown";

const defaultDraft = (ticket) => ({
  status: ticket.status ?? "open",
  priority: ticket.priority ?? "medium",
  category: ticket.category ?? "other",
  assignedTo: ticket.assignedTo?._id ?? ""
});

export const TicketsPage = () => {
  const { can } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [drafts, setDrafts] = useState({});

  const canCreate = can("tickets:create");
  const canUpdate = can("tickets:update");
  const canAssign = can("tickets:assign");

  const loadTickets = async () => {
    const response = await api.get("/tickets");
    const items = response.data.data?.items ?? [];
    setTickets(items);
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
      const requests = [loadTickets()];
      if (canAssign) {
        requests.push(
          api.get("/tickets/meta/assignees").then((response) => {
            setAssignees(response.data.data ?? []);
          })
        );
      }
      await Promise.all(requests);
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load tickets.");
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
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onDraftChange = (ticketId, field, value) => {
    setDrafts((prev) => ({
      ...prev,
      [ticketId]: {
        ...(prev[ticketId] ?? {}),
        [field]: value
      }
    }));
  };

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    if (!form.title.trim()) {
      setFormMessage("Ticket title is required.");
      return;
    }
    try {
      await api.post("/tickets", {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        status: form.status,
        assignedTo: canAssign ? form.assignedTo || null : null
      });
      setForm(initialForm);
      setFormMessage("Ticket created successfully.");
      await loadTickets();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create ticket.");
    }
  };

  const onSave = async (ticket) => {
    const draft = drafts[ticket._id] ?? defaultDraft(ticket);
    setRowMessage("");
    try {
      await api.patch(`/tickets/${ticket._id}`, {
        status: draft.status,
        priority: draft.priority,
        category: draft.category
      });
      if (canAssign) {
        await api.patch(`/tickets/${ticket._id}/assign`, { assignedTo: draft.assignedTo || null });
      }
      setRowMessage("Ticket updated successfully.");
      await loadTickets();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update ticket.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "title", label: "Issue" },
      { key: "raisedBy", label: "Raised By", render: (row) => labelUser(row.raisedBy ?? {}) },
      { key: "assignedTo", label: "Assigned To", render: (row) => labelUser(row.assignedTo ?? {}) },
      {
        key: "category",
        label: "Category",
        render: (row) =>
          canUpdate ? (
            <select value={drafts[row._id]?.category ?? row.category} onChange={(event) => onDraftChange(row._id, "category", event.target.value)}>
              <option value="it">IT</option>
              <option value="hr">HR</option>
              <option value="admin">Admin</option>
              <option value="other">Other</option>
            </select>
          ) : (
            row.category
          )
      },
      {
        key: "priority",
        label: "Priority",
        render: (row) =>
          canUpdate ? (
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
        key: "status",
        label: "Status",
        render: (row) =>
          canUpdate ? (
            <select value={drafts[row._id]?.status ?? row.status} onChange={(event) => onDraftChange(row._id, "status", event.target.value)}>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          ) : (
            row.status
          )
      }
    ];

    if (canUpdate || canAssign) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {canAssign ? (
              <select value={drafts[row._id]?.assignedTo ?? ""} onChange={(event) => onDraftChange(row._id, "assignedTo", event.target.value)}>
                <option value="">Unassigned</option>
                {assignees.map((user) => (
                  <option key={user._id} value={user._id}>
                    {labelUser(user)}
                  </option>
                ))}
              </select>
            ) : null}
            {canUpdate ? (
              <button type="button" onClick={() => onSave(row)}>
                Save
              </button>
            ) : null}
          </div>
        )
      });
    }

    return base;
  }, [assignees, canAssign, canUpdate, drafts]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Ticket</h2>
            <p>Track internal support issues</p>
          </div>
          <form className="ticketsForm" onSubmit={onCreate}>
            <input name="title" placeholder="Issue title *" value={form.title} onChange={onFormChange} />
            <input name="description" placeholder="Description" value={form.description} onChange={onFormChange} />
            <select name="category" value={form.category} onChange={onFormChange}>
              <option value="it">IT</option>
              <option value="hr">HR</option>
              <option value="admin">Admin</option>
              <option value="other">Other</option>
            </select>
            <select name="priority" value={form.priority} onChange={onFormChange}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <select name="status" value={form.status} onChange={onFormChange}>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <select name="assignedTo" value={form.assignedTo} onChange={onFormChange} disabled={!canAssign}>
              <option value="">Unassigned</option>
              {assignees.map((user) => (
                <option key={user._id} value={user._id}>
                  {labelUser(user)}
                </option>
              ))}
            </select>
            <button type="submit">Create Ticket</button>
          </form>
          {formMessage ? <p className={formMessage.includes("success") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}

      {rowMessage ? <p className={rowMessage.includes("success") ? "successText" : "error"}>{rowMessage}</p> : null}

      <TableView title="Support Tickets" columns={columns} rows={tickets} loading={loading} error={error} />
    </div>
  );
};
