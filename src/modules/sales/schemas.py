from datetime import datetime
from decimal import Decimal
from typing import Optional

from ninja import Schema


# ===========================================================================
# Customer Schemas
# ===========================================================================
class CustomerAddressIn(Schema):
    address_type: str = "other"
    name: str
    street: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    country: str = ""
    phone: str = ""
    email: str = ""


class CustomerAddressOut(Schema):
    id: int
    address_type: str
    name: str
    street: str
    city: str
    state: str
    zip_code: str
    country: str
    phone: str
    email: str


class CustomerIn(Schema):
    contact_type: str = "individual"
    customer_type: str = "passager"
    name: str
    cin: str = ""
    title: str = ""
    job_position: str = ""
    parent_company_id: Optional[int] = None
    
    street: str = ""
    city: str = ""
    state: str = ""
    zip_code: str = ""
    country: str = ""
    
    email: str = ""
    phone: str = ""
    mobile: str = ""
    website: str = ""
    language: str = "fr"
    
    salesperson_id: Optional[int] = None
    payment_terms: str = ""
    pricelist: str = ""
    customer_reference: str = ""
    
    bank_account: str = ""
    fiscal_position: str = ""
    accounting_notes: str = ""
    
    notes: str = ""
    alert_message: str = ""

    addresses: list[CustomerAddressIn] = []


class CustomerOut(Schema):
    id: int
    contact_type: str
    customer_type: str
    name: str
    cin: str
    title: str
    job_position: str
    parent_company_id: Optional[int] = None
    
    street: str
    city: str
    state: str
    zip_code: str
    country: str
    
    email: str
    phone: str
    mobile: str
    website: str
    language: str
    
    salesperson_id: Optional[int] = None
    payment_terms: str
    pricelist: str
    customer_reference: str
    
    bank_account: str
    fiscal_position: str
    accounting_notes: str
    
    notes: str
    alert_message: str
    
    credit_balance: Decimal
    created_at: datetime
    updated_at: datetime

    addresses: list[CustomerAddressOut] = []

    @staticmethod
    def resolve_addresses(obj):
        # Safely resolve addresses if prefetched, else return empty list or query them
        if hasattr(obj, "addresses"):
            return list(obj.addresses.all())
        return []


# ===========================================================================
# SaleItem Schemas
# ===========================================================================
class SaleItemIn(Schema):
    """Input for a single line item when creating/adding to a sale."""
    product_id: int
    serial_unit_id: Optional[int] = None
    quantity: int = 1
    unit_price: Optional[Decimal] = None  # None = use product.price
    discount: Decimal = Decimal("0")


class SaleItemOut(Schema):
    id: int
    product_id: int
    product_name: str
    serial_unit_id: Optional[int] = None
    serial_number: Optional[str] = None
    quantity: int
    unit_price: Decimal
    discount: Decimal
    total: Decimal
    created_at: datetime

    @staticmethod
    def resolve_product_name(obj) -> str:
        return obj.product.name

    @staticmethod
    def resolve_serial_number(obj) -> Optional[str]:
        return obj.serial_unit.serial_number if obj.serial_unit else None


# ===========================================================================
# Payment Schemas
# ===========================================================================
class PaymentIn(Schema):
    method: str = "cash"
    amount: Decimal
    reference: str = ""
    notes: str = ""


class PaymentOut(Schema):
    id: int
    method: str
    amount: Decimal
    reference: str
    notes: str
    created_at: datetime


# ===========================================================================
# Sale Schemas
# ===========================================================================
class SaleIn(Schema):
    """Create a new sale (draft) with items."""
    customer_id: Optional[int] = None
    items: list[SaleItemIn]
    discount_amount: Decimal = Decimal("0")
    notes: str = ""


class SaleOut(Schema):
    id: int
    invoice_number: str
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    status: str
    subtotal: Decimal
    discount_amount: Decimal
    total: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    notes: str
    created_by_id: Optional[int] = None
    created_by_name: Optional[str] = None
    completed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: list[SaleItemOut] = []
    payments: list[PaymentOut] = []

    @staticmethod
    def resolve_customer_name(obj) -> Optional[str]:
        return obj.customer.name if obj.customer else None

    @staticmethod
    def resolve_created_by_name(obj) -> Optional[str]:
        return obj.created_by.username if obj.created_by else None

    @staticmethod
    def resolve_amount_paid(obj) -> Decimal:
        if hasattr(obj, "_amount_paid"):
            return obj._amount_paid
        return sum(p.amount for p in obj.payments.all())

    @staticmethod
    def resolve_balance_due(obj) -> Decimal:
        paid = SaleOut.resolve_amount_paid(obj)
        return obj.total - paid

    @staticmethod
    def resolve_items(obj) -> list:
        return obj.items.select_related("product", "serial_unit").all()

    @staticmethod
    def resolve_payments(obj) -> list:
        return obj.payments.all()


class SaleListOut(Schema):
    """Lighter schema for listing sales (no nested items/payments)."""
    id: int
    invoice_number: str
    customer_id: Optional[int] = None
    customer_name: Optional[str] = None
    status: str
    total: Decimal
    amount_paid: Decimal
    balance_due: Decimal
    created_by_name: Optional[str] = None
    created_at: datetime

    @staticmethod
    def resolve_customer_name(obj) -> Optional[str]:
        return obj.customer.name if obj.customer else None

    @staticmethod
    def resolve_created_by_name(obj) -> Optional[str]:
        return obj.created_by.username if obj.created_by else None

    @staticmethod
    def resolve_amount_paid(obj) -> Decimal:
        if hasattr(obj, "_amount_paid"):
            return obj._amount_paid
        return sum(p.amount for p in obj.payments.all())

    @staticmethod
    def resolve_balance_due(obj) -> Decimal:
        paid = SaleListOut.resolve_amount_paid(obj)
        return obj.total - paid


class CompleteSaleIn(Schema):
    """Input to finalise a draft sale — optionally attach payments."""
    payments: list[PaymentIn] = []


# ===========================================================================
# Return Schemas (3 scenarios)
# ===========================================================================
class ExchangeItemIn(Schema):
    """Exchange a sold serial unit for a new one (same product)."""
    sale_item_id: int
    new_serial_unit_id: int


class CreateAvoirIn(Schema):
    """Return item(s) and credit the customer's balance (store credit)."""
    sale_item_ids: list[int]


class RefundCashIn(Schema):
    """Return item(s) and refund cash from the register."""
    sale_item_ids: list[int]


# ===========================================================================
# StoreCreditVoucher Schemas
# ===========================================================================
class StoreCreditVoucherOut(Schema):
    """Output schema for a generated store-credit voucher (Bon d'Avoir)."""
    id: int
    code: str
    amount: Decimal
    is_used: bool
    original_sale_id: int
    original_invoice_number: str
    used_in_sale_id: Optional[int] = None
    used_at: Optional[datetime] = None
    created_at: datetime

    @staticmethod
    def resolve_original_invoice_number(obj) -> str:
        return obj.original_sale.invoice_number if obj.original_sale else ""


class VoucherPaymentIn(Schema):
    """Use a voucher code as (partial) payment during checkout."""
    voucher_code: str
