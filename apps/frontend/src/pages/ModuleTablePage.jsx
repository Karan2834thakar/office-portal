import { useApiList } from "../hooks/useApiList";
import { TableView } from "../components/TableView";

export const ModuleTablePage = ({ endpoint, title, columns }) => {
  const { loading, items, error } = useApiList(endpoint);
  return <TableView title={title} columns={columns} rows={items} loading={loading} error={error} />;
};
