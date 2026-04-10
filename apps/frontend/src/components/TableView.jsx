export const TableView = ({ title, columns, rows, loading, error }) => {
  if (loading) return <div className="panel">Loading {title}...</div>;
  if (error) return <div className="panel error">{error}</div>;
  return (
    <div className="panel reveal">
      <div className="tableHeader">
        <h2>{title}</h2>
        <p>{rows.length} records</p>
      </div>
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>{column.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row._id ?? index}>
                {columns.map((column) => (
                  <td key={`${column.key}-${index}`}>{column.render ? column.render(row) : row[column.key] ?? "-"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
