import { useEffect, useState } from "react";
import { api } from "../services/api";

export const ReportsPage = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/reports/dashboard")
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.response?.data?.message ?? "Unable to load reports"));
  }, []);

  if (error) return <div className="panel error">{error}</div>;

  return (
    <div className="grid">
      <div className="panel reveal">
        <h2>Task Status Distribution</h2>
        <div className="bars">
          {(data?.tasksByStatus ?? []).map((row) => (
            <div key={row._id} className="barRow">
              <span>{row._id}</span>
              <div className="track">
                <div className="fill" style={{ width: `${Math.min(row.count * 12, 100)}%` }} />
              </div>
              <strong>{row.count}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="panel reveal delay1">
        <h2>Projects Status Distribution</h2>
        <div className="bars">
          {(data?.projectsByStatus ?? []).map((row) => (
            <div key={row._id} className="barRow">
              <span>{row._id}</span>
              <div className="track">
                <div className="fill alt" style={{ width: `${Math.min(row.count * 15, 100)}%` }} />
              </div>
              <strong>{row.count}</strong>
            </div>
          ))}
        </div>
      </div>
      <div className="panel reveal delay2">
        <h2>Total Attendance Records</h2>
        <p className="bigNumber">{data?.attendanceRecords ?? 0}</p>
      </div>
    </div>
  );
};
