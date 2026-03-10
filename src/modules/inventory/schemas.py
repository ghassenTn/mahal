from datetime import datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ===========================================================================
# Emplacement Schemas
# ===========================================================================
class EmplacementIn(Schema):
    name: str
    description: str = ""
    is_default: bool = False


class EmplacementOut(Schema):
    id: int
    name: str
    description: str
    is_default: bool
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# Stock Schemas  (quantity-based)
# ===========================================================================
class StockOut(Schema):
    id: int
    product_id: int
    product_name: str
    location_id: int
    location_name: str
    quantity: int
    updated_at: datetime

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name

    @staticmethod
    def resolve_location_name(obj) -> str:
        return obj.location.name


class StockAdjustIn(Schema):
    """Manually set or adjust stock quantity for a standard product."""
    product_id: int
    location_id: int
    quantity: int
    notes: str = ""


# ===========================================================================
# SerialUnit Schemas
# ===========================================================================
class SerialUnitIn(Schema):
    product_id: int
    serial_number: str
    location_id: Optional[int] = None
    cost_price: Optional[Decimal] = None
    notes: str = ""


class SerialUnitOut(Schema):
    id: int
    product_id: int
    product_name: str
    serial_number: str
    location_id: Optional[int] = None
    location_name: Optional[str] = None
    status: str
    cost_price: Optional[Decimal] = None
    notes: str
    created_at: datetime
    updated_at: datetime

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name

    @staticmethod
    def resolve_location_name(obj) -> Optional[str]:
        return obj.location.name if obj.location else None


class SerialUnitUpdateIn(Schema):
    location_id: Optional[int] = None
    status: Optional[str] = None
    cost_price: Optional[Decimal] = None
    notes: Optional[str] = None


class SerialUnitBulkIn(Schema):
    """Add multiple serial units at once (e.g. receiving a shipment)."""
    product_id: int
    serial_numbers: list[str]
    location_id: Optional[int] = None
    cost_price: Optional[Decimal] = None


# ===========================================================================
# StockMovement Schemas
# ===========================================================================
class StockMovementOut(Schema):
    id: int
    product_id: int
    product_name: str
    movement_type: str
    quantity: int
    from_location_id: Optional[int] = None
    to_location_id: Optional[int] = None
    serial_unit_id: Optional[int] = None
    reference: str
    notes: str
    created_at: datetime

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name


# ===========================================================================
# Transfer Schema
# ===========================================================================
class TransferIn(Schema):
    """Transfer stock between locations."""
    product_id: int
    from_location_id: int
    to_location_id: int
    quantity: int = 1
    serial_unit_id: Optional[int] = None
    notes: str = ""


class BulkTransferIn(Schema):
    """Transfer multiple serial units between locations at once."""
    product_id: int
    from_location_id: int
    to_location_id: int
    serial_unit_ids: list[int]
    notes: str = ""


class BulkTransferOut(Schema):
    """Response for bulk transfer."""
    transferred: int
    movements: list[int]


# ===========================================================================
# Summary Schemas
# ===========================================================================
class ProductStockSummary(Schema):
    product_id: int
    product_name: str
    product_type: str
    total_quantity: int
    serial_in_stock: int
    locations: list[dict]


# ===========================================================================
# Stock Overview (unified view)
# ===========================================================================
class StockOverviewRow(Schema):
    id: str
    kind: str                        # "standard" | "serialized"
    product_id: int
    designation: str
    brand: str
    model: str
    color: str
    image: Optional[str] = None
    location_id: Optional[int] = None
    location_name: Optional[str] = None
    quantity: int
    status: str
    serial_number: Optional[str] = None
    serial_unit_id: Optional[int] = None
    serial_status: Optional[str] = None
