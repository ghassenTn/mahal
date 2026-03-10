import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";
import { Pencil, Loader2, Save, Shield, Mail, User } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useUpdateUser } from "@/hooks/use-users";
import { ROLE_LABELS, ROLE_DESCRIPTIONS } from "./constants";
import type { ShopMember } from "@/lib/api";

interface EditUserSheetProps {
  member: ShopMember | null;
  onOpenChange: (open: boolean) => void;
}

export default function EditUserSheet({ member, onOpenChange }: EditUserSheetProps) {
  const open = member !== null;
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"manager" | "cashier">("cashier");
  const updateUser = useUpdateUser();

  useEffect(() => {
    if (member) {
      setEmail(member.email ?? "");
      setRole((member.role === "manager" ? "manager" : "cashier") as "manager" | "cashier");
    }
  }, [member]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!member) return;
    updateUser.mutate(
      { userId: member.id, data: { email: email.trim(), role } },
      {
        onSuccess: () => {
          toast.success("Utilisateur mis à jour", {
            description: `${member.username} → ${ROLE_LABELS[role]}`,
          });
          onOpenChange(false);
        },
        onError: (err: any) => {
          toast.error("Erreur", {
            description: err?.detail ?? "Impossible de modifier l'utilisateur",
          });
        },
      },
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-[480px] p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="px-6 py-4 border-b border-border space-y-0">
          <SheetTitle className="flex items-center gap-2 text-sm">
            <Pencil size={16} className="text-primary" />
            Modifier — {member?.username}
          </SheetTitle>
          <SheetDescription className="sr-only">
            Modifier les informations de l'utilisateur
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5 scrollbar-thin">
            {/* Username (read-only) */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <User size={12} className="text-muted-foreground" />
                Nom d'utilisateur
              </label>
              <input
                value={member?.username ?? ""}
                disabled
                className="w-full px-3 py-2 rounded-lg border border-border bg-muted/50 text-sm text-muted-foreground cursor-not-allowed"
              />
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Mail size={12} className="text-muted-foreground" />
                Adresse email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ex: ahmed@boutique.tn"
                className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Role */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Shield size={12} className="text-muted-foreground" />
                Rôle
              </label>
              <div className="grid grid-cols-2 gap-3">
                {(["manager", "cashier"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={`flex flex-col items-center gap-1.5 px-4 py-3 rounded-lg border transition-all text-center ${
                      role === r
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : "border-border bg-muted/20 hover:border-muted-foreground/30"
                    }`}
                  >
                    <Shield
                      size={16}
                      className={role === r ? "text-primary" : "text-muted-foreground"}
                    />
                    <span
                      className={`text-xs font-medium ${role === r ? "text-primary" : "text-muted-foreground"}`}
                    >
                      {ROLE_LABELS[r]}
                    </span>
                    <span className="text-[10px] text-muted-foreground leading-tight">
                      {ROLE_DESCRIPTIONS[r]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border shrink-0">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={updateUser.isPending}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-sm"
            >
              {updateUser.isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Save size={13} />
              )}
              {updateUser.isPending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
