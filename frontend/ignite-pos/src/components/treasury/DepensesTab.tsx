/**
 * DepensesTab — Expense management.
 * List expenses with filters, create/edit/delete expenses.
 */
import { useState, useMemo } from "react";
import {
  Loader2,
  Plus,
  X,
  Search,
  Pencil,
  Trash2,
  Calendar,
  Tag,
  ArrowDownCircle,
  Receipt,
  Filter,
} from "lucide-react";
import {
  useExpenses,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
  useExpenseCategories,
  useCreateExpenseCategory,
  useUpdateExpenseCategory,
  useDeleteExpenseCategory,
  useAccounts,
  type Expense,
  type ExpenseIn,
  type ExpenseUpdateIn,
  type ExpenseCategory,
  type ExpenseCategoryIn,
} from "@/hooks/use-treasury";
import { toast } from "sonner";

function fmt(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("fr-TN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/* ── Expense Form Dialog ────────────────────────────────────── */
function ExpenseFormDialog({
  expense,
  categories,
  accounts,
  onSave,
  isLoading,
  onClose,
}: {
  expense?: Expense;
  categories: ExpenseCategory[];
  accounts: { id: number; name: string; account_type: string }[];
  onSave: (data: ExpenseIn | ExpenseUpdateIn) => void;
  isLoading: boolean;
  onClose: () => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(expense?.date ?? today);
  const [categoryId, setCategoryId] = useState<number | "">(expense?.category_id ?? "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [amount, setAmount] = useState(expense?.amount ?? "");
  const [tvaAmount, setTvaAmount] = useState(expense?.tva_amount ?? "0");
  const [sourceId, setSourceId] = useState<number | "">(expense?.payment_source_id ?? (accounts[0]?.id ?? ""));
  const [reference, setReference] = useState(expense?.reference ?? "");
  const [notes, setNotes] = useState(expense?.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) { toast.error("Description obligatoire"); return; }
    if (!amount || Number(amount) <= 0) { toast.error("Montant invalide"); return; }
    if (!sourceId) { toast.error("Source de paiement obligatoire"); return; }

    const data: any = {
      date,
      category_id: categoryId || null,
      description: description.trim(),
      amount: Number(amount),
      tva_amount: Number(tvaAmount) || 0,
      payment_source_id: Number(sourceId),
      reference: reference.trim(),
      notes: notes.trim(),
    };
    onSave(data);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">
            {expense ? "Modifier la dépense" : "Nouvelle dépense"}
          </h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Catégorie</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
              >
                <option value="">— Sans catégorie —</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Description *</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Facture STEG, Loyer Janvier…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Montant HT (DT) *</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.000"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground mb-1 block">TVA (DT)</label>
              <input
                type="number"
                step="0.001"
                min="0"
                value={tvaAmount}
                onChange={(e) => setTvaAmount(e.target.value)}
                placeholder="0.000"
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm tabular-nums"
              />
            </div>
          </div>

          {amount && (
            <div className="text-xs text-muted-foreground">
              Total TTC: <span className="font-semibold text-foreground">{fmt(Number(amount) + Number(tvaAmount || 0))} DT</span>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Source de paiement *</label>
            <select
              value={sourceId}
              onChange={(e) => setSourceId(Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">— Choisir —</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.account_type === "cash" ? "Espèces" : a.account_type === "bank" ? "Banque" : "Intermédiaire"})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Référence</label>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="N° facture, reçu…"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes complémentaires…"
              rows={2}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md text-sm text-muted-foreground hover:bg-muted transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-4 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2"
            >
              {isLoading && <Loader2 size={14} className="animate-spin" />}
              {expense ? "Enregistrer" : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Category Manager Dialog ────────────────────────────────── */
function CategoryManagerDialog({
  categories,
  onClose,
}: {
  categories: ExpenseCategory[];
  onClose: () => void;
}) {
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const createCategory = useCreateExpenseCategory();
  const updateCategory = useUpdateExpenseCategory();
  const deleteCategory = useDeleteExpenseCategory();

  const handleCreate = () => {
    if (!newName.trim()) return;
    createCategory.mutate(
      { name: newName.trim(), description: newDesc.trim() },
      {
        onSuccess: () => { setNewName(""); setNewDesc(""); toast.success("Catégorie créée"); },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const handleUpdate = (id: number) => {
    updateCategory.mutate(
      { id, data: { name: editName.trim(), description: editDesc.trim() } },
      {
        onSuccess: () => { setEditingId(null); toast.success("Catégorie modifiée"); },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Supprimer cette catégorie ?")) return;
    deleteCategory.mutate(id, {
      onSuccess: () => toast.success("Catégorie supprimée"),
      onError: (err) => toast.error(err.message || "Erreur"),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-card border border-border rounded-xl shadow-xl w-full max-w-md p-6 max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">Catégories de dépenses</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X size={16} />
          </button>
        </div>

        {/* Add form */}
        <div className="flex gap-2 mb-4">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nom de la catégorie…"
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            className="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
          <button
            onClick={handleCreate}
            disabled={!newName.trim() || createCategory.isPending}
            className="px-3 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {createCategory.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto space-y-1">
          {categories.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">Aucune catégorie</p>
          ) : (
            categories.map((cat) => (
              <div key={cat.id} className="flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-background">
                {editingId === cat.id ? (
                  <>
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleUpdate(cat.id)}
                      className="flex-1 rounded border border-border bg-muted px-2 py-1 text-sm"
                      autoFocus
                    />
                    <button onClick={() => handleUpdate(cat.id)} className="text-primary hover:text-primary/80">
                      <Plus size={14} />
                    </button>
                    <button onClick={() => setEditingId(null)} className="text-muted-foreground hover:text-foreground">
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <>
                    <Tag size={12} className="text-muted-foreground shrink-0" />
                    <span className="flex-1 text-sm">{cat.name}</span>
                    {cat.description && (
                      <span className="text-xs text-muted-foreground truncate max-w-[120px]">{cat.description}</span>
                    )}
                    <button
                      onClick={() => { setEditingId(cat.id); setEditName(cat.name); setEditDesc(cat.description); }}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      onClick={() => handleDelete(cat.id)}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ── Main DepensesTab ───────────────────────────────────────── */
export function DepensesTab() {
  const { data: categories = [] } = useExpenseCategories();
  const { data: accounts = [] } = useAccounts({ active: true });

  const [filterCategory, setFilterCategory] = useState<number | "">("");
  const [filterSource, setFilterSource] = useState<number | "">("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [search, setSearch] = useState("");

  const { data: expenses = [], isLoading } = useExpenses({
    categoryId: filterCategory || undefined,
    sourceId: filterSource || undefined,
    dateFrom: filterDateFrom || undefined,
    dateTo: filterDateTo || undefined,
    search: search || undefined,
  });

  const createExpense = useCreateExpense();
  const updateExpense = useUpdateExpense();
  const deleteExpense = useDeleteExpense();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [showCategoriesDialog, setShowCategoriesDialog] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const handleCreate = (data: ExpenseIn) => {
    createExpense.mutate(data as ExpenseIn, {
      onSuccess: () => {
        toast.success("Dépense enregistrée");
        setShowCreateDialog(false);
      },
      onError: (err) => toast.error(err.message || "Erreur"),
    });
  };

  const handleUpdate = (data: ExpenseUpdateIn) => {
    if (!editingExpense) return;
    updateExpense.mutate(
      { id: editingExpense.id, data: data as ExpenseUpdateIn },
      {
        onSuccess: () => {
          toast.success("Dépense modifiée");
          setEditingExpense(null);
        },
        onError: (err) => toast.error(err.message || "Erreur"),
      },
    );
  };

  const handleDelete = (id: number) => {
    if (!confirm("Supprimer cette dépense ?")) return;
    deleteExpense.mutate(id, {
      onSuccess: () => toast.success("Dépense supprimée"),
      onError: (err) => toast.error(err.message || "Erreur"),
    });
  };

  const totalFiltered = useMemo(
    () => expenses.reduce((sum, e) => sum + Number(e.total_amount), 0),
    [expenses],
  );

  const hasActiveFilters = !!filterCategory || !!filterSource || !!filterDateFrom || !!filterDateTo;

  return (
    <div className="space-y-4 p-1">
      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Search */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-background flex-1 min-w-[200px] max-w-[320px]">
          <Search size={13} className="text-muted-foreground shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {search && (
            <button onClick={() => setSearch("")} className="text-muted-foreground hover:text-foreground">
              <X size={12} />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
            hasActiveFilters
              ? "border-primary/30 bg-primary/5 text-primary"
              : "border-border text-muted-foreground hover:bg-muted"
          }`}
        >
          <Filter size={12} />
          Filtres
          {hasActiveFilters && (
            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          )}
        </button>

        <div className="flex-1" />

        <button
          onClick={() => setShowCategoriesDialog(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-border text-muted-foreground hover:bg-muted transition-colors"
        >
          <Tag size={12} /> Catégories
        </button>

        <button
          onClick={() => setShowCreateDialog(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus size={12} /> Nouvelle dépense
        </button>
      </div>

      {/* Filters panel */}
      {showFilters && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg border border-border bg-muted/20">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Catégorie</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
            >
              <option value="">Toutes</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Source</label>
            <select
              value={filterSource}
              onChange={(e) => setFilterSource(e.target.value ? Number(e.target.value) : "")}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
            >
              <option value="">Toutes</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Du</label>
            <input
              type="date"
              value={filterDateFrom}
              onChange={(e) => setFilterDateFrom(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground mb-1 block">Au</label>
            <input
              type="date"
              value={filterDateTo}
              onChange={(e) => setFilterDateTo(e.target.value)}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs"
            />
          </div>
          {hasActiveFilters && (
            <div className="col-span-full flex justify-end">
              <button
                onClick={() => {
                  setFilterCategory("");
                  setFilterSource("");
                  setFilterDateFrom("");
                  setFilterDateTo("");
                }}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>
      )}

      {/* Summary */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{expenses.length} dépense{expenses.length !== 1 ? "s" : ""}</span>
        <span className="font-semibold text-foreground tabular-nums">
          Total: {fmt(totalFiltered)} DT
        </span>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 size={20} className="animate-spin text-muted-foreground" />
        </div>
      ) : expenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <Receipt size={32} className="text-muted-foreground/30 mb-3" />
          <p className="text-sm text-muted-foreground">Aucune dépense trouvée</p>
          <p className="text-xs text-muted-foreground mt-1">
            {hasActiveFilters ? "Modifiez vos filtres" : "Créez votre première dépense"}
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Date</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Description</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Catégorie</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">Source</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Montant</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">TVA</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">Total TTC</th>
                <th className="px-3 py-2 text-center text-xs font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((exp) => (
                <tr key={exp.id} className="border-b border-border hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2.5 text-muted-foreground text-xs tabular-nums">{fmtDate(exp.date)}</td>
                  <td className="px-3 py-2.5 font-medium max-w-[200px] truncate">{exp.description}</td>
                  <td className="px-3 py-2.5">
                    {exp.category_name ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-muted text-muted-foreground border border-border">
                        <Tag size={9} /> {exp.category_name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/50 text-xs">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground text-xs">{exp.payment_source_name}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{fmt(exp.amount)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-muted-foreground">
                    {Number(exp.tva_amount) > 0 ? fmt(exp.tva_amount) : "—"}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums font-semibold text-destructive">{fmt(exp.total_amount)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => setEditingExpense(exp)}
                        className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={() => handleDelete(exp.id)}
                        className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Dialogs */}
      {showCreateDialog && (
        <ExpenseFormDialog
          categories={categories}
          accounts={accounts}
          onSave={(data) => handleCreate(data as ExpenseIn)}
          isLoading={createExpense.isPending}
          onClose={() => setShowCreateDialog(false)}
        />
      )}
      {editingExpense && (
        <ExpenseFormDialog
          expense={editingExpense}
          categories={categories}
          accounts={accounts}
          onSave={(data) => handleUpdate(data as ExpenseUpdateIn)}
          isLoading={updateExpense.isPending}
          onClose={() => setEditingExpense(null)}
        />
      )}
      {showCategoriesDialog && (
        <CategoryManagerDialog
          categories={categories}
          onClose={() => setShowCategoriesDialog(false)}
        />
      )}
    </div>
  );
}
