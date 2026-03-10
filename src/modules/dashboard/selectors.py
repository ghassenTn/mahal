from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, Sum
from django.utils import timezone

from src.modules.core.models import Shop
from src.modules.sales.models import Customer, Payment, Sale, SaleItem
from src.modules.dashboard.schemas import (
    DailySalesPointOut,
    DashboardOut,
    KpiOut,
    PaymentBreakdownOut,
    RecentSaleOut,
)

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
_DAY_LABELS_FR = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]

_METHOD_LABELS: dict[str, str] = {
    "cash": "Cash",
    "card": "Carte",
    "check": "Chèque",
    "mobile": "Mobile",
    "credit": "Facilité",
    "refund": "Remboursement",
    "voucher": "Avoir",
}


def _sales_total_for_day(shop: Shop, d: date) -> Decimal:
    """Sum of completed sale totals for a given calendar day."""
    qs = Sale.objects.filter(
        shop=shop,
        status=Sale.Status.COMPLETED,
        created_at__date=d,
    ).aggregate(total=Sum("total"))
    return qs["total"] or Decimal("0")


def _items_sold_for_day(shop: Shop, d: date) -> int:
    """Total quantity of items in completed sales for a given calendar day."""
    qs = SaleItem.objects.filter(
        shop=shop,
        sale__status=Sale.Status.COMPLETED,
        sale__created_at__date=d,
    ).aggregate(qty=Sum("quantity"))
    return qs["qty"] or 0


def _new_customers_for_day(shop: Shop, d: date) -> int:
    return Customer.objects.filter(shop=shop, created_at__date=d).count()


def _delta_pct(today: Decimal | int, yesterday: Decimal | int) -> float:
    if yesterday == 0:
        return 100.0 if today > 0 else 0.0
    return round(float((today - yesterday) / yesterday * 100), 1)


# ---------------------------------------------------------------------------
# Public selector
# ---------------------------------------------------------------------------
def get_dashboard(*, shop: Shop) -> DashboardOut:
    today = timezone.localdate()
    yesterday = today - timedelta(days=1)

    # --- KPIs ---
    sales_today_val = _sales_total_for_day(shop, today)
    sales_yest_val = _sales_total_for_day(shop, yesterday)

    items_today_val = Decimal(_items_sold_for_day(shop, today))
    items_yest_val = Decimal(_items_sold_for_day(shop, yesterday))

    cust_today_val = Decimal(_new_customers_for_day(shop, today))
    cust_yest_val = Decimal(_new_customers_for_day(shop, yesterday))

    kpi_sales = KpiOut(
        value=sales_today_val,
        delta_pct=_delta_pct(sales_today_val, sales_yest_val),
    )
    kpi_items = KpiOut(
        value=items_today_val,
        delta_pct=_delta_pct(items_today_val, items_yest_val),
    )
    kpi_customers = KpiOut(
        value=cust_today_val,
        delta_pct=_delta_pct(cust_today_val, cust_yest_val),
    )

    # --- Weekly chart (last 7 days including today) ---
    weekly_chart: list[DailySalesPointOut] = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        label = _DAY_LABELS_FR[d.weekday()]
        total = _sales_total_for_day(shop, d)
        weekly_chart.append(DailySalesPointOut(date=label, ventes=total))

    # --- Payment breakdown (today) ---
    payment_rows = (
        Payment.objects.filter(
            shop=shop,
            sale__status=Sale.Status.COMPLETED,
            created_at__date=today,
        )
        .values("method")
        .annotate(total=Sum("amount"))
        .order_by("-total")
    )
    payment_breakdown = [
        PaymentBreakdownOut(
            method=_METHOD_LABELS.get(row["method"], row["method"]),
            total=row["total"] or Decimal("0"),
        )
        for row in payment_rows
    ]

    # --- Recent sales (last 5 completed) ---
    recent_qs = (
        Sale.objects.filter(shop=shop, status=Sale.Status.COMPLETED)
        .select_related("customer")
        .prefetch_related("items__product", "payments")
        .order_by("-created_at")[:5]
    )
    recent_sales: list[RecentSaleOut] = []
    for sale in recent_qs:
        items_list = list(sale.items.all())
        first_item = items_list[0] if items_list else None
        if first_item:
            product_label = first_item.product.name
            if len(items_list) > 1:
                product_label += f" +{len(items_list) - 1}"
        else:
            product_label = "—"

        first_payment = list(sale.payments.all())
        method_label = (
            _METHOD_LABELS.get(first_payment[0].method, first_payment[0].method)
            if first_payment
            else "—"
        )

        recent_sales.append(
            RecentSaleOut(
                time=sale.created_at.strftime("%H:%M"),
                invoice_number=sale.invoice_number,
                customer=sale.customer.name if sale.customer else "Anonyme",
                product=product_label,
                amount=sale.total,
                method=method_label,
            )
        )

    return DashboardOut(
        sales_today=kpi_sales,
        items_sold_today=kpi_items,
        new_customers_today=kpi_customers,
        weekly_chart=weekly_chart,
        payment_breakdown=payment_breakdown,
        recent_sales=recent_sales,
    )
