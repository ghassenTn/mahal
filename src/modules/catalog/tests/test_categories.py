import pytest
from django.core.exceptions import ValidationError

from src.modules.catalog.models import Category
from src.modules.catalog.schemas import CategoryIn
from src.modules.catalog import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestCategorySelectors:
    def test_get_categories_returns_shop_categories(self, shop, category, category2):
        result = list(selectors.get_categories(shop=shop))
        assert len(result) == 2
        names = {c.name for c in result}
        assert names == {"Phones", "Accessories"}

    def test_get_categories_tenant_isolation(self, shop, other_shop, category):
        """Categories from one shop should not appear in another."""
        Category.objects.create(shop=other_shop, name="Tablets")
        result = list(selectors.get_categories(shop=shop))
        assert len(result) == 1
        assert result[0].name == "Phones"

    def test_get_category_by_id(self, shop, category):
        result = selectors.get_category_by_id(shop=shop, category_id=category.id)
        assert result.id == category.id
        assert result.name == "Phones"

    def test_get_category_by_id_wrong_shop_404(self, shop, other_shop, category):
        """Looking up a category from the wrong shop should 404."""
        with pytest.raises(Exception):  # Http404
            selectors.get_category_by_id(shop=other_shop, category_id=category.id)

    def test_get_category_by_id_nonexistent_404(self, shop):
        with pytest.raises(Exception):
            selectors.get_category_by_id(shop=shop, category_id=99999)


# ===========================================================================
# Service Tests
# ===========================================================================
class TestCategoryServices:
    def test_create_category(self, shop):
        data = CategoryIn(name="Tablets", description="All tablets")
        cat = services.create_category(shop=shop, data=data)
        assert cat.id is not None
        assert cat.name == "Tablets"
        assert cat.description == "All tablets"
        assert cat.shop == shop

    def test_create_category_strips_whitespace(self, shop):
        data = CategoryIn(name="  Tablets  ")
        cat = services.create_category(shop=shop, data=data)
        assert cat.name == "Tablets"

    def test_create_category_duplicate_raises(self, shop, category):
        data = CategoryIn(name="Phones")
        with pytest.raises(ValidationError, match="already exists"):
            services.create_category(shop=shop, data=data)

    def test_create_category_too_short_raises(self, shop):
        data = CategoryIn(name="A")
        with pytest.raises(ValidationError, match="at least 2"):
            services.create_category(shop=shop, data=data)

    def test_create_category_same_name_different_shop(self, shop, other_shop):
        """Same category name is allowed in a different shop."""
        data = CategoryIn(name="Phones")
        services.create_category(shop=shop, data=data)
        cat2 = services.create_category(shop=other_shop, data=data)
        assert cat2.shop == other_shop

    def test_update_category(self, shop, category):
        data = CategoryIn(name="Smartphones", description="Updated")
        updated = services.update_category(
            shop=shop, category_id=category.id, data=data
        )
        assert updated.name == "Smartphones"
        assert updated.description == "Updated"

    def test_update_category_duplicate_raises(self, shop, category, category2):
        data = CategoryIn(name="Accessories")
        with pytest.raises(ValidationError, match="already exists"):
            services.update_category(shop=shop, category_id=category.id, data=data)

    def test_update_category_same_name_ok(self, shop, category):
        """Updating a category with its own name should not raise."""
        data = CategoryIn(name="Phones", description="Same name, new desc")
        updated = services.update_category(
            shop=shop, category_id=category.id, data=data
        )
        assert updated.description == "Same name, new desc"

    def test_delete_category(self, shop, category):
        services.delete_category(shop=shop, category_id=category.id)
        assert not Category.objects.filter(id=category.id).exists()

    def test_delete_category_nonexistent_404(self, shop):
        with pytest.raises(Exception):
            services.delete_category(shop=shop, category_id=99999)
