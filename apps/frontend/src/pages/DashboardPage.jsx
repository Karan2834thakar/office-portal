import { useEffect, useMemo, useState } from "react";
import { api } from "../services/api";

const sumCount = (items) => items.reduce((total, item) => total + (item.count ?? 0), 0);

export const DashboardPage = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/reports/dashboard")
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.response?.data?.message ?? "Unable to load dashboard"));
  }, []);

  const stats = useMemo(() => {
    const tasks = data?.tasksByStatus ?? [];
    const projects = data?.projectsByStatus ?? [];
    return {
      taskTotal: sumCount(tasks),
      taskDone: tasks.find((item) => item._id === "done")?.count ?? 0,
      projectActive: projects.find((item) => item._id === "active")?.count ?? 0,
      attendanceRecords: data?.attendanceRecords ?? 0
    };
  }, [data]);

  if (error) return <div className="panel error">{error}</div>;

  return (
    <div className="dashboard">
      <section className="hero panel reveal">
        <p className="eyebrow">Live Operations Pulse</p>
        <h2>Office Command Center</h2>
        <p>All numbers below are loaded in real time from the backend reports API.</p>
      </section>

      <section className="statGrid">
        <article className="statCard reveal delay1">
          <p>Total Tasks</p>
          <h3>{stats.taskTotal}</h3>
        </article>
        <article className="statCard reveal delay2">
          <p>Tasks Completed</p>
          <h3>{stats.taskDone}</h3>
        </article>
        <article className="statCard reveal delay3">
          <p>Active Projects</p>
          <h3>{stats.projectActive}</h3>
        </article>
        <article className="statCard reveal delay4">
          <p>Attendance Records</p>
          <h3>{stats.attendanceRecords}</h3>
        </article>
      </section>

      <section className="panel reveal">
        <h2>Task Status Split</h2>
        <div className="bars">
          {(data?.tasksByStatus ?? []).map((item) => {
            const percent = stats.taskTotal ? Math.round((item.count / stats.taskTotal) * 100) : 0;
            return (
              <div key={item._id} className="barRow">
                <span>{item._id}</span>
                <div className="track">
                  <div className="fill" style={{ width: `${percent}%` }} />
                </div>
                <strong>{item.count}</strong>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
