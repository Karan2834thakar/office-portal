import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  title: "",
  description: "",
  type: "general",
  startsAt: "",
  endsAt: ""
};

export const CalendarPage = () => {
  const { can } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [draftType, setDraftType] = useState({});

  const canCreate = can("calendar:create");
  const canUpdate = can("calendar:update");
  const canDelete = can("calendar:delete");

  const loadEvents = async () => {
    const response = await api.get("/calendar");
    const items = response.data.data?.items ?? [];
    setEvents(items);
    setDraftType((prev) => {
      const next = {};
      items.forEach((item) => {
        next[item._id] = prev[item._id] ?? item.type;
      });
      return next;
    });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      await loadEvents();
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load calendar.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    try {
      await api.post("/calendar", {
        title: form.title.trim(),
        description: form.description.trim(),
        type: form.type,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null
      });
      setForm(initialForm);
      setFormMessage("Calendar event created.");
      await loadEvents();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create calendar event.");
    }
  };

  const onSave = async (eventId) => {
    setRowMessage("");
    try {
      await api.patch(`/calendar/${eventId}`, { type: draftType[eventId] });
      setRowMessage("Calendar event updated.");
      await loadEvents();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update event.");
    }
  };

  const onDelete = async (eventId) => {
    setRowMessage("");
    try {
      await api.delete(`/calendar/${eventId}`);
      setRowMessage("Calendar event deleted.");
      await loadEvents();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to delete event.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "title", label: "Event" },
      { key: "type", label: "Type", render: (row) => (canUpdate ? <select value={draftType[row._id] ?? row.type} onChange={(event) => setDraftType((prev) => ({ ...prev, [row._id]: event.target.value }))}><option value="task_deadline">Task Deadline</option><option value="meeting">Meeting</option><option value="leave">Leave</option><option value="general">General</option></select> : row.type) },
      { key: "startsAt", label: "Start", render: (row) => new Date(row.startsAt).toLocaleString() },
      { key: "endsAt", label: "End", render: (row) => (row.endsAt ? new Date(row.endsAt).toLocaleString() : "-") }
    ];
    if (canUpdate || canDelete) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            {canUpdate ? (
              <button type="button" onClick={() => onSave(row._id)}>
                Save
              </button>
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
  }, [canDelete, canUpdate, draftType]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Event</h2>
            <p>Shared planning and schedules</p>
          </div>
          <form className="calendarForm" onSubmit={onCreate}>
            <input value={form.title} placeholder="Event title *" onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} />
            <input value={form.description} placeholder="Description" onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} />
            <select value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}>
              <option value="task_deadline">Task Deadline</option>
              <option value="meeting">Meeting</option>
              <option value="leave">Leave</option>
              <option value="general">General</option>
            </select>
            <input type="datetime-local" value={form.startsAt} onChange={(event) => setForm((prev) => ({ ...prev, startsAt: event.target.value }))} />
            <input type="datetime-local" value={form.endsAt} onChange={(event) => setForm((prev) => ({ ...prev, endsAt: event.target.value }))} />
            <button type="submit">Create Event</button>
          </form>
          {formMessage ? <p className={formMessage.includes("created") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}
      {rowMessage ? <p className={rowMessage.includes("updated") || rowMessage.includes("deleted") ? "successText" : "error"}>{rowMessage}</p> : null}
      <TableView title="Calendar" columns={columns} rows={events} loading={loading} error={error} />
    </div>
  );
};
