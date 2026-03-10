import { useState } from "react";
import {
  Search, PackageCheck, Eye, Trash2, Plus, CheckCircle,
} from "lucide-react";
import {
  useGoodsReceipts,
  useDeleteGoodsReceipt,
  useValidateGoodsReceipt,
  type GoodsReceiptListOut,
} from "@/hooks/use-achat";
import { ConfirmDialog, EmptyState } from "@/components/catalog/CategoriesTab";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:     { label: "Brouillon", bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  validated: { label: "Validé",    bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "draft", label: "Brouillon" },
  { value: "validated", label: "Validé" },
];

export function GoodsReceiptsTab({
  onSelectReceipt,
  onCreateReceipt,
}: {
  onSelectReceipt?: (r: GoodsReceiptListOut) => void;
  onCreateReceipt?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<GoodsReceiptListOut | null>(null);
  const [error, setError] = useState("");

  const { data: receipts = [], isLoading } = useGoodsReceipts({
    status: statusFilter || undefined,
    search: search || undefined,
  });
  const deleteMut = useDeleteGoodsReceipt();
  const validateMut = useValidateGoodsReceipt();

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Bon de réception supprimé");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const handleValidate = async (r: GoodsReceiptListOut) => {
    try {
      await validateMut.mutateAsync(r.id);
      toast.success(`${r.reference} validé — stock mis à jour`);
    } catch (err) {
      toast.error((err as ApiError).detail ?? "Erreur de validation");
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
    });

  const columns: ColumnDef<GoodsReceiptListOut>[] = [
    {
      key: "reference",
      header: "Référence",
      render: (r) => (
        <span className="font-mono text-xs px-2 py-1 rounded-md bg-muted/50 text-foreground font-semibold">
          {r.reference}
        </span>
      ),
    },
    {
      key: "order",
      header: "Bon de commande",
      render: (r) => (
        <span className="text-xs text-muted-foreground font-mono">
          {r.purchase_order_ref ?? "—"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Statut",
      render: (r) => {
        const st = STATUS_MAP[r.status] ?? STATUS_MAP.draft;
        return (
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide"
            style={{ background: st.bg, color: st.fg }}
          >
            {st.label}
          </span>
        );
      },
    },
    {
      key: "date",
      header: "Date",
      render: (r) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatDate(r.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onSelectReceipt?.(r); }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="Voir"
          >
            <Eye size={13} />
          </button>
          {r.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); handleValidate(r); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-success hover:bg-success/10 transition-colors"
              title="Valider (entrée stock)"
            >
              <CheckCircle size={13} />
            </button>
          )}
          {r.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); setDeleteTarget(r); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
              title="Supprimer"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      {/* Toolbar */}
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-[200px] px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Search size={14} className="text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par référence..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        {/* Status filter pills */}
        <div className="flex items-center gap-1">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setStatusFilter(opt.value)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                statusFilter === opt.value
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => onCreateReceipt?.()}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0"
        >
          <Plus size={15} />
          <span>Nouveau bon de réception</span>
        </button>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <PackageCheck size={13} />
          <span>{receipts.length} bon{receipts.length !== 1 ? "s" : ""} de réception</span>
        </div>
      </div>

      {/* Error toast */}
      {error && (
        <div
          className="px-4 py-2.5 rounded-md text-xs mb-4"
          style={{
            background: "hsl(var(--destructive) / 0.1)",
            border: "1px solid hsl(var(--destructive) / 0.3)",
            color: "hsl(var(--destructive))",
          }}
        >
          {error}
        </div>
      )}

      {/* Table */}
      <DataTable<GoodsReceiptListOut>
        columns={columns}
        data={receipts}
        rowKey={(r) => r.id}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={<PackageCheck size={24} />}
            label="Aucun bon de réception"
            sublabel="Créez un bon de réception depuis un bon de commande confirmé"
          />
        }
        pageSize={10}
        onRowClick={(r) => onSelectReceipt?.(r)}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer le bon de réception"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
