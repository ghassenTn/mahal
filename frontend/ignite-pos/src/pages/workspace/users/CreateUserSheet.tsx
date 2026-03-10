import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Users,
  Loader2,
  Save,
  Shield,
  Mail,
  User,
  Eye,
  EyeOff,
  Key,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { useCreateUser } from "@/hooks/use-users";
import { ROLE_LABELS, ROLE_DESCRIPTIONS } from "./constants";

interface CreateUserSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CreateUserSheet({ open, onOpenChange }: CreateUserSheetProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"manager" | "cashier">("cashier");
  const [showPassword, setShowPassword] = useState(false);
  const createUser = useCreateUser();

  useEffect(() => {
    if (open) {
      setUsername("");
      setPassword("");
      setEmail("");
      setRole("cashier");
      setShowPassword(false);
    }
  }, [open]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createUser.mutate(
      { username: username.trim(), password, email: email.trim(), role },
      {
        onSuccess: () => {
          toast.success("Utilisateur créé", {
            description: `${username} a été ajouté en tant que ${ROLE_LABELS[role]}`,
          });
          onOpenChange(false);
        },
        onError: (err: any) => {
          toast.error("Erreur", {
            description: err?.detail ?? "Impossible de créer l'utilisateur",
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
            <Users size={16} className="text-primary" />
            Ajouter un utilisateur
          </SheetTitle>
          <SheetDescription className="sr-only">
            Créer un nouvel utilisateur dans votre boutique
          </SheetDescription>
        </SheetHeader>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-5 scrollbar-thin">
            {/* Username */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <User size={12} className="text-muted-foreground" />
                Nom d'utilisateur <span className="text-destructive">*</span>
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ex: ahmed_caisse"
                required
                autoFocus
                className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
              />
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Key size={12} className="text-muted-foreground" />
                Mot de passe <span className="text-destructive">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={4}
                  className="w-full px-3 py-2 pr-10 rounded-lg border border-border bg-muted/30 text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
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
                Rôle <span className="text-destructive">*</span>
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

            {/* Info */}
            <div className="rounded-lg border border-border bg-muted/20 p-3">
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                L'utilisateur pourra se connecter avec le nom d'utilisateur et le mot de passe que
                vous définissez. Vous pourrez modifier son rôle ou le désactiver à tout moment.
              </p>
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
              disabled={createUser.isPending || !username.trim() || !password}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-sm"
            >
              {createUser.isPending ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Save size={13} />
              )}
              {createUser.isPending ? "Création…" : "Créer l'utilisateur"}
            </button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
