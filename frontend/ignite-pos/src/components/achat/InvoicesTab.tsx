import { useState } from "react";
import {
  Search, FileText, Filter, Eye, Trash2, Plus,
  CheckCircle, CreditCard,
} from "lucide-react";
import {
  usePurchaseInvoices,
  useSuppliers,
  useDeletePurchaseInvoice,
  useConfirmPurchaseInvoice,
  type PurchaseInvoiceListOut,
} from "@/hooks/use-achat";
import { ConfirmDialog, EmptyState } from "@/components/catalog/CategoriesTab";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import type { ApiError } from "@/lib/api";
import { toast } from "sonner";
import { useSettings } from "@/hooks/use-settings";

const STATUS_MAP: Record<string, { label: string; bg: string; fg: string }> = {
  draft:          { label: "Brouillon",       bg: "hsl(var(--info) / 0.1)",    fg: "hsl(var(--info))" },
  confirmed:      { label: "Confirmée",       bg: "hsl(var(--success) / 0.1)", fg: "hsl(var(--success))" },
  partially_paid: { label: "Partiel. payée",  bg: "hsl(var(--warning) / 0.1)", fg: "hsl(var(--warning))" },
  paid:           { label: "Payée",           bg: "hsl(var(--purple) / 0.1)",  fg: "hsl(var(--purple))" },
};

const STATUS_OPTIONS = [
  { value: "", label: "Toutes" },
  { value: "draft", label: "Brouillon" },
  { value: "confirmed", label: "Confirmée" },
  { value: "partially_paid", label: "Partiel. payée" },
  { value: "paid", label: "Payée" },
];

export function InvoicesTab({
  onSelectInvoice,
  onCreateInvoice,
}: {
  onSelectInvoice?: (inv: PurchaseInvoiceListOut) => void;
  onCreateInvoice?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [supplierFilter, setSupplierFilter] = useState<number | undefined>();
  const [deleteTarget, setDeleteTarget] = useState<PurchaseInvoiceListOut | null>(null);
  const [error, setError] = useState("");

  const { data: suppliers = [] } = useSuppliers();
  const { data: invoices = [], isLoading } = usePurchaseInvoices({
    status: statusFilter || undefined,
    search: search || undefined,
  });
  const deleteMut = useDeletePurchaseInvoice();
  const confirmMut = useConfirmPurchaseInvoice();
  const { data: settings } = useSettings();
  const cur = settings?.currency ?? "TND";

  const totalAmount = invoices.reduce((s, inv) => s + Number(inv.total_amount), 0);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteMut.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success("Facture supprimée");
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const handleConfirm = async (inv: PurchaseInvoiceListOut) => {
    try {
      await confirmMut.mutateAsync(inv.id);
      toast.success(`${inv.reference} confirmée`);
    } catch (err) {
      toast.error((err as ApiError).detail ?? "Erreur de confirmation");
    }
  };


  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-TN", {
      day: "2-digit", month: "short", year: "numeric",
    });

  const columns: ColumnDef<PurchaseInvoiceListOut>[] = [
    {
      key: "reference",
      header: "Référence",
      render: (inv) => (
        <span className="font-mono text-xs px-2 py-1 rounded-md bg-muted/50 text-foreground font-semibold">
          {inv.reference}
        </span>
      ),
    },
    {
      key: "supplier",
      header: "Fournisseur",
      render: (inv) => <span className="text-foreground">{inv.supplier_name ?? "—"}</span>,
    },
    {
      key: "status",
      header: "Statut",
      render: (inv) => {
        const st = STATUS_MAP[inv.status] ?? STATUS_MAP.draft;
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
      render: (inv) => {
        const hasRs = Number(inv.rs_amount) > 0;
        const displayAmount = hasRs ? Number(inv.net_a_payer) : Number(inv.total_amount);
        return (
          <div className="text-right">
            <span className="font-semibold tabular-nums text-foreground">
              {displayAmount.toFixed(3)} {cur}
            </span>
            {hasRs && (
              <div className="text-[9px] text-muted-foreground">TTC: {Number(inv.total_amount).toFixed(3)}</div>
            )}
          </div>
        );
      },
    },
    {
      key: "remaining",
      header: "Reste",
      align: "right",
      render: (inv) => {
        const rem = Number(inv.remaining_amount ?? 0);
        if (inv.status === "draft" || inv.status === "paid") return <span className="text-muted-foreground">—</span>;
        return (
          <span className={`font-semibold tabular-nums ${rem > 0 ? "text-amber-400" : "text-emerald-400"}`}>
            {rem.toFixed(3)} {cur}
          </span>
        );
      },
    },
    {
      key: "date",
      header: "Date",
      render: (inv) => (
        <span className="text-xs text-muted-foreground tabular-nums">
          {formatDate(inv.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (inv) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); onSelectInvoice?.(inv); }}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
            title="Voir"
          >
            <Eye size={13} />
          </button>
          {inv.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); handleConfirm(inv); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-success hover:bg-success/10 transition-colors"
              title="Confirmer"
            >
              <CheckCircle size={13} />
            </button>
          )}
          {(inv.status === "confirmed" || inv.status === "partially_paid") && (
            <button
              onClick={(e) => { e.stopPropagation(); onSelectInvoice?.(inv); }}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-purple hover:bg-purple/10 transition-colors"
              title="Payer"
            >
              <CreditCard size={13} />
            </button>
          )}
          {inv.status === "draft" && (
            <button
              onClick={(e) => { e.stopPropagation(); setDeleteTarget(inv); }}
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
          onClick={() => onCreateInvoice?.()}
          className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] shrink-0"
        >
          <Plus size={15} />
          <span>Nouvelle facture</span>
        </button>
      </div>

      {/* Summary */}
      <div className="flex items-center gap-4 mb-4 px-4 py-2.5 rounded-md glass">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileText size={13} />
          <span>{invoices.length} facture{invoices.length !== 1 ? "s" : ""}</span>
        </div>
        <div className="w-px h-4 bg-border" />
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          Total:
          <span className="font-semibold text-foreground">{totalAmount.toFixed(3)} {cur}</span>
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
      <DataTable<PurchaseInvoiceListOut>
        columns={columns}
        data={invoices}
        rowKey={(inv) => inv.id}
        isLoading={isLoading}
        emptyState={
          <EmptyState
            icon={<FileText size={24} />}
            label="Aucune facture"
            sublabel="Créez une facture depuis un bon de commande"
          />
        }
        pageSize={10}
        onRowClick={(inv) => onSelectInvoice?.(inv)}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Supprimer la facture"
        message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget?.reference}" ? Cette action est irréversible.`}
        loading={deleteMut.isPending}
      />
    </>
  );
}
