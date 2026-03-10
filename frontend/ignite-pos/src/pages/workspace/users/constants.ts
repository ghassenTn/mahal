export const ROLE_LABELS: Record<string, string> = {
  owner: "Propriétaire",
  manager: "Gérant",
  cashier: "Caissier",
};

export const ROLE_COLORS: Record<string, string> = {
  owner: "bg-primary/10 text-primary border-primary/20",
  manager: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  cashier: "bg-sky-500/10 text-sky-500 border-sky-500/20",
};

export const ROLE_DESCRIPTIONS: Record<string, string> = {
  manager: "Accès gestion complète",
  cashier: "Accès point de vente",
};
