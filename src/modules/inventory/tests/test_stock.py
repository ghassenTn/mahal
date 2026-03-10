import pytest
from decimal import Decimal
from django.core.exceptions import ValidationError

from src.modules.inventory.models import Stock, StockMovement
from src.modules.inventory.schemas import StockAdjustIn
from src.modules.inventory import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestStockSelectors:
    def test_get_stock_entries(self, shop, stock):
        result = selectors.get_stock_entries(shop=shop)
        assert result.count() == 1

    def test_get_stock_entries_by_product(self, shop, stock, standard_product):
        result = selectors.get_stock_entries(
            shop=shop, product_id=standard_product.id
        )
        assert result.count() == 1

    def test_get_stock_entries_by_location(self, shop, stock, location):
        result = selectors.get_stock_entries(shop=shop, location_id=location.id)
        assert result.count() == 1

    def test_get_stock_entries_tenant_isolation(self, shop, other_shop, stock):
        result = selectors.get_stock_entries(shop=other_shop)
        assert result.count() == 0

    def test_get_stock_entry(self, shop, stock, standard_product, location):
        result = selectors.get_stock_entry(
            shop=shop,
            product_id=standard_product.id,
            location_id=location.id,
        )
        assert result is not None
        assert result.quantity == 10

    def test_get_stock_entry_not_found(self, shop, location):
        result = selectors.get_stock_entry(
            shop=shop, product_id=9999, location_id=location.id
        )
        assert result is None

    def test_get_product_total_stock(self, shop, standard_product, location, location2):
        Stock.objects.create(
            shop=shop, product=standard_product, location=location, quantity=5
        )
        Stock.objects.create(
            shop=shop, product=standard_product, location=location2, quantity=3
        )
        total = selectors.get_product_total_stock(
            shop=shop, product_id=standard_product.id
        )
        assert total == 8

    def test_get_product_total_stock_none(self, shop, standard_product):
        total = selectors.get_product_total_stock(
            shop=shop, product_id=standard_product.id
        )
        assert total == 0


# ===========================================================================
# Service Tests
# ===========================================================================
class TestStockServices:
    def test_adjust_stock_create(self, shop, standard_product, location):
        data = StockAdjustIn(
            product_id=standard_product.id,
            location_id=location.id,
            quantity=25,
            notes="Initial count",
        )
        stock = services.adjust_stock(shop=shop, data=data)
        assert stock.quantity == 25

        # Movement recorded
        movements = StockMovement.objects.filter(
            shop=shop, product=standard_product
        )
        assert movements.count() == 1
        assert movements.first().movement_type == "adjustment"
        assert movements.first().quantity == 25

    def test_adjust_stock_update(self, shop, stock, standard_product, location):
        data = StockAdjustIn(
            product_id=standard_product.id,
            location_id=location.id,
            quantity=7,
        )
        updated = services.adjust_stock(shop=shop, data=data)
        assert updated.quantity == 7

        # Delta recorded
        movement = StockMovement.objects.filter(
            shop=shop, product=standard_product
        ).first()
        assert movement.quantity == -3  # 7 - 10

    def test_adjust_stock_serialized_product_fails(self, shop, product, location):
        data = StockAdjustIn(
            product_id=product.id,
            location_id=location.id,
            quantity=5,
        )
        with pytest.raises(ValidationError, match="serialized"):
            services.adjust_stock(shop=shop, data=data)

    def test_purchase_stock(self, shop, standard_product, location):
        stock = services.purchase_stock(
            shop=shop,
            product_id=standard_product.id,
            location_id=location.id,
            quantity=50,
            reference="PO-001",
        )
        assert stock.quantity == 50

        movement = StockMovement.objects.filter(
            shop=shop, product=standard_product
        ).first()
        assert movement.movement_type == "purchase"
        assert movement.quantity == 50
        assert movement.reference == "PO-001"

    def test_purchase_stock_adds_to_existing(self, shop, stock, standard_product, location):
        services.purchase_stock(
            shop=shop,
            product_id=standard_product.id,
            location_id=location.id,
            quantity=5,
        )
        stock.refresh_from_db()
        assert stock.quantity == 15  # 10 + 5

    def test_purchase_stock_negative_fails(self, shop, standard_product, location):
        with pytest.raises(ValidationError, match="positive"):
            services.purchase_stock(
                shop=shop,
                product_id=standard_product.id,
                location_id=location.id,
                quantity=-1,
            )

    def test_purchase_stock_serialized_fails(self, shop, product, location):
        with pytest.raises(ValidationError, match="serialized"):
            services.purchase_stock(
                shop=shop,
                product_id=product.id,
                location_id=location.id,
                quantity=1,
            )
