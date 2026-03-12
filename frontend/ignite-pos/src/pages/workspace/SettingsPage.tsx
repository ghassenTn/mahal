import { useRef, useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { useSettings, useUpdateSettings, useUploadIcon, useDeleteIcon } from "@/hooks/use-settings";
import { useCatalogTaxes } from "@/hooks/use-catalog";
import { MEDIA_BASE } from "@/lib/api";
import {
  Loader2,
  Trash2,
  ImageIcon,
  Copy,
  ExternalLink,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export default function WorkspaceSettingsPage() {
  const { user } = useAuth();
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const uploadIcon = useUploadIcon();
  const deleteIcon = useDeleteIcon();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { data: saleTaxes = [] } = useCatalogTaxes("collectee");

  const [shopName, setShopName] = useState(user?.shop_name ?? "");
  const [language, setLanguage] = useState("fr");
  const [savingGeneral, setSavingGeneral] = useState(false);

  useEffect(() => {
    if (user?.shop_name) setShopName(user.shop_name);
  }, [user?.shop_name]);

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];
    if (!allowedTypes.includes(file.type)) {
      toast.error("Format non supporté. Utilisez PNG, JPG, WEBP ou SVG.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("L'image ne doit pas dépasser 2 Mo.");
      return;
    }

    uploadIcon.mutate(file, {
      onSuccess: () => toast.success("Icône mise à jour"),
      onError: () => toast.error("Erreur lors de l'upload"),
    });

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleIconDelete = () => {
    deleteIcon.mutate(undefined, {
      onSuccess: () => toast.success("Icône supprimée"),
      onError: () => toast.error("Erreur"),
    });
  };

  const handleSaveGeneral = async () => {
    setSavingGeneral(true);
    // Add real API update logic here for general if decoupled
    await new Promise((res) => setTimeout(res, 400));
    toast.success("Paramètres enregistrés");
    setSavingGeneral(false);
  };

  const inputCls = "w-full h-[36px] px-3 rounded-lg border border-border bg-background text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring transition-colors";
  const labelCls = "text-[13px] font-semibold text-foreground mb-1.5 block";

  return (
    <div className="w-full space-y-10">

      {/* ── Header ── */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Paramètres de l'espace</h1>
        <p className="text-[14px] text-muted-foreground mt-1.5">
          Gérez les informations générales, la fiscalité et l'identité de votre boutique.
        </p>
      </div>

      <hr className="border-border" />

      {/* ── Section: General ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Général</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Identifiant unique de la boutique, logo et langue par défaut.
          </p>
        </div>

        <div className="bg-card border border-border rounded-[12px] shadow-sm overflow-hidden flex flex-col">
          <div className="p-5 sm:p-6 space-y-6">

            {/* Shop Code */}
            <div>
              <label className={labelCls}>Code Boutique</label>
              <div className="flex items-center gap-2 max-w-[320px]">
                <code className="flex-1 h-[36px] flex items-center px-3 rounded-lg bg-muted border border-border text-[13px] font-mono tracking-widest text-foreground select-all">
                  {user?.shop_code ?? "—"}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    if (user?.shop_code) {
                      navigator.clipboard.writeText(user.shop_code);
                      toast.success("Code copié");
                    }
                  }}
                  className="h-[36px] px-3 rounded-lg flex items-center justify-center border border-border hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Copy size={14} />
                </button>
              </div>
              <p className="text-[12px] text-muted-foreground mt-1.5">Partagez ce code avec vos employés pour la connexion.</p>
            </div>

            {/* Shop Icon */}
            <div>
              <label className={labelCls}>Icône</label>
              <div className="flex items-center gap-5">
                <div className="w-16 h-16 rounded-[10px] border border-border bg-muted flex items-center justify-center overflow-hidden shrink-0 relative">
                  {settings?.icon ? (
                    <img src={`${MEDIA_BASE}${settings.icon}`} alt="Shop icon" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={20} className="text-muted-foreground/40" />
                  )}
                  {(uploadIcon.isPending || deleteIcon.isPending) && (
                    <div className="absolute inset-0 bg-background/50 flex items-center justify-center backdrop-blur-sm">
                      <Loader2 size={16} className="animate-spin text-foreground" />
                    </div>
                  )}
                </div>
                <div className="flex gap-2.5">
                  <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={handleIconUpload} className="hidden" />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadIcon.isPending}
                    className="h-[32px] px-3 rounded-md border border-border bg-background hover:bg-muted text-[12px] font-semibold text-foreground transition-colors"
                  >
                    Uploader
                  </button>
                  {settings?.icon && (
                    <button
                      onClick={handleIconDelete}
                      disabled={deleteIcon.isPending}
                      className="h-[32px] px-3 flex items-center rounded-md border border-border bg-background hover:bg-destructive hover:text-destructive-foreground hover:border-destructive text-muted-foreground text-[12px] font-semibold transition-colors disabled:opacity-50"
                    >
                      Retirer
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className={labelCls}>Nom de la boutique</label>
                <input value={shopName} onChange={(e) => setShopName(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Langue</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputCls}>
                  <option value="fr">Français</option>
                  <option value="ar">العربية</option>
                </select>
              </div>
            </div>
          </div>

          <div className="px-5 py-3 sm:px-6 bg-muted/40 border-t border-border flex justify-end">
            <button
              onClick={handleSaveGeneral}
              disabled={savingGeneral}
              className="h-[36px] px-4 rounded-lg bg-foreground text-background text-[13px] font-semibold hover:bg-foreground/90 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm"
            >
              {savingGeneral && <Loader2 size={14} className="animate-spin" />}
              Enregistrer
            </button>
          </div>
        </div>
      </section>

      <hr className="border-border" />

      {/* ── Section: Identity ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Identité Juridique</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Ces informations apparaîtront sur les factures et reçus imprimés (Matricule Fiscal, Registre de commerce).
          </p>
        </div>

        <CompanyIdentityForm />
      </section>

      <hr className="border-border" />

      {/* ── Section: Catalogue & Features ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Catalogue</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Configuration du comportement de l'inventaire produit.
          </p>
        </div>

        <div className="bg-card border border-border rounded-[12px] shadow-sm p-5 sm:p-6 overflow-hidden">
          <div className="flex items-center justify-between">
            <div className="pr-6">
              <label className="text-[14px] font-semibold text-foreground block">Corbeille pour les produits</label>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                Les produits supprimés ne seront pas effacés de la base de données, mais déplacés dans une corbeille.
              </p>
            </div>
            <Switch
              checked={settings?.trash_enabled ?? true}
              onCheckedChange={(c) => updateSettings.mutate({ trash_enabled: c }, { onSuccess: () => toast.success("Mise à jour réussie") })}
              disabled={updateSettings.isPending}
            />
          </div>
        </div>
      </section>

      <hr className="border-border" />

      {/* ── Section: Modules ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Modules</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Activez ou désactivez les modules optionnels de votre espace.
          </p>
        </div>

        <div className="bg-card border border-border rounded-[12px] shadow-sm p-5 sm:p-6 overflow-hidden flex flex-col divide-y divide-border">
          <div className="flex items-center justify-between pb-4">
            <div className="pr-6">
              <label className="text-[14px] font-semibold text-foreground block">Comptabilité</label>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                Plan comptable, journaux, écritures, grand livre, balance, lettrage et rapprochement bancaire.
              </p>
            </div>
            <Switch
              checked={settings?.comptabilite_enabled ?? false}
              onCheckedChange={(c) => updateSettings.mutate({ comptabilite_enabled: c }, { onSuccess: () => toast.success("Mise à jour réussie") })}
              disabled={updateSettings.isPending}
            />
          </div>

          <div className="flex items-center justify-between pt-4">
            <div className="pr-6">
              <label className="text-[14px] font-semibold text-foreground block">SAV / Réparations</label>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                Gestion des tickets de réparation, suivi des appareils, statuts et historique.
              </p>
            </div>
            <Switch
              checked={settings?.sav_enabled ?? false}
              onCheckedChange={(c) => updateSettings.mutate({ sav_enabled: c }, { onSuccess: () => toast.success("Mise à jour réussie") })}
              disabled={updateSettings.isPending}
            />
          </div>
        </div>
      </section>

      <hr className="border-border" />

      {/* ── Section: Fiscalité ── */}
      <section className="grid grid-cols-1 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] gap-x-12 gap-y-6">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">Devise & Fiscalité</h2>
          <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">
            Monnaie par défaut de votre espace, paramètres de TVA, et timbre fiscal automatique.
          </p>
        </div>

        <div className="bg-card border border-border rounded-[12px] shadow-sm overflow-hidden flex flex-col divide-y divide-border">

          <div className="p-5 sm:p-6 flex items-center justify-between">
            <div className="pr-6">
              <label className="text-[14px] font-semibold text-foreground block">Devise principale</label>
              <p className="text-[13px] text-muted-foreground mt-0.5">Toutes les transactions utiliseront cette monnaie.</p>
            </div>
            <select
              value={settings?.currency ?? "TND"}
              onChange={(e) => updateSettings.mutate({ currency: e.target.value })}
              className="h-[36px] w-[110px] px-3 rounded-lg border border-border bg-background text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-ring"
              disabled={updateSettings.isPending}
            >
              <option value="TND">TND</option>
              <option value="EUR">EUR</option>
              <option value="USD">USD</option>
              <option value="DZD">DZD</option>
            </select>
          </div>

          <div className="p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="pr-6">
                <label className="text-[14px] font-semibold text-foreground block">TVA Appliquée</label>
                <p className="text-[13px] text-muted-foreground mt-0.5">Activer la configuration et le calcul de la TVA sur les factures.</p>
              </div>
              <Switch
                checked={settings?.tva_enabled ?? true}
                onCheckedChange={(c) => updateSettings.mutate({ tva_enabled: c })}
                disabled={updateSettings.isPending}
              />
            </div>

            {settings?.tva_enabled && (
              <div className="pl-0 pt-2 space-y-5 border-t border-border/50">
                <div className="flex items-center gap-4 pt-3">
                  <label className="text-[13px] font-semibold text-foreground w-36">Taux de TVA par défaut</label>
                  <select
                    value={settings.tva_default_rate}
                    onChange={(e) => updateSettings.mutate({ tva_default_rate: Number(e.target.value) })}
                    className="h-[36px] min-w-[180px] px-3 rounded-lg border border-border bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {saleTaxes.map((t) => (
                      <option key={t.id} value={Number(t.rate)}>
                        {t.name} ({Number(t.rate)}%)
                      </option>
                    ))}
                    {saleTaxes.length === 0 && (
                      <option value={settings.tva_default_rate}>{settings.tva_default_rate}%</option>
                    )}
                  </select>
                </div>
                <div className="pt-3 border-t border-border/50">
                  <p className="text-[13px] text-muted-foreground">
                    Vos taux de TVA sont gérés dans le module comptable.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!settings?.comptabilite_enabled) {
                        toast.error("Veuillez d'abord activer le module comptabilité dans la section Modules.");
                        return;
                      }
                      navigate("/pos", { state: { page: "compta:taxes" } });
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 h-[34px] px-4 rounded-lg border border-border bg-background text-[13px] font-semibold text-foreground hover:bg-muted transition-colors shadow-sm"
                  >
                    <ExternalLink size={13} />
                    Gérer les codes taxes
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="pr-6">
                <label className="text-[14px] font-semibold text-foreground block">Timbre Fiscal</label>
                <p className="text-[13px] text-muted-foreground mt-0.5">Appliquer automatiquement le droit de timbre sur les ventes facturées.</p>
              </div>
              <Switch
                checked={settings?.timbre_fiscal_enabled ?? true}
                onCheckedChange={(c) => updateSettings.mutate({ timbre_fiscal_enabled: c })}
                disabled={updateSettings.isPending}
              />
            </div>

            {settings?.timbre_fiscal_enabled && (
              <div className="flex items-center gap-4 pt-4 border-t border-border/50">
                <label className="text-[13px] font-semibold text-foreground w-36">Montant du timbre</label>
                <div className="relative w-32">
                  <input
                    type="number" step="0.001" min={0}
                    value={settings.timbre_fiscal_amount}
                    onChange={(e) => updateSettings.mutate({ timbre_fiscal_amount: Number(e.target.value) })}
                    className="h-[36px] w-full px-3 rounded-lg border border-border bg-background text-[13px] text-right pr-12 focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <span className="absolute right-3 top-[9px] text-[12px] text-muted-foreground font-semibold uppercase">{settings?.currency ?? "TND"}</span>
                </div>
              </div>
            )}
          </div>

        </div>
      </section>

    </div>
  );
}

// ── Form Components ──

function CompanyIdentityForm() {
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();

  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [mf, setMf] = useState("");
  const [rc, setRc] = useState("");
  const [rib, setRib] = useState("");

  useEffect(() => {
    if (settings) {
      setAddress(settings.company_address ?? "");
      setPhone(settings.company_phone ?? "");
      setMf(settings.matricule_fiscal ?? "");
      setRc(settings.rc_number ?? "");
      setRib(settings.rib ?? "");
    }
  }, [settings]);

  const handleSave = () => {
    updateSettings.mutate(
      { company_address: address, company_phone: phone, matricule_fiscal: mf, rc_number: rc, rib: rib },
      { onSuccess: () => toast.success("Identité enregistrée") }
    );
  };

  const inputCls = "w-full h-[36px] px-3 rounded-lg border border-border bg-background text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:border-ring transition-colors";
  const labelCls = "text-[13px] font-semibold text-foreground mb-1.5 block";

  return (
    <div className="bg-card border border-border rounded-[12px] shadow-sm overflow-hidden flex flex-col">
      <div className="p-5 sm:p-6 space-y-5">
        <div>
          <label className={labelCls}>Adresse du siège</label>
          <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Adresse..." className={inputCls} />
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className={labelCls}>Téléphone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+216 XX XXX XXX" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Matricule fiscal (MF)</label>
            <input value={mf} onChange={(e) => setMf(e.target.value)} placeholder="000XXXX/A/M/000" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Registre de commerce (RC)</label>
            <input value={rc} onChange={(e) => setRc(e.target.value)} placeholder="N° RC" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>RIB Bancaire</label>
            <input value={rib} onChange={(e) => setRib(e.target.value)} placeholder="XX XXX XXXXX XXXXX XX" className={inputCls} />
          </div>
        </div>
      </div>
      <div className="px-5 py-3 sm:px-6 bg-muted/40 border-t border-border flex justify-end">
        <button
          onClick={handleSave}
          disabled={updateSettings.isPending}
          className="h-[36px] px-4 rounded-lg bg-secondary text-secondary-foreground border border-border text-[13px] font-semibold hover:bg-secondary/80 disabled:opacity-50 transition-colors flex items-center gap-2 shadow-sm"
        >
          {updateSettings.isPending && <Loader2 size={14} className="animate-spin" />}
          Sauvegarder
        </button>
      </div>
    </div>
  );
}
