import pytest
from django.core.exceptions import ValidationError

from src.modules.inventory.models import Emplacement
from src.modules.inventory.schemas import EmplacementIn
from src.modules.inventory import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestEmplacementSelectors:
    def test_get_emplacements(self, shop, location, location2):
        result = selectors.get_emplacements(shop=shop)
        assert result.count() == 2

    def test_get_emplacements_tenant_isolation(self, shop, other_shop, location):
        Emplacement.objects.create(shop=other_shop, name="Other Loc")
        assert selectors.get_emplacements(shop=shop).count() == 1
        assert selectors.get_emplacements(shop=other_shop).count() == 1

    def test_get_emplacement_by_id(self, shop, location):
        result = selectors.get_emplacement_by_id(shop=shop, emplacement_id=location.id)
        assert result == location

    def test_get_emplacement_by_id_wrong_shop(self, other_shop, location):
        with pytest.raises(Exception):  # 404
            selectors.get_emplacement_by_id(shop=other_shop, emplacement_id=location.id)

    def test_get_default_emplacement(self, shop, location, location2):
        result = selectors.get_default_emplacement(shop=shop)
        assert result == location
        assert result.is_default is True

    def test_get_default_emplacement_none(self, shop, location2):
        result = selectors.get_default_emplacement(shop=shop)
        assert result is None


# ===========================================================================
# Service Tests
# ===========================================================================
class TestEmplacementServices:
    def test_create_emplacement(self, shop):
        data = EmplacementIn(name="Warehouse", description="Main warehouse")
        loc = services.create_emplacement(shop=shop, data=data)
        assert loc.name == "Warehouse"
        assert loc.description == "Main warehouse"
        assert loc.is_default is False

    def test_create_emplacement_default(self, shop, location):
        """Creating a new default emplacement clears the old default."""
        data = EmplacementIn(name="New Default", is_default=True)
        new_loc = services.create_emplacement(shop=shop, data=data)
        assert new_loc.is_default is True
        location.refresh_from_db()
        assert location.is_default is False

    def test_create_emplacement_duplicate(self, shop, location):
        data = EmplacementIn(name="Dépôt")
        with pytest.raises(ValidationError, match="already exists"):
            services.create_emplacement(shop=shop, data=data)

    def test_create_emplacement_blank_name(self, shop):
        data = EmplacementIn(name="  ")
        with pytest.raises(ValidationError, match="cannot be blank"):
            services.create_emplacement(shop=shop, data=data)

    def test_create_emplacement_tenant_isolation(self, shop, other_shop, location):
        """Same name is allowed in different shops."""
        data = EmplacementIn(name="Dépôt")
        loc = services.create_emplacement(shop=other_shop, data=data)
        assert loc.name == "Dépôt"

    def test_update_emplacement(self, shop, location):
        data = EmplacementIn(name="Updated", description="Updated desc")
        updated = services.update_emplacement(
            shop=shop, emplacement_id=location.id, data=data
        )
        assert updated.name == "Updated"
        assert updated.description == "Updated desc"

    def test_update_emplacement_duplicate(self, shop, location, location2):
        data = EmplacementIn(name="Magasin")
        with pytest.raises(ValidationError, match="already exists"):
            services.update_emplacement(
                shop=shop, emplacement_id=location.id, data=data
            )

    def test_delete_emplacement(self, shop):
        loc = Emplacement.objects.create(shop=shop, name="Temp")
        services.delete_emplacement(shop=shop, emplacement_id=loc.id)
        assert not Emplacement.objects.filter(id=loc.id).exists()

    def test_delete_emplacement_with_stock(self, shop, location, stock):
        with pytest.raises(ValidationError, match="still has stock"):
            services.delete_emplacement(shop=shop, emplacement_id=location.id)

    def test_delete_emplacement_with_serial_units(self, shop, location, serial_unit):
        with pytest.raises(ValidationError, match="serial units"):
            services.delete_emplacement(shop=shop, emplacement_id=location.id)
