import { useState } from "react";

interface RepairCard {
  id: string;
  clientName: string;
  phone: string;
  issue: string;
  price: number;
  date: string;
  technician: string;
}

type KanbanColumn = "attente" | "en_cours" | "termine" | "livre";

const columns: { id: KanbanColumn; label: string; color: string; glow: string }[] = [
  { id: "attente", label: "En attente", color: "hsl(var(--warning))", glow: "hsl(var(--warning) / 0.2)" },
  { id: "en_cours", label: "En cours", color: "hsl(var(--primary))", glow: "hsl(var(--primary) / 0.2)" },
  { id: "termine", label: "Terminé", color: "hsl(var(--purple))", glow: "hsl(var(--purple) / 0.2)" },
  { id: "livre", label: "Livré ✓", color: "hsl(var(--success))", glow: "hsl(var(--success) / 0.2)" },
];

const initialCards: Record<KanbanColumn, RepairCard[]> = {
  attente: [
    { id: "r1", clientName: "Ahmed Trabelsi", phone: "iPhone 13 Pro", issue: "Écran cassé", price: 180, date: "Aujourd'hui 09:30", technician: "Mehdi" },
    { id: "r2", clientName: "Sana Bouazizi", phone: "Samsung S22", issue: "Batterie faible", price: 90, date: "Aujourd'hui 11:00", technician: "Rami" },
    { id: "r3", clientName: "Karim Mansouri", phone: "Xiaomi 12", issue: "Haut-parleur HS", price: 60, date: "Hier 16:20", technician: "Mehdi" },
  ],
  en_cours: [
    { id: "r4", clientName: "Leila Hamdi", phone: "iPhone 12 Mini", issue: "Charge port mort", price: 120, date: "Hier 14:00", technician: "Rami" },
    { id: "r5", clientName: "Youssef Nasr", phone: "Oppo Reno 8", issue: "Caméra flou", price: 150, date: "19/02 10:15", technician: "Mehdi" },
  ],
  termine: [
    { id: "r6", clientName: "Rim Zaidi", phone: "iPhone SE 2022", issue: "Vitre fissurée", price: 80, date: "19/02 08:00", technician: "Rami" },
  ],
  livre: [
    { id: "r7", clientName: "Walid Saidi", phone: "Samsung A53", issue: "Mise à jour OS", price: 30, date: "18/02 15:00", technician: "Mehdi" },
  ],
};

export function KanbanSAV() {
  const [cards, setCards] = useState(initialCards);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<KanbanColumn | null>(null);

  const findCard = (id: string) => {
    for (const col of Object.keys(cards) as KanbanColumn[]) {
      const found = cards[col].find((c) => c.id === id);
      if (found) return { card: found, col };
    }
    return null;
  };

  const handleDrop = (targetCol: KanbanColumn) => {
    if (!dragging) return;
    const found = findCard(dragging);
    if (!found || found.col === targetCol) {
      setDragging(null);
      setDragOver(null);
      return;
    }
    setCards((prev) => ({
      ...prev,
      [found.col]: prev[found.col].filter((c) => c.id !== dragging),
      [targetCol]: [...prev[targetCol], found.card],
    }));
    setDragging(null);
    setDragOver(null);
  };

  return (
    <div className="flex gap-4 h-full overflow-x-auto pb-4">
      {columns.map((col) => (
        <div
          key={col.id}
          className="flex-shrink-0 w-72 flex flex-col rounded-md overflow-hidden transition-all duration-200"
          style={{
            background: dragOver === col.id ? col.glow : "hsl(var(--card))",
            border: `1px solid ${dragOver === col.id ? col.color : "hsl(var(--border))"}`,
            boxShadow: dragOver === col.id ? `0 0 20px ${col.glow}` : "none",
          }}
          onDragOver={(e) => { e.preventDefault(); setDragOver(col.id); }}
          onDragLeave={() => setDragOver(null)}
          onDrop={() => handleDrop(col.id)}
        >
          {/* Column header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-border"
            style={{ borderBottom: `1px solid ${col.color}30` }}
          >
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full" style={{ background: col.color, boxShadow: `0 0 6px ${col.color}` }} />
              <span className="text-sm font-semibold text-foreground">{col.label}</span>
            </div>
            <span
              className="w-5 h-5 rounded-full text-xs flex items-center justify-center font-bold"
              style={{ background: `${col.color}20`, color: col.color }}
            >
              {cards[col.id].length}
            </span>
          </div>

          {/* Cards */}
          <div className="flex-1 p-3 space-y-2 overflow-y-auto scrollbar-thin">
            {cards[col.id].map((card) => (
              <div
                key={card.id}
                draggable
                onDragStart={() => setDragging(card.id)}
                onDragEnd={() => { setDragging(null); setDragOver(null); }}
                className={`p-3 rounded-lg border border-border bg-muted/30 cursor-grab active:cursor-grabbing transition-all duration-200 ${
                  dragging === card.id ? "opacity-40 scale-95" : "hover:border-border hover:bg-muted/50"
                }`}
                style={{ animation: "slide-up 0.3s ease-out" }}
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{card.clientName}</div>
                    <div className="text-xs text-muted-foreground">{card.phone}</div>
                  </div>
                  <span
                    className="text-xs font-bold px-1.5 py-0.5 rounded"
                    style={{ background: `${col.color}15`, color: col.color }}
                  >
                    {card.price} DT
                  </span>
                </div>

                <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                  <span className="w-1 h-1 rounded-full bg-muted-foreground" />
                  {card.issue}
                </div>

                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{card.date}</span>
                  <span
                    className="px-1.5 py-0.5 rounded-full"
                    style={{ background: "hsl(var(--muted))", border: "1px solid hsl(var(--border))" }}
                  >
                    {card.technician}
                  </span>
                </div>
              </div>
            ))}

            {cards[col.id].length === 0 && (
              <div className="text-center py-6 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
                Glisser ici
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
