import { toast } from "sonner";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { useDeleteUser } from "@/hooks/use-users";
import type { ShopMember } from "@/lib/api";

interface DeleteUserDialogProps {
  member: ShopMember | null;
  onOpenChange: (open: boolean) => void;
}

export default function DeleteUserDialog({ member, onOpenChange }: DeleteUserDialogProps) {
  const open = member !== null;
  const deleteUser = useDeleteUser();

  const handleDelete = () => {
    if (!member) return;
    deleteUser.mutate(member.id, {
      onSuccess: () => {
        toast.success("Utilisateur supprimé", {
          description: `${member.username} a été retiré de la boutique`,
        });
        onOpenChange(false);
      },
      onError: (err: any) => {
        toast.error("Erreur", {
          description: err?.detail ?? "Impossible de supprimer l'utilisateur",
        });
      },
    });
  };

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-destructive" />
            </div>
            <div>
              <AlertDialogTitle className="text-sm font-semibold">
                Supprimer {member?.username} ?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs mt-1.5 leading-relaxed">
                Cette action est irréversible. L'utilisateur sera retiré de la boutique et ne
                pourra plus se connecter à cet espace.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="text-xs">Annuler</AlertDialogCancel>
          <button
            onClick={handleDelete}
            disabled={deleteUser.isPending}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 transition-colors shadow-sm"
          >
            {deleteUser.isPending ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Trash2 size={13} />
            )}
            {deleteUser.isPending ? "Suppression…" : "Supprimer"}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
