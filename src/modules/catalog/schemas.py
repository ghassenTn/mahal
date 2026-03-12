from datetime import datetime
from decimal import Decimal
from typing import Optional

from ninja import FilterSchema, Schema


# ===========================================================================
# Tax Compact Schema (for product form dropdowns)
# ===========================================================================
class TaxOutCompact(Schema):
    id: int
    name: str
    rate: Decimal
    tax_type: str          # deductible | collectee
    compte_id: int
    compte_numero: str
    compte_intitule: str
    is_default: bool

    @staticmethod
    def resolve_compte_numero(obj) -> str:
        return obj.compte.numero

    @staticmethod
    def resolve_compte_intitule(obj) -> str:
        return obj.compte.intitule


class TaxRefOut(Schema):
    """Minimal tax reference embedded in ProductOut."""
    id: int
    name: str
    rate: Decimal
    tax_type: str


# ===========================================================================
# Category Schemas
# ===========================================================================
class CategoryIn(Schema):
    name: str
    description: str = ""
    product_type: str = "standard"


class CategoryOut(Schema):
    id: int
    name: str
    description: str
    product_type: str
    product_count: int = 0
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# Brand Schemas
# ===========================================================================
class BrandIn(Schema):
    name: str
    category_ids: list[int] = []


class BrandOut(Schema):
    id: int
    name: str
    categories: list[CategoryOut] = []
    model_count: int = 0
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# ProductModel Schemas
# ===========================================================================
class ProductModelIn(Schema):
    name: str
    brand_id: int
    description: str = ""


class ProductModelOut(Schema):
    id: int
    name: str
    brand: BrandOut
    description: str
    product_count: int = 0
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# Product Schemas
# ===========================================================================
class ProductIn(Schema):
    barcode: str = ""
    name: str = ""
    product_model_id: Optional[int] = None
    category_id: Optional[int] = None
    price: Decimal
    cost_price: Decimal = Decimal("0")
    sale_tax_id: Optional[int] = None
    purchase_tax_id: Optional[int] = None
    color: str = ""
    ram: str = ""
    storage: str = ""


class ProductOut(Schema):
    id: int
    barcode: str
    name: str
    product_type: str
    product_model: Optional[ProductModelOut] = None
    category: Optional[CategoryOut] = None
    price: Decimal
    cost_price: Decimal
    sale_tax: Optional[TaxRefOut] = None
    purchase_tax: Optional[TaxRefOut] = None
    color: str
    ram: str
    storage: str
    image: Optional[str] = None
    is_serialized: bool
    stock_qty: int = 0
    trashed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_image(obj) -> Optional[str]:
        if obj.image:
            return obj.image.url
        return None


class ProductFilterSchema(FilterSchema):
    search: Optional[str] = None
    category_id: Optional[int] = None
    brand_id: Optional[int] = None
    product_model_id: Optional[int] = None
    product_type: Optional[str] = None
