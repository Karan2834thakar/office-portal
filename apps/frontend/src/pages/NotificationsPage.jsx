import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  title: "",
  body: "",
  type: "general",
  link: ""
};

export const NotificationsPage = () => {
  const { can } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);

  const canCreate = can("notifications:create");
  const canRead = can("notifications:read");

  const loadNotifications = async () => {
    const response = await api.get("/notifications");
    setNotifications(response.data.data?.items ?? []);
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      await loadNotifications();
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load notifications.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!canRead) return;
    loadData();
  }, [canRead]);

  const onCreate = async (event) => {
    event.preventDefault();
    setFormMessage("");
    try {
      await api.post("/notifications", {
        title: form.title.trim(),
        body: form.body.trim(),
        type: form.type.trim() || "general",
        link: form.link.trim()
      });
      setForm(initialForm);
      setFormMessage("Notification created.");
      await loadNotifications();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to create notification.");
    }
  };

  const onMarkRead = async (notificationId, currentRead) => {
    setRowMessage("");
    try {
      await api.patch(`/notifications/${notificationId}`, { isRead: !currentRead });
      setRowMessage("Notification updated.");
      await loadNotifications();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update notification.");
    }
  };

  const columns = useMemo(
    () => [
      { key: "title", label: "Title" },
      { key: "body", label: "Message" },
      { key: "type", label: "Type" },
      { key: "isRead", label: "Read", render: (row) => (row.isRead ? "Yes" : "No") },
      {
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            <button type="button" onClick={() => onMarkRead(row._id, row.isRead)}>
              {row.isRead ? "Mark Unread" : "Mark Read"}
            </button>
          </div>
        )
      }
    ],
    []
  );

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Create Notification</h2>
            <p>Broadcast updates to users</p>
          </div>
          <form className="notificationsForm" onSubmit={onCreate}>
            <input value={form.title} placeholder="Title *" onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))} />
            <input value={form.body} placeholder="Message *" onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))} />
            <input value={form.type} placeholder="Type" onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))} />
            <input value={form.link} placeholder="Link (optional)" onChange={(event) => setForm((prev) => ({ ...prev, link: event.target.value }))} />
            <button type="submit">Create Notification</button>
          </form>
          {formMessage ? <p className={formMessage.includes("created") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}
      {rowMessage ? <p className={rowMessage.includes("updated") ? "successText" : "error"}>{rowMessage}</p> : null}
      <TableView title="Notifications" columns={columns} rows={notifications} loading={loading} error={error} />
    </div>
  );
};
