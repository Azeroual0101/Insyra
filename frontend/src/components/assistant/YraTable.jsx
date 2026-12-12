// Structured dashboard response table. Cells are plain text, never HTML.
export default function YraTable({ table }) {
  const { columns, rows, title } = table;
  return (
    <section className="yra-table-card" aria-label={title || "Tableau de réponse"}>
      {title && <h3>{title}</h3>}
      <div className="yra-table-scroll" tabIndex={0} role="region" aria-label={title || "Tableau défilant"}>
        <table className="yra-data-table">
          <thead><tr>{columns.map((column, i) => <th scope="col" key={i}>{column}</th>)}</tr></thead>
          <tbody>{rows.map((row, i) => (
            <tr key={i}>{row.map((cell, j) => <td key={j}>{cell == null ? "—" : String(cell)}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {rows.length === 0 && <p className="yra-table-empty">Aucune donnée à afficher.</p>}
    </section>
  );
}
