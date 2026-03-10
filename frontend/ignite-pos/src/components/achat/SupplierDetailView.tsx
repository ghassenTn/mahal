import { useState, useMemo, type FormEvent } from "react";
import {
  ArrowLeft, Loader2, Plus, Pencil, ChevronRight,
  Eye, Truck, Phone, Mail, MapPin,
  ChevronLeft, ShoppingCart, Wallet,
} from "lucide-react";
import {
  usePurchases,
  useUpdateSupplier,
  type Supplier,
  type SupplierIn,
} from "@/hooks/use-achat";
import { Modal } from "@/components/catalog/CategoriesTab";
import type { ApiError } from "@/lib/api";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatMoney(value: string | number): string {
  const n = typeof value === "string" ? parseFloat(value) : value;
  return n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TND";
}

function statusToPayment(status: string): string {
  switch (status) {
    case "paid":
      return "Espèces";
    case "validated":
      return "Validé";
    default:
      return "Brouillon";
  }
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------
interface SupplierDetailViewProps {
  supplier: Supplier;
  onBack: () => void;
  onViewPurchase?: (purchaseId: number) => void;
  onCreatePurchase?: () => void;
  onSupplierUpdated?: (updated: Supplier) => void;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function SupplierDetailView({
  supplier,
  onBack,
  onViewPurchase,
  onCreatePurchase,
  onSupplierUpdated,
}: SupplierDetailViewProps) {
  const { data: purchases = [], isLoading: purchasesLoading } = usePurchases({
    supplier_id: supplier.id,
  });
  const updateMut = useUpdateSupplier();

  // ── Pagination ─────────────────────────────────
  const PAGE_SIZE = 5;
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(purchases.length / PAGE_SIZE));
  const paginatedPurchases = useMemo(
    () => purchases.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [purchases, page],
  );

  // ── Edit state ──────────────────────────────────
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<SupplierIn>({
    name: supplier.name,
    phone: supplier.phone,
    email: supplier.email,
    address: supplier.address,
    matricule_fiscal: supplier.matricule_fiscal,
    rc_number: supplier.rc_number,
    notes: supplier.notes,
  });
  const [error, setError] = useState("");

  // ── Stats ───────────────────────────────────────
  const totalAmount = useMemo(
    () => purchases.reduce((s, p) => s + parseFloat(p.total_cost), 0),
    [purchases],
  );

  // ── Edit handlers ──────────────────────────────
  const openEdit = () => {
    setForm({
      name: supplier.name,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      matricule_fiscal: supplier.matricule_fiscal,
      rc_number: supplier.rc_number,
      notes: supplier.notes,
    });
    setError("");
    setEditOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const updated = await updateMut.mutateAsync({ id: supplier.id, data: form });
      setEditOpen(false);
      onSupplierUpdated?.(updated);
    } catch (err) {
      setError((err as ApiError).detail ?? "Erreur");
    }
  };

  return (
    <div className="space-y-5">
      {/* ── Back button ─────────────────────────────── */}
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors group"
      >
        <ArrowLeft size={15} className="group-hover:-translate-x-0.5 transition-transform" />
        Retour aux fournisseurs
      </button>

      {/* ── Header card ─────────────────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck size={22} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">{supplier.name}</h2>
              <div className="flex flex-wrap items-center gap-3 mt-1.5">
                {supplier.phone && (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Phone size={11} />
                    {supplier.phone}
                  </span>
                )}
                {supplier.email && (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Mail size={11} />
                    {supplier.email}
                  </span>
                )}
                {supplier.address && (
                  <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin size={11} />
                    {supplier.address}
                  </span>
                )}
                {!supplier.phone && !supplier.email && !supplier.address && (
                  <span className="text-xs text-muted-foreground">Aucune information de contact</span>
                )}
              </div>
              {(supplier.matricule_fiscal || supplier.rc_number) && (
                <div className="flex flex-wrap items-center gap-3 mt-1">
                  {supplier.matricule_fiscal && (
                    <span className="text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground">MF:</span> {supplier.matricule_fiscal}
                    </span>
                  )}
                  {supplier.rc_number && (
                    <span className="text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground">RC:</span> {supplier.rc_number}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <button
            onClick={openEdit}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
          >
            <Pencil size={14} />
            Modifier
          </button>
        </div>
      </div>

      {/* ── Stats row ───────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
            <ShoppingCart size={18} className="text-blue-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{purchases.length}</div>
            <div className="text-xs text-muted-foreground mt-1">Total Achats</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0">
            <Wallet size={18} className="text-emerald-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">{formatMoney(totalAmount)}</div>
            <div className="text-xs text-muted-foreground mt-1">Montant Total</div>
          </div>
        </div>
        <div className="bg-card border border-border rounded-lg p-4 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center flex-shrink-0">
            <Truck size={18} className="text-violet-500" />
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground tabular-nums leading-none">
              {purchases.length > 0 ? formatDate(purchases[0].created_at) : "–"}
            </div>
            <div className="text-xs text-muted-foreground mt-1">Dernier Achat</div>
          </div>
        </div>
      </div>

      {/* ── Derniers Achats table ─────────────────── */}
      <div className="bg-card border border-border rounded-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-foreground">Derniers Achats</h3>
          <button
            onClick={onCreatePurchase}
            className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98]"
          >
            <Plus size={15} />
            <span>Nouvel Achat</span>
          </button>
        </div>

        {purchasesLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 size={20} className="animate-spin text-muted-foreground" />
          </div>
        ) : purchases.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
            <Truck size={22} className="opacity-40" />
            <span className="text-sm">Aucun achat</span>
            <span className="text-xs text-muted-foreground/60">
              Les bons d'achat de ce fournisseur apparaîtront ici
            </span>
          </div>
        ) : (
          <>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-3 py-2.5 font-semibold">Date</th>
                <th className="text-left px-3 py-2.5 font-semibold">N° Facture</th>
                <th className="text-left px-3 py-2.5 font-semibold">Montant</th>
                <th className="text-left px-3 py-2.5 font-semibold">Paiement</th>
                <th className="text-center px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {paginatedPurchases.map((p, i) => (
                <tr
                  key={p.id}
                  className="group hover:bg-muted/30 transition-colors"
                  style={{ animation: `slide-up 0.2s ease-out ${i * 0.03}s both` }}
                >
                  <td className="px-3 py-3 text-sm text-muted-foreground">
                    {formatDate(p.created_at)}
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-sm font-semibold text-foreground">{p.reference}</span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-sm font-semibold text-foreground tabular-nums">
                      {formatMoney(p.total_cost)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-sm text-muted-foreground">
                    {statusToPayment(p.status)}
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-center">
                      <button
                        onClick={() => onViewPurchase?.(p.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center bg-primary/10 text-primary hover:bg-primary/20 transition-colors"
                        title="Voir le détail"
                      >
                        <Eye size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 mt-4 border-t border-border">
              <span className="text-xs text-muted-foreground">
                Page {page + 1} sur {totalPages} · {purchases.length} achat{purchases.length > 1 ? "s" : ""}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={15} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPage(i)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-medium transition-colors ${
                      page === i
                        ? "bg-primary/15 text-primary"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page === totalPages - 1}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
          </>
        )}
      </div>

      {/* ── Edit supplier modal ─────────────────────── */}
      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title="Modifier le fournisseur"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              className="px-4 py-2.5 rounded-md text-xs"
              style={{
                background: "hsl(var(--destructive) / 0.1)",
                border: "1px solid hsl(var(--destructive) / 0.3)",
                color: "hsl(var(--destructive))",
              }}
            >
              {error}
            </div>
          )}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Nom *</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              autoFocus
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Téléphone</label>
              <input
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+216..."
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Email</label>
              <input
                type="email"
                value={form.email ?? ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contact@..."
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Adresse</label>
            <input
              value={form.address ?? ""}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Adresse du fournisseur"
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Matricule fiscal</label>
              <input
                value={form.matricule_fiscal ?? ""}
                onChange={(e) => setForm({ ...form, matricule_fiscal: e.target.value })}
                placeholder="1234567/A/B/M/000"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Registre de commerce</label>
              <input
                value={form.rc_number ?? ""}
                onChange={(e) => setForm({ ...form, rc_number: e.target.value })}
                placeholder="N° RC"
                className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notes</label>
            <textarea
              value={form.notes ?? ""}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Notes optionnelles..."
              rows={2}
              className="w-full px-4 py-3 rounded-md bg-muted/50 border border-border text-foreground text-sm placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary/50 transition-all resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={updateMut.isPending}
            className="w-full py-3 rounded-md font-medium text-sm bg-primary text-primary-foreground shadow-sm hover:opacity-90 transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {updateMut.isPending ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                Enregistrer
                <ChevronRight size={14} />
              </>
            )}
          </button>
        </form>
      </Modal>
    </div>
  );
}
