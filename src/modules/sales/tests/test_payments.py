import pytest
from decimal import Decimal
from django.core.exceptions import ValidationError

from src.modules.sales.models import Payment
from src.modules.sales.schemas import PaymentIn
from src.modules.sales import selectors, services


# ===========================================================================
# Payment Tests
# ===========================================================================
class TestPayments:
    def test_add_payment(self, shop, draft_sale):
        data = PaymentIn(method="cash", amount=Decimal("10.00"))
        payment = services.add_payment(
            shop=shop, sale_id=draft_sale.id, data=data
        )
        assert payment.method == "cash"
        assert payment.amount == Decimal("10.00")

    def test_add_payment_card(self, shop, draft_sale):
        data = PaymentIn(
            method="card",
            amount=Decimal("15.00"),
            reference="TX-12345",
        )
        payment = services.add_payment(
            shop=shop, sale_id=draft_sale.id, data=data
        )
        assert payment.method == "card"
        assert payment.reference == "TX-12345"

    def test_add_payment_invalid_method(self, shop, draft_sale):
        data = PaymentIn(method="bitcoin", amount=Decimal("10.00"))
        with pytest.raises(ValidationError, match="Invalid payment method"):
            services.add_payment(shop=shop, sale_id=draft_sale.id, data=data)

    def test_add_payment_zero_amount(self, shop, draft_sale):
        data = PaymentIn(method="cash", amount=Decimal("0"))
        with pytest.raises(ValidationError, match="positive"):
            services.add_payment(shop=shop, sale_id=draft_sale.id, data=data)

    def test_add_payment_negative_amount(self, shop, draft_sale):
        data = PaymentIn(method="cash", amount=Decimal("-5.00"))
        with pytest.raises(ValidationError, match="positive"):
            services.add_payment(shop=shop, sale_id=draft_sale.id, data=data)

    def test_get_payments(self, shop, draft_sale):
        Payment.objects.create(
            shop=shop, sale=draft_sale, method="cash", amount=Decimal("5.00")
        )
        Payment.objects.create(
            shop=shop, sale=draft_sale, method="card", amount=Decimal("3.00")
        )
        result = selectors.get_payments(shop=shop, sale_id=draft_sale.id)
        assert result.count() == 2

    def test_get_total_paid(self, shop, draft_sale):
        Payment.objects.create(
            shop=shop, sale=draft_sale, method="cash", amount=Decimal("5.00")
        )
        Payment.objects.create(
            shop=shop, sale=draft_sale, method="card", amount=Decimal("3.00")
        )
        total = selectors.get_total_paid(shop=shop, sale_id=draft_sale.id)
        assert total == Decimal("8.00")

    def test_get_total_paid_no_payments(self, shop, draft_sale):
        total = selectors.get_total_paid(shop=shop, sale_id=draft_sale.id)
        assert total == 0
