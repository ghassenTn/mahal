/**
 * GrandLivreTab — General Ledger view per account.
 * Select a compte then see all its lignes d'écriture.
 *
 * Drill-down links:
 *   - Pièce (numero_piece) → opens invoice detail drawer
 *   - Tiers badge → opens supplier profile drawer
 */
import { useState, useEffect } from "react";
import { Search, Loader2, Filter, X, ArrowLeft } from "lucide-react";
import {
  useComptes,
  useGrandLivre,
  type CompteGeneral,
  type GrandLivreFilters,
} from "@/hooks/use-comptabilite";
import { useSuppliers, type Supplier } from "@/hooks/use-achat";
import { InvoiceDrawerView } from "@/components/comptabilite/InvoiceDrawerView";
import { SupplierDetailView } from "@/components/achat/SupplierDetailView";

export function GrandLivreTab() {
  const [search, setSearch] = useState("");
  const [selectedCompte, setSelectedCompte] = useState<CompteGeneral | null>(null);
  const [filters, setFilters] = useState<GrandLivreFilters>({});

  // Drill-down state
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null);

  const { data: comptes = [], isLoading: comptesLoading } = useComptes({
    search: search || undefined,
    is_active: true,
  });

  const { data: lignes = [], isLoading: lignesLoading } = useGrandLivre(
    selectedCompte?.id ?? 0,
    filters,
  );

  // Fetch suppliers to resolve supplier_id → Supplier object for the drawer
  const { data: suppliers = [] } = useSuppliers();
  const selectedSupplier: Supplier | undefined = suppliers.find(
    (s) => s.id === selectedSupplierId,
  );

  const fmtAmount = (v: string) => {
    const n = parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  // Running balance — solde initial will come from backend (report à nouveau)
  const soldeInitial = 0; // TODO: populated by backend for previous exercise
  let solde = soldeInitial;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground">Grand Livre</h2>

      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
        {/* Left: account picker */}
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un compte..."
              className="w-full h-[34px] pl-9 pr-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="border border-border rounded-lg max-h-[500px] overflow-y-auto divide-y divide-border/50">
            {comptesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={16} className="animate-spin text-muted-foreground" />
              </div>
            ) : comptes.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-[12px]">Aucun compte</div>
            ) : (
              comptes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedCompte(c)}
                  className={`w-full text-left px-3 py-2 text-[13px] hover:bg-muted/50 transition-colors flex items-center gap-2 ${
                    selectedCompte?.id === c.id ? "bg-primary/5 text-primary font-semibold" : ""
                  }`}
                >
                  <span className="font-mono text-[12px] w-16 shrink-0">{c.numero}</span>
                  <span className="truncate">{c.intitule}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right: ledger */}
        <div className="space-y-3">
          {selectedCompte ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex-1">
                  <h3 className="text-[15px] font-semibold text-foreground">
                    {selectedCompte.numero} — {selectedCompte.intitule}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={filters.date_debut ?? ""}
                    onChange={(e) => setFilters((f) => ({ ...f, date_debut: e.target.value || undefined }))}
                    className="h-[30px] px-2 rounded border border-border bg-background text-[12px] focus:outline-none focus:ring-1 focus:ring-ring"
                    title="Date début"
                  />
                  <input
                    type="date"
                    value={filters.date_fin ?? ""}
                    onChange={(e) => setFilters((f) => ({ ...f, date_fin: e.target.value || undefined }))}
                    className="h-[30px] px-2 rounded border border-border bg-background text-[12px] focus:outline-none focus:ring-1 focus:ring-ring"
                    title="Date fin"
                  />
                  <label className="flex items-center gap-1.5 text-[12px] text-muted-foreground cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.non_lettre_only ?? false}
                      onChange={(e) => setFilters((f) => ({ ...f, non_lettre_only: e.target.checked }))}
                      className="rounded border-border"
                    />
                    Non lettrées
                  </label>
                </div>
              </div>

              {lignesLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={16} className="animate-spin text-muted-foreground" />
                </div>
              ) : lignes.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-[13px]">
                  Aucun mouvement pour ce compte.
                </div>
              ) : (
                <div className="border border-border rounded-lg overflow-hidden">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="bg-muted/40 border-b border-border">
                        <th className="text-left px-3 py-2 font-semibold">Pièce</th>
                        <th className="text-left px-3 py-2 font-semibold">Libellé</th>
                        <th className="text-left px-3 py-2 font-semibold">Tiers</th>
                        <th className="text-right px-3 py-2 font-semibold w-24">Débit</th>
                        <th className="text-right px-3 py-2 font-semibold w-24">Crédit</th>
                        <th className="text-right px-3 py-2 font-semibold w-24">Solde</th>
                        <th className="text-center px-3 py-2 font-semibold w-16">Lettre</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {/* Report à nouveau */}
                      <tr className="bg-primary/5">
                        <td className="px-3 py-2 text-muted-foreground">—</td>
                        <td className="px-3 py-2 italic text-muted-foreground font-medium">
                          Report à nouveau
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">—</td>
                        <td className="px-3 py-2 text-right font-mono text-muted-foreground">—</td>
                        <td className="px-3 py-2 text-right font-mono text-muted-foreground">—</td>
                        <td className={`px-3 py-2 text-right font-mono font-semibold ${
                          soldeInitial >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                        }`}>
                          {soldeInitial.toFixed(3)}
                        </td>
                        <td></td>
                      </tr>
                      {lignes.map((l) => {
                        const d = parseFloat(l.debit);
                        const c = parseFloat(l.credit);
                        solde += d - c;

                        const hasPieceLink =
                          l.source_type === "purchase_invoice" && l.source_id;

                        const hasTiersLink =
                          l.compte_tiers_intitule && l.tiers_supplier_id;

                        return (
                          <tr key={l.id} className="hover:bg-muted/20 transition-colors">
                            {/* Pièce — clickable if linked to an invoice */}
                            <td className="px-3 py-2">
                              {l.numero_piece ? (
                                hasPieceLink ? (
                                  <button
                                    onClick={() => setSelectedInvoiceId(l.source_id!)}
                                    className="text-blue-600 dark:text-blue-400 hover:underline font-mono text-[12px] font-medium cursor-pointer bg-transparent border-none p-0"
                                    title="Voir la facture"
                                  >
                                    {l.numero_piece}
                                  </button>
                                ) : (
                                  <span className="font-mono text-[12px] text-muted-foreground">
                                    {l.numero_piece}
                                  </span>
                                )
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            {/* Libellé */}
                            <td className="px-3 py-2 truncate max-w-[250px]">
                              {l.libelle || l.compte_intitule}
                            </td>
                            {/* Tiers — clickable if linked to a supplier */}
                            <td className="px-3 py-2">
                              {l.compte_tiers_intitule ? (
                                hasTiersLink ? (
                                  <button
                                    onClick={() => setSelectedSupplierId(l.tiers_supplier_id!)}
                                    className="text-[11px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-medium cursor-pointer hover:bg-violet-500/20 hover:underline transition-colors border-none"
                                    title="Voir la fiche fournisseur"
                                  >
                                    {l.compte_tiers_intitule}
                                  </button>
                                ) : (
                                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 dark:text-violet-400 font-medium">
                                    {l.compte_tiers_intitule}
                                  </span>
                                )
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {d > 0 ? fmtAmount(l.debit) : ""}
                            </td>
                            <td className="px-3 py-2 text-right font-mono">
                              {c > 0 ? fmtAmount(l.credit) : ""}
                            </td>
                            <td className={`px-3 py-2 text-right font-mono font-semibold ${
                              solde >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                            }`}>
                              {solde.toFixed(3)}
                            </td>
                            <td className="px-3 py-2 text-center">
                              {l.lettre ? (
                                <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono">
                                  {l.lettre}
                                </span>
                              ) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-border bg-muted/20">
                        <td className="px-3 py-2 font-semibold" colSpan={3}>Total</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">
                          {lignes.reduce((s, l) => s + parseFloat(l.debit), 0).toFixed(3)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold">
                          {lignes.reduce((s, l) => s + parseFloat(l.credit), 0).toFixed(3)}
                        </td>
                        <td className={`px-3 py-2 text-right font-mono font-bold ${
                          solde >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                        }`}>
                          {solde.toFixed(3)}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center py-20 text-muted-foreground text-[13px]">
              <Filter size={16} className="mr-2" />
              Sélectionnez un compte pour voir ses mouvements.
            </div>
          )}
        </div>
      </div>

      {/* ── Invoice detail drawer ──────────────────────────── */}
      {selectedInvoiceId !== null && (
        <DrawerOverlay onClose={() => setSelectedInvoiceId(null)}>
          <InvoiceDrawerView invoiceId={selectedInvoiceId} />
        </DrawerOverlay>
      )}

      {/* ── Supplier detail drawer ─────────────────────────── */}
      {selectedSupplierId !== null && selectedSupplier && (
        <DrawerOverlay onClose={() => setSelectedSupplierId(null)}>
          <SupplierDetailView
            supplier={selectedSupplier}
            onBack={() => setSelectedSupplierId(null)}
            onViewPurchase={(purchaseId) => {
              // Close supplier drawer and open invoice drawer
              setSelectedSupplierId(null);
              setSelectedInvoiceId(purchaseId);
            }}
          />
        </DrawerOverlay>
      )}
    </div>
  );
}


// ---------------------------------------------------------------------------
// DrawerOverlay — Slide-over panel
// ---------------------------------------------------------------------------
function DrawerOverlay({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />
      {/* Panel */}
      <div className="relative w-full max-w-3xl bg-card border-l border-border shadow-2xl overflow-y-auto animate-in slide-in-from-right duration-300">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          title="Fermer"
        >
          <X size={16} />
        </button>
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
}
