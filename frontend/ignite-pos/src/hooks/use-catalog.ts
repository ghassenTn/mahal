/**
 * Catalog API types matching backend schemas + React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiUpload } from "@/lib/api";

// ---------------------------------------------------------------------------
// Types (mirrors backend Pydantic schemas)
// ---------------------------------------------------------------------------
export interface Category {
  id: number;
  name: string;
  description: string;
  product_type: "standard" | "serialized";
  product_count: number;
  created_at: string;
  updated_at: string;
}

export interface CategoryIn {
  name: string;
  description?: string;
  product_type?: "standard" | "serialized";
}

export interface Brand {
  id: number;
  name: string;
  categories: Category[];
  model_count: number;
  created_at: string;
  updated_at: string;
}

export interface BrandIn {
  name: string;
  category_ids?: number[];
}

export interface ProductModel {
  id: number;
  name: string;
  brand: Brand;
  description: string;
  product_count: number;
  created_at: string;
  updated_at: string;
}

export interface ProductModelIn {
  name: string;
  brand_id: number;
  description?: string;
}

export interface TaxRef {
  id: number;
  name: string;
  rate: string;
  tax_type: "deductible" | "collectee";
}

export interface CatalogTax {
  id: number;
  name: string;
  rate: string;
  tax_type: "deductible" | "collectee";
  is_default: boolean;
  compte_numero: string;
  compte_intitule: string;
}

export interface Product {
  id: number;
  barcode: string;
  name: string;
  product_type: "standard" | "serialized";
  product_model: ProductModel | null;
  category: Category | null;
  price: string;
  cost_price: string;
  color: string;
  ram: string;
  storage: string;
  image: string | null;
  is_serialized: boolean;
  stock_qty: number;
  sale_tax: TaxRef | null;
  purchase_tax: TaxRef | null;
  trashed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductIn {
  barcode?: string;
  name?: string;
  product_model_id?: number | null;
  category_id?: number | null;
  price: number;
  cost_price?: number;
  color?: string;
  ram?: string;
  storage?: string;
  sale_tax_id?: number | null;
  purchase_tax_id?: number | null;
}

// ---------------------------------------------------------------------------
// Hooks — Categories
// ---------------------------------------------------------------------------
export function useCategories() {
  return useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: () => apiFetch("/catalog/categories"),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CategoryIn) =>
      apiFetch<Category>("/catalog/categories", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["categories"] }),
  });
}

export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CategoryIn }) =>
      apiFetch<Category>(`/catalog/categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/catalog/categories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Brands
// ---------------------------------------------------------------------------
export function useBrands(categoryId?: number) {
  return useQuery<Brand[]>({
    queryKey: ["brands", categoryId],
    queryFn: () =>
      apiFetch(
        `/catalog/brands${categoryId ? `?category_id=${categoryId}` : ""}`,
      ),
  });
}

export function useCreateBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: BrandIn) =>
      apiFetch<Brand>("/catalog/brands", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["brands"] }),
  });
}

export function useUpdateBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: BrandIn }) =>
      apiFetch<Brand>(`/catalog/brands/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["models"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useDeleteBrand() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/catalog/brands/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["models"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Product Models
// ---------------------------------------------------------------------------
export function useProductModels(brandId?: number) {
  return useQuery<ProductModel[]>({
    queryKey: ["models", brandId],
    queryFn: () =>
      apiFetch(
        `/catalog/models${brandId ? `?brand_id=${brandId}` : ""}`,
      ),
  });
}

export function useCreateProductModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ProductModelIn) =>
      apiFetch<ProductModel>("/catalog/models", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["models"] }),
  });
}

export function useUpdateProductModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ProductModelIn }) =>
      apiFetch<ProductModel>(`/catalog/models/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["models"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

export function useDeleteProductModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/catalog/models/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["models"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Products
// ---------------------------------------------------------------------------
export interface ProductFilters {
  search?: string;
  category_id?: number;
  brand_id?: number;
  product_model_id?: number;
  product_type?: string;
}

export function useProducts(filters?: ProductFilters) {
  return useQuery<Product[]>({
    queryKey: ["products", filters],
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters?.search) params.set("search", filters.search);
      if (filters?.category_id) params.set("category_id", String(filters.category_id));
      if (filters?.brand_id) params.set("brand_id", String(filters.brand_id));
      if (filters?.product_model_id) params.set("product_model_id", String(filters.product_model_id));
      if (filters?.product_type) params.set("product_type", filters.product_type);
      const qs = params.toString();
      return apiFetch(`/catalog/products${qs ? `?${qs}` : ""}`);
    },
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ProductIn) =>
      apiFetch<Product>("/catalog/products", {
        method: "POST",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useUpdateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: ProductIn }) =>
      apiFetch<Product>(`/catalog/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/catalog/products/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["trashed-products"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Hooks — Trash
// ---------------------------------------------------------------------------
export function useTrashedProducts() {
  return useQuery<Product[]>({
    queryKey: ["trashed-products"],
    queryFn: () => apiFetch("/catalog/products/trash"),
  });
}

export function useRestoreProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<Product>(`/catalog/products/${id}/restore`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["trashed-products"] });
    },
  });
}

export function usePermanentlyDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/catalog/products/${id}/permanent`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trashed-products"] });
    },
  });
}

export function useEmptyTrash() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<{ deleted: number }>("/catalog/products/trash/empty", { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trashed-products"] });
    },
  });
}

export function useUploadProductImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: number; file: File }) => {
      const fd = new FormData();
      fd.append("image", file);
      return apiUpload<Product>(`/catalog/products/${id}/image`, fd);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

export function useDeleteProductImage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<Product>(`/catalog/products/${id}/image`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["products"] }),
  });
}

// ---------------------------------------------------------------------------
// Hooks — Catalog Taxes (for product form dropdowns)
// ---------------------------------------------------------------------------
export function useCatalogTaxes(taxType?: "deductible" | "collectee") {
  const params = new URLSearchParams();
  if (taxType) params.set("tax_type", taxType);
  const qs = params.toString();
  return useQuery<CatalogTax[]>({
    queryKey: ["catalog-taxes", taxType ?? "all"],
    queryFn: () => apiFetch(`/catalog/taxes${qs ? `?${qs}` : ""}`),
  });
}
