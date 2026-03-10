import pytest
from django.core.exceptions import ValidationError

from src.modules.achat import selectors, services
from src.modules.achat.models import Supplier
from src.modules.achat.schemas import SupplierIn


# ===========================================================================
# Supplier Selectors
# ===========================================================================
class TestGetSuppliers:
    def test_returns_all_for_shop(self, shop, supplier, supplier2):
        result = selectors.get_suppliers(shop=shop)
        assert result.count() == 2

    def test_tenant_isolation(self, shop, other_shop, supplier):
        result = selectors.get_suppliers(shop=other_shop)
        assert result.count() == 0

    def test_search_by_name(self, shop, supplier, supplier2):
        result = selectors.get_suppliers(shop=shop, search="TechDistrib")
        assert result.count() == 1
        assert result.first().name == "TechDistrib"

    def test_search_by_phone(self, shop, supplier, supplier2):
        result = selectors.get_suppliers(shop=shop, search="71234567")
        assert result.count() == 1

    def test_search_by_email(self, shop, supplier):
        result = selectors.get_suppliers(shop=shop, search="techdistrib")
        assert result.count() == 1

    def test_search_no_match(self, shop, supplier):
        result = selectors.get_suppliers(shop=shop, search="nonexistent")
        assert result.count() == 0


class TestGetSupplierById:
    def test_returns_supplier(self, shop, supplier):
        result = selectors.get_supplier_by_id(
            shop=shop, supplier_id=supplier.id
        )
        assert result.id == supplier.id

    def test_404_for_wrong_shop(self, other_shop, supplier):
        with pytest.raises(Exception):  # 404
            selectors.get_supplier_by_id(
                shop=other_shop, supplier_id=supplier.id
            )

    def test_404_for_nonexistent(self, shop):
        with pytest.raises(Exception):
            selectors.get_supplier_by_id(shop=shop, supplier_id=999)


# ===========================================================================
# Supplier Services — Create
# ===========================================================================
class TestCreateSupplier:
    def test_creates_supplier(self, shop):
        data = SupplierIn(
            name="NewSupplier",
            phone="55555555",
            email="new@example.com",
            address="Tunis",
            notes="Good prices",
        )
        result = services.create_supplier(shop=shop, data=data)
        assert result.name == "NewSupplier"
        assert result.phone == "55555555"
        assert result.email == "new@example.com"
        assert result.shop == shop

    def test_strips_whitespace(self, shop):
        data = SupplierIn(name="  Spaced Supplier  ")
        result = services.create_supplier(shop=shop, data=data)
        assert result.name == "Spaced Supplier"

    def test_blank_name_raises(self, shop):
        data = SupplierIn(name="   ")
        with pytest.raises(ValidationError, match="blank"):
            services.create_supplier(shop=shop, data=data)

    def test_duplicate_name_raises(self, shop, supplier):
        data = SupplierIn(name="TechDistrib")
        with pytest.raises(ValidationError, match="already exists"):
            services.create_supplier(shop=shop, data=data)

    def test_same_name_different_shop_ok(self, shop, other_shop, supplier):
        data = SupplierIn(name="TechDistrib")
        result = services.create_supplier(shop=other_shop, data=data)
        assert result.shop == other_shop


# ===========================================================================
# Supplier Services — Update
# ===========================================================================
class TestUpdateSupplier:
    def test_updates_supplier(self, shop, supplier):
        data = SupplierIn(
            name="Updated Name", phone="99999999", email="up@ex.com"
        )
        result = services.update_supplier(
            shop=shop, supplier_id=supplier.id, data=data
        )
        assert result.name == "Updated Name"
        assert result.phone == "99999999"

    def test_blank_name_raises(self, shop, supplier):
        data = SupplierIn(name="   ")
        with pytest.raises(ValidationError, match="blank"):
            services.update_supplier(
                shop=shop, supplier_id=supplier.id, data=data
            )

    def test_duplicate_name_raises(self, shop, supplier, supplier2):
        data = SupplierIn(name="MobileWorld")
        with pytest.raises(ValidationError, match="already exists"):
            services.update_supplier(
                shop=shop, supplier_id=supplier.id, data=data
            )

    def test_same_name_on_self_ok(self, shop, supplier):
        data = SupplierIn(name="TechDistrib", phone="11111111")
        result = services.update_supplier(
            shop=shop, supplier_id=supplier.id, data=data
        )
        assert result.phone == "11111111"


# ===========================================================================
# Supplier Services — Delete
# ===========================================================================
class TestDeleteSupplier:
    def test_deletes_supplier(self, shop, supplier):
        services.delete_supplier(shop=shop, supplier_id=supplier.id)
        assert Supplier.objects.filter(shop=shop).count() == 0

    def test_delete_with_purchases_raises(self, shop, supplier, draft_purchase):
        with pytest.raises(ValidationError, match="purchases"):
            services.delete_supplier(shop=shop, supplier_id=supplier.id)
