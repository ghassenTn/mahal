import { useState } from "react";
import {
  Search, ClipboardList, Filter,
  Eye, Pencil, Trash2, Plus, CheckCircle,
} from "lucide-react";
import {
  usePurchaseOrders,
  useSuppliers,
  useDeletePurchaseOrder,
  useSendPurchaseOrder,
  type PurchaseOrderListOut,
} from "@/hooks/use-achat";
import { ConfirmDialog, EmptyState } from "@/components/catalog/CategoriesTab";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:              { label: "Brouillon",          bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  sent:               { label: "Envoyé",             bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  partially_received: { label: "Partiel. reçu",      bg: "hsl(var(--warning) / 0.1)", fg: "hsl(var(--warning))" },
  fully_received:     { label: "Entièrement reçu",   bg: "hsl(var(--purple) / 0.1)",  fg: "hsl(var(--purple))" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Tous" },
  { value: "draft", label: "Brouillon" },
  { value: "sent", label: "Envoyé" },
  { value: "partially_received", label: "Partiel. reçu" },
  { value: "fully_received", label: "Entièrement reçu" },
];

export function PurchaseOrdersTab({
  onSelectOrder,
  onCreateOrder,
  onEditOrder,
}: {
  onSelectOrder?: (o: PurchaseOrderListOut) => void;
  onCreateOrder?: () => void;
  onEditOrder?: (o: PurchaseOrderListOut) => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState<number | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<PurchaseOrderListOut | null>(null);
  const [error, setError] = useState("");

  const { data: suppliers = [] } = useSuppliers();
  const { data: orders = [], isLoading } = usePurchaseOrders({
    status: statusFilter || undefined,
    supplier_id: supplierFilter,
    search: search || undefined,
  });
  const deleteMut = useDeletePurchaseOrder();
  const sendMut = useSendPurchaseOrder();

  const totalCost = orders.reduce((s, o) => s + Number(o.total_cost), 0);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Bon de commande supprimé");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const handleSend = async (o: PurchaseOrderListOut) => {
    try {
      await sendMut.mutateAsync(o.id);
      toast.success(`${o.reference} envoyé`);
    } catch (err) {
      toast.error((err as ApiError).detail ?? "Erreur d'envoi");
    }
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
    });

  const columns: ColumnDef<PurchaseOrderListOut>[] = [
    {
      key: "reference",
      header: "Référence",
      render: (o) => (
        <span className="font-mono text-xs px-2 py-1 rounded-md bg-muted/50 text-foreground font-semibold">
          {o.reference}
        </span>
      ),
    },
    {
      key: "supplier",
      header: "Fournisseur",
      render: (o) => <span className="text-foreground">{o.supplier_name ?? "—"}</span>,
    },
    {
      key: "status",
      header: "Statut",
      render: (o) => {
        const st = STATUS_MAP[o.status] ?? STATUS_MAP.draft;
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
      key: "total",
      header: "Montant",
      align: "right",
      render: (o) => (
        <span className="font-semibold tabular-nums text-foreground">
          {Number(o.total_cost).toFixed(2)} DT
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (o) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatDate(o.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (o) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onSelectOrder?.(o); }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="Voir"
          >
            <Eye size={13} />
          </button>
          {o.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); handleSend(o); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-success hover:bg-success/10 transition-colors"
              title="Envoyer"
            >
              <CheckCircle size={13} />
            </button>
          )}
          {o.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); onEditOrder?.(o); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-info hover:bg-info/10 transition-colors"
              title="Modifier"
            >
              <Pencil size={13} />
            </button>
          )}
          {o.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); setDeleteTarget(o); }}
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
            placeholder="Rechercher par référence ou fournisseur..."
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        {/* Status filter pills */}
        <div className="flex items-center gap-1 flex-wrap">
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

        {/* Supplier filter */}
        <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-muted/50 border border-border">
          <Filter size={14} className="text-muted-foreground" />
          <select
            value={supplierFilter ?? ""}
            onChange={(e) => setSupplierFilter(e.target.value ? Number(e.target.value) : undefined)}
            className="bg-transparent text-sm text-foreground outline-none cursor-pointer"
          >
            <option value="">Tous les fournisseurs</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => onCreateOrder?.()}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0"
        >
          <Plus size={15} />
          <span>Nouveau bon de commande</span>
        </button>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ClipboardList size={13} />
          <span>{orders.length} bon{orders.length !== 1 ? "s" : ""} de commande</span>
        </div>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          Total:
          <span className="font-semibold text-foreground">{totalCost.toFixed(2)} DT</span>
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
      <DataTable<PurchaseOrderListOut>
        columns={columns}
        data={orders}
        rowKey={(o) => o.id}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={<ClipboardList size={24} />}
            label="Aucun bon de commande"
            sublabel="Créez votre premier bon de commande"
          />
        }
        pageSize={10}
        onRowClick={(o) => onSelectOrder?.(o)}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer le bon de commande"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
