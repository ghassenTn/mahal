from django.db.models import Count, Q, QuerySet, Sum, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404

from src.modules.core.models import Shop
from src.modules.catalog.models import Brand, Category, Product, ProductModel


# ===========================================================================
# Category Selectors
# ===========================================================================
def get_categories(*, shop: Shop) -> QuerySet[Category]:
    """Return all categories for a shop."""
    return Category.objects.filter(shop=shop).annotate(
        product_count=Count("products", filter=Q(products__trashed_at__isnull=True)),
    )


def get_category_by_id(*, shop: Shop, category_id: int) -> Category:
    """Return a single category or 404."""
    return get_object_or_404(Category, shop=shop, id=category_id)


# ===========================================================================
# Brand Selectors
# ===========================================================================
def get_brands(*, shop: Shop, category_id: int | None = None) -> QuerySet[Brand]:
    """Return all brands for a shop, optionally filtered by category."""
    qs = (
        Brand.objects.filter(shop=shop)
        .prefetch_related("categories")
        .annotate(model_count=Count("product_models", distinct=True))
    )
    if category_id is not None:
        qs = qs.filter(categories__id=category_id)
    return qs


def get_brand_by_id(*, shop: Shop, brand_id: int) -> Brand:
    """Return a single brand or 404."""
    return get_object_or_404(
        Brand.objects.prefetch_related("categories"),
        shop=shop,
        id=brand_id,
    )


# ===========================================================================
# ProductModel Selectors
# ===========================================================================
def get_product_models(
    *,
    shop: Shop,
    brand_id: int | None = None,
) -> QuerySet[ProductModel]:
    """Return all product models for a shop, optionally filtered by brand."""
    qs = (
        ProductModel.objects.filter(shop=shop)
        .select_related("brand")
        .annotate(product_count=Count("products"))
    )
    if brand_id is not None:
        qs = qs.filter(brand_id=brand_id)
    return qs


def get_product_model_by_id(*, shop: Shop, product_model_id: int) -> ProductModel:
    """Return a single product model or 404."""
    return get_object_or_404(
        ProductModel.objects.select_related("brand"),
        shop=shop,
        id=product_model_id,
    )


# ===========================================================================
# Product Selectors
# ===========================================================================
def get_products(
    *,
    shop: Shop,
    search: str | None = None,
    category_id: int | None = None,
    brand_id: int | None = None,
    product_model_id: int | None = None,
    product_type: str | None = None,
    trashed: bool = False,
) -> QuerySet[Product]:
    """Return products for a shop with optional filters.
    
    By default returns only non-trashed products.
    Set ``trashed=True`` to return only trashed products.
    """
    qs = (
        Product.objects.filter(shop=shop)
        .select_related("product_model__brand", "category", "sale_tax", "purchase_tax")
        .prefetch_related("product_model__brand__categories")
        .annotate(
            stock_qty=Coalesce(Sum("stock_entries__quantity"), Value(0))
            + Count(
                "serial_units",
                filter=Q(serial_units__status="in_stock"),
            ),
        )
    )

    # Trash filter
    if trashed:
        qs = qs.filter(trashed_at__isnull=False)
    else:
        qs = qs.filter(trashed_at__isnull=True)

    if search:
        qs = qs.filter(
            Q(name__icontains=search)
            | Q(barcode__icontains=search)
        )

    if category_id is not None:
        qs = qs.filter(category_id=category_id)

    if brand_id is not None:
        qs = qs.filter(product_model__brand_id=brand_id)

    if product_model_id is not None:
        qs = qs.filter(product_model_id=product_model_id)

    if product_type is not None:
        qs = qs.filter(product_type=product_type)

    return qs


def get_product_by_id(*, shop: Shop, product_id: int) -> Product:
    """Return a single product or 404."""
    return get_object_or_404(
        Product.objects.select_related("product_model__brand", "category", "sale_tax", "purchase_tax")
        .prefetch_related("product_model__brand__categories"),
        shop=shop,
        id=product_id,
    )


def get_product_by_barcode(*, shop: Shop, barcode: str) -> Product:
    """Return a product by barcode or 404."""
    return get_object_or_404(
        Product.objects.select_related("product_model__brand", "category", "sale_tax", "purchase_tax")
        .prefetch_related("product_model__brand__categories"),
        shop=shop,
        barcode=barcode,
    )
