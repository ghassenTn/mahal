import pytest
from django.core.exceptions import ValidationError

from src.modules.catalog.models import Brand, Category
from src.modules.catalog.schemas import BrandIn
from src.modules.catalog import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestBrandSelectors:
    def test_get_brands_returns_shop_brands(self, shop, brand, brand2):
        result = list(selectors.get_brands(shop=shop))
        assert len(result) == 2
        names = {b.name for b in result}
        assert names == {"Apple", "Samsung"}

    def test_get_brands_filter_by_category(self, shop, category, category2, brand):
        """Only brands linked to the given category should appear."""
        other_brand = Brand.objects.create(shop=shop, name="Anker")
        other_brand.categories.add(category2)

        result = list(selectors.get_brands(shop=shop, category_id=category.id))
        names = {b.name for b in result}
        assert "Apple" in names
        assert "Anker" not in names

    def test_get_brands_tenant_isolation(self, shop, other_shop, brand):
        Brand.objects.create(shop=other_shop, name="Xiaomi")
        result = list(selectors.get_brands(shop=shop))
        names = {b.name for b in result}
        assert "Xiaomi" not in names

    def test_get_brand_by_id(self, shop, brand):
        result = selectors.get_brand_by_id(shop=shop, brand_id=brand.id)
        assert result.name == "Apple"

    def test_get_brand_by_id_wrong_shop_404(self, shop, other_shop, brand):
        with pytest.raises(Exception):
            selectors.get_brand_by_id(shop=other_shop, brand_id=brand.id)


# ===========================================================================
# Service Tests
# ===========================================================================
class TestBrandServices:
    def test_create_brand(self, shop, category):
        data = BrandIn(name="Xiaomi", category_ids=[category.id])
        b = services.create_brand(shop=shop, data=data)
        assert b.name == "Xiaomi"
        assert b.shop == shop
        assert list(b.categories.values_list("id", flat=True)) == [category.id]

    def test_create_brand_no_categories(self, shop):
        data = BrandIn(name="Generic")
        b = services.create_brand(shop=shop, data=data)
        assert b.categories.count() == 0

    def test_create_brand_duplicate_raises(self, shop, brand):
        data = BrandIn(name="Apple")
        with pytest.raises(ValidationError, match="already exists"):
            services.create_brand(shop=shop, data=data)

    def test_create_brand_too_short_raises(self, shop):
        data = BrandIn(name="X")
        with pytest.raises(ValidationError, match="at least 2"):
            services.create_brand(shop=shop, data=data)

    def test_create_brand_invalid_category_raises(self, shop):
        data = BrandIn(name="Huawei", category_ids=[99999])
        with pytest.raises(ValidationError, match="invalid"):
            services.create_brand(shop=shop, data=data)

    def test_create_brand_same_name_different_shop(self, shop, other_shop, brand):
        data = BrandIn(name="Apple")
        b = services.create_brand(shop=other_shop, data=data)
        assert b.shop == other_shop

    def test_update_brand(self, shop, brand, category, category2):
        data = BrandIn(name="Apple Inc.", category_ids=[category.id, category2.id])
        updated = services.update_brand(shop=shop, brand_id=brand.id, data=data)
        assert updated.name == "Apple Inc."
        assert updated.categories.count() == 2

    def test_update_brand_duplicate_raises(self, shop, brand, brand2):
        data = BrandIn(name="Samsung")
        with pytest.raises(ValidationError, match="already exists"):
            services.update_brand(shop=shop, brand_id=brand.id, data=data)

    def test_delete_brand(self, shop, brand):
        brand_id = brand.id
        services.delete_brand(shop=shop, brand_id=brand_id)
        assert not Brand.objects.filter(id=brand_id).exists()
