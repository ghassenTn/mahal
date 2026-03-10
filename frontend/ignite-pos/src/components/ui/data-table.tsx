import { useState, useMemo, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
} from "lucide-react";

// ── Column definition ────────────────────────────────────────

export interface ColumnDef<T> {
  /** Unique key for the column */
  key: string;
  /** Column header label */
  header: string | ReactNode;
  /** Render the cell content */
  render: (row: T, index: number) => ReactNode;
  /** Text alignment — defaults to "left" */
  align?: "left" | "center" | "right";
  /** Extra className applied to both th and td */
  className?: string;
  /** Whether the header uses uppercase tracking style — defaults to true */
  headerUppercase?: boolean;
}

// ── Props ────────────────────────────────────────────────────

export interface DataTableProps<T> {
  /** Column definitions */
  columns: ColumnDef<T>[];
  /** Data array */
  data: T[];
  /** Unique key extractor for each row */
  rowKey: (row: T, index: number) => string | number;
  /** Is data still loading? */
  isLoading?: boolean;
  /** Empty state content */
  emptyState?: ReactNode;
  /** Rows per page. Set 0 or omit to disable pagination. Default = 10 */
  pageSize?: number;
  /** Extra className on the row `<tr>` */
  rowClassName?: (row: T, index: number) => string;
  /** Optional click handler for a row */
  onRowClick?: (row: T) => void;
  /** Whether to animate rows with slide-up. Default true */
  animate?: boolean;
  /** Page-sizes the user can choose from. Default [10, 20, 50] */
  pageSizeOptions?: number[];
  /** Extra content rendered inside the thead row (e.g. for checkbox column) */
  headerPrefix?: ReactNode;
}

// ── Pagination helpers ───────────────────────────────────────

function getPageRange(current: number, total: number): (number | "…")[] {
  const pages: (number | "…")[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) pages.push(i);
    return pages;
  }

  pages.push(1);

  if (current > 3) pages.push("…");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) pages.push(i);

  if (current < total - 2) pages.push("…");

  pages.push(total);

  return pages;
}

// ── Component ────────────────────────────────────────────────

export function DataTable<T>({
  columns,
  data,
  rowKey,
  isLoading = false,
  emptyState,
  pageSize: initialPageSize = 10,
  rowClassName,
  onRowClick,
  animate = true,
  pageSizeOptions = [10, 20, 50],
  headerPrefix,
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);

  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(data.length / pageSize)) : 1;
  const hasPagination = pageSize > 0 && data.length > pageSize;

  // Clamp current page when data length changes
  const safePage = Math.min(currentPage, totalPages);
  if (safePage !== currentPage) setCurrentPage(safePage);

  const pagedData = useMemo(() => {
    if (pageSize <= 0) return data;
    const start = (safePage - 1) * pageSize;
    return data.slice(start, start + pageSize);
  }, [data, safePage, pageSize]);

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  // ── Loading ────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  // ── Empty ──────────────────────────────────────────────────
  if (data.length === 0) {
    return <>{emptyState ?? null}</>;
  }

  const alignCls = { left: "text-left", center: "text-center", right: "text-right" } as const;

  return (
    <div className="space-y-3">
      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              {headerPrefix}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`pb-3 text-xs font-medium text-muted-foreground uppercase tracking-wider ${
                    alignCls[col.align ?? "left"]
                  } ${col.className ?? ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pagedData.map((row, i) => {
              const globalIdx = pageSize > 0 ? (safePage - 1) * pageSize + i : i;
              return (
                <tr
                  key={rowKey(row, globalIdx)}
                  className={`border-b border-border/50 hover:bg-accent/20 transition-colors ${
                    onRowClick ? "cursor-pointer" : ""
                  } ${rowClassName?.(row, globalIdx) ?? ""}`}
                  style={
                    animate
                      ? { animation: `slide-up 0.3s ease-out ${i * 0.02}s both` }
                      : undefined
                  }
                  onClick={() => onRowClick?.(row)}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3 pr-4 ${alignCls[col.align ?? "left"]} ${col.className ?? ""}`}
                    >
                      {col.render(row, globalIdx)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {hasPagination && (
        <div className="flex items-center justify-between pt-1">
          {/* Left: page-size selector + info */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Afficher</span>
              <select
                value={pageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                className="bg-accent/50 border border-border rounded-lg px-2 py-1 text-xs text-foreground outline-none cursor-pointer"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <span>par page</span>
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
              {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, data.length)} sur{" "}
              {data.length}
            </div>
          </div>

          {/* Right: page buttons */}
          <div className="flex items-center gap-1">
            {/* First */}
            <button
              onClick={() => setCurrentPage(1)}
              disabled={safePage <= 1}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Première page"
            >
              <ChevronsLeft size={14} />
            </button>

            {/* Prev */}
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Page précédente"
            >
              <ChevronLeft size={14} />
            </button>

            {/* Page numbers */}
            {getPageRange(safePage, totalPages).map((p, idx) =>
              p === "…" ? (
                <span
                  key={`ellipsis-${idx}`}
                  className="w-7 h-7 flex items-center justify-center text-muted-foreground text-xs"
                >
                  …
                </span>
              ) : (
                <button
                  key={p}
                  onClick={() => setCurrentPage(p)}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-medium transition-colors ${
                    p === safePage
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  }`}
                >
                  {p}
                </button>
              ),
            )}

            {/* Next */}
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Page suivante"
            >
              <ChevronRight size={14} />
            </button>

            {/* Last */}
            <button
              onClick={() => setCurrentPage(totalPages)}
              disabled={safePage >= totalPages}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Dernière page"
            >
              <ChevronsRight size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
