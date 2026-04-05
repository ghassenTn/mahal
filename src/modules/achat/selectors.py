from django.db.models import QuerySet, Q
from django.shortcuts import get_object_or_404

from src.modules.core.models import Shop
from src.modules.achat.models import (
    Purchase, PurchaseItem, Supplier,
    PurchaseOrder, PurchaseOrderItem,
    GoodsReceipt, GoodsReceiptItem,
    PurchaseInvoice, PurchaseInvoiceItem,
    PurchasePayment,
    SupplierLedgerEntry,
    SupplierCreditNote,
)


# ===========================================================================
# Supplier Selectors
# ===========================================================================
def get_suppliers(
    *, shop: Shop, search: str | None = None
) -> QuerySet[Supplier]:
    qs = Supplier.objects.filter(shop=shop)
    if search:
        qs = qs.filter(
            Q(name__icontains=search)
            | Q(phone__icontains=search)
            | Q(email__icontains=search)
        )
    return qs


def get_supplier_by_id(*, shop: Shop, supplier_id: int) -> Supplier:
    return get_object_or_404(Supplier, shop=shop, id=supplier_id)


# ===========================================================================
# Purchase Selectors
# ===========================================================================
def get_purchases(
    *,
    shop: Shop,
    status: str | None = None,
    supplier_id: int | None = None,
    search: str | None = None,
) -> QuerySet[Purchase]:
    qs = Purchase.objects.filter(shop=shop).select_related("supplier")
    if status is not None:
        qs = qs.filter(status=status)
    if supplier_id is not None:
        qs = qs.filter(supplier_id=supplier_id)
    if search:
        qs = qs.filter(
            Q(reference__icontains=search)
            | Q(supplier__name__icontains=search)
        )
    return qs


def get_purchase_by_id(*, shop: Shop, purchase_id: int) -> Purchase:
    return get_object_or_404(
        Purchase.objects.select_related("supplier", "location", "created_by")
        .prefetch_related("items__product"),
        shop=shop,
        id=purchase_id,
    )


# ===========================================================================
# PurchaseItem Selectors
# ===========================================================================
def get_purchase_items(*, shop: Shop, purchase_id: int) -> QuerySet[PurchaseItem]:
    return PurchaseItem.objects.filter(
        shop=shop, purchase_id=purchase_id
    ).select_related("product")


# ===========================================================================
# PurchaseOrder Selectors (Classic Workflow)
# ===========================================================================
def get_purchase_orders(
    *,
    shop: Shop,
    status: str | None = None,
    supplier_id: int | None = None,
    search: str | None = None,
) -> QuerySet[PurchaseOrder]:
    qs = PurchaseOrder.objects.filter(shop=shop).select_related("supplier")
    if status is not None:
        qs = qs.filter(status=status)
    if supplier_id is not None:
        qs = qs.filter(supplier_id=supplier_id)
    if search:
        qs = qs.filter(
            Q(reference__icontains=search)
            | Q(supplier__name__icontains=search)
        )
    return qs


def get_purchase_order_by_id(*, shop: Shop, order_id: int) -> PurchaseOrder:
    return get_object_or_404(
        PurchaseOrder.objects.select_related("supplier", "created_by")
        .prefetch_related("items__product"),
        shop=shop,
        id=order_id,
    )


# ===========================================================================
# GoodsReceipt Selectors (Classic Workflow)
# ===========================================================================
def get_goods_receipts(
    *,
    shop: Shop,
    purchase_order_id: int | None = None,
    status: str | None = None,
    search: str | None = None,
    invoiced: bool | None = None,
) -> QuerySet[GoodsReceipt]:
    qs = GoodsReceipt.objects.filter(shop=shop).select_related("purchase_order")
    if purchase_order_id is not None:
        qs = qs.filter(purchase_order_id=purchase_order_id)
    if status is not None:
        qs = qs.filter(status=status)
    if search:
        qs = qs.filter(
            Q(reference__icontains=search)
            | Q(purchase_order__reference__icontains=search)
        )
    if invoiced is not None:
        if invoiced:
            qs = qs.filter(invoices__isnull=False).distinct()
        else:
            qs = qs.filter(invoices__isnull=True)
    return qs


def get_goods_receipt_by_id(*, shop: Shop, receipt_id: int) -> GoodsReceipt:
    return get_object_or_404(
        GoodsReceipt.objects.select_related("purchase_order", "location", "created_by")
        .prefetch_related("items__product", "items__po_item"),
        shop=shop,
        id=receipt_id,
    )


# ===========================================================================
# PurchaseInvoice Selectors (Classic Workflow)
# ===========================================================================
def get_purchase_invoices(
    *,
    shop: Shop,
    status: str | None = None,
    search: str | None = None,
) -> QuerySet[PurchaseInvoice]:
    qs = PurchaseInvoice.objects.filter(shop=shop).select_related(
        "supplier"
    ).prefetch_related("goods_receipts")
    if status is not None:
        qs = qs.filter(status=status)
    if search:
        qs = qs.filter(
            Q(reference__icontains=search)
            | Q(supplier__name__icontains=search)
        )
    return qs


def get_purchase_invoice_by_id(*, shop: Shop, invoice_id: int) -> PurchaseInvoice:
    return get_object_or_404(
        PurchaseInvoice.objects.select_related(
            "supplier", "created_by"
        ).prefetch_related("goods_receipts", "items__product", "items__gr_item", "payments"),
        shop=shop,
        id=invoice_id,
    )


# ===========================================================================
# Supplier Ledger Selectors
# ===========================================================================
def get_supplier_ledger(
    *, shop: Shop, supplier_id: int
) -> QuerySet[SupplierLedgerEntry]:
    """Return all ledger entries for a supplier, newest first."""
    return SupplierLedgerEntry.objects.filter(
        shop=shop, supplier_id=supplier_id
    ).select_related("invoice").order_by("-created_at")


def get_supplier_balance(*, shop: Shop, supplier_id: int) -> dict:
    """Return aggregated balance info for a supplier."""
    from django.db.models import Sum, Value, DecimalField
    from django.db.models.functions import Coalesce

    supplier = get_supplier_by_id(shop=shop, supplier_id=supplier_id)
    qs = SupplierLedgerEntry.objects.filter(shop=shop, supplier_id=supplier_id)

    total_debit = qs.filter(
        entry_type=SupplierLedgerEntry.EntryType.DEBIT
    ).aggregate(
        total=Coalesce(Sum("amount"), Value(0), output_field=DecimalField())
    )["total"]

    total_credit = qs.filter(
        entry_type=SupplierLedgerEntry.EntryType.CREDIT
    ).aggregate(
        total=Coalesce(Sum("amount"), Value(0), output_field=DecimalField())
    )["total"]

    return {
        "supplier_id": supplier.id,
        "supplier_name": supplier.name,
        "total_debit": total_debit,
        "total_credit": total_credit,
        "balance": total_debit - total_credit,
    }


# ===========================================================================
# SupplierCreditNote Selectors
# ===========================================================================
def get_credit_notes_for_invoice(
    *, shop: Shop, invoice_id: int
) -> QuerySet[SupplierCreditNote]:
    """Return all credit notes linked to a specific purchase invoice."""
    return SupplierCreditNote.objects.filter(
        shop=shop, invoice_id=invoice_id
    ).select_related("supplier", "invoice").prefetch_related("items__product")


def get_credit_note_by_id(*, shop: Shop, credit_note_id: int) -> SupplierCreditNote:
    return get_object_or_404(
        SupplierCreditNote.objects.select_related(
            "supplier", "invoice", "created_by"
        ).prefetch_related("items__product"),
        shop=shop,
        id=credit_note_id,
    )
