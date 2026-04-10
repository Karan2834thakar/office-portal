import { useEffect, useState } from "react";
import { TableView } from "../components/TableView";
import { api } from "../services/api";
import { useAuth } from "../context/AuthContext";

const columns = [
  { key: "date", label: "Date", render: (row) => new Date(row.date).toLocaleDateString() },
  { key: "loginTime", label: "Login", render: (row) => (row.loginTime ? new Date(row.loginTime).toLocaleTimeString() : "-") },
  { key: "logoutTime", label: "Logout", render: (row) => (row.logoutTime ? new Date(row.logoutTime).toLocaleTimeString() : "-") },
  { key: "totalHours", label: "Total Hours" },
  { key: "status", label: "Status" }
];

export const AttendancePage = () => {
  const { can } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canCreate = can("attendance:create");

  const loadAttendance = async () => {
    const response = await api.get("/attendance");
    setRows(response.data.data?.items ?? []);
  };

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        setError("");
        await loadAttendance();
      } catch (err) {
        setError(err.response?.data?.message ?? "Unable to load attendance.");
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  const onPunch = async (mode) => {
    setMessage("");
    try {
      await api.post(`/attendance/${mode}`);
      setMessage(`${mode === "punch-in" ? "Punch-in" : "Punch-out"} recorded.`);
      await loadAttendance();
    } catch (err) {
      setMessage(err.response?.data?.message ?? "Unable to update attendance.");
    }
  };

  return (
    <div className="grid">
      {canCreate ? (
        <section className="panel reveal">
          <div className="tableHeader">
            <h2>Attendance Actions</h2>
            <p>Track your day in real time</p>
          </div>
          <div className="rowAction">
            <button type="button" onClick={() => onPunch("punch-in")}>
              Punch In
            </button>
            <button type="button" onClick={() => onPunch("punch-out")}>
              Punch Out
            </button>
          </div>
          {message ? <p className={message.includes("recorded") ? "successText" : "error"}>{message}</p> : null}
        </section>
      ) : null}
      <TableView title="Attendance" columns={columns} rows={rows} loading={loading} error={error} />
    </div>
  );
};
