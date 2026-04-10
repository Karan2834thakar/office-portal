import { useEffect, useMemo, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const initialForm = {
  type: "casual",
  fromDate: "",
  toDate: "",
  reason: ""
};

export const LeavesPage = () => {
  const { can } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [rowMessage, setRowMessage] = useState("");
  const [form, setForm] = useState(initialForm);
  const [draftStatus, setDraftStatus] = useState({});

  const canCreate = can("leaves:create");
  const canUpdate = can("leaves:update");
  const canApprove = can("leaves:approve");

  const loadLeaves = async () => {
    const response = await api.get("/leaves");
    const items = response.data.data?.items ?? [];
    setLeaves(items);
    setDraftStatus((prev) => {
      const next = {};
      items.forEach((item) => {
        next[item._id] = prev[item._id] ?? item.status;
      });
      return next;
    });
  };

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");
      await loadLeaves();
    } catch (err) {
      setError(err.response?.data?.message ?? "Unable to load leaves.");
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
      await api.post("/leaves", {
        type: form.type,
        fromDate: new Date(form.fromDate).toISOString(),
        toDate: new Date(form.toDate).toISOString(),
        reason: form.reason.trim()
      });
      setForm(initialForm);
      setFormMessage("Leave request submitted.");
      await loadLeaves();
    } catch (err) {
      setFormMessage(err.response?.data?.message ?? "Unable to submit leave request.");
    }
  };

  const onSaveStatus = async (leaveId) => {
    setRowMessage("");
    try {
      await api.patch(`/leaves/${leaveId}`, { status: draftStatus[leaveId] });
      setRowMessage("Leave status updated.");
      await loadLeaves();
    } catch (err) {
      setRowMessage(err.response?.data?.message ?? "Unable to update leave.");
    }
  };

  const columns = useMemo(() => {
    const base = [
      { key: "type", label: "Type" },
      { key: "fromDate", label: "From", render: (row) => new Date(row.fromDate).toLocaleDateString() },
      { key: "toDate", label: "To", render: (row) => new Date(row.toDate).toLocaleDateString() },
      { key: "reason", label: "Reason" },
      { key: "status", label: "Status", render: (row) => row.status }
    ];
    if (canUpdate && canApprove) {
      base.push({
        key: "actions",
        label: "Actions",
        render: (row) => (
          <div className="rowAction">
            <select value={draftStatus[row._id] ?? row.status} onChange={(event) => setDraftStatus((prev) => ({ ...prev, [row._id]: event.target.value }))}>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <button type="button" onClick={() => onSaveStatus(row._id)}>
              Save
            </button>
          </div>
        )
      });
    }
    return base;
  }, [canApprove, canUpdate, draftStatus]);

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Request Leave</h2>
            <p>Submit and track leave approvals</p>
          </div>
          <form className="leavesForm" onSubmit={onCreate}>
            <select name="type" value={form.type} onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}>
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="earned">Earned</option>
              <option value="unpaid">Unpaid</option>
            </select>
            <input type="date" value={form.fromDate} onChange={(event) => setForm((prev) => ({ ...prev, fromDate: event.target.value }))} />
            <input type="date" value={form.toDate} onChange={(event) => setForm((prev) => ({ ...prev, toDate: event.target.value }))} />
            <input value={form.reason} placeholder="Reason" onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))} />
            <button type="submit">Submit Leave</button>
          </form>
          {formMessage ? <p className={formMessage.includes("submitted") ? "successText" : "error"}>{formMessage}</p> : null}
        </section>
      ) : null}
      {rowMessage ? <p className={rowMessage.includes("updated") ? "successText" : "error"}>{rowMessage}</p> : null}
      <TableView title="Leaves" columns={columns} rows={leaves} loading={loading} error={error} />
    </div>
  );
};
