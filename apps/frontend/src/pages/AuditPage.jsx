import { ModuleTablePage } from "./ModuleTablePage";

const columns = [
  { key: "action", label: "Action" },
  { key: "resource", label: "Resource" },
  { key: "resourceId", label: "Resource ID" },
  { key: "createdAt", label: "When", render: (row) => new Date(row.createdAt).toLocaleString() }
];

export const AuditPage = () => <ModuleTablePage endpoint="/audit" title="Audit Logs" columns={columns} />;
