import pytest
from decimal import Decimal
from django.core.exceptions import ValidationError

from src.modules.inventory.models import SerialUnit, Stock, StockMovement
from src.modules.inventory.schemas import TransferIn
from src.modules.inventory import selectors, services


# ===========================================================================
# Transfer Service Tests
# ===========================================================================
class TestTransferService:
    def test_transfer_standard_stock(self, shop, standard_product, location, location2):
        # Seed stock at location
        Stock.objects.create(
            shop=shop, product=standard_product, location=location, quantity=20
        )

        data = TransferIn(
            product_id=standard_product.id,
            from_location_id=location.id,
            to_location_id=location2.id,
            quantity=8,
        )
        movement = services.transfer_stock(shop=shop, data=data)

        assert movement.movement_type == "transfer"
        assert movement.quantity == 8

        from_stock = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        )
        to_stock = Stock.objects.get(
            shop=shop, product=standard_product, location=location2
        )
        assert from_stock.quantity == 12
        assert to_stock.quantity == 8

    def test_transfer_insufficient_stock(self, shop, standard_product, location, location2):
        Stock.objects.create(
            shop=shop, product=standard_product, location=location, quantity=3
        )

        data = TransferIn(
            product_id=standard_product.id,
            from_location_id=location.id,
            to_location_id=location2.id,
            quantity=10,
        )
        with pytest.raises(ValidationError, match="Insufficient"):
            services.transfer_stock(shop=shop, data=data)

    def test_transfer_same_location_fails(self, shop, standard_product, location):
        data = TransferIn(
            product_id=standard_product.id,
            from_location_id=location.id,
            to_location_id=location.id,
            quantity=1,
        )
        with pytest.raises(ValidationError, match="must differ"):
            services.transfer_stock(shop=shop, data=data)

    def test_transfer_serial_unit(self, shop, product, serial_unit, location, location2):
        data = TransferIn(
            product_id=product.id,
            from_location_id=location.id,
            to_location_id=location2.id,
            serial_unit_id=serial_unit.id,
        )
        movement = services.transfer_stock(shop=shop, data=data)

        serial_unit.refresh_from_db()
        assert serial_unit.location_id == location2.id
        assert movement.serial_unit_id == serial_unit.id
        assert movement.quantity == 1

    def test_transfer_serial_unit_wrong_location(
        self, shop, product, serial_unit, location, location2
    ):
        data = TransferIn(
            product_id=product.id,
            from_location_id=location2.id,  # unit is NOT here
            to_location_id=location.id,
            serial_unit_id=serial_unit.id,
        )
        with pytest.raises(ValidationError, match="not at location"):
            services.transfer_stock(shop=shop, data=data)

    def test_transfer_serial_unit_wrong_product(
        self, shop, standard_product, serial_unit, location, location2
    ):
        data = TransferIn(
            product_id=standard_product.id,  # wrong product
            from_location_id=location.id,
            to_location_id=location2.id,
            serial_unit_id=serial_unit.id,
        )
        with pytest.raises(ValidationError, match="does not belong"):
            services.transfer_stock(shop=shop, data=data)

    def test_transfer_negative_quantity_fails(
        self, shop, standard_product, location, location2
    ):
        data = TransferIn(
            product_id=standard_product.id,
            from_location_id=location.id,
            to_location_id=location2.id,
            quantity=-1,
        )
        with pytest.raises(ValidationError, match="positive"):
            services.transfer_stock(shop=shop, data=data)


# ===========================================================================
# Movement Selector Tests
# ===========================================================================
class TestMovementSelectors:
    def test_get_movements(self, shop, standard_product, location):
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="purchase",
            quantity=10,
            to_location=location,
        )
        result = selectors.get_movements(shop=shop)
        assert result.count() == 1

    def test_get_movements_by_product(self, shop, standard_product, product, location):
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="purchase",
            quantity=5,
            to_location=location,
        )
        StockMovement.objects.create(
            shop=shop,
            product=product,
            movement_type="purchase",
            quantity=1,
            to_location=location,
        )
        result = selectors.get_movements(
            shop=shop, product_id=standard_product.id
        )
        assert result.count() == 1

    def test_get_movements_by_type(self, shop, standard_product, location):
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="purchase",
            quantity=10,
            to_location=location,
        )
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="adjustment",
            quantity=-2,
            from_location=location,
        )
        result = selectors.get_movements(shop=shop, movement_type="purchase")
        assert result.count() == 1

    def test_get_movements_by_location(self, shop, standard_product, location, location2):
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="transfer",
            quantity=3,
            from_location=location,
            to_location=location2,
        )
        result = selectors.get_movements(shop=shop, location_id=location.id)
        assert result.count() == 1
        result2 = selectors.get_movements(shop=shop, location_id=location2.id)
        assert result2.count() == 1

    def test_get_movements_tenant_isolation(self, shop, other_shop, standard_product, location):
        StockMovement.objects.create(
            shop=shop,
            product=standard_product,
            movement_type="purchase",
            quantity=1,
            to_location=location,
        )
        result = selectors.get_movements(shop=other_shop)
        assert result.count() == 0


# ===========================================================================
# Summary Selector Tests
# ===========================================================================
class TestStockSummary:
    def test_product_stock_summary_standard(
        self, shop, standard_product, location, location2
    ):
        Stock.objects.create(
            shop=shop, product=standard_product, location=location, quantity=10
        )
        Stock.objects.create(
            shop=shop, product=standard_product, location=location2, quantity=5
        )
        summary = selectors.get_product_stock_summary(
            shop=shop, product_id=standard_product.id
        )
        assert summary["product_id"] == standard_product.id
        assert summary["total_quantity"] == 15
        assert summary["product_type"] == "standard"
        assert len(summary["locations"]) == 2

    def test_product_stock_summary_serialized(
        self, shop, product, serial_unit
    ):
        summary = selectors.get_product_stock_summary(
            shop=shop, product_id=product.id
        )
        assert summary["product_type"] == "serialized"
        assert summary["serial_in_stock"] == 1
