import { useState, useMemo, useEffect } from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

// ---------------------------------------------------------------------------
// Hook — client-side pagination over a filtered array
// ---------------------------------------------------------------------------
export function useTablePagination<T>(items: T[], defaultPageSize = 15) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Clamp page when items shrink (e.g. search filter narrows results)
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [totalPages, page]);

  const safePage = Math.min(page, totalPages);

  const paginatedItems = useMemo(
    () => items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [items, safePage, pageSize],
  );

  const from = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = Math.min(safePage * pageSize, totalItems);

  return {
    page: safePage,
    setPage,
    pageSize,
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1); // reset to first page on size change
    },
    totalPages,
    totalItems,
    paginatedItems,
    from,
    to,
  };
}

// ---------------------------------------------------------------------------
// Component — renders inside the table footer area
// ---------------------------------------------------------------------------
interface TablePaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  from: number;
  to: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  noun?: string; // e.g. "catégorie", "produit"
  pluralNoun?: string; // e.g. "catégories", "produits" — defaults to noun + "s"
}

export function TablePagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  from,
  to,
  onPageChange,
  onPageSizeChange,
  noun = "élément",
  pluralNoun,
}: TablePaginationProps) {
  const plural = pluralNoun ?? (noun + "s");

  // Build page numbers to show (smart window)
  const pageNumbers = useMemo(() => {
    const pages: (number | "ellipsis")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (page > 3) pages.push("ellipsis");
      const start = Math.max(2, page - 1);
      const end = Math.min(totalPages - 1, page + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (page < totalPages - 2) pages.push("ellipsis");
      pages.push(totalPages);
    }
    return pages;
  }, [page, totalPages]);

  if (totalItems === 0) return null;

  return (
    <div className="flex items-center justify-between px-4 py-2 border-t border-border bg-muted/20 gap-4 flex-wrap">
      {/* Left: count info */}
      <span className="text-xs text-muted-foreground whitespace-nowrap">
        {from}–{to} sur {totalItems} {totalItems === 1 ? noun : plural}
      </span>

      {/* Center: page numbers (only if more than 1 page) */}
      {totalPages > 1 && (
        <div className="flex items-center gap-0.5">
          {/* First */}
          <button
            onClick={() => onPageChange(1)}
            disabled={page === 1}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:pointer-events-none"
            title="Première page"
          >
            <ChevronsLeft size={14} />
          </button>
          {/* Previous */}
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:pointer-events-none"
            title="Page précédente"
          >
            <ChevronLeft size={14} />
          </button>

          {/* Pages */}
          {pageNumbers.map((p, idx) =>
            p === "ellipsis" ? (
              <span key={`e-${idx}`} className="w-7 h-7 flex items-center justify-center text-muted-foreground text-xs">
                …
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-medium transition-colors ${
                  p === page
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {p}
              </button>
            ),
          )}

          {/* Next */}
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:pointer-events-none"
            title="Page suivante"
          >
            <ChevronRight size={14} />
          </button>
          {/* Last */}
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={page === totalPages}
            className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors disabled:opacity-30 disabled:pointer-events-none"
            title="Dernière page"
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      )}

      {/* Right: page size selector */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground whitespace-nowrap">Par page</span>
        <select
          value={pageSize}
          onChange={(e) => onPageSizeChange(Number(e.target.value))}
          className="px-2 py-1 rounded-md bg-muted/50 border border-border text-xs text-foreground outline-none cursor-pointer hover:bg-muted transition-colors"
        >
          <option value={10}>10</option>
          <option value={15}>15</option>
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
      </div>
    </div>
  );
}
