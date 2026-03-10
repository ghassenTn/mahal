from decimal import Decimal
from ninja import Schema


class KpiOut(Schema):
    """A single KPI card value with its delta vs the previous period."""
    value: Decimal
    delta_pct: float   # e.g. 18.0 means +18 %, negative means decrease


class PaymentBreakdownOut(Schema):
    method: str
    total: Decimal


class DailySalesPointOut(Schema):
    date: str          # "Lun", "Mar", etc.
    ventes: Decimal


class RecentSaleOut(Schema):
    time: str          # "14:32"
    invoice_number: str
    customer: str      # name or "Anonyme"
    product: str       # first item product name (+ X more if several)
    amount: Decimal
    method: str        # first payment method label


class DashboardOut(Schema):
    sales_today: KpiOut
    items_sold_today: KpiOut
    new_customers_today: KpiOut
    weekly_chart: list[DailySalesPointOut]
    payment_breakdown: list[PaymentBreakdownOut]
    recent_sales: list[RecentSaleOut]
