import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Users,
  Plus,
  Search,
  X,
  Loader2,
  Shield,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { useShopUsers, useUpdateUser } from "@/hooks/use-users";
import type { ShopMember } from "@/lib/api";
import { ROLE_LABELS, ROLE_COLORS } from "./users/constants";
import CreateUserSheet from "./users/CreateUserSheet";
import EditUserSheet from "./users/EditUserSheet";
import DeleteUserDialog from "./users/DeleteUserDialog";

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ShopMember | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ShopMember | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: members = [], isLoading } = useShopUsers(debouncedSearch);
  const canManage = currentUser?.role === "owner" || currentUser?.role === "manager";

  return (
    <div className="w-full space-y-8">

      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Équipe & Accès</h1>
          <p className="text-[14px] text-muted-foreground mt-1.5">
            Gérez qui a accès à votre boutique et définir leurs permissions.
          </p>
        </div>
        {canManage && (
          <button
            onClick={() => setCreateOpen(true)}
            className="h-[36px] inline-flex items-center gap-2 px-4 rounded-lg text-[13px] font-semibold text-primary-foreground bg-primary hover:bg-primary/90 transition-colors shadow-sm"
          >
            <Plus size={16} />
            Inviter un membre
          </button>
        )}
      </div>

      <hr className="border-border" />

      {/* ── Toolbar & Table ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="relative w-full max-w-[320px]">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par nom, email…"
              className="h-[36px] w-full pl-9 pr-9 rounded-lg border border-border bg-background text-[13px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-colors shadow-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="text-[13px] text-muted-foreground font-medium hidden sm:block">
            {members.length} membre{members.length !== 1 ? "s" : ""}
          </div>
        </div>

        <div className="rounded-[12px] border border-border bg-card shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px] whitespace-nowrap">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                  <th className="px-5 py-3.5 font-semibold">Utilisateur</th>
                  <th className="px-5 py-3.5 font-semibold hidden sm:table-cell">Email</th>
                  <th className="px-5 py-3.5 font-semibold">Rôle</th>
                  <th className="px-5 py-3.5 font-semibold">Statut</th>
                  <th className="px-5 py-3.5 font-semibold hidden md:table-cell">Date d'ajout</th>
                  {canManage && <th className="px-5 py-3.5 w-[60px]"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <Loader2 size={24} className="animate-spin mx-auto mb-3" />
                      <p className="text-[13px] font-medium">Chargement de l'équipe...</p>
                    </td>
                  </tr>
                ) : members.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                      <div className="w-12 h-12 bg-muted rounded-full flex items-center justify-center mx-auto mb-3 border border-border">
                        <Users size={20} className="text-muted-foreground/50" />
                      </div>
                      <p className="text-[14px] font-medium text-foreground mb-1">Aucun membre trouvé</p>
                      <p className="text-[13px]">Essayez de modifier votre recherche ou invitez quelqu'un.</p>
                    </td>
                  </tr>
                ) : (
                  members.map((member) => {
                    const isOwner = member.role === "owner";
                    const isSelf = member.id === currentUser?.id;

                    return (
                      <tr key={member.id} className="hover:bg-muted/30 transition-colors group">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${member.is_active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground border border-border"
                              }`}>
                              {member.username.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-foreground flex items-center gap-2">
                                {member.username}
                                {isSelf && (
                                  <span className="px-1.5 py-0.5 rounded-[4px] text-[10px] font-bold uppercase tracking-wider bg-secondary text-secondary-foreground border border-border">
                                    Vous
                                  </span>
                                )}
                              </div>
                              <div className="text-[12px] text-muted-foreground sm:hidden mt-0.5">
                                {member.email || "Sans email"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-muted-foreground hidden sm:table-cell">
                          {member.email || "—"}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 h-6 rounded-md text-[11px] font-semibold border ${ROLE_COLORS[member.role] ?? ROLE_COLORS.cashier}`}>
                            <Shield size={12} className="opacity-70" />
                            {ROLE_LABELS[member.role] ?? member.role}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-1.5">
                            {member.is_active ? (
                              <>
                                <CheckCircle2 size={14} className="text-emerald-500" />
                                <span className="text-[13px] font-medium text-foreground">Actif</span>
                              </>
                            ) : (
                              <>
                                <XCircle size={14} className="text-muted-foreground" />
                                <span className="text-[13px] font-medium text-muted-foreground">Inactif</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3 text-muted-foreground hidden md:table-cell">
                          {new Date(member.date_joined).toLocaleDateString("fr-TN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        {canManage && (
                          <td className="px-5 py-3 text-right">
                            {!isOwner && !isSelf && (
                              <ActionMenu
                                member={member}
                                onEdit={() => setEditTarget(member)}
                                onDelete={() => setDeleteTarget(member)}
                              />
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Sheets & Dialogs */}
      <CreateUserSheet open={createOpen} onOpenChange={setCreateOpen} />
      <EditUserSheet member={editTarget} onOpenChange={() => setEditTarget(null)} />
      <DeleteUserDialog member={deleteTarget} onOpenChange={() => setDeleteTarget(null)} />
    </div>
  );
}

// ── Action Menu ──

function ActionMenu({
  member,
  onEdit,
  onDelete,
}: {
  member: ShopMember;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const updateUser = useUpdateUser();

  const toggleActive = () => {
    updateUser.mutate(
      { userId: member.id, data: { is_active: !member.is_active } },
      {
        onSuccess: () =>
          toast.success(member.is_active ? "Désactivé avec succès" : "Activé avec succès"),
        onError: (err: any) => toast.error(err?.detail ?? "Erreur lors de l'opération"),
      },
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="w-8 h-8 rounded-md flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground transition-colors outline-none focus:ring-2 focus:ring-ring">
          <MoreHorizontal size={16} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48 rounded-[10px] shadow-lg border-border">
        <DropdownMenuItem onClick={onEdit} className="cursor-pointer text-[13px] py-2">
          <Pencil size={14} className="mr-2 text-muted-foreground" />
          <span>Modifier</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={toggleActive} disabled={updateUser.isPending} className="cursor-pointer text-[13px] py-2">
          {member.is_active ? (
            <XCircle size={14} className="mr-2 text-muted-foreground" />
          ) : (
            <CheckCircle2 size={14} className="mr-2 text-muted-foreground" />
          )}
          <span>{member.is_active ? "Désactiver l'accès" : "Réactiver l'accès"}</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator className="bg-border" />
        <DropdownMenuItem
          onClick={onDelete}
          className="cursor-pointer text-[13px] py-2 text-destructive focus:bg-destructive/10"
        >
          <Trash2 size={14} className="mr-2" />
          <span>Supprimer ce membre</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
