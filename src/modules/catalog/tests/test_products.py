import pytest
from decimal import Decimal

from django.core.exceptions import ValidationError

from src.modules.catalog.models import Product
from src.modules.catalog.schemas import ProductIn
from src.modules.catalog import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestProductSelectors:
    def test_get_products(self, shop, product):
        result = list(selectors.get_products(shop=shop))
        assert len(result) == 1
        assert result[0].name == product.name

    def test_get_products_tenant_isolation(self, shop, other_shop, product):
        result = list(selectors.get_products(shop=other_shop))
        assert len(result) == 0

    def test_get_products_search_by_name(self, shop, product):
        result = list(selectors.get_products(shop=shop, search="iPhone"))
        assert len(result) == 1
        result_empty = list(selectors.get_products(shop=shop, search="Nokia"))
        assert len(result_empty) == 0

    def test_get_products_search_by_barcode(self, shop, product):
        result = list(selectors.get_products(shop=shop, search="21234567890123"))
        assert len(result) == 1

    def test_get_products_filter_by_category(self, shop, product, category, category2):
        result = list(selectors.get_products(shop=shop, category_id=category.id))
        assert len(result) == 1
        result_empty = list(selectors.get_products(shop=shop, category_id=category2.id))
        assert len(result_empty) == 0

    def test_get_products_filter_by_brand(self, shop, product, brand, brand2):
        result = list(selectors.get_products(shop=shop, brand_id=brand.id))
        assert len(result) == 1
        result_empty = list(selectors.get_products(shop=shop, brand_id=brand2.id))
        assert len(result_empty) == 0

    def test_get_products_filter_by_product_model(self, shop, product, product_model):
        result = list(
            selectors.get_products(shop=shop, product_model_id=product_model.id)
        )
        assert len(result) == 1

    def test_get_products_filter_by_type(self, shop, product):
        result = list(selectors.get_products(shop=shop, product_type="serialized"))
        assert len(result) == 1
        result_empty = list(
            selectors.get_products(shop=shop, product_type="standard")
        )
        assert len(result_empty) == 0

    def test_get_product_by_id(self, shop, product):
        result = selectors.get_product_by_id(shop=shop, product_id=product.id)
        assert result.id == product.id

    def test_get_product_by_id_wrong_shop_404(self, shop, other_shop, product):
        with pytest.raises(Exception):
            selectors.get_product_by_id(shop=other_shop, product_id=product.id)

    def test_get_product_by_barcode(self, shop, product):
        result = selectors.get_product_by_barcode(shop=shop, barcode="21234567890123")
        assert result.id == product.id

    def test_get_product_by_barcode_wrong_shop_404(self, shop, other_shop, product):
        with pytest.raises(Exception):
            selectors.get_product_by_barcode(
                shop=other_shop, barcode="21234567890123"
            )


# ===========================================================================
# Service Tests
# ===========================================================================
class TestProductServices:
    def test_create_product_full(self, shop, product_model, category):
        data = ProductIn(
            barcode="20000000000001",
            name="iPhone 15 Pro Black",
            product_model_id=product_model.id,
            category_id=category.id,
            price=Decimal("2999.99"),
            color="Black",
            ram="8GB",
            storage="256GB",
        )
        p = services.create_product(shop=shop, data=data)
        assert p.barcode == "20000000000001"
        assert p.name == "iPhone 15 Pro Black"
        assert p.product_model == product_model
        assert p.category == category
        assert p.is_serialized is True  # derives from category.product_type

    def test_create_product_auto_barcode(self, shop, category):
        """When barcode is empty, a unique one should be generated."""
        data = ProductIn(name="Cable USB-C", price=Decimal("15.00"), category_id=category.id)
        p = services.create_product(shop=shop, data=data)
        assert len(p.barcode) == 14
        assert p.barcode.startswith("2")

    def test_create_product_auto_name(self, shop, product_model, category):
        """When name is empty, generate from category + brand + model + color."""
        data = ProductIn(
            product_model_id=product_model.id,
            category_id=category.id,
            price=Decimal("999.00"),
            color="Silver",
        )
        p = services.create_product(shop=shop, data=data)
        assert "Phones" in p.name
        assert "Apple" in p.name
        assert "iPhone 15 Pro" in p.name
        assert "Silver" in p.name

    def test_create_product_duplicate_barcode_raises(self, shop, product):
        data = ProductIn(
            barcode="21234567890123",
            name="Duplicate",
            price=Decimal("100.00"),
        )
        with pytest.raises(ValidationError, match="already exists"):
            services.create_product(shop=shop, data=data)

    def test_create_product_zero_price_raises(self, shop):
        data = ProductIn(name="Free Item", price=Decimal("0"))
        with pytest.raises(ValidationError, match="greater than zero"):
            services.create_product(shop=shop, data=data)

    def test_create_product_negative_price_raises(self, shop):
        data = ProductIn(name="Bad Price", price=Decimal("-10"))
        with pytest.raises(ValidationError, match="greater than zero"):
            services.create_product(shop=shop, data=data)

    def test_create_product_same_barcode_different_shop(self, shop, other_shop, product):
        """Same barcode in a different shop is allowed."""
        data = ProductIn(
            barcode="21234567890123",
            name="Same Barcode Other Shop",
            price=Decimal("500.00"),
        )
        p = services.create_product(shop=other_shop, data=data)
        assert p.shop == other_shop

    def test_update_product(self, shop, product):
        data = ProductIn(
            barcode=product.barcode,
            name="Updated Name",
            product_model_id=product.product_model_id,
            category_id=product.category_id,
            price=Decimal("3499.99"),
            color="Gold",
            ram="12GB",
            storage="512GB",
        )
        updated = services.update_product(
            shop=shop, product_id=product.id, data=data
        )
        assert updated.name == "Updated Name"
        assert updated.price == Decimal("3499.99")
        assert updated.color == "Gold"

    def test_update_product_duplicate_barcode_raises(self, shop, product, product_model, category):
        # Create a second product
        p2 = Product.objects.create(
            shop=shop,
            barcode="29999999999999",
            name="Other Product",
            price=Decimal("100.00"),
        )
        data = ProductIn(
            barcode="21234567890123",  # product's barcode
            name="Steal Barcode",
            price=Decimal("100.00"),
        )
        with pytest.raises(ValidationError, match="already exists"):
            services.update_product(shop=shop, product_id=p2.id, data=data)

    def test_delete_product(self, shop, product):
        product_id = product.id
        services.delete_product(shop=shop, product_id=product_id)
        assert not Product.objects.filter(id=product_id).exists()

    def test_delete_product_nonexistent_404(self, shop):
        with pytest.raises(Exception):
            services.delete_product(shop=shop, product_id=99999)


# ===========================================================================
# Helper Tests
# ===========================================================================
class TestProductHelpers:
    def test_generate_barcode_unique(self, shop):
        barcode = services.generate_barcode(shop=shop)
        assert len(barcode) == 14
        assert barcode.startswith("2")
        assert barcode.isdigit()

    def test_generate_product_name_full(self, category, product_model):
        name = services.generate_product_name(
            category=category,
            product_model=product_model,
            color="Black",
        )
        assert name == "Phones Apple iPhone 15 Pro Black"

    def test_generate_product_name_no_color(self, category, product_model):
        name = services.generate_product_name(
            category=category,
            product_model=product_model,
            color="",
        )
        assert name == "Phones Apple iPhone 15 Pro"

    def test_generate_product_name_no_model(self, category):
        name = services.generate_product_name(
            category=category,
            product_model=None,
            color="Red",
        )
        assert name == "Phones Red"

    def test_generate_product_name_nothing(self):
        name = services.generate_product_name(
            category=None,
            product_model=None,
            color="",
        )
        assert name == ""
