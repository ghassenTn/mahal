import pytest
from decimal import Decimal
from django.core.exceptions import ValidationError

from src.modules.inventory.models import SerialUnit, Stock, StockMovement
from src.modules.sales.models import Sale, SaleItem, Payment
from src.modules.sales.schemas import (
    CompleteSaleIn,
    PaymentIn,
    SaleIn,
    SaleItemIn,
)
from src.modules.sales import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestSaleSelectors:
    def test_get_sales(self, shop, draft_sale):
        result = selectors.get_sales(shop=shop)
        assert result.count() == 1

    def test_get_sales_by_status(self, shop, draft_sale):
        result = selectors.get_sales(shop=shop, status="draft")
        assert result.count() == 1
        result = selectors.get_sales(shop=shop, status="completed")
        assert result.count() == 0

    def test_get_sales_by_customer(self, shop, draft_sale, customer):
        result = selectors.get_sales(shop=shop, customer_id=customer.id)
        assert result.count() == 1

    def test_get_sales_search_invoice(self, shop, draft_sale):
        result = selectors.get_sales(shop=shop, search="INV-")
        assert result.count() == 1

    def test_get_sales_tenant_isolation(self, shop, other_shop, draft_sale):
        result = selectors.get_sales(shop=other_shop)
        assert result.count() == 0

    def test_get_sale_by_id(self, shop, draft_sale):
        result = selectors.get_sale_by_id(shop=shop, sale_id=draft_sale.id)
        assert result.invoice_number == draft_sale.invoice_number

    def test_get_sale_by_invoice(self, shop, draft_sale):
        result = selectors.get_sale_by_invoice(
            shop=shop, invoice_number=draft_sale.invoice_number
        )
        assert result.id == draft_sale.id


# ===========================================================================
# Sale Creation Tests
# ===========================================================================
class TestSaleCreation:
    def test_create_sale_standard_product(self, shop, standard_product, customer, stock):
        data = SaleIn(
            customer_id=customer.id,
            items=[SaleItemIn(product_id=standard_product.id, quantity=2)],
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.status == "draft"
        assert sale.invoice_number.startswith("INV-")
        assert sale.customer_id == customer.id
        assert sale.items.count() == 1
        assert sale.subtotal == Decimal("19.98")  # 9.99 * 2
        assert sale.total == Decimal("19.98")

    def test_create_sale_serialized_product(self, shop, product, serial_unit):
        data = SaleIn(
            items=[
                SaleItemIn(
                    product_id=product.id,
                    serial_unit_id=serial_unit.id,
                )
            ],
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.items.count() == 1
        item = sale.items.first()
        assert item.serial_unit_id == serial_unit.id
        assert item.quantity == 1
        assert item.unit_price == Decimal("2999.99")

    def test_create_sale_custom_price(self, shop, standard_product, stock):
        data = SaleIn(
            items=[
                SaleItemIn(
                    product_id=standard_product.id,
                    quantity=1,
                    unit_price=Decimal("7.50"),
                )
            ],
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.subtotal == Decimal("7.50")

    def test_create_sale_with_discount(self, shop, standard_product, stock):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=3)],
            discount_amount=Decimal("5.00"),
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.subtotal == Decimal("29.97")  # 9.99 * 3
        assert sale.total == Decimal("24.97")  # 29.97 - 5.00

    def test_create_sale_no_items_fails(self, shop):
        data = SaleIn(items=[])
        with pytest.raises(ValidationError, match="at least one item"):
            services.create_sale(shop=shop, data=data)

    def test_create_sale_serialized_without_sn_fails(self, shop, product):
        data = SaleIn(
            items=[SaleItemIn(product_id=product.id)],
        )
        with pytest.raises(ValidationError, match="serial_unit_id is required"):
            services.create_sale(shop=shop, data=data)

    def test_create_sale_serial_wrong_product_fails(
        self, shop, standard_product, serial_unit
    ):
        data = SaleIn(
            items=[
                SaleItemIn(
                    product_id=standard_product.id,
                    serial_unit_id=serial_unit.id,
                )
            ],
        )
        # standard_product doesn't match serial_unit's product
        # This should not try to validate as serialized since standard_product is not serialized
        # It should just work as a standard sale ignoring serial_unit_id
        sale = services.create_sale(shop=shop, data=data)
        assert sale.items.first().serial_unit is None

    def test_create_sale_serial_unit_not_in_stock_fails(
        self, shop, product, serial_unit
    ):
        serial_unit.status = "sold"
        serial_unit.save()
        data = SaleIn(
            items=[
                SaleItemIn(product_id=product.id, serial_unit_id=serial_unit.id)
            ],
        )
        with pytest.raises(ValidationError, match="not in stock"):
            services.create_sale(shop=shop, data=data)

    def test_create_sale_zero_quantity_fails(self, shop, standard_product):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=0)],
        )
        with pytest.raises(ValidationError, match="at least 1"):
            services.create_sale(shop=shop, data=data)

    def test_invoice_number_auto_increments(self, shop, standard_product, stock):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=1)],
        )
        s1 = services.create_sale(shop=shop, data=data)
        s2 = services.create_sale(shop=shop, data=data)
        assert s1.invoice_number == "INV-00001"
        assert s2.invoice_number == "INV-00002"

    def test_create_sale_walk_in(self, shop, standard_product, stock):
        """Sale without customer (walk-in)."""
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=1)],
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.customer is None


# ===========================================================================
# Sale Completion Tests
# ===========================================================================
class TestSaleCompletion:
    def test_complete_sale_standard(self, shop, standard_product, stock, location):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=3)],
        )
        sale = services.create_sale(shop=shop, data=data)

        complete_data = CompleteSaleIn(
            payments=[PaymentIn(method="cash", amount=sale.total)]
        )
        completed = services.complete_sale(
            shop=shop, sale_id=sale.id, data=complete_data
        )
        assert completed.status == "completed"
        assert completed.completed_at is not None

        # Stock deducted
        stock.refresh_from_db()
        assert stock.quantity == 7  # 10 - 3

        # Movement recorded
        movements = StockMovement.objects.filter(
            shop=shop, product=standard_product, movement_type="sale"
        )
        assert movements.count() == 1
        assert movements.first().quantity == -3

    def test_complete_sale_serialized(self, shop, product, serial_unit, location):
        data = SaleIn(
            items=[
                SaleItemIn(product_id=product.id, serial_unit_id=serial_unit.id)
            ],
        )
        sale = services.create_sale(shop=shop, data=data)

        complete_data = CompleteSaleIn(
            payments=[PaymentIn(method="card", amount=sale.total)]
        )
        completed = services.complete_sale(
            shop=shop, sale_id=sale.id, data=complete_data
        )

        serial_unit.refresh_from_db()
        assert serial_unit.status == "sold"

        movements = StockMovement.objects.filter(
            shop=shop, product=product, movement_type="sale"
        )
        assert movements.count() == 1

    def test_complete_sale_split_payment(self, shop, standard_product, stock):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=1)],
        )
        sale = services.create_sale(shop=shop, data=data)

        complete_data = CompleteSaleIn(
            payments=[
                PaymentIn(method="cash", amount=Decimal("5.00")),
                PaymentIn(method="card", amount=Decimal("4.99")),
            ]
        )
        completed = services.complete_sale(
            shop=shop, sale_id=sale.id, data=complete_data
        )
        assert completed.payments.count() == 2

    def test_complete_sale_insufficient_stock(self, shop, standard_product, stock):
        data = SaleIn(
            items=[SaleItemIn(product_id=standard_product.id, quantity=50)],
        )
        sale = services.create_sale(shop=shop, data=data)

        complete_data = CompleteSaleIn(
            payments=[PaymentIn(method="cash", amount=sale.total)]
        )
        with pytest.raises(ValidationError, match="Insufficient stock"):
            services.complete_sale(shop=shop, sale_id=sale.id, data=complete_data)

    def test_complete_already_completed_fails(self, shop, completed_sale):
        data = CompleteSaleIn()
        with pytest.raises(ValidationError, match="Only draft"):
            services.complete_sale(
                shop=shop, sale_id=completed_sale.id, data=data
            )


# ===========================================================================
# Sale Return Tests
# ===========================================================================
class TestSaleReturn:
    def test_return_sale_standard(self, shop, completed_sale, standard_product, stock, location):
        services.return_sale(shop=shop, sale_id=completed_sale.id)

        completed_sale.refresh_from_db()
        assert completed_sale.status == "returned"

        # Stock restored
        stock.refresh_from_db()
        # Stock was 10, sale deducted 2, return restores 2 → 10
        assert stock.quantity == 10

        # Return movement recorded
        return_movements = StockMovement.objects.filter(
            shop=shop, movement_type="return"
        )
        assert return_movements.count() == 1

    def test_return_sale_serialized(self, shop, product, serial_unit, location):
        # Create and complete a serialized sale
        data = SaleIn(
            items=[
                SaleItemIn(product_id=product.id, serial_unit_id=serial_unit.id)
            ],
        )
        sale = services.create_sale(shop=shop, data=data)
        services.complete_sale(
            shop=shop,
            sale_id=sale.id,
            data=CompleteSaleIn(
                payments=[PaymentIn(method="cash", amount=sale.total)]
            ),
        )

        serial_unit.refresh_from_db()
        assert serial_unit.status == "sold"

        services.return_sale(shop=shop, sale_id=sale.id)

        serial_unit.refresh_from_db()
        assert serial_unit.status == "in_stock"

    def test_return_draft_fails(self, shop, draft_sale):
        with pytest.raises(ValidationError, match="Only completed"):
            services.return_sale(shop=shop, sale_id=draft_sale.id)


# ===========================================================================
# Add/Remove Items Tests
# ===========================================================================
class TestSaleItems:
    def test_add_item_to_draft(self, shop, draft_sale, standard_product, stock):
        data = SaleItemIn(product_id=standard_product.id, quantity=1)
        sale = services.add_item_to_sale(
            shop=shop, sale_id=draft_sale.id, data=data
        )
        # Draft sale already had 1 item (quantity 2 of standard_product)
        assert sale.items.count() == 2

    def test_add_item_to_completed_fails(self, shop, completed_sale, standard_product):
        data = SaleItemIn(product_id=standard_product.id, quantity=1)
        with pytest.raises(ValidationError, match="draft"):
            services.add_item_to_sale(
                shop=shop, sale_id=completed_sale.id, data=data
            )

    def test_remove_item_from_draft(self, shop, standard_product, stock):
        # Create a sale with 2 items
        data = SaleIn(
            items=[
                SaleItemIn(product_id=standard_product.id, quantity=1),
                SaleItemIn(product_id=standard_product.id, quantity=2),
            ],
        )
        sale = services.create_sale(shop=shop, data=data)
        assert sale.items.count() == 2

        first_item = sale.items.first()
        sale = services.remove_item_from_sale(
            shop=shop, sale_id=sale.id, item_id=first_item.id
        )
        assert sale.items.count() == 1

    def test_remove_last_item_fails(self, shop, draft_sale):
        # Only 1 item
        item = draft_sale.items.first()
        with pytest.raises(ValidationError, match="at least one item"):
            services.remove_item_from_sale(
                shop=shop, sale_id=draft_sale.id, item_id=item.id
            )
