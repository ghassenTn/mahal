import { useState } from "react";
import {
  Trash2,
  Loader2,
  RotateCcw,
  AlertTriangle,
  Package,
  Search,
  X,
} from "lucide-react";
import {
  useTrashedProducts,
  useRestoreProduct,
  usePermanentlyDeleteProduct,
  useEmptyTrash,
  type Product,
} from "@/hooks/use-catalog";
import { useSettings } from "@/hooks/use-settings";
import { toast } from "sonner";
import { ConfirmDialog, EmptyState } from "./CategoriesTab";
import { useTablePagination, TablePagination } from "./TablePagination";
import type { ApiError } from "@/lib/api";

function formatPrice(v: string | number) {
  return Number(v).toLocaleString("fr-TN", { style: "currency", currency: "TND" });
}

function productLabel(p: Product) {
  const parts: string[] = [];
  if (p.product_model) parts.push(p.product_model.name);
  if (p.color) parts.push(p.color);
  if (p.storage) parts.push(p.storage);
  if (p.ram) parts.push(`${p.ram} RAM`);
  return parts.length > 0 ? parts.join(" · ") : p.name || p.barcode || `#${p.id}`;
}

export function TrashTab() {
  const { data: settings } = useSettings();
  const trashEnabled = settings?.trash_enabled ?? true;

  const { data: trashedProducts = [], isLoading } = useTrashedProducts();
  const restoreMut = useRestoreProduct();
  const permanentDeleteMut = usePermanentlyDeleteProduct();
  const emptyTrashMut = useEmptyTrash();

  const [permDeleteTarget, setPermDeleteTarget] = useState<Product | null>(null);
  const [emptyTrashConfirm, setEmptyTrashConfirm] = useState(false);
  const [search, setSearch] = useState("");

  const filtered = search.trim()
    ? trashedProducts.filter((p) => {
        const q = search.toLowerCase();
        return (
          p.name?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q) ||
          p.product_model?.name.toLowerCase().includes(q) ||
          p.product_model?.brand.name.toLowerCase().includes(q) ||
          p.category?.name.toLowerCase().includes(q)
        );
      })
    : trashedProducts;

  const pagination = useTablePagination(filtered);

  const handleRestore = async (product: Product) => {
    try {
      await restoreMut.mutateAsync(product.id);
      toast.success("Produit restauré");
    } catch (err) {
      toast.error((err as ApiError).detail ?? "Erreur de restauration");
    }
  };

  const handlePermanentDelete = async () => {
    if (!permDeleteTarget) return;
    try {
      await permanentDeleteMut.mutateAsync(permDeleteTarget.id);
      setPermDeleteTarget(null);
      toast.success("Produit supprimé définitivement");
    } catch (err) {
      setPermDeleteTarget(null);
      toast.error((err as ApiError).detail ?? "Erreur de suppression");
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const result = await emptyTrashMut.mutateAsync();
      setEmptyTrashConfirm(false);
      toast.success(`${(result as { deleted: number }).deleted} produit(s) supprimé(s) définitivement`);
    } catch (err) {
      setEmptyTrashConfirm(false);
      toast.error((err as ApiError).detail ?? "Erreur");
    }
  };

  if (!trashEnabled) {
    return (
      <EmptyState
        icon={<Trash2 size={28} />}
        title="Corbeille désactivée"
        description="Activez la corbeille dans les paramètres du catalogue pour utiliser cette fonctionnalité."
      />
    );
  }

  return (
    <>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-destructive/10 flex items-center justify-center">
            <Trash2 size={18} className="text-destructive" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground tracking-tight">
              Corbeille
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {trashedProducts.length} produit{trashedProducts.length !== 1 ? "s" : ""} dans la corbeille
            </p>
          </div>
        </div>

        {trashedProducts.length > 0 && (
          <button
            onClick={() => setEmptyTrashConfirm(true)}
            disabled={emptyTrashMut.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-destructive border border-destructive/30 hover:bg-destructive/10 transition-colors disabled:opacity-50"
          >
            <AlertTriangle size={13} />
            Vider la corbeille
          </button>
        )}
      </div>

      {/* Search */}
      {trashedProducts.length > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-muted/30 mb-4">
          <Search size={14} className="text-muted-foreground shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher dans la corbeille…"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X size={12} />
            </button>
          )}
        </div>
      )}

      {/* Content */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      ) : trashedProducts.length === 0 ? (
        <EmptyState
          icon={<Trash2 size={28} />}
          title="La corbeille est vide"
          description="Les produits supprimés apparaîtront ici. Vous pourrez les restaurer ou les supprimer définitivement."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={28} />}
          title="Aucun résultat"
          description="Aucun produit ne correspond à votre recherche."
        />
      ) : (
        <div className="border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="text-left px-4 py-2.5 font-semibold">Produit</th>
                <th className="text-left px-4 py-2.5 font-semibold hidden sm:table-cell">Marque / Modèle</th>
                <th className="text-right px-4 py-2.5 font-semibold hidden md:table-cell">Prix</th>
                <th className="text-left px-4 py-2.5 font-semibold hidden lg:table-cell">Supprimé le</th>
                <th className="text-center px-4 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {pagination.paginatedItems.map((product) => (
                <tr key={product.id} className="group hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                        <Package size={14} className="text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate max-w-[200px]">
                          {product.name || product.barcode || `#${product.id}`}
                        </div>
                        {product.category && (
                          <span className="text-[11px] text-muted-foreground">{product.category.name}</span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground hidden sm:table-cell">
                    {product.product_model
                      ? `${product.product_model.brand.name} — ${product.product_model.name}`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground hidden md:table-cell">
                    {formatPrice(product.price)}
                  </td>
                  <td className="px-4 py-3 text-sm text-muted-foreground hidden lg:table-cell">
                    {product.trashed_at
                      ? new Date(product.trashed_at).toLocaleDateString("fr-TN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => handleRestore(product)}
                        disabled={restoreMut.isPending}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-emerald-500 hover:bg-emerald-500/10 border border-emerald-500/20 transition-colors disabled:opacity-50"
                        title="Restaurer"
                      >
                        <RotateCcw size={12} />
                        Restaurer
                      </button>
                      <button
                        onClick={() => setPermDeleteTarget(product)}
                        disabled={permanentDeleteMut.isPending}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-50"
                        title="Supprimer définitivement"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            from={pagination.from}
            to={pagination.to}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            noun="produit"
          />
        </div>
      )}

      {/* Permanent delete confirm */}
      <ConfirmDialog
        open={!!permDeleteTarget}
        onClose={() => setPermDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        title="Supprimer définitivement"
        message={`"${permDeleteTarget ? productLabel(permDeleteTarget) : ""}" sera supprimé définitivement. Cette action est irréversible.`}
        loading={permanentDeleteMut.isPending}
      />

      {/* Empty trash confirm */}
      <ConfirmDialog
        open={emptyTrashConfirm}
        onClose={() => setEmptyTrashConfirm(false)}
        onConfirm={handleEmptyTrash}
        title="Vider la corbeille"
        message={`Tous les produits dans la corbeille (${trashedProducts.length}) seront supprimés définitivement. Cette action est irréversible.`}
        loading={emptyTrashMut.isPending}
      />
    </>
  );
}
