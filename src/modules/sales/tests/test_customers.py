import pytest
from django.core.exceptions import ValidationError

from src.modules.sales.models import Customer, Sale
from src.modules.sales.schemas import CustomerIn
from src.modules.sales import selectors, services


# ===========================================================================
# Selector Tests
# ===========================================================================
class TestCustomerSelectors:
    def test_get_customers(self, shop, customer):
        result = selectors.get_customers(shop=shop)
        assert result.count() == 1

    def test_get_customers_search_name(self, shop, customer):
        result = selectors.get_customers(shop=shop, search="Ahmed")
        assert result.count() == 1
        result = selectors.get_customers(shop=shop, search="nobody")
        assert result.count() == 0

    def test_get_customers_search_phone(self, shop, customer):
        result = selectors.get_customers(shop=shop, search="55123")
        assert result.count() == 1

    def test_get_customers_tenant_isolation(self, shop, other_shop, customer):
        result = selectors.get_customers(shop=other_shop)
        assert result.count() == 0

    def test_get_customer_by_id(self, shop, customer):
        result = selectors.get_customer_by_id(shop=shop, customer_id=customer.id)
        assert result.name == "Ahmed Ben Ali"

    def test_get_customer_by_id_wrong_shop(self, other_shop, customer):
        with pytest.raises(Exception):
            selectors.get_customer_by_id(shop=other_shop, customer_id=customer.id)


# ===========================================================================
# Service Tests
# ===========================================================================
class TestCustomerServices:
    def test_create_customer(self, shop):
        data = CustomerIn(name="Sami Trabelsi", phone="22334455")
        c = services.create_customer(shop=shop, data=data)
        assert c.name == "Sami Trabelsi"
        assert c.phone == "22334455"

    def test_create_customer_blank_name(self, shop):
        data = CustomerIn(name="  ")
        with pytest.raises(ValidationError, match="cannot be blank"):
            services.create_customer(shop=shop, data=data)

    def test_create_customer_duplicate_phone(self, shop, customer):
        data = CustomerIn(name="Other Person", phone="55123456")
        with pytest.raises(ValidationError, match="already exists"):
            services.create_customer(shop=shop, data=data)

    def test_create_customer_no_phone_no_conflict(self, shop, customer):
        """Multiple customers with blank phone should be allowed."""
        data = CustomerIn(name="Walk-in 1")
        c1 = services.create_customer(shop=shop, data=data)
        data2 = CustomerIn(name="Walk-in 2")
        c2 = services.create_customer(shop=shop, data=data2)
        assert c1.id != c2.id

    def test_create_customer_tenant_isolation(self, shop, other_shop, customer):
        """Same phone is allowed in different shops."""
        data = CustomerIn(name="Person", phone="55123456")
        c = services.create_customer(shop=other_shop, data=data)
        assert c.phone == "55123456"

    def test_update_customer(self, shop, customer):
        data = CustomerIn(name="Ahmed Updated", phone="99999999")
        updated = services.update_customer(
            shop=shop, customer_id=customer.id, data=data
        )
        assert updated.name == "Ahmed Updated"
        assert updated.phone == "99999999"

    def test_update_customer_duplicate_phone(self, shop, customer):
        services.create_customer(
            shop=shop, data=CustomerIn(name="Other", phone="11111111")
        )
        data = CustomerIn(name="Ahmed", phone="11111111")
        with pytest.raises(ValidationError, match="already exists"):
            services.update_customer(
                shop=shop, customer_id=customer.id, data=data
            )

    def test_delete_customer(self, shop):
        c = Customer.objects.create(shop=shop, name="Temp")
        services.delete_customer(shop=shop, customer_id=c.id)
        assert not Customer.objects.filter(id=c.id).exists()

    def test_delete_customer_with_sales(self, shop, customer, draft_sale):
        with pytest.raises(ValidationError, match="existing sales"):
            services.delete_customer(shop=shop, customer_id=customer.id)
