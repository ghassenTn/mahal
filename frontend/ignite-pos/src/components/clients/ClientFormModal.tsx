import { useState, useEffect, type FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Customer, CustomerIn } from "@/hooks/use-sales";
import { toast } from "sonner";
import {
  X,
  Loader2,
  Save,
  User,
  Phone,
  Mail,
  FileText,
  CreditCard,
  IdCard,
} from "lucide-react";

interface ClientFormProps {
  open: boolean;
  client: Customer | null;
  onClose: () => void;
  onCreated?: (customer: Customer) => void;
}

export function ClientFormModal({ open, client, onClose, onCreated }: ClientFormProps) {
  const queryClient = useQueryClient();
  const [error, setError] = useState("");

  const [form, setForm] = useState(() => initForm(client));

  // Reset form when client prop changes
  useEffect(() => {
    if (open) setForm(initForm(client));
  }, [open, client]);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  const set = (field: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const saveMutation = useMutation({
    mutationFn: async (data: CustomerIn) => {
      if (client) {
        return apiFetch(`/sales/customers/${client.id}`, {
          method: "PUT",
          body: JSON.stringify(data),
        });
      }
      return apiFetch("/sales/customers", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success(client ? "Client mis à jour" : "Client créé");
      if (!client && onCreated && data) {
        onCreated(data);
      }
      onClose();
    },
    onError: (err: any) => {
      setError(err?.detail || err?.message || "Erreur lors de l'enregistrement");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    saveMutation.mutate({
      name: form.name,
      cin: form.cin,
      phone: form.phone,
      email: form.email,
      customer_type: form.customer_type as CustomerIn["customer_type"],
      notes: form.notes,
    });
  };

  const hasChanges = client
    ? form.name !== client.name ||
      form.cin !== (client.cin || "") ||
      form.phone !== (client.phone || "") ||
      form.email !== (client.email || "") ||
      form.customer_type !== (client.customer_type || "passager") ||
      form.notes !== (client.notes || "")
    : form.name.trim().length > 0;

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          />

          {/* Drawer */}
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 z-50 w-full md:w-[480px] bg-card shadow-2xl border-l border-border flex flex-col"
          >
            {/* ── Header ──────────────────────────────── */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-border shrink-0">
              <div>
                <h2 className="text-lg font-semibold text-foreground">
                  {client ? "Modifier le client" : "Nouveau client"}
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {client
                    ? "Modifiez les informations ci-dessous"
                    : "Ajoutez un nouveau client à votre base"}
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-muted text-muted-foreground transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* ── Content ─────────────────────────────── */}
            <form
              id="client-drawer-form"
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto p-6 space-y-6"
            >
              {/* Error */}
              {error && (
                <div className="px-4 py-3 rounded-lg bg-destructive/10 border border-destructive/30 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* ─── Identity ─────────────────────────── */}
              <section className="space-y-4">
                <SectionHeader icon={<User size={15} />} label="Identité" />

                <Field label="Nom complet" required>
                  <input
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    autoFocus
                    required
                    placeholder="ex: Mohamed Ben Ali"
                    className={INPUT}
                  />
                </Field>

                <Field label="CIN (Carte d'identité)" icon={<IdCard size={14} className="text-muted-foreground" />}>
                  <input
                    value={form.cin}
                    onChange={(e) => set("cin", e.target.value)}
                    placeholder="ex: 09876543"
                    maxLength={20}
                    className={INPUT}
                  />
                </Field>
              </section>

              <Divider />

              {/* ─── Contact ──────────────────────────── */}
              <section className="space-y-4">
                <SectionHeader icon={<Phone size={15} />} label="Contact" />

                <Field label="Téléphone" required>
                  <input
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="ex: +216 XX XXX XXX"
                    className={INPUT}
                  />
                </Field>

                <Field label="Email" icon={<Mail size={14} className="text-muted-foreground" />}>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="ex: contact@example.com"
                    className={INPUT}
                  />
                </Field>
              </section>

              <Divider />

              {/* ─── Settings ─────────────────────────── */}
              <section className="space-y-4">
                <SectionHeader icon={<CreditCard size={15} />} label="Paramètres" />

                <Field label="Type de client">
                  <select
                    value={form.customer_type}
                    onChange={(e) => set("customer_type", e.target.value)}
                    className={INPUT}
                  >
                    <option value="passager">Passager</option>
                    <option value="regulier">Régulier</option>
                    <option value="revendeur">Revendeur</option>
                  </select>
                </Field>
              </section>

              <Divider />

              {/* ─── Notes ────────────────────────────── */}
              <section className="space-y-4">
                <SectionHeader icon={<FileText size={15} />} label="Notes" />

                <Field label="Adresse / Notes internes">
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => set("notes", e.target.value)}
                    placeholder="Adresse, commentaire, info utile..."
                    className={`${INPUT} resize-none`}
                  />
                </Field>
              </section>
            </form>

            {/* ── Footer ──────────────────────────────── */}
            <div className="px-6 py-4 border-t border-border bg-muted/50 shrink-0 flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {hasChanges ? (
                  <span className="text-amber-500">
                    Modifications non enregistrées
                  </span>
                ) : (
                  "À jour"
                )}
              </span>
              <button
                type="submit"
                form="client-drawer-form"
                disabled={!hasChanges || saveMutation.isPending}
                className="flex items-center gap-2 px-5 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm"
              >
                {saveMutation.isPending ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Save size={16} />
                )}
                Enregistrer
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const INPUT =
  "w-full px-3.5 py-2.5 rounded-lg bg-muted/50 border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all";

function initForm(client: Customer | null) {
  return {
    name: client?.name || "",
    cin: client?.cin || "",
    phone: client?.phone || "",
    email: client?.email || "",
    customer_type: client?.customer_type || "passager",
    notes: client?.notes || "",
  };
}

function SectionHeader({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-primary">{icon}</span>
      <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </h3>
    </div>
  );
}

function Field({
  label,
  required,
  icon,
  children,
}: {
  label: string;
  required?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-1.5 text-sm font-medium text-foreground">
        {icon}
        {label}
        {required && <span className="text-red-400 text-xs">*</span>}
      </label>
      {children}
    </div>
  );
}

function Divider() {
  return <div className="border-t border-border" />;
}
