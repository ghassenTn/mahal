from django.db.models import QuerySet, Q, Sum
from django.shortcuts import get_object_or_404

from src.modules.core.models import Shop
from src.modules.sales.models import Customer, Payment, Sale, SaleItem, StoreCreditVoucher


# ===========================================================================
# Customer Selectors
# ===========================================================================
def get_customers(*, shop: Shop, search: str | None = None) -> QuerySet[Customer]:
    qs = Customer.objects.filter(shop=shop).prefetch_related("addresses")
    if search:
        qs = qs.filter(
            Q(name__icontains=search)
            | Q(phone__icontains=search)
            | Q(email__icontains=search)
        )
    return qs


def get_customer_by_id(*, shop: Shop, customer_id: int) -> Customer:
    return get_object_or_404(Customer.objects.prefetch_related("addresses"), shop=shop, id=customer_id)


# ===========================================================================
# Sale Selectors
# ===========================================================================
def get_sales(
    *,
    shop: Shop,
    status: str | None = None,
    customer_id: int | None = None,
    search: str | None = None,
) -> QuerySet[Sale]:
    qs = Sale.objects.filter(shop=shop).select_related("customer")
    if status is not None:
        qs = qs.filter(status=status)
    if customer_id is not None:
        qs = qs.filter(customer_id=customer_id)
    if search:
        qs = qs.filter(
            Q(invoice_number__icontains=search)
            | Q(customer__name__icontains=search)
        )
    return qs


def get_sale_by_id(*, shop: Shop, sale_id: int) -> Sale:
    return get_object_or_404(
        Sale.objects.select_related("customer", "created_by").prefetch_related(
            "items__product",
            "items__serial_unit",
            "payments",
        ),
        shop=shop,
        id=sale_id,
    )


def get_sale_by_invoice(*, shop: Shop, invoice_number: str) -> Sale:
    return get_object_or_404(
        Sale.objects.select_related("customer").prefetch_related(
            "items__product",
            "items__serial_unit",
            "payments",
        ),
        shop=shop,
        invoice_number=invoice_number,
    )


# ===========================================================================
# SaleItem Selectors
# ===========================================================================
def get_sale_items(*, shop: Shop, sale_id: int) -> QuerySet[SaleItem]:
    return SaleItem.objects.filter(
        shop=shop, sale_id=sale_id
    ).select_related("product", "serial_unit")


# ===========================================================================
# Payment Selectors
# ===========================================================================
def get_payments(*, shop: Shop, sale_id: int) -> QuerySet[Payment]:
    return Payment.objects.filter(shop=shop, sale_id=sale_id)


def get_total_paid(*, shop: Shop, sale_id: int) -> int:
    result = Payment.objects.filter(shop=shop, sale_id=sale_id).aggregate(
        total=Sum("amount")
    )
    return result["total"] or 0


# ===========================================================================
# StoreCreditVoucher Selectors
# ===========================================================================
def get_vouchers(
    *, shop: Shop, is_used: bool | None = None, search: str | None = None
) -> QuerySet[StoreCreditVoucher]:
    qs = StoreCreditVoucher.objects.filter(shop=shop).select_related(
        "original_sale", "used_in_sale"
    )
    if is_used is not None:
        qs = qs.filter(is_used=is_used)
    if search:
        qs = qs.filter(
            Q(code__icontains=search)
            | Q(original_sale__invoice_number__icontains=search)
        )
    return qs


def get_voucher_by_code(*, shop: Shop, code: str) -> StoreCreditVoucher:
    return get_object_or_404(
        StoreCreditVoucher.objects.select_related("original_sale", "used_in_sale"),
        shop=shop,
        code=code.strip().upper(),
    )
