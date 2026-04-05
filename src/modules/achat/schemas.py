from datetime import date, datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ===========================================================================
# Supplier Schemas
# ===========================================================================
class SupplierIn(Schema):
    name: str
    phone: str = ""
    email: str = ""
    address: str = ""
    matricule_fiscal: str = ""
    rc_number: str = ""
    notes: str = ""


class SupplierOut(Schema):
    id: int
    name: str
    phone: str
    email: str
    address: str
    matricule_fiscal: str
    rc_number: str
    notes: str
    created_at: datetime
    updated_at: datetime


# ===========================================================================
# PurchaseItem Schemas
# ===========================================================================
class PurchaseItemIn(Schema):
    """
    Input for a purchase line item.

    * Standard products: provide ``quantity`` and ``unit_cost``.
    * Serialized products: provide ``serial_numbers`` list and ``unit_cost``.
      The ``quantity`` is auto-calculated from the list length.
    """
    product_id: int
    quantity: int = 1
    unit_cost: Decimal
    serial_numbers: list[str] = []


class PurchaseItemUpdateIn(Schema):
    """Update an existing purchase item (quantity, cost, serials)."""
    quantity: Optional[int] = None
    unit_cost: Optional[Decimal] = None
    serial_numbers: Optional[list[str]] = None


class PurchaseItemOut(Schema):
    id: int
    product_id: int
    product_name: str
    quantity: int
    unit_cost: Decimal
    total_cost: Decimal
    serial_numbers: list[str]
    created_at: datetime

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name


# ===========================================================================
# Purchase Schemas
# ===========================================================================
class PurchaseIn(Schema):
    """Create a new purchase (draft) with items."""
    supplier_id: Optional[int] = None
    location_id: Optional[int] = None
    items: list[PurchaseItemIn]
    notes: str = ""


class PurchaseUpdateIn(Schema):
    """Update a purchase header (works for draft and validated)."""
    supplier_id: Optional[int] = None
    location_id: Optional[int] = None
    notes: Optional[str] = None

# ===========================================================================
# Shared – Payment
# ===========================================================================
class PayIn(Schema):
    payment_method: str = "cash"
    cheque_number: str = ""
    cheque_due_date: Optional[date] = None


class PurchaseOut(Schema):
    id: int
    reference: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    status: str
    location_id: Optional[int] = None
    location_name: Optional[str] = None
    total_cost: Decimal
    notes: str
    created_by_id: Optional[int] = None
    validated_at: Optional[datetime] = None
    paid_at: Optional[datetime] = None
    payment_method: str = ""
    cheque_number: str = ""
    cheque_due_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseItemOut] = []

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None

    @staticmethod
    def resolve_location_name(obj) -> Optional[str]:
        return obj.location.name if obj.location else None

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product").all()


class PurchaseListOut(Schema):
    """Lighter schema for listing purchases (no nested items)."""
    id: int
    reference: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    status: str
    total_cost: Decimal
    created_at: datetime

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None


# ===========================================================================
# Classic Workflow — Purchase Order (Bon de Commande)
# ===========================================================================
class PurchaseOrderItemIn(Schema):
    product_id: int
    quantity: int = 1
    unit_cost: Decimal


class PurchaseOrderItemOut(Schema):
    id: int
    product_id: int
    product_name: str
    quantity: int
    received_qty: int
    unit_cost: Decimal
    total_cost: Decimal

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name


class PurchaseOrderIn(Schema):
    supplier_id: Optional[int] = None
    items: list[PurchaseOrderItemIn]
    notes: str = ""


class PurchaseOrderUpdateIn(Schema):
    supplier_id: Optional[int] = None
    notes: Optional[str] = None


class PurchaseOrderOut(Schema):
    id: int
    reference: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    status: str
    total_cost: Decimal
    notes: str
    created_by_id: Optional[int] = None
    sent_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseOrderItemOut] = []

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product").all()


class PurchaseOrderListOut(Schema):
    id: int
    reference: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    status: str
    total_cost: Decimal
    created_at: datetime

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None


# ===========================================================================
# Classic Workflow — Goods Receipt (Bon de Réception)
# ===========================================================================
class GoodsReceiptItemIn(Schema):
    po_item_id: int
    product_id: int
    quantity: int = 1
    serial_numbers: list[str] = []


class GoodsReceiptItemOut(Schema):
    id: int
    po_item_id: int
    product_id: int
    product_name: str
    quantity: int
    unit_cost: Decimal
    serial_numbers: list[str]

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name

    @staticmethod
    def resolve_unit_cost(obj) -> Decimal:
        return obj.po_item.unit_cost if obj.po_item else Decimal("0")


class GoodsReceiptIn(Schema):
    purchase_order_id: int
    location_id: Optional[int] = None
    items: list[GoodsReceiptItemIn]
    notes: str = ""
    supplier_bl_number: str = ""


class GoodsReceiptOut(Schema):
    id: int
    reference: str
    purchase_order_id: int
    purchase_order_ref: Optional[str] = None
    location_id: Optional[int] = None
    location_name: Optional[str] = None
    supplier_bl_number: str = ""
    status: str
    notes: str
    created_by_id: Optional[int] = None
    validated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: list[GoodsReceiptItemOut] = []

    @staticmethod
    def resolve_purchase_order_ref(obj) -> Optional[str]:
        return obj.purchase_order.reference if obj.purchase_order else None

    @staticmethod
    def resolve_location_name(obj) -> Optional[str]:
        return obj.location.name if obj.location else None

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product", "po_item").all()


class GoodsReceiptListOut(Schema):
    id: int
    reference: str
    purchase_order_ref: Optional[str] = None
    status: str
    created_at: datetime

    @staticmethod
    def resolve_purchase_order_ref(obj) -> Optional[str]:
        return obj.purchase_order.reference if obj.purchase_order else None


# ===========================================================================
# Classic Workflow — Purchase Invoice (Facture Fournisseur)
# ===========================================================================
class PurchaseInvoiceItemIn(Schema):
    gr_item_id: Optional[int] = None
    product_id: int
    quantity: int = 1
    unit_cost: Decimal
    tva_rate: Optional[Decimal] = None  # If None, auto-resolved from product.purchase_tax


class PurchaseInvoiceItemOut(Schema):
    id: int
    gr_item_id: Optional[int] = None
    product_id: int
    product_name: str
    quantity: int
    unit_cost: Decimal
    total_cost: Decimal
    tva_rate: Decimal
    tva_amount: Decimal

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name


class PurchaseInvoiceIn(Schema):
    """Create an invoice from one or more validated goods receipts."""
    goods_receipt_ids: list[int]
    items: list[PurchaseInvoiceItemIn]
    notes: str = ""
    supplier_invoice_number: str = ""
    timbre_fiscal: Decimal = Decimal("1")
    rs_rate: Decimal = Decimal("0")


class PurchaseInvoiceOut(Schema):
    id: int
    reference: str
    supplier_invoice_number: str = ""
    goods_receipt_ids: list[int] = []
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    supplier_address: str = ""
    supplier_phone: str = ""
    supplier_matricule_fiscal: str = ""
    supplier_rc_number: str = ""
    status: str
    total_ht: Decimal
    tva_amount: Decimal
    timbre_fiscal: Decimal
    rs_rate: Decimal
    rs_amount: Decimal
    total_amount: Decimal
    net_a_payer: Decimal
    amount_paid: Decimal
    remaining_amount: Decimal = Decimal("0")
    notes: str
    created_by_id: Optional[int] = None
    confirmed_at: Optional[datetime] = None
    paid_at: Optional[datetime] = None
    payment_method: str = ""
    cheque_number: str = ""
    cheque_due_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    items: list[PurchaseInvoiceItemOut] = []
    payments: list["PurchasePaymentOut"] = []

    @staticmethod
    def resolve_goods_receipt_ids(obj) -> list[int]:
        return list(obj.goods_receipts.values_list("id", flat=True))

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None

    @staticmethod
    def resolve_supplier_address(obj) -> str:
        return obj.supplier.address if obj.supplier else ""

    @staticmethod
    def resolve_supplier_phone(obj) -> str:
        return obj.supplier.phone if obj.supplier else ""

    @staticmethod
    def resolve_supplier_matricule_fiscal(obj) -> str:
        return obj.supplier.matricule_fiscal if obj.supplier else ""

    @staticmethod
    def resolve_supplier_rc_number(obj) -> str:
        return obj.supplier.rc_number if obj.supplier else ""

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product").all()

    @staticmethod
    def resolve_remaining_amount(obj) -> Decimal:
        return obj.net_a_payer - obj.amount_paid

    @staticmethod
    def resolve_payments(obj) -> list:
        return obj.payments.all()


class PurchaseInvoiceListOut(Schema):
    id: int
    reference: str
    supplier_invoice_number: str = ""
    supplier_name: Optional[str] = None
    status: str
    total_ht: Decimal
    tva_amount: Decimal
    timbre_fiscal: Decimal
    rs_rate: Decimal
    rs_amount: Decimal
    total_amount: Decimal
    net_a_payer: Decimal
    amount_paid: Decimal
    remaining_amount: Decimal = Decimal("0")
    created_at: datetime

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None

    @staticmethod
    def resolve_remaining_amount(obj) -> Decimal:
        return obj.net_a_payer - obj.amount_paid


# ===========================================================================
# Supplier Ledger / Balance Schemas
# ===========================================================================
class SupplierLedgerEntryOut(Schema):
    id: int
    supplier_id: int
    invoice_id: int
    invoice_reference: str
    entry_type: str
    amount: Decimal
    description: str
    created_at: datetime

    @staticmethod
    def resolve_invoice_reference(obj) -> str:
        return obj.invoice.reference


class SupplierBalanceOut(Schema):
    supplier_id: int
    supplier_name: str
    total_debit: Decimal
    total_credit: Decimal
    balance: Decimal


# ===========================================================================
# Purchase Payment Schemas (Partial Payments)
# ===========================================================================
class InvoicePayIn(Schema):
    """Payment input — supports partial amounts."""
    amount: Decimal
    payment_method: str = "cash"
    cheque_number: str = ""
    cheque_due_date: Optional[date] = None
    reference: str = ""
    payment_date: Optional[date] = None
    notes: str = ""


class PurchasePaymentOut(Schema):
    id: int
    invoice_id: int
    amount: Decimal
    payment_method: str
    cheque_number: str
    cheque_due_date: Optional[date] = None
    reference: str
    payment_date: Optional[date] = None
    notes: str
    created_at: datetime


# ===========================================================================
# Avoir Fournisseur (Credit Note) Schemas
# ===========================================================================
class CreditNoteItemIn(Schema):
    """
    Input for a single credit note line.

    ``invoice_item_id``: the original PurchaseInvoiceItem being returned.
    ``quantity``: number of units to return (must be <= original quantity).
    ``serial_numbers``: list of specific IMEIs to return (serialized only).
    """
    invoice_item_id: int
    quantity: int = 1
    serial_numbers: list[str] = []


class CreditNoteIn(Schema):
    """Create a supplier credit note against a confirmed/paid invoice."""
    items: list[CreditNoteItemIn]
    notes: str = ""


class CreditNoteItemOut(Schema):
    id: int
    invoice_item_id: Optional[int] = None
    product_id: int
    product_name: str
    quantity: int
    unit_cost: Decimal
    total_cost: Decimal
    tva_rate: Decimal
    tva_amount: Decimal
    serial_numbers: list[str]

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name


class CreditNoteOut(Schema):
    id: int
    reference: str
    invoice_id: int
    invoice_reference: str
    supplier_id: Optional[int] = None
    supplier_name: Optional[str] = None
    status: str
    total_ht: Decimal
    tva_amount: Decimal
    total_amount: Decimal
    net_credit: Decimal
    notes: str
    created_by_id: Optional[int] = None
    validated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: list[CreditNoteItemOut] = []

    @staticmethod
    def resolve_invoice_reference(obj) -> str:
        return obj.invoice.reference

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product").all()


class CreditNoteListOut(Schema):
    id: int
    reference: str
    invoice_id: int
    invoice_reference: str
    supplier_name: Optional[str] = None
    status: str
    net_credit: Decimal
    created_at: datetime

    @staticmethod
    def resolve_invoice_reference(obj) -> str:
        return obj.invoice.reference

    @staticmethod
    def resolve_supplier_name(obj) -> Optional[str]:
        return obj.supplier.name if obj.supplier else None
