/**
 * LettrageTab — Invoice↔Payment matching (Lettrage).
 * Pick a tiers account, see unmatched lines, select lines to letter.
 */
import { useState } from "react";
import { Search, Loader2, Link, Unlink, Check, Wand2 } from "lucide-react";
import {
  useComptesTiers,
  useLignesNonLettrees,
  useLettrages,
  useLettrer,
  useDelettrer,
  type CompteTiers,
  type LigneEcritureOut,
  type LettrageOut,
} from "@/hooks/use-comptabilite";
import { toast } from "sonner";

export function LettrageTab() {
  const [search, setSearch] = useState("");
  const [selectedTiers, setSelectedTiers] = useState<CompteTiers | null>(null);
  const [selectedLignes, setSelectedLignes] = useState<Set<number>>(new Set());
  const [showLettrages, setShowLettrages] = useState(false);
  const [autoLettraging, setAutoLettraging] = useState(false);

  const { data: tiers = [], isLoading: tiersLoading } = useComptesTiers({
    search: search || undefined,
  });
  const { data: lignesNL = [], isLoading: lignesLoading } = useLignesNonLettrees(
    selectedTiers?.id ?? 0,
  );
  const { data: lettrages = [], isLoading: lettragesLoading } = useLettrages(
    selectedTiers ? { compte_tiers_id: selectedTiers.id } : undefined,
  );

  const lettrer = useLettrer();
  const delettrer = useDelettrer();

  const toggleLigne = (id: number) => {
    setSelectedLignes((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleLettrer = () => {
    if (selectedLignes.size < 2) {
      toast.error("Sélectionnez au moins 2 lignes à lettrer.");
      return;
    }
    lettrer.mutate(Array.from(selectedLignes), {
      onSuccess: () => {
        toast.success("Lettrage effectué");
        setSelectedLignes(new Set());
      },
      onError: (e: any) => toast.error(e.detail ?? "Erreur lors du lettrage"),
    });
  };

  const handleDelettrer = (lettrageId: number) => {
    delettrer.mutate(lettrageId, {
      onSuccess: () => toast.success("Lettrage annulé"),
      onError: (e: any) => toast.error(e.detail ?? "Erreur"),
    });
  };

  const handleAutoLettrage = async () => {
    const debitLines = lignesNL.filter((l) => parseFloat(l.debit) > 0.001);
    const creditLines = lignesNL.filter((l) => parseFloat(l.credit) > 0.001);
    const usedCredits = new Set<number>();
    const pairs: number[][] = [];

    for (const dl of debitLines) {
      const dAmount = parseFloat(dl.debit);
      for (const cl of creditLines) {
        if (usedCredits.has(cl.id)) continue;
        const cAmount = parseFloat(cl.credit);
        if (Math.abs(dAmount - cAmount) < 0.001) {
          pairs.push([dl.id, cl.id]);
          usedCredits.add(cl.id);
          break;
        }
      }
    }

    if (pairs.length === 0) {
      toast.info("Aucun rapprochement automatique trouvé.");
      return;
    }

    setAutoLettraging(true);
    let successCount = 0;
    try {
      for (const pair of pairs) {
        await lettrer.mutateAsync(pair);
        successCount++;
      }
      toast.success(`${successCount} lettrage(s) automatique(s) effectué(s).`);
    } catch (e: any) {
      if (successCount > 0) {
        toast.success(`${successCount} lettrage(s) effectué(s) avant erreur.`);
      }
      toast.error(e.detail ?? "Erreur lors du lettrage automatique");
    } finally {
      setAutoLettraging(false);
      setSelectedLignes(new Set());
    }
  };

  const fmtAmount = (v: string) => {
    const n = parseFloat(v);
    return isNaN(n) ? "0.000" : n.toFixed(3);
  };

  const selectedDebit = Array.from(selectedLignes).reduce((s, id) => {
    const l = lignesNL.find((x) => x.id === id);
    return s + (l ? parseFloat(l.debit) : 0);
  }, 0);

  const selectedCredit = Array.from(selectedLignes).reduce((s, id) => {
    const l = lignesNL.find((x) => x.id === id);
    return s + (l ? parseFloat(l.credit) : 0);
  }, 0);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-foreground">Lettrage</h2>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
        {/* Left: Tiers picker */}
        <div className="space-y-3">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chercher un tiers..."
              className="w-full h-[34px] pl-9 pr-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div className="border border-border rounded-lg max-h-[500px] overflow-y-auto divide-y divide-border/50">
            {tiersLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 size={16} className="animate-spin text-muted-foreground" />
              </div>
            ) : tiers.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-[12px]">Aucun compte tiers</div>
            ) : (
              tiers.map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setSelectedTiers(t); setSelectedLignes(new Set()); setShowLettrages(false); }}
                  className={`w-full text-left px-3 py-2.5 text-[13px] hover:bg-muted/50 transition-colors ${
                    selectedTiers?.id === t.id ? "bg-primary/5 text-primary font-semibold" : ""
                  }`}
                >
                  <div className="font-mono text-[12px]">{t.numero}</div>
                  <div className="truncate">{t.intitule}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {t.tiers_type === "fournisseur" ? "Fournisseur" : "Client"}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right: lines */}
        <div className="space-y-3">
          {selectedTiers ? (
            <>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-[15px] font-semibold text-foreground">
                  {selectedTiers.numero} — {selectedTiers.intitule}
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setShowLettrages(false)}
                    className={`px-3 py-1.5 rounded-md text-[12px] font-medium border transition-colors ${
                      !showLettrages ? "bg-primary/10 text-primary border-primary/20" : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Non lettrées ({lignesNL.length})
                  </button>
                  <button
                    onClick={() => setShowLettrages(true)}
                    className={`px-3 py-1.5 rounded-md text-[12px] font-medium border transition-colors ${
                      showLettrages ? "bg-primary/10 text-primary border-primary/20" : "border-border text-muted-foreground hover:bg-muted"
                    }`}
                  >
                    Lettrages ({lettrages.length})
                  </button>
                  {!showLettrages && lignesNL.length >= 2 && (
                    <button
                      onClick={handleAutoLettrage}
                      disabled={autoLettraging}
                      className="px-3 py-1.5 rounded-md text-[12px] font-medium border border-border text-muted-foreground hover:bg-primary/10 hover:text-primary hover:border-primary/20 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                      title="Lettrer automatiquement les factures et paiements de même montant"
                    >
                      {autoLettraging ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
                      Lettrage auto
                    </button>
                  )}
                </div>
              </div>

              {!showLettrages ? (
                <>
                  {/* Selection summary + action */}
                  {selectedLignes.size > 0 && (
                    <div className="flex items-center justify-between bg-card border border-border rounded-lg px-4 py-2.5">
                      <div className="text-[13px] text-muted-foreground">
                        <span className="font-semibold text-foreground">{selectedLignes.size}</span> lignes sélectionnées —
                        Débit: <span className="font-mono">{selectedDebit.toFixed(3)}</span>{" "}
                        Crédit: <span className="font-mono">{selectedCredit.toFixed(3)}</span>{" "}
                        {Math.abs(selectedDebit - selectedCredit) < 0.001 ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold ml-2">Équilibré ✓</span>
                        ) : (
                          <span className="text-destructive ml-2 font-semibold">
                            Écart: {Math.abs(selectedDebit - selectedCredit).toFixed(3)} — lettrage impossible
                          </span>
                        )}
                      </div>
                      <button
                        onClick={handleLettrer}
                        disabled={lettrer.isPending || selectedLignes.size < 2 || Math.abs(selectedDebit - selectedCredit) >= 0.001}
                        className="h-[30px] px-3 rounded-md bg-foreground text-background text-[12px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-1.5"
                      >
                        {lettrer.isPending ? <Loader2 size={12} className="animate-spin" /> : <Link size={12} />}
                        Lettrer
                      </button>
                    </div>
                  )}

                  {lignesLoading ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 size={16} className="animate-spin text-muted-foreground" />
                    </div>
                  ) : lignesNL.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground text-[13px]">
                      Toutes les lignes sont lettrées.
                    </div>
                  ) : (
                    <div className="border border-border rounded-lg overflow-hidden">
                      <table className="w-full text-[13px]">
                        <thead>
                          <tr className="bg-muted/40 border-b border-border">
                            <th className="w-10 px-2"></th>
                            <th className="text-left px-3 py-2 font-semibold">Compte</th>
                            <th className="text-left px-3 py-2 font-semibold">Libellé</th>
                            <th className="text-right px-3 py-2 font-semibold w-24">Débit</th>
                            <th className="text-right px-3 py-2 font-semibold w-24">Crédit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {lignesNL.map((l) => (
                            <tr
                              key={l.id}
                              onClick={() => toggleLigne(l.id)}
                              className={`cursor-pointer transition-colors ${
                                selectedLignes.has(l.id)
                                  ? "bg-primary/5"
                                  : "hover:bg-muted/20"
                              }`}
                            >
                              <td className="px-2 py-2 text-center">
                                <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                                  selectedLignes.has(l.id) ? "bg-primary border-primary" : "border-border"
                                }`}>
                                  {selectedLignes.has(l.id) && <Check size={10} className="text-primary-foreground" />}
                                </div>
                              </td>
                              <td className="px-3 py-2 font-mono text-[12px]">{l.compte_numero}</td>
                              <td className="px-3 py-2 truncate max-w-[200px]">{l.libelle || l.compte_intitule}</td>
                              <td className="px-3 py-2 text-right font-mono">{fmtAmount(l.debit)}</td>
                              <td className="px-3 py-2 text-right font-mono">{fmtAmount(l.credit)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              ) : (
                /* Lettrages list */
                lettragesLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 size={16} className="animate-spin text-muted-foreground" />
                  </div>
                ) : lettrages.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-[13px]">
                    Aucun lettrage pour ce tiers.
                  </div>
                ) : (
                  <div className="border border-border rounded-lg overflow-hidden">
                    <table className="w-full text-[13px]">
                      <thead>
                        <tr className="bg-muted/40 border-b border-border">
                          <th className="text-left px-4 py-2.5 font-semibold">Lettre</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Compte</th>
                          <th className="text-left px-4 py-2.5 font-semibold">Date</th>
                          <th className="text-right px-4 py-2.5 font-semibold">Montant</th>
                          <th className="text-center px-4 py-2.5 font-semibold">Type</th>
                          <th className="text-right px-4 py-2.5 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/50">
                        {lettrages.map((lt) => (
                          <tr key={lt.id} className="hover:bg-muted/20 transition-colors group">
                            <td className="px-4 py-2 font-mono font-bold text-blue-600 dark:text-blue-400">{lt.lettre}</td>
                            <td className="px-4 py-2 font-mono">{lt.compte_numero}</td>
                            <td className="px-4 py-2 text-muted-foreground">{lt.date_lettrage}</td>
                            <td className="px-4 py-2 text-right font-mono">{fmtAmount(lt.montant)}</td>
                            <td className="px-4 py-2 text-center">
                              <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                                lt.is_partial
                                  ? "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400"
                                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              }`}>
                                {lt.is_partial ? "Partiel" : "Total"}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-right">
                              <button
                                onClick={() => handleDelettrer(lt.id)}
                                disabled={delettrer.isPending}
                                className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-50"
                                title="Annuler le lettrage"
                              >
                                <Unlink size={13} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              )}
            </>
          ) : (
            <div className="flex items-center justify-center py-20 text-muted-foreground text-[13px]">
              <Search size={16} className="mr-2" />
              Sélectionnez un compte tiers pour gérer le lettrage.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
