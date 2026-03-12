from typing import Optional

from ninja import File, Query, Router
from ninja.files import UploadedFile

from src.modules.catalog import selectors, services
from src.modules.catalog.schemas import (
    BrandIn,
    BrandOut,
    CategoryIn,
    CategoryOut,
    ProductFilterSchema,
    ProductIn,
    ProductModelIn,
    ProductModelOut,
    ProductOut,
    TaxOutCompact,
)

router = Router(tags=["Catalog"])


# ===========================================================================
# Taxes (for product form dropdowns — no comptabilite gate)
# ===========================================================================
@router.get("/taxes", response=list[TaxOutCompact])
def list_taxes_for_catalog(
    request,
    tax_type: Optional[str] = None,
):
    """List active tax codes for product forms. Seeds defaults if needed."""
    shop = request.user.shop
    from src.modules.comptabilite import selectors as compta_sel, services as compta_svc
    from src.modules.comptabilite.models import CompteGeneral, Tax
    # Ensure plan comptable + default taxes exist
    if not CompteGeneral.objects.filter(shop=shop).exists():
        compta_svc.seed_plan_comptable(shop=shop)
    if not Tax.objects.filter(shop=shop).exists():
        compta_svc.seed_default_taxes(shop=shop)
    return compta_sel.get_taxes(shop=shop, tax_type=tax_type, is_active=True)


# ===========================================================================
# Category Endpoints
# ===========================================================================
@router.get("/categories", response=list[CategoryOut])
def list_categories(request):
    shop = request.user.shop
    return selectors.get_categories(shop=shop)


@router.post("/categories", response={201: CategoryOut})
def create_category(request, payload: CategoryIn):
    shop = request.user.shop
    category = services.create_category(shop=shop, data=payload)
    return 201, category


@router.get("/categories/{category_id}", response=CategoryOut)
def get_category(request, category_id: int):
    shop = request.user.shop
    return selectors.get_category_by_id(shop=shop, category_id=category_id)


@router.put("/categories/{category_id}", response=CategoryOut)
def update_category(request, category_id: int, payload: CategoryIn):
    shop = request.user.shop
    return services.update_category(shop=shop, category_id=category_id, data=payload)


@router.delete("/categories/{category_id}", response={204: None})
def delete_category(request, category_id: int):
    shop = request.user.shop
    services.delete_category(shop=shop, category_id=category_id)
    return 204, None


# ===========================================================================
# Brand Endpoints
# ===========================================================================
@router.get("/brands", response=list[BrandOut])
def list_brands(request, category_id: Optional[int] = None):
    shop = request.user.shop
    return selectors.get_brands(shop=shop, category_id=category_id)


@router.post("/brands", response={201: BrandOut})
def create_brand(request, payload: BrandIn):
    shop = request.user.shop
    brand = services.create_brand(shop=shop, data=payload)
    return 201, brand


@router.get("/brands/{brand_id}", response=BrandOut)
def get_brand(request, brand_id: int):
    shop = request.user.shop
    return selectors.get_brand_by_id(shop=shop, brand_id=brand_id)


@router.put("/brands/{brand_id}", response=BrandOut)
def update_brand(request, brand_id: int, payload: BrandIn):
    shop = request.user.shop
    return services.update_brand(shop=shop, brand_id=brand_id, data=payload)


@router.delete("/brands/{brand_id}", response={204: None})
def delete_brand(request, brand_id: int):
    shop = request.user.shop
    services.delete_brand(shop=shop, brand_id=brand_id)
    return 204, None


# ===========================================================================
# ProductModel Endpoints
# ===========================================================================
@router.get("/models", response=list[ProductModelOut])
def list_product_models(request, brand_id: Optional[int] = None):
    shop = request.user.shop
    return selectors.get_product_models(shop=shop, brand_id=brand_id)


@router.post("/models", response={201: ProductModelOut})
def create_product_model(request, payload: ProductModelIn):
    shop = request.user.shop
    pm = services.create_product_model(shop=shop, data=payload)
    return 201, pm


@router.get("/models/{model_id}", response=ProductModelOut)
def get_product_model(request, model_id: int):
    shop = request.user.shop
    return selectors.get_product_model_by_id(shop=shop, product_model_id=model_id)


@router.put("/models/{model_id}", response=ProductModelOut)
def update_product_model(request, model_id: int, payload: ProductModelIn):
    shop = request.user.shop
    return services.update_product_model(
        shop=shop, product_model_id=model_id, data=payload
    )


@router.delete("/models/{model_id}", response={204: None})
def delete_product_model(request, model_id: int):
    shop = request.user.shop
    services.delete_product_model(shop=shop, product_model_id=model_id)
    return 204, None


# ===========================================================================
# Product Endpoints
# ===========================================================================
@router.get("/products", response=list[ProductOut])
def list_products(
    request,
    search: Optional[str] = None,
    category_id: Optional[int] = None,
    brand_id: Optional[int] = None,
    product_model_id: Optional[int] = None,
    product_type: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_products(
        shop=shop,
        search=search,
        category_id=category_id,
        brand_id=brand_id,
        product_model_id=product_model_id,
        product_type=product_type,
    )


@router.post("/products", response={201: ProductOut})
def create_product(request, payload: ProductIn):
    shop = request.user.shop
    product = services.create_product(shop=shop, data=payload)
    return 201, product


# ===========================================================================
# Trash Endpoints  (must be before {product_id} routes)
# ===========================================================================
@router.get("/products/trash", response=list[ProductOut])
def list_trashed_products(request):
    """List all trashed products."""
    shop = request.user.shop
    return selectors.get_products(shop=shop, trashed=True)


@router.delete("/products/trash/empty", response={200: dict})
def empty_trash(request):
    """Permanently delete all trashed products."""
    shop = request.user.shop
    count = services.empty_trash(shop=shop)
    return {"deleted": count}


@router.get("/products/barcode/{barcode}", response=ProductOut)
def get_product_by_barcode(request, barcode: str):
    shop = request.user.shop
    return selectors.get_product_by_barcode(shop=shop, barcode=barcode)


# ===========================================================================
# Product {product_id} Endpoints
# ===========================================================================
@router.get("/products/{product_id}", response=ProductOut)
def get_product(request, product_id: int):
    shop = request.user.shop
    return selectors.get_product_by_id(shop=shop, product_id=product_id)


@router.put("/products/{product_id}", response=ProductOut)
def update_product(request, product_id: int, payload: ProductIn):
    shop = request.user.shop
    return services.update_product(shop=shop, product_id=product_id, data=payload)


@router.delete("/products/{product_id}", response={204: None})
def delete_product(request, product_id: int):
    shop = request.user.shop
    services.delete_product(shop=shop, product_id=product_id)
    return 204, None


@router.post("/products/{product_id}/restore", response=ProductOut)
def restore_product(request, product_id: int):
    """Restore a trashed product."""
    shop = request.user.shop
    return services.restore_product(shop=shop, product_id=product_id)


@router.delete("/products/{product_id}/permanent", response={204: None})
def permanently_delete_product(request, product_id: int):
    """Permanently delete a trashed product."""
    shop = request.user.shop
    services.permanently_delete_product(shop=shop, product_id=product_id)
    return 204, None


@router.post("/products/{product_id}/image", response=ProductOut)
def upload_product_image(request, product_id: int, image: UploadedFile = File(...)):
    shop = request.user.shop
    return services.upload_product_image(shop=shop, product_id=product_id, image=image)


@router.delete("/products/{product_id}/image", response=ProductOut)
def delete_product_image(request, product_id: int):
    shop = request.user.shop
    return services.delete_product_image(shop=shop, product_id=product_id)
