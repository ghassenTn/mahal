import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Customer, CustomerIn, CustomerAddressIn } from "@/hooks/use-sales";
import { toast } from "sonner";
import {
  ArrowLeft,
  Save,
  Loader2,
  Building2,
  User,
  MapPin,
  Briefcase,
  CreditCard,
  FileText,
  MessageSquare,
  AlertTriangle,
  Phone,
  Mail,
  Globe,
  Plus,
  Trash2,
} from "lucide-react";

type Tab = "contacts" | "sales" | "accounting" | "notes";

interface ClientFormProps {
  client: Customer | null;
  onClose: () => void;
}

export function ClientForm({ client, onClose }: ClientFormProps) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<Tab>("contacts");

  // Form State
  const [formData, setFormData] = useState<CustomerIn>({
    contact_type: client?.contact_type || "individual",
    name: client?.name || "",
    title: client?.title || "",
    job_position: client?.job_position || "",
    parent_company_id: client?.parent_company_id || null,
    street: client?.street || "",
    city: client?.city || "",
    state: client?.state || "",
    zip_code: client?.zip_code || "",
    country: client?.country || "",
    email: client?.email || "",
    phone: client?.phone || "",
    mobile: client?.mobile || "",
    website: client?.website || "",
    language: client?.language || "fr",
    salesperson_id: client?.salesperson_id || null,
    payment_terms: client?.payment_terms || "",
    pricelist: client?.pricelist || "",
    customer_reference: client?.customer_reference || "",
    bank_account: client?.bank_account || "",
    fiscal_position: client?.fiscal_position || "",
    accounting_notes: client?.accounting_notes || "",
    notes: client?.notes || "",
    alert_message: client?.alert_message || "",
    addresses: client?.addresses || [],
  });

  const handleChange = (field: keyof CustomerIn, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleAddressChange = (index: number, field: keyof CustomerAddressIn, value: any) => {
    const newAddresses = [...(formData.addresses || [])];
    newAddresses[index] = { ...newAddresses[index], [field]: value };
    handleChange("addresses", newAddresses);
  };

  const addAddress = () => {
    handleChange("addresses", [
      ...(formData.addresses || []),
      { address_type: "other", name: "", street: "", city: "", state: "", zip_code: "", country: "", phone: "", email: "" },
    ]);
  };

  const removeAddress = (index: number) => {
    const newAddresses = [...(formData.addresses || [])];
    newAddresses.splice(index, 1);
    handleChange("addresses", newAddresses);
  };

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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers"] });
      toast.success(client ? "Client mis à jour" : "Client créé");
      onClose();
    },
    onError: (error: any) => {
      toast.error(error.message || "Erreur lors de l'enregistrement");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  return (
    <div className="h-full flex flex-col bg-slate-50/50 dark:bg-neutral-950/50">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-white/80 dark:bg-neutral-900/80 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={onClose}
            className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-full transition-colors"
          >
            <ArrowLeft size={20} className="text-neutral-600 dark:text-neutral-400" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100">
              {client ? client.name : "Nouveau Client"}
            </h1>
            <p className="text-sm text-neutral-500">
              {formData.contact_type === "company" ? "Société" : "Particulier"}
            </p>
          </div>
        </div>
        <button
          onClick={handleSubmit}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm"
        >
          {saveMutation.isPending ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
          Enregistrer
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Smart Buttons (Odoo style) */}
          {client && (
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
              <SmartButton icon={<Briefcase size={18} />} label="Opportunités" value="0" />
              <SmartButton icon={<FileText size={18} />} label="Ventes" value="0" />
              <SmartButton icon={<CreditCard size={18} />} label="Facturé" value="0,000 TND" />
            </div>
          )}

          {/* Top Section: Identity & Contact */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-6 shadow-sm flex flex-col md:flex-row gap-8">
            {/* Left: Identity */}
            <div className="flex-1 space-y-4">
              <div className="flex items-center gap-4 mb-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="contact_type"
                    value="individual"
                    checked={formData.contact_type === "individual"}
                    onChange={(e) => handleChange("contact_type", e.target.value)}
                    className="text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Particulier</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="contact_type"
                    value="company"
                    checked={formData.contact_type === "company"}
                    onChange={(e) => handleChange("contact_type", e.target.value)}
                    className="text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">Société</span>
                </label>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-xl bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400 shrink-0 border border-neutral-200 dark:border-neutral-700">
                  {formData.contact_type === "company" ? <Building2 size={32} /> : <User size={32} />}
                </div>
                <div className="flex-1">
                  <input
                    type="text"
                    placeholder={formData.contact_type === "company" ? "Nom de la société" : "Nom complet"}
                    value={formData.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="w-full text-2xl font-bold bg-transparent border-b-2 border-transparent hover:border-neutral-200 dark:hover:border-neutral-700 focus:border-primary focus:outline-none transition-colors px-0 py-1"
                    required
                  />
                </div>
              </div>

              {formData.contact_type === "individual" && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-500 mb-1">Titre</label>
                    <select
                      value={formData.title}
                      onChange={(e) => handleChange("title", e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    >
                      <option value="">Sélectionner...</option>
                      <option value="mr">M.</option>
                      <option value="mrs">Mme</option>
                      <option value="dr">Dr.</option>
                      <option value="prof">Prof.</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-500 mb-1">Poste occupé</label>
                    <input
                      type="text"
                      value={formData.job_position}
                      onChange={(e) => handleChange("job_position", e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right: Contact Info */}
            <div className="flex-1 space-y-3">
              <div className="flex items-center gap-3">
                <MapPin size={16} className="text-neutral-400 shrink-0" />
                <div className="flex-1 space-y-2">
                  <input
                    type="text"
                    placeholder="Rue"
                    value={formData.street}
                    onChange={(e) => handleChange("street", e.target.value)}
                    className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Ville"
                      value={formData.city}
                      onChange={(e) => handleChange("city", e.target.value)}
                      className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                    <input
                      type="text"
                      placeholder="Code postal"
                      value={formData.zip_code}
                      onChange={(e) => handleChange("zip_code", e.target.value)}
                      className="w-24 px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Pays"
                    value={formData.country}
                    onChange={(e) => handleChange("country", e.target.value)}
                    className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Phone size={16} className="text-neutral-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Téléphone"
                  value={formData.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div className="flex items-center gap-3">
                <Mail size={16} className="text-neutral-400 shrink-0" />
                <input
                  type="email"
                  placeholder="Email"
                  value={formData.email}
                  onChange={(e) => handleChange("email", e.target.value)}
                  className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
              <div className="flex items-center gap-3">
                <Globe size={16} className="text-neutral-400 shrink-0" />
                <input
                  type="url"
                  placeholder="Site web"
                  value={formData.website}
                  onChange={(e) => handleChange("website", e.target.value)}
                  className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-sm overflow-hidden">
            <div className="flex border-b border-neutral-200 dark:border-neutral-800 overflow-x-auto scrollbar-none">
              <TabButton active={activeTab === "contacts"} onClick={() => setActiveTab("contacts")}>
                Contacts & Adresses
              </TabButton>
              <TabButton active={activeTab === "sales"} onClick={() => setActiveTab("sales")}>
                Ventes & Achats
              </TabButton>
              <TabButton active={activeTab === "accounting"} onClick={() => setActiveTab("accounting")}>
                Comptabilité
              </TabButton>
              <TabButton active={activeTab === "notes"} onClick={() => setActiveTab("notes")}>
                Notes Internes
              </TabButton>
            </div>

            <div className="p-6">
              {/* Contacts & Adresses Tab */}
              {activeTab === "contacts" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">Adresses secondaires</h3>
                    <button
                      type="button"
                      onClick={addAddress}
                      className="text-sm text-primary hover:text-primary/80 font-medium flex items-center gap-1"
                    >
                      <Plus size={16} /> Ajouter
                    </button>
                  </div>
                  
                  {formData.addresses?.length === 0 ? (
                    <p className="text-sm text-neutral-500 italic">Aucune adresse secondaire.</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {formData.addresses?.map((addr, index) => (
                        <div key={index} className="p-4 border border-neutral-200 dark:border-neutral-800 rounded-xl relative group">
                          <button
                            type="button"
                            onClick={() => removeAddress(index)}
                            className="absolute top-2 right-2 p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <Trash2 size={14} />
                          </button>
                          <div className="space-y-3">
                            <select
                              value={addr.address_type}
                              onChange={(e) => handleAddressChange(index, "address_type", e.target.value)}
                              className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            >
                              <option value="billing">Adresse de facturation</option>
                              <option value="shipping">Adresse de livraison</option>
                              <option value="other">Autre adresse</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Nom du contact"
                              value={addr.name}
                              onChange={(e) => handleAddressChange(index, "name", e.target.value)}
                              className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            />
                            <input
                              type="text"
                              placeholder="Rue"
                              value={addr.street}
                              onChange={(e) => handleAddressChange(index, "street", e.target.value)}
                              className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                            />
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="Ville"
                                value={addr.city}
                                onChange={(e) => handleAddressChange(index, "city", e.target.value)}
                                className="w-full px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                              />
                              <input
                                type="text"
                                placeholder="Code postal"
                                value={addr.zip_code}
                                onChange={(e) => handleAddressChange(index, "zip_code", e.target.value)}
                                className="w-24 px-3 py-1.5 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Ventes & Achats Tab */}
              {activeTab === "sales" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-neutral-800 pb-2">Ventes</h3>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Conditions de paiement</label>
                      <select
                        value={formData.payment_terms}
                        onChange={(e) => handleChange("payment_terms", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      >
                        <option value="">Paiement immédiat</option>
                        <option value="15_days">15 Jours</option>
                        <option value="30_days">30 Jours</option>
                        <option value="45_days">45 Jours</option>
                        <option value="end_of_month">Fin de mois</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Liste de prix</label>
                      <select
                        value={formData.pricelist}
                        onChange={(e) => handleChange("pricelist", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      >
                        <option value="">Tarif public</option>
                        <option value="wholesale">Tarif revendeur</option>
                        <option value="vip">Tarif VIP</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-neutral-800 pb-2">Divers</h3>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Référence client</label>
                      <input
                        type="text"
                        value={formData.customer_reference}
                        onChange={(e) => handleChange("customer_reference", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Langue</label>
                      <select
                        value={formData.language}
                        onChange={(e) => handleChange("language", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      >
                        <option value="fr">Français</option>
                        <option value="en">English</option>
                        <option value="ar">العربية</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Comptabilité Tab */}
              {activeTab === "accounting" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-neutral-800 pb-2">Banque</h3>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Comptes bancaires (RIB/IBAN)</label>
                      <input
                        type="text"
                        value={formData.bank_account}
                        onChange={(e) => handleChange("bank_account", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      />
                    </div>
                  </div>
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 border-b border-neutral-200 dark:border-neutral-800 pb-2">Taxes</h3>
                    <div>
                      <label className="block text-xs font-medium text-neutral-500 mb-1">Position fiscale</label>
                      <select
                        value={formData.fiscal_position}
                        onChange={(e) => handleChange("fiscal_position", e.target.value)}
                        className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                      >
                        <option value="">Régime normal</option>
                        <option value="exempt">Exonéré de TVA</option>
                        <option value="export">Exportation</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Notes Internes Tab */}
              {activeTab === "notes" && (
                <div className="space-y-6">
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
                      <AlertTriangle size={16} className="text-amber-500" />
                      Message d'alerte
                    </label>
                    <p className="text-xs text-neutral-500 mb-2">Ce message s'affichera lors de la création d'un devis ou d'une facture pour ce client.</p>
                    <input
                      type="text"
                      placeholder="Ex: Client mauvais payeur, exiger paiement comptant"
                      value={formData.alert_message}
                      onChange={(e) => handleChange("alert_message", e.target.value)}
                      className="w-full px-3 py-2 bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/50 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 text-amber-900 dark:text-amber-100"
                    />
                  </div>
                  <div>
                    <label className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-neutral-100 mb-2">
                      <MessageSquare size={16} className="text-neutral-400" />
                      Notes internes
                    </label>
                    <textarea
                      rows={6}
                      placeholder="Commentaires libres sur le client..."
                      value={formData.notes}
                      onChange={(e) => handleChange("notes", e.target.value)}
                      className="w-full px-3 py-2 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-6 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
        active
          ? "border-primary text-primary"
          : "border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:border-neutral-300 dark:hover:border-neutral-700"
      }`}
    >
      {children}
    </button>
  );
}

function SmartButton({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <button className="flex items-center gap-3 px-4 py-2 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-lg shadow-sm hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors min-w-[140px]">
      <div className="text-primary">{icon}</div>
      <div className="text-left">
        <div className="text-[10px] font-medium text-neutral-500 uppercase tracking-wider">{label}</div>
        <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">{value}</div>
      </div>
    </button>
  );
}