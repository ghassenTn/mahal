import React, { useState, useRef, useCallback } from "react";
import { CategoriesTab } from "./catalog/CategoriesTab";
import { BrandsTab } from "./catalog/BrandsTab";
import { ModelsTab } from "./catalog/ModelsTab";
import { ProductsTab } from "./catalog/ProductsTab";
import { CategoryDetailView } from "./catalog/CategoryDetailView";
import { BrandDetailView } from "./catalog/BrandDetailView";
import { ModelDetailView } from "./catalog/ModelDetailView";
import { ProductDetailView } from "./catalog/ProductDetailView";
import { TrashTab } from "./catalog/TrashTab";
import type { Category, Brand, ProductModel, Product } from "@/hooks/use-catalog";

type TabId = "categories" | "brands" | "models" | "products" | "trash";

type DetailView =
  | { kind: "list" }
  | { kind: "category"; category: Category }
  | { kind: "brand"; brand: Brand }
  | { kind: "model"; model: ProductModel }
  | { kind: "product"; product: Product };

export function CatalogPage({ initialTab }: { initialTab?: TabId }) {
  const [activeTab, setActiveTab] = useState<TabId>(initialTab ?? "categories");

  // Per-sub-tab detail view state
  const [detailMap, setDetailMap] = useState<Partial<Record<TabId, DetailView>>>({});

  // Track which sub-tabs have been visited (keep-alive)
  const [mountedTabs, setMountedTabs] = useState<Set<TabId>>(() => new Set([initialTab ?? "categories"]));

  const getDetail = useCallback((tab: TabId): DetailView => detailMap[tab] ?? { kind: "list" }, [detailMap]);
  const setDetailFor = useCallback(
    (tab: TabId, d: DetailView) => setDetailMap((prev) => ({ ...prev, [tab]: d })),
    [],
  );

  // Sync from sidebar — only when the sub-tab genuinely changes
  const lastInitialTab = useRef(initialTab);
  React.useEffect(() => {
    if (initialTab && initialTab !== lastInitialTab.current) {
      lastInitialTab.current = initialTab;
      setActiveTab(initialTab);
      setMountedTabs((prev) => {
        if (prev.has(initialTab)) return prev;
        return new Set(prev).add(initialTab);
      });
    }
  }, [initialTab]);

  const handleTabChange = (tabId: TabId) => {
    setActiveTab(tabId);
    setMountedTabs((prev) => {
      if (prev.has(tabId)) return prev;
      return new Set(prev).add(tabId);
    });
  };

  /* ── Render a sub-tab's content based on its detail state ── */
  const renderTabContent = (tabId: TabId) => {
    const detail = getDetail(tabId);

    if (tabId === "categories") {
      if (detail.kind === "category") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
              <CategoryDetailView
                category={detail.category}
                onBack={() => setDetailFor(tabId, { kind: "list" })}
                onCategoryUpdated={(updated) => setDetailFor(tabId, { kind: "category", category: updated })}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="h-full flex flex-col gap-3">
          <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
            <CategoriesTab onSelectCategory={(cat) => setDetailFor(tabId, { kind: "category", category: cat })} />
          </div>
        </div>
      );
    }

    if (tabId === "brands") {
      if (detail.kind === "brand") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
              <BrandDetailView
                brand={detail.brand}
                onBack={() => setDetailFor(tabId, { kind: "list" })}
                onBrandUpdated={(updated) => setDetailFor(tabId, { kind: "brand", brand: updated })}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="h-full flex flex-col gap-3">
          <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
            <BrandsTab onSelectBrand={(brand) => setDetailFor(tabId, { kind: "brand", brand })} />
          </div>
        </div>
      );
    }

    if (tabId === "models") {
      if (detail.kind === "model") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
              <ModelDetailView
                model={detail.model}
                onBack={() => setDetailFor(tabId, { kind: "list" })}
                onModelUpdated={(updated) => setDetailFor(tabId, { kind: "model", model: updated })}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="h-full flex flex-col gap-3">
          <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
            <ModelsTab onSelectModel={(model) => setDetailFor(tabId, { kind: "model", model })} />
          </div>
        </div>
      );
    }

    if (tabId === "products") {
      if (detail.kind === "product") {
        return (
          <div className="h-full flex flex-col gap-3">
            <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
              <ProductDetailView
                product={detail.product}
                onBack={() => setDetailFor(tabId, { kind: "list" })}
                onProductUpdated={(updated) => setDetailFor(tabId, { kind: "product", product: updated })}
              />
            </div>
          </div>
        );
      }
      return (
        <div className="h-full flex flex-col gap-3">
          <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-card/35 border border-border rounded-lg p-5">
            <ProductsTab onSelectProduct={(product) => setDetailFor(tabId, { kind: "product", product })} />
          </div>
        </div>
      );
    }

    // trash
    return (
      <div className="h-full flex flex-col gap-3">
        <div className="flex-1 overflow-y-auto scrollbar-thin pr-1 bg-slate-50/80 border border-border rounded-lg p-5">
          <TrashTab />
        </div>
      </div>
    );
  };

  /* ── All sub-tabs rendered simultaneously (keep-alive via CSS hidden) ── */
  const tabs: TabId[] = ["categories", "brands", "models", "products", "trash"];

  return (
    <div className="h-full">
      {tabs.map((tabId) => {
        if (!mountedTabs.has(tabId)) return null;
        return (
          <div key={tabId} className={`h-full ${activeTab !== tabId ? "hidden" : ""}`}>
            {renderTabContent(tabId)}
          </div>
        );
      })}
    </div>
  );
}
