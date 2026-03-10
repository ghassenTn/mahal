import { useState } from "react";
import { Loader2, Store } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";

interface CreateShopDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after successful creation — receives the API result */
  onCreated: (result: { access: string; refresh: string; shop: { id: number; name: string; slug: string; role: string } }) => void;
}

export function CreateShopDrawer({ open, onOpenChange, onCreated }: CreateShopDrawerProps) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Le nom est requis.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { apiCreateShop } = await import("@/lib/api");
      const result = await apiCreateShop(trimmed);
      setName("");
      onOpenChange(false);
      onCreated(result);
    } catch (err: any) {
      setError(err?.detail ?? "Erreur lors de la création.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader className="pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
              <Store size={18} className="text-primary" />
            </div>
            <div>
              <SheetTitle className="text-lg">Nouvelle boutique</SheetTitle>
              <SheetDescription className="text-[13px]">
                Créez un nouvel espace pour gérer une boutique ou une branche.
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Shop name */}
          <div className="space-y-2">
            <label
              htmlFor="shop-name"
              className="text-sm font-medium text-foreground"
            >
              Nom de la boutique
            </label>
            <Input
              id="shop-name"
              placeholder="Ex: Boutique Sfax Centre"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              disabled={loading}
              autoFocus
              className="h-11"
            />
            {error && (
              <p className="text-xs text-destructive">{error}</p>
            )}
          </div>

          {/* Hint */}
          <div className="rounded-lg bg-muted/50 border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              Vous serez automatiquement basculé vers cette boutique après la création.
              Vous pourrez revenir à vos autres boutiques via le sélecteur en haut.
            </p>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="w-full h-11 rounded-lg bg-primary text-primary-foreground text-sm font-semibold
              hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Création…
              </>
            ) : (
              "Créer la boutique"
            )}
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
