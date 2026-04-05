import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { Customer } from "@/hooks/use-sales";
import { Loader2, Plus, Search, User, Phone, Mail } from "lucide-react";
import { ClientFormModal } from "./ClientFormModal";

export function ClientsPage({ hideTitle = false }: { hideTitle?: boolean } = {}) {
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState<Customer | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const { data: clients = [], isLoading } = useQuery<Customer[]>({
    queryKey: ["customers", search],
    queryFn: () => apiFetch(`/sales/customers?search=${search}`),
  });

  const handleCreate = () => {
    setSelectedClient(null);
    setIsFormOpen(true);
  };

  const handleEdit = (client: Customer) => {
    setSelectedClient(client);
    setIsFormOpen(true);
  };

  return (
    <>
    <ClientFormModal
      open={isFormOpen}
      client={selectedClient}
      onClose={() => setIsFormOpen(false)}
    />
    <div className="h-full flex flex-col gap-3">
      <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            {!hideTitle ? (
              <div>
                <h1 className="text-lg font-semibold text-foreground">Clients</h1>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Gérez votre base de données clients
                </p>
              </div>
            ) : <div />}
            <button
              onClick={handleCreate}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
            >
              <Plus size={16} />
              Nouveau Client
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={16} />
            <input
              type="text"
              placeholder="Rechercher un client par nom, email, téléphone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-muted/50 border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary transition-all"
            />
          </div>

          {/* List */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="animate-spin text-muted-foreground" size={24} />
            </div>
          ) : clients.length === 0 ? (
            <div className="text-center py-12">
              <User className="mx-auto h-12 w-12 text-muted-foreground/30 mb-3" />
              <h3 className="text-sm font-medium text-foreground">Aucun client trouvé</h3>
              <p className="text-xs text-muted-foreground mt-1">
                {search ? "Essayez d'autres termes de recherche." : "Commencez par ajouter votre premier client."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {clients.map((client) => (
                <button
                  key={client.id}
                  onClick={() => handleEdit(client)}
                  className="flex flex-col text-left p-4 bg-muted/30 border border-border rounded-md hover:bg-muted/60 hover:border-primary/30 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                        <User size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-foreground line-clamp-1">
                          {client.name}
                        </h3>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          client.customer_type === "revendeur"
                            ? "bg-purple-500/10 text-purple-500"
                            : client.customer_type === "regulier"
                            ? "bg-emerald-500/10 text-emerald-500"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {client.customer_type === "revendeur" ? "Revendeur" : client.customer_type === "regulier" ? "Régulier" : "Passager"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 mt-auto">
                    {client.phone && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Phone size={13} className="shrink-0" />
                        {client.phone}
                      </div>
                    )}
                    {client.email && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Mail size={13} className="shrink-0" />
                        <span className="truncate">{client.email}</span>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
      </div>
    </div>
    </>
  );
}