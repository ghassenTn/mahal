import pytest
from decimal import Decimal
from django.core.exceptions import ValidationError

from src.modules.inventory.models import SerialUnit, StockMovement
from src.modules.inventory.schemas import (
    SerialUnitBulkIn,
    SerialUnitIn,
    SerialUnitUpdateIn,
)
from src.modules.inventory import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestSerialUnitSelectors:
    def test_get_serial_units(self, shop, serial_unit):
        result = selectors.get_serial_units(shop=shop)
        assert result.count() == 1

    def test_get_serial_units_by_product(self, shop, serial_unit, product):
        result = selectors.get_serial_units(shop=shop, product_id=product.id)
        assert result.count() == 1

    def test_get_serial_units_by_location(self, shop, serial_unit, location):
        result = selectors.get_serial_units(shop=shop, location_id=location.id)
        assert result.count() == 1

    def test_get_serial_units_by_status(self, shop, serial_unit):
        result = selectors.get_serial_units(shop=shop, status="in_stock")
        assert result.count() == 1
        result = selectors.get_serial_units(shop=shop, status="sold")
        assert result.count() == 0

    def test_get_serial_units_search(self, shop, serial_unit):
        result = selectors.get_serial_units(shop=shop, search="IMEI123")
        assert result.count() == 1
        result = selectors.get_serial_units(shop=shop, search="nonexistent")
        assert result.count() == 0

    def test_get_serial_units_tenant_isolation(self, shop, other_shop, serial_unit):
        result = selectors.get_serial_units(shop=other_shop)
        assert result.count() == 0

    def test_get_serial_unit_by_id(self, shop, serial_unit):
        result = selectors.get_serial_unit_by_id(
            shop=shop, serial_unit_id=serial_unit.id
        )
        assert result.serial_number == "IMEI123456789"

    def test_get_serial_unit_by_id_wrong_shop(self, other_shop, serial_unit):
        with pytest.raises(Exception):
            selectors.get_serial_unit_by_id(
                shop=other_shop, serial_unit_id=serial_unit.id
            )

    def test_get_serial_unit_by_sn(self, shop, serial_unit):
        result = selectors.get_serial_unit_by_sn(
            shop=shop, serial_number="IMEI123456789"
        )
        assert result == serial_unit

    def test_get_serial_unit_by_sn_not_found(self, shop):
        with pytest.raises(Exception):
            selectors.get_serial_unit_by_sn(shop=shop, serial_number="NOPE")

    def test_get_serial_in_stock_count(self, shop, serial_unit, product):
        count = selectors.get_serial_in_stock_count(
            shop=shop, product_id=product.id
        )
        assert count == 1


# ===========================================================================
# Service Tests
# ===========================================================================
class TestSerialUnitServices:
    def test_add_serial_unit(self, shop, product, location):
        data = SerialUnitIn(
            product_id=product.id,
            serial_number="IMEI999999999",
            location_id=location.id,
            cost_price=Decimal("2400.00"),
            notes="New phone",
        )
        unit = services.add_serial_unit(shop=shop, data=data)
        assert unit.serial_number == "IMEI999999999"
        assert unit.status == "in_stock"
        assert unit.cost_price == Decimal("2400.00")

        # Movement recorded
        assert StockMovement.objects.filter(
            shop=shop, serial_unit=unit, movement_type="purchase"
        ).exists()

    def test_add_serial_unit_no_location(self, shop, product):
        data = SerialUnitIn(
            product_id=product.id,
            serial_number="IMEI111111111",
        )
        unit = services.add_serial_unit(shop=shop, data=data)
        assert unit.location is None

    def test_add_serial_unit_duplicate(self, shop, product, serial_unit):
        data = SerialUnitIn(
            product_id=product.id,
            serial_number="IMEI123456789",
        )
        with pytest.raises(ValidationError, match="already exists"):
            services.add_serial_unit(shop=shop, data=data)

    def test_add_serial_unit_blank_sn(self, shop, product):
        data = SerialUnitIn(product_id=product.id, serial_number="  ")
        with pytest.raises(ValidationError, match="cannot be blank"):
            services.add_serial_unit(shop=shop, data=data)

    def test_add_serial_unit_standard_product_fails(self, shop, standard_product):
        data = SerialUnitIn(
            product_id=standard_product.id,
            serial_number="SN001",
        )
        with pytest.raises(ValidationError, match="standard product"):
            services.add_serial_unit(shop=shop, data=data)

    def test_bulk_add_serial_units(self, shop, product, location):
        data = SerialUnitBulkIn(
            product_id=product.id,
            serial_numbers=["SN-A", "SN-B", "SN-C"],
            location_id=location.id,
            cost_price=Decimal("2000.00"),
        )
        units = services.bulk_add_serial_units(shop=shop, data=data)
        assert len(units) == 3
        assert all(u.status == "in_stock" for u in units)

        movements = StockMovement.objects.filter(
            shop=shop, product=product, movement_type="purchase"
        )
        assert movements.count() == 3

    def test_bulk_add_duplicate_in_input(self, shop, product):
        data = SerialUnitBulkIn(
            product_id=product.id,
            serial_numbers=["DUP", "DUP"],
        )
        with pytest.raises(ValidationError, match="Duplicate"):
            services.bulk_add_serial_units(shop=shop, data=data)

    def test_bulk_add_existing_serial(self, shop, product, serial_unit):
        data = SerialUnitBulkIn(
            product_id=product.id,
            serial_numbers=["IMEI123456789", "NEW-SN"],
        )
        with pytest.raises(ValidationError, match="already exist"):
            services.bulk_add_serial_units(shop=shop, data=data)

    def test_bulk_add_empty_list(self, shop, product):
        data = SerialUnitBulkIn(
            product_id=product.id,
            serial_numbers=["  ", ""],
        )
        with pytest.raises(ValidationError, match="No valid"):
            services.bulk_add_serial_units(shop=shop, data=data)

    def test_update_serial_unit_status(self, shop, serial_unit):
        data = SerialUnitUpdateIn(status="sold")
        updated = services.update_serial_unit(
            shop=shop, serial_unit_id=serial_unit.id, data=data
        )
        assert updated.status == "sold"

    def test_update_serial_unit_invalid_status(self, shop, serial_unit):
        data = SerialUnitUpdateIn(status="invalid_status")
        with pytest.raises(ValidationError, match="Invalid status"):
            services.update_serial_unit(
                shop=shop, serial_unit_id=serial_unit.id, data=data
            )

    def test_update_serial_unit_location(self, shop, serial_unit, location2):
        data = SerialUnitUpdateIn(location_id=location2.id)
        updated = services.update_serial_unit(
            shop=shop, serial_unit_id=serial_unit.id, data=data
        )
        assert updated.location_id == location2.id

    def test_update_serial_unit_cost_price(self, shop, serial_unit):
        data = SerialUnitUpdateIn(cost_price=Decimal("2600.00"))
        updated = services.update_serial_unit(
            shop=shop, serial_unit_id=serial_unit.id, data=data
        )
        assert updated.cost_price == Decimal("2600.00")

    def test_update_serial_unit_notes(self, shop, serial_unit):
        data = SerialUnitUpdateIn(notes="Scratched back")
        updated = services.update_serial_unit(
            shop=shop, serial_unit_id=serial_unit.id, data=data
        )
        assert updated.notes == "Scratched back"
