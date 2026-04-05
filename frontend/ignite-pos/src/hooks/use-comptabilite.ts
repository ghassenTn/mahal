/**
 * Comptabilité (Accounting) API types + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types — Comptes Généraux (Chart of Accounts)
// ---------------------------------------------------------------------------
export interface CompteGeneral {
  id: number;
  numero: string;
  intitule: string;
  compte_type: string; // actif | passif | charge | produit
  classe: string;      // 1-7
  parent_id: number | null;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface CompteGeneralIn {
  numero: string;
  intitule: string;
  compte_type: string;
  classe: string;
  parent_id?: number | null;
}

export interface CompteGeneralUpdateIn {
  intitule?: string;
  is_active?: boolean;
  parent_id?: number | null;
}

// ---------------------------------------------------------------------------
// Types — Journaux
// ---------------------------------------------------------------------------
export interface Journal {
  id: number;
  code: string;
  libelle: string;
  journal_type: string; // ACH | VTE | BQ | CA | OD
  compte_contrepartie_id: number | null;
  compte_contrepartie_numero: string | null;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface JournalIn {
  code: string;
  libelle: string;
  journal_type: string;
  compte_contrepartie_id?: number | null;
}

export interface JournalUpdateIn {
  libelle?: string;
  compte_contrepartie_id?: number | null;
  is_active?: boolean;
}

// ---------------------------------------------------------------------------
// Types — Comptes Tiers
// ---------------------------------------------------------------------------
export interface CompteTiers {
  id: number;
  tiers_type: string; // fournisseur | client
  numero: string;
  intitule: string;
  compte_collectif_id: number;
  compte_collectif_numero: string;
  supplier_id: number | null;
  customer_id: number | null;
  is_active: boolean;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Types — Écritures Comptables
// ---------------------------------------------------------------------------
export interface LigneEcritureIn {
  compte_id: number;
  compte_tiers_id?: number | null;
  libelle?: string;
  debit?: string;
  credit?: string;
  date_echeance?: string | null;
}

export interface EcritureComptableIn {
  journal_id: number;
  date_ecriture: string;
  numero_piece?: string;
  libelle: string;
  lignes: LigneEcritureIn[];
}

export interface LigneEcritureOut {
  id: number;
  compte_id: number;
  compte_numero: string;
  compte_intitule: string;
  compte_tiers_id: number | null;
  compte_tiers_numero: string | null;
  compte_tiers_intitule: string | null;
  libelle: string;
  debit: string;
  credit: string;
  lettre: string;
  is_lettre: boolean;
  date_echeance: string | null;
  // Drill-down fields
  ecriture_id: number;
  numero_piece: string;
  source_type: string;
  source_id: number | null;
  tiers_supplier_id: number | null;
}

export interface EcritureComptableOut {
  id: number;
  journal_id: number;
  journal_code: string;
  journal_libelle: string;
  numero_piece: string;
  date_ecriture: string;
  libelle: string;
  status: string;
  source_type: string;
  source_id: number | null;
  total_debit: string;
  total_credit: string;
  lignes: LigneEcritureOut[];
  session_id: number | null;
  created_by_id: number | null;
  created_at: string;
}

export interface EcritureComptableListOut {
  id: number;
  journal_code: string;
  numero_piece: string;
  date_ecriture: string;
  libelle: string;
  status: string;
  source_type: string;
  session_id: number | null;
  total_debit: string;
  total_credit: string;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Types — Lettrage
// ---------------------------------------------------------------------------
export interface LettrageOut {
  id: number;
  lettre: string;
  compte_id: number;
  compte_numero: string;
  compte_tiers_id: number | null;
  date_lettrage: string;
  montant: string;
  is_partial: boolean;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Types — Rapprochement Bancaire
// ---------------------------------------------------------------------------
export interface RapprochementBancaireIn {
  compte_banque_id: number;
  date_debut: string;
  date_fin: string;
  solde_releve: string;
  notes?: string;
}

export interface RapprochementBancaireOut {
  id: number;
  compte_banque_id: number;
  compte_banque_numero: string;
  compte_banque_intitule: string;
  date_debut: string;
  date_fin: string;
  solde_releve: string;
  solde_comptable: string;
  solde_pointe: string;
  ecart: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface LigneRapprochementOut {
  id: number;
  ligne_ecriture_id: number;
  date_ecriture: string;
  numero_piece: string;
  libelle: string;
  debit: string;
  credit: string;
  is_pointe: boolean;
  date_pointage: string | null;
}

// ---------------------------------------------------------------------------
// Types — Balance
// ---------------------------------------------------------------------------
export interface BalanceCompteOut {
  compte_id: number;
  numero: string;
  intitule: string;
  solde_initial?: string;
  total_debit: string;
  total_credit: string;
  solde: string;
}

// ---------------------------------------------------------------------------
// Types — Tax (Codes Taxes)
// ---------------------------------------------------------------------------
export interface TaxOut {
  id: number;
  name: string;
  rate: string;
  tax_type: string;       // deductible | collectee
  compte_id: number;
  compte_numero: string;
  compte_intitule: string;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaxIn {
  name: string;
  rate: string;
  tax_type: string;
  compte_id: number;
  is_default?: boolean;
}

export interface TaxUpdateIn {
  name?: string;
  rate?: string;
  tax_type?: string;
  compte_id?: number;
  is_active?: boolean;
  is_default?: boolean;
}

// ---------------------------------------------------------------------------
// Filter Types
// ---------------------------------------------------------------------------
export interface ComptesFilters {
  classe?: string;
  compte_type?: string;
  is_active?: boolean;
  search?: string;
}

export interface EcrituresFilters {
  journal_id?: number;
  date_debut?: string;
  date_fin?: string;
  status?: string;
  search?: string;
}

export interface BalanceFilters {
  date_debut?: string;
  date_fin?: string;
  compte_debut?: string;
  compte_fin?: string;
}

export interface GrandLivreFilters {
  date_debut?: string;
  date_fin?: string;
  non_lettre_only?: boolean;
}

// ---------------------------------------------------------------------------
// Hooks — Plan Comptable (Comptes)
// ---------------------------------------------------------------------------
export function useComptes(filters?: ComptesFilters) {
  return useQuery<CompteGeneral[]>({
    queryKey: ["comptabilite", "comptes", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.classe) params.set("classe", filters.classe);
      if (filters?.compte_type) params.set("compte_type", filters.compte_type);
      if (filters?.is_active !== undefined) params.set("is_active", String(filters.is_active));
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/comptabilite/comptes${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useCompte(id: number) {
  return useQuery<CompteGeneral>({
    queryKey: ["comptabilite", "compte", id],
    queryFn: () => apiFetch(`/comptabilite/comptes/${id}`),
    enabled: id > 0,
  });
}

export function useCreateCompte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CompteGeneralIn) =>
      apiFetch<CompteGeneral>("/comptabilite/comptes", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "comptes"] }),
  });
}

export function useUpdateCompte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CompteGeneralUpdateIn }) =>
      apiFetch<CompteGeneral>(`/comptabilite/comptes/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "compte", vars.id] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "comptes"] });
    },
  });
}

export function useDeleteCompte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/comptabilite/comptes/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "comptes"] }),
  });
}

export function useSeedPlanComptable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ status: string; message: string }>("/comptabilite/seed", {
        method: "POST",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comptabilite"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Journaux
// ---------------------------------------------------------------------------
export interface JournauxFilters {
  journal_type?: string;
  is_active?: boolean;
}

export function useJournaux(filters?: JournauxFilters) {
  return useQuery<Journal[]>({
    queryKey: ["comptabilite", "journaux", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.journal_type) params.set("journal_type", filters.journal_type);
      if (filters?.is_active !== undefined) params.set("is_active", String(filters.is_active));
      const qs = params.toString();
      return apiFetch(`/comptabilite/journaux${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useJournal(id: number) {
  return useQuery<Journal>({
    queryKey: ["comptabilite", "journal", id],
    queryFn: () => apiFetch(`/comptabilite/journaux/${id}`),
    enabled: id > 0,
  });
}

export function useCreateJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: JournalIn) =>
      apiFetch<Journal>("/comptabilite/journaux", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "journaux"] }),
  });
}

export function useUpdateJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: JournalUpdateIn }) =>
      apiFetch<Journal>(`/comptabilite/journaux/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "journal", vars.id] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "journaux"] });
    },
  });
}

export function useDeleteJournal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/comptabilite/journaux/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "journaux"] }),
  });
}

// ---------------------------------------------------------------------------
// Hooks — Comptes Tiers
// ---------------------------------------------------------------------------
export interface CompteTiersFilters {
  tiers_type?: string;
  search?: string;
}

export function useComptesTiers(filters?: CompteTiersFilters) {
  return useQuery<CompteTiers[]>({
    queryKey: ["comptabilite", "tiers", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.tiers_type) params.set("tiers_type", filters.tiers_type);
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/comptabilite/tiers${qs ? `?${qs}` : ""}`);
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Écritures Comptables
// ---------------------------------------------------------------------------
export function useEcritures(filters?: EcrituresFilters) {
  return useQuery<EcritureComptableListOut[]>({
    queryKey: ["comptabilite", "ecritures", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.journal_id) params.set("journal_id", String(filters.journal_id));
      if (filters?.date_debut) params.set("date_debut", filters.date_debut);
      if (filters?.date_fin) params.set("date_fin", filters.date_fin);
      if (filters?.status) params.set("status", filters.status);
      if (filters?.search) params.set("search", filters.search);
      const qs = params.toString();
      return apiFetch(`/comptabilite/ecritures${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useEcriture(id: number) {
  return useQuery<EcritureComptableOut>({
    queryKey: ["comptabilite", "ecriture", id],
    queryFn: () => apiFetch(`/comptabilite/ecritures/${id}`),
    enabled: id > 0,
  });
}

export function useCreateEcriture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: EcritureComptableIn) =>
      apiFetch<EcritureComptableOut>("/comptabilite/ecritures", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecritures"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "comptes"] });
    },
  });
}

export function useValidateEcriture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<EcritureComptableOut>(`/comptabilite/ecritures/${id}/validate`, {
        method: "POST",
      }),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecriture", id] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecritures"] });
    },
  });
}

export function useDeleteEcriture() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/comptabilite/ecritures/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecritures"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "comptes"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Grand Livre
// ---------------------------------------------------------------------------
export function useGrandLivre(compteId: number, filters?: GrandLivreFilters) {
  return useQuery<LigneEcritureOut[]>({
    queryKey: ["comptabilite", "grand-livre", compteId, filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.date_debut) params.set("date_debut", filters.date_debut);
      if (filters?.date_fin) params.set("date_fin", filters.date_fin);
      if (filters?.non_lettre_only) params.set("non_lettre_only", "true");
      const qs = params.toString();
      return apiFetch(`/comptabilite/grand-livre/${compteId}${qs ? `?${qs}` : ""}`);
    },
    enabled: compteId > 0,
  });
}

// ---------------------------------------------------------------------------
// Hooks — Balance
// ---------------------------------------------------------------------------
export function useBalance(filters?: BalanceFilters) {
  return useQuery<BalanceCompteOut[]>({
    queryKey: ["comptabilite", "balance", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.date_debut) params.set("date_debut", filters.date_debut);
      if (filters?.date_fin) params.set("date_fin", filters.date_fin);
      if (filters?.compte_debut) params.set("compte_debut", filters.compte_debut);
      if (filters?.compte_fin) params.set("compte_fin", filters.compte_fin);
      const qs = params.toString();
      return apiFetch(`/comptabilite/balance${qs ? `?${qs}` : ""}`);
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Lettrage
// ---------------------------------------------------------------------------
export function useLignesNonLettrees(compteTiersId: number) {
  return useQuery<LigneEcritureOut[]>({
    queryKey: ["comptabilite", "lettrage", "non-lettrees", compteTiersId],
    queryFn: () => apiFetch(`/comptabilite/lettrage/non-lettrees/${compteTiersId}`),
    enabled: compteTiersId > 0,
  });
}

export function useLettrages(filters?: { compte_id?: number; compte_tiers_id?: number }) {
  return useQuery<LettrageOut[]>({
    queryKey: ["comptabilite", "lettrages", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.compte_id) params.set("compte_id", String(filters.compte_id));
      if (filters?.compte_tiers_id) params.set("compte_tiers_id", String(filters.compte_tiers_id));
      const qs = params.toString();
      return apiFetch(`/comptabilite/lettrages${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useLettrer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ligneIds: number[]) =>
      apiFetch<LettrageOut>("/comptabilite/lettrage", {
        method: "POST",
        body: JSON.stringify({ ligne_ids: ligneIds }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "lettrage"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "lettrages"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecritures"] });
    },
  });
}

export function useDelettrer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (lettrageId: number) =>
      apiFetch(`/comptabilite/lettrage/${lettrageId}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "lettrage"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "lettrages"] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "ecritures"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Rapprochement Bancaire
// ---------------------------------------------------------------------------
export function useRapprochements(compteBanqueId?: number) {
  return useQuery<RapprochementBancaireOut[]>({
    queryKey: ["comptabilite", "rapprochements", compteBanqueId],
    queryFn: () => {
      const params = new URLSearchParams();
      if (compteBanqueId) params.set("compte_banque_id", String(compteBanqueId));
      const qs = params.toString();
      return apiFetch(`/comptabilite/rapprochements${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useRapprochement(id: number) {
  return useQuery<RapprochementBancaireOut>({
    queryKey: ["comptabilite", "rapprochement", id],
    queryFn: () => apiFetch(`/comptabilite/rapprochements/${id}`),
    enabled: id > 0,
  });
}

export function useCreateRapprochement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RapprochementBancaireIn) =>
      apiFetch<RapprochementBancaireOut>("/comptabilite/rapprochements", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "rapprochements"] }),
  });
}

export function useLignesRapprochement(rapprochementId: number) {
  return useQuery<LigneRapprochementOut[]>({
    queryKey: ["comptabilite", "rapprochement", rapprochementId, "lignes"],
    queryFn: () => apiFetch(`/comptabilite/rapprochements/${rapprochementId}/lignes`),
    enabled: rapprochementId > 0,
  });
}

export function usePointerLigne() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ rapprochementId, ligneEcritureId, isPointe }: {
      rapprochementId: number;
      ligneEcritureId: number;
      isPointe: boolean;
    }) =>
      apiFetch<LigneRapprochementOut>(
        `/comptabilite/rapprochements/${rapprochementId}/pointer`,
        {
          method: "POST",
          body: JSON.stringify({ ligne_ecriture_id: ligneEcritureId, is_pointe: isPointe }),
        },
      ),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "rapprochement", vars.rapprochementId] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "rapprochement", vars.rapprochementId, "lignes"] });
    },
  });
}

export function useCloturerRapprochement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rapprochementId: number) =>
      apiFetch<RapprochementBancaireOut>(
        `/comptabilite/rapprochements/${rapprochementId}/cloturer`,
        { method: "POST" },
      ),
    onSuccess: (_, id) => {
      qc.invalidateQueries({ queryKey: ["comptabilite", "rapprochement", id] });
      qc.invalidateQueries({ queryKey: ["comptabilite", "rapprochements"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Taxes
// ---------------------------------------------------------------------------
export function useTaxes(filters?: { tax_type?: string; is_active?: boolean }) {
  return useQuery<TaxOut[]>({
    queryKey: ["comptabilite", "taxes", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.tax_type) params.set("tax_type", filters.tax_type);
      if (filters?.is_active !== undefined) params.set("is_active", String(filters.is_active));
      const qs = params.toString();
      return apiFetch(`/comptabilite/taxes${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useCreateTax() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TaxIn) =>
      apiFetch<TaxOut>("/comptabilite/taxes", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "taxes"] }),
  });
}

export function useUpdateTax() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: TaxUpdateIn }) =>
      apiFetch<TaxOut>(`/comptabilite/taxes/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "taxes"] }),
  });
}

export function useDeleteTax() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/comptabilite/taxes/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["comptabilite", "taxes"] }),
  });
}

// ---------------------------------------------------------------------------
// Types — Échéancier (Aged Receivables / Payables)
// ---------------------------------------------------------------------------
export interface EcheancierLigne {
  ligne_id: number;
  date_ecriture: string;
  date_echeance: string;
  numero_piece: string;
  journal_code: string;
  libelle: string;
  montant: string;
  days_overdue: number;
}

export interface EcheancierTiers {
  tiers_id: number;
  tiers_numero: string;
  tiers_intitule: string;
  total: string;
  non_echu: string;
  j_0_30: string;
  j_31_60: string;
  j_61_90: string;
  j_plus_90: string;
  lignes: EcheancierLigne[];
}

// ---------------------------------------------------------------------------
// Hooks — Échéancier
// ---------------------------------------------------------------------------
export function useEcheancier(tiersType: "client" | "fournisseur") {
  return useQuery<EcheancierTiers[]>({
    queryKey: ["comptabilite", "echeancier", tiersType],
    queryFn: () => apiFetch(`/comptabilite/echeancier?tiers_type=${tiersType}`),
  });
}
