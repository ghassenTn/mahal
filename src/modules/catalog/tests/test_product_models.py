import pytest
from django.core.exceptions import ValidationError

from src.modules.catalog.models import ProductModel
from src.modules.catalog.schemas import ProductModelIn
from src.modules.catalog import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestProductModelSelectors:
    def test_get_product_models(self, shop, product_model):
        result = list(selectors.get_product_models(shop=shop))
        assert len(result) == 1
        assert result[0].name == "iPhone 15 Pro"

    def test_get_product_models_filter_by_brand(self, shop, brand, brand2, product_model):
        ProductModel.objects.create(shop=shop, brand=brand2, name="Galaxy S24")
        result = list(selectors.get_product_models(shop=shop, brand_id=brand.id))
        assert len(result) == 1
        assert result[0].name == "iPhone 15 Pro"

    def test_get_product_models_tenant_isolation(self, shop, other_shop, brand, product_model):
        result = list(selectors.get_product_models(shop=other_shop))
        assert len(result) == 0

    def test_get_product_model_by_id(self, shop, product_model):
        result = selectors.get_product_model_by_id(
            shop=shop, product_model_id=product_model.id
        )
        assert result.name == "iPhone 15 Pro"
        assert result.brand.name == "Apple"

    def test_get_product_model_by_id_wrong_shop_404(self, shop, other_shop, product_model):
        with pytest.raises(Exception):
            selectors.get_product_model_by_id(
                shop=other_shop, product_model_id=product_model.id
            )


# ===========================================================================
# Service Tests
# ===========================================================================
class TestProductModelServices:
    def test_create_product_model(self, shop, brand):
        data = ProductModelIn(name="iPhone 16", brand_id=brand.id)
        pm = services.create_product_model(shop=shop, data=data)
        assert pm.name == "iPhone 16"
        assert pm.brand == brand
        assert pm.shop == shop

    def test_create_product_model_duplicate_raises(self, shop, brand, product_model):
        data = ProductModelIn(name="iPhone 15 Pro", brand_id=brand.id)
        with pytest.raises(ValidationError, match="already exists"):
            services.create_product_model(shop=shop, data=data)

    def test_create_product_model_too_short_raises(self, shop, brand):
        data = ProductModelIn(name="X", brand_id=brand.id)
        with pytest.raises(ValidationError, match="at least 2"):
            services.create_product_model(shop=shop, data=data)

    def test_create_product_model_invalid_brand_404(self, shop):
        data = ProductModelIn(name="Test", brand_id=99999)
        with pytest.raises(Exception):
            services.create_product_model(shop=shop, data=data)

    def test_create_product_model_same_name_different_brand(self, shop, brand, brand2):
        """Same model name is allowed under different brands."""
        data1 = ProductModelIn(name="Pro Max", brand_id=brand.id)
        data2 = ProductModelIn(name="Pro Max", brand_id=brand2.id)
        pm1 = services.create_product_model(shop=shop, data=data1)
        pm2 = services.create_product_model(shop=shop, data=data2)
        assert pm1.brand != pm2.brand
        assert pm1.name == pm2.name

    def test_update_product_model(self, shop, brand, product_model):
        data = ProductModelIn(name="iPhone 15 Pro Max", brand_id=brand.id)
        updated = services.update_product_model(
            shop=shop, product_model_id=product_model.id, data=data
        )
        assert updated.name == "iPhone 15 Pro Max"

    def test_update_product_model_change_brand(self, shop, brand, brand2, product_model):
        data = ProductModelIn(name="Galaxy Fold", brand_id=brand2.id)
        updated = services.update_product_model(
            shop=shop, product_model_id=product_model.id, data=data
        )
        assert updated.brand == brand2

    def test_delete_product_model(self, shop, product_model):
        pm_id = product_model.id
        services.delete_product_model(shop=shop, product_model_id=pm_id)
        assert not ProductModel.objects.filter(id=pm_id).exists()
