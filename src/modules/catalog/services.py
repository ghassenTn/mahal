import random
import string

from django.core.exceptions import ValidationError
from django.db import models, transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from src.modules.core.models import Shop
from src.modules.catalog.models import Brand, Category, Product, ProductModel
from src.modules.catalog.schemas import (
    BrandIn,
    CategoryIn,
    ProductIn,
    ProductModelIn,
)


# ===========================================================================
# Helpers
# ===========================================================================
def generate_barcode(*, shop: Shop) -> str:
    """Generate a unique 14-digit barcode (prefix '2' = internal use)."""
    for _ in range(100):  # safety limit
        code = "2" + "".join(random.choices(string.digits, k=13))
        if not Product.objects.filter(shop=shop, barcode=code).exists():
            return code
    raise ValidationError("Unable to generate a unique barcode. Try again.")


def generate_product_name(
    *,
    category: Category | None,
    product_model: ProductModel | None,
    color: str,
) -> str:
    """Build a product name from its classification parts."""
    parts: list[str] = []
    if category:
        parts.append(category.name)
    if product_model:
        parts.append(product_model.brand.name)
        parts.append(product_model.name)
    if color:
        parts.append(color)
    return " ".join(parts)


# ===========================================================================
# Category Services
# ===========================================================================
def create_category(*, shop: Shop, data: CategoryIn) -> Category:
    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Category name must be at least 2 characters.")
    if Category.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"Category '{name}' already exists.")
    return Category.objects.create(
        shop=shop,
        name=name,
        description=data.description,
        product_type=data.product_type,
    )


def update_category(*, shop: Shop, category_id: int, data: CategoryIn) -> Category:
    from src.modules.catalog.selectors import get_category_by_id

    category = get_category_by_id(shop=shop, category_id=category_id)
    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Category name must be at least 2 characters.")
    if (
        Category.objects.filter(shop=shop, name=name)
        .exclude(id=category.id)
        .exists()
    ):
        raise ValidationError(f"Category '{name}' already exists.")
    category.name = name
    category.description = data.description
    category.product_type = data.product_type
    category.save(update_fields=["name", "description", "product_type", "updated_at"])
    return category


def delete_category(*, shop: Shop, category_id: int) -> None:
    from src.modules.catalog.selectors import get_category_by_id

    category = get_category_by_id(shop=shop, category_id=category_id)
    category.delete()


# ===========================================================================
# Brand Services
# ===========================================================================
@transaction.atomic
def create_brand(*, shop: Shop, data: BrandIn) -> Brand:
    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Brand name must be at least 2 characters.")
    if Brand.objects.filter(shop=shop, name=name).exists():
        raise ValidationError(f"Brand '{name}' already exists.")

    brand = Brand.objects.create(shop=shop, name=name)

    if data.category_ids:
        categories = Category.objects.filter(shop=shop, id__in=data.category_ids)
        if categories.count() != len(data.category_ids):
            raise ValidationError("One or more category IDs are invalid.")
        brand.categories.set(categories)

    return brand


@transaction.atomic
def update_brand(*, shop: Shop, brand_id: int, data: BrandIn) -> Brand:
    from src.modules.catalog.selectors import get_brand_by_id

    brand = get_brand_by_id(shop=shop, brand_id=brand_id)
    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Brand name must be at least 2 characters.")
    if Brand.objects.filter(shop=shop, name=name).exclude(id=brand.id).exists():
        raise ValidationError(f"Brand '{name}' already exists.")

    brand.name = name
    brand.save(update_fields=["name", "updated_at"])

    if data.category_ids is not None:
        categories = Category.objects.filter(shop=shop, id__in=data.category_ids)
        if categories.count() != len(data.category_ids):
            raise ValidationError("One or more category IDs are invalid.")
        brand.categories.set(categories)

    return brand


def delete_brand(*, shop: Shop, brand_id: int) -> None:
    from src.modules.catalog.selectors import get_brand_by_id

    brand = get_brand_by_id(shop=shop, brand_id=brand_id)
    brand.delete()


# ===========================================================================
# ProductModel Services
# ===========================================================================
def create_product_model(*, shop: Shop, data: ProductModelIn) -> ProductModel:
    from src.modules.catalog.selectors import get_brand_by_id

    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Model name must be at least 2 characters.")

    brand = get_brand_by_id(shop=shop, brand_id=data.brand_id)

    if ProductModel.objects.filter(shop=shop, brand=brand, name=name).exists():
        raise ValidationError(f"Model '{name}' already exists for brand '{brand.name}'.")

    return ProductModel.objects.create(
        shop=shop,
        brand=brand,
        name=name,
        description=data.description,
    )


def update_product_model(
    *, shop: Shop, product_model_id: int, data: ProductModelIn
) -> ProductModel:
    from src.modules.catalog.selectors import get_brand_by_id, get_product_model_by_id

    pm = get_product_model_by_id(shop=shop, product_model_id=product_model_id)
    name = data.name.strip()
    if len(name) < 2:
        raise ValidationError("Model name must be at least 2 characters.")

    brand = get_brand_by_id(shop=shop, brand_id=data.brand_id)

    if (
        ProductModel.objects.filter(shop=shop, brand=brand, name=name)
        .exclude(id=pm.id)
        .exists()
    ):
        raise ValidationError(f"Model '{name}' already exists for brand '{brand.name}'.")

    pm.name = name
    pm.brand = brand
    pm.description = data.description
    pm.save(update_fields=["name", "brand", "description", "updated_at"])
    return pm


def delete_product_model(*, shop: Shop, product_model_id: int) -> None:
    from src.modules.catalog.selectors import get_product_model_by_id

    pm = get_product_model_by_id(shop=shop, product_model_id=product_model_id)
    pm.delete()


# ===========================================================================
# Product Services
# ===========================================================================
@transaction.atomic
def create_product(*, shop: Shop, data: ProductIn) -> Product:
    from src.modules.catalog.selectors import get_category_by_id, get_product_model_by_id

    # Resolve relations
    category = None
    if data.category_id:
        category = get_category_by_id(shop=shop, category_id=data.category_id)

    product_model = None
    if data.product_model_id:
        product_model = get_product_model_by_id(
            shop=shop, product_model_id=data.product_model_id
        )

    # Barcode
    barcode = data.barcode.strip() if data.barcode else ""
    if not barcode:
        barcode = generate_barcode(shop=shop)
    else:
        if Product.objects.filter(shop=shop, barcode=barcode).exists():
            raise ValidationError(f"Barcode '{barcode}' already exists.")

    # Name
    name = data.name.strip() if data.name else ""
    if not name:
        name = generate_product_name(
            category=category,
            product_model=product_model,
            color=data.color,
        )

    if data.price <= 0:
        raise ValidationError("Price must be greater than zero.")

    # Derive product_type from category (default to standard if no category)
    product_type = category.product_type if category else Product.ProductType.STANDARD

    # Resolve tax codes
    sale_tax = None
    purchase_tax = None
    if data.sale_tax_id:
        from src.modules.comptabilite.selectors import get_tax_by_id
        sale_tax = get_tax_by_id(shop=shop, tax_id=data.sale_tax_id)
    if data.purchase_tax_id:
        from src.modules.comptabilite.selectors import get_tax_by_id
        purchase_tax = get_tax_by_id(shop=shop, tax_id=data.purchase_tax_id)

    product = Product.objects.create(
        shop=shop,
        barcode=barcode,
        name=name,
        product_type=product_type,
        product_model=product_model,
        category=category,
        price=data.price,
        cost_price=data.cost_price,
        sale_tax=sale_tax,
        purchase_tax=purchase_tax,
        color=data.color,
        ram=data.ram,
        storage=data.storage,
    )
    return product


@transaction.atomic
def update_product(*, shop: Shop, product_id: int, data: ProductIn) -> Product:
    from src.modules.catalog.selectors import (
        get_category_by_id,
        get_product_by_id,
        get_product_model_by_id,
    )

    product = get_product_by_id(shop=shop, product_id=product_id)

    # Resolve relations
    category = None
    if data.category_id:
        category = get_category_by_id(shop=shop, category_id=data.category_id)

    product_model = None
    if data.product_model_id:
        product_model = get_product_model_by_id(
            shop=shop, product_model_id=data.product_model_id
        )

    # Barcode
    barcode = data.barcode.strip() if data.barcode else product.barcode
    if barcode and barcode != product.barcode:
        if Product.objects.filter(shop=shop, barcode=barcode).exclude(id=product.id).exists():
            raise ValidationError(f"Barcode '{barcode}' already exists.")

    # Name
    name = data.name.strip() if data.name else ""
    if not name:
        name = generate_product_name(
            category=category,
            product_model=product_model,
            color=data.color,
        )

    if data.price <= 0:
        raise ValidationError("Price must be greater than zero.")

    # Derive product_type from category (default to standard if no category)
    product_type = category.product_type if category else Product.ProductType.STANDARD

    # Resolve tax codes
    sale_tax = None
    if data.sale_tax_id:
        from src.modules.comptabilite.selectors import get_tax_by_id
        sale_tax = get_tax_by_id(shop=shop, tax_id=data.sale_tax_id)
    purchase_tax = None
    if data.purchase_tax_id:
        from src.modules.comptabilite.selectors import get_tax_by_id
        purchase_tax = get_tax_by_id(shop=shop, tax_id=data.purchase_tax_id)

    product.barcode = barcode
    product.name = name
    product.product_type = product_type
    product.product_model = product_model
    product.category = category
    product.price = data.price
    product.cost_price = data.cost_price
    product.sale_tax = sale_tax
    product.purchase_tax = purchase_tax
    product.color = data.color
    product.ram = data.ram
    product.storage = data.storage
    product.save()
    return product


def _hard_delete_product(product: Product) -> None:
    """Permanently delete a product with guard checks."""
    try:
        product.delete()
    except models.ProtectedError:
        raise ValidationError(
            "Impossible de supprimer ce produit car il est référencé "
            "dans des ventes ou des achats."
        )


def _check_product_has_stock(*, shop: Shop, product: Product) -> None:
    """Raise ValidationError if the product still has stock."""
    from src.modules.inventory.models import SerialUnit, Stock

    total_qty = (
        Stock.objects.filter(shop=shop, product=product)
        .aggregate(total=models.Sum("quantity"))["total"]
        or 0
    )
    in_stock_serials = SerialUnit.objects.filter(
        shop=shop, product=product, status=SerialUnit.Status.IN_STOCK,
    ).count()

    if total_qty > 0 or in_stock_serials > 0:
        raise ValidationError(
            "Impossible de supprimer ce produit car il possède encore du stock."
        )


def delete_product(*, shop: Shop, product_id: int) -> None:
    """Move product to trash (soft delete) or hard-delete based on shop setting."""
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=product_id)
    _check_product_has_stock(shop=shop, product=product)

    if shop.trash_enabled:
        # Soft-delete: move to trash
        product.trashed_at = timezone.now()
        product.save(update_fields=["trashed_at", "updated_at"])
    else:
        # Hard-delete
        _hard_delete_product(product)


def restore_product(*, shop: Shop, product_id: int) -> Product:
    """Restore a trashed product."""
    product = get_object_or_404(
        Product.objects.select_related("product_model__brand", "category"),
        shop=shop,
        id=product_id,
    )
    if product.trashed_at is None:
        raise ValidationError("Ce produit n'est pas dans la corbeille.")
    product.trashed_at = None
    product.save(update_fields=["trashed_at", "updated_at"])
    return product


def permanently_delete_product(*, shop: Shop, product_id: int) -> None:
    """Permanently delete a single trashed product."""
    product = get_object_or_404(Product, shop=shop, id=product_id)
    if product.trashed_at is None:
        raise ValidationError("Ce produit n'est pas dans la corbeille.")
    _hard_delete_product(product)


def empty_trash(*, shop: Shop) -> int:
    """Permanently delete all trashed products. Returns count deleted."""
    trashed = Product.objects.filter(shop=shop, trashed_at__isnull=False)
    count = 0
    for product in trashed:
        try:
            product.delete()
            count += 1
        except models.ProtectedError:
            # Skip products that are still referenced
            pass
    return count


def upload_product_image(*, shop: Shop, product_id: int, image) -> Product:
    """Upload or replace the product image."""
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=product_id)

    # Delete old image if exists
    if product.image:
        product.image.delete(save=False)

    product.image = image
    product.save(update_fields=["image", "updated_at"])
    return product


def delete_product_image(*, shop: Shop, product_id: int) -> Product:
    """Remove the product image."""
    from src.modules.catalog.selectors import get_product_by_id

    product = get_product_by_id(shop=shop, product_id=product_id)

    if product.image:
        product.image.delete(save=False)
        product.image = None
        product.save(update_fields=["image", "updated_at"])

    return product
