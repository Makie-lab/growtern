/** Table for researcher pages: rows from a view, optional column labels. Booleans show as yes/no. */
export default function DataTable({
  rows,
  columns,
  empty = "No rows yet.",
  dense = false,
}: {
  rows: Record<string, unknown>[];
  columns?: Record<string, string>;
  empty?: string;
  dense?: boolean;
}) {
  if (!rows.length) return <p className="text-sm opacity-50">{empty}</p>;
  const cols = columns ?? Object.fromEntries(Object.keys(rows[0]).map((k) => [k, k]));
  return (
    <div className="glass-card p-0 overflow-x-auto">
      <table className={`w-full ${dense ? "text-[11px]" : "text-xs"}`}>
        <thead>
          <tr className="text-left opacity-55 border-b border-[var(--hairline)]">
            {Object.values(cols).map((label) => <th key={label} className="py-2 px-3 font-medium whitespace-nowrap">{label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-[var(--hairline)] last:border-0 align-top">
              {Object.keys(cols).map((k) => <td key={k} className="py-2 px-3">{show(row[k])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function show(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (v instanceof Date) return v.toISOString().replace("T", " ").slice(0, v.getUTCHours() || v.getUTCMinutes() ? 16 : 10);
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Math.round(v * 10000) / 10000);
  return String(v);
}

export function Flash({ ok, error }: { ok?: string; error?: string }) {
  if (!ok && !error) return null;
  return (
    <p role="status" className={`glass-card p-4 text-sm ${error ? "text-red-500" : "text-emerald-600"}`}>{error ?? ok}</p>
  );
}

export const inputClass = "w-full text-sm px-3 py-2 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";
