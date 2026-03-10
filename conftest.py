import pytest
from decimal import Decimal

from src.modules.core.models import Shop, ShopMembership, User
from src.modules.catalog.models import Brand, Category, Product, ProductModel
from src.modules.inventory.models import SerialUnit, Stock, Emplacement
from src.modules.sales.models import Customer, Sale, SaleItem
from src.modules.achat.models import Purchase, PurchaseItem, Supplier
from src.modules.achat.models import PurchaseOrder, PurchaseOrderItem


@pytest.fixture
def shop(db):
    """Create a test shop."""
    return Shop.objects.create(name="Test Shop", slug="test-shop")


@pytest.fixture
def other_shop(db):
    """Create a second shop for tenant isolation tests."""
    return Shop.objects.create(name="Other Shop", slug="other-shop")


@pytest.fixture
def user(db, shop):
    """Create a test user linked to the shop with membership."""
    u = User.objects.create_user(
        username="testuser",
        password="testpass123",
        shop=shop,
    )
    ShopMembership.objects.get_or_create(user=u, shop=shop, defaults={"role": "owner"})
    return u


@pytest.fixture
def category(db, shop):
    """Create a test category (serialized — for phones)."""
    return Category.objects.create(
        shop=shop,
        name="Phones",
        product_type="serialized",
    )


@pytest.fixture
def category2(db, shop):
    """Create a second test category (standard — for accessories)."""
    return Category.objects.create(shop=shop, name="Accessories")


@pytest.fixture
def brand(db, shop, category):
    """Create a test brand linked to a category."""
    b = Brand.objects.create(shop=shop, name="Apple")
    b.categories.add(category)
    return b


@pytest.fixture
def brand2(db, shop, category):
    """Create a second test brand."""
    b = Brand.objects.create(shop=shop, name="Samsung")
    b.categories.add(category)
    return b


@pytest.fixture
def product_model(db, shop, brand):
    """Create a test product model."""
    return ProductModel.objects.create(
        shop=shop,
        brand=brand,
        name="iPhone 15 Pro",
    )


@pytest.fixture
def product(db, shop, product_model, category):
    """Create a test product."""
    return Product.objects.create(
        shop=shop,
        barcode="21234567890123",
        name="Phones Apple iPhone 15 Pro Black",
        product_type=category.product_type,
        product_model=product_model,
        category=category,
        price=Decimal("2999.99"),
        color="Black",
        ram="8GB",
        storage="256GB",
    )


@pytest.fixture
def standard_product(db, shop, category2):
    """Create a standard (quantity-based) product."""
    return Product.objects.create(
        shop=shop,
        barcode="29999999999999",
        name="USB-C Cable",
        product_type=category2.product_type,
        category=category2,
        price=Decimal("9.99"),
    )


@pytest.fixture
def location(db, shop):
    """Create a default stock emplacement (Dépôt)."""
    return Emplacement.objects.create(
        shop=shop, name="Dépôt", is_default=True,
    )


@pytest.fixture
def location2(db, shop):
    """Create a second stock emplacement (Magasin)."""
    return Emplacement.objects.create(shop=shop, name="Magasin")


@pytest.fixture
def stock(db, shop, standard_product, location):
    """Create a stock entry for the standard product."""
    return Stock.objects.create(
        shop=shop, product=standard_product, location=location, quantity=10,
    )


@pytest.fixture
def serial_unit(db, shop, product, location):
    """Create a serial unit for the serialized product."""
    return SerialUnit.objects.create(
        shop=shop,
        product=product,
        serial_number="IMEI123456789",
        location=location,
        status=SerialUnit.Status.IN_STOCK,
        cost_price=Decimal("2500.00"),
    )


# ===========================================================================
# Sales Fixtures
# ===========================================================================
@pytest.fixture
def customer(db, shop):
    """Create a test customer."""
    return Customer.objects.create(
        shop=shop,
        name="Ahmed Ben Ali",
        phone="55123456",
    )


@pytest.fixture
def draft_sale(db, shop, customer, standard_product, stock):
    """Create a draft sale with one standard item."""
    sale = Sale.objects.create(
        shop=shop,
        invoice_number="INV-00001",
        customer=customer,
        status=Sale.Status.DRAFT,
        subtotal=Decimal("19.98"),
        discount_amount=Decimal("0"),
        total=Decimal("19.98"),
    )
    SaleItem.objects.create(
        shop=shop,
        sale=sale,
        product=standard_product,
        quantity=2,
        unit_price=Decimal("9.99"),
        discount=Decimal("0"),
        total=Decimal("19.98"),
    )
    return sale


@pytest.fixture
def completed_sale(db, shop, customer, standard_product, stock, location):
    """Create a completed sale (stock already deducted)."""
    sale = Sale.objects.create(
        shop=shop,
        invoice_number="INV-00099",
        customer=customer,
        status=Sale.Status.COMPLETED,
        subtotal=Decimal("19.98"),
        discount_amount=Decimal("0"),
        total=Decimal("19.98"),
    )
    SaleItem.objects.create(
        shop=shop,
        sale=sale,
        product=standard_product,
        quantity=2,
        unit_price=Decimal("9.99"),
        discount=Decimal("0"),
        total=Decimal("19.98"),
    )
    # Simulate stock deduction
    stock.quantity -= 2
    stock.save()
    return sale


# ===========================================================================
# Achat (Purchase) Fixtures
# ===========================================================================
@pytest.fixture
def supplier(db, shop):
    """Create a test supplier."""
    return Supplier.objects.create(
        shop=shop,
        name="TechDistrib",
        phone="71234567",
        email="contact@techdistrib.tn",
    )


@pytest.fixture
def supplier2(db, shop):
    """Create a second test supplier."""
    return Supplier.objects.create(
        shop=shop,
        name="MobileWorld",
        phone="72345678",
    )


@pytest.fixture
def draft_purchase(db, shop, user, supplier, location, standard_product):
    """Create a draft purchase with one standard item."""
    purchase = Purchase.objects.create(
        shop=shop,
        reference="PO-00001",
        supplier=supplier,
        location=location,
        status=Purchase.Status.DRAFT,
        created_by=user,
    )
    item = PurchaseItem.objects.create(
        shop=shop,
        purchase=purchase,
        product=standard_product,
        quantity=5,
        unit_cost=Decimal("7.00"),
        total_cost=Decimal("35.00"),
    )
    purchase.total_cost = Decimal("35.00")
    purchase.save()
    return purchase


# ===========================================================================
# Classic Workflow Fixtures
# ===========================================================================
@pytest.fixture
def draft_purchase_order(db, shop, user, supplier, standard_product):
    """Create a draft purchase order with one item."""
    order = PurchaseOrder.objects.create(
        shop=shop,
        reference="BC-00001",
        supplier=supplier,
        status=PurchaseOrder.Status.DRAFT,
        created_by=user,
    )
    PurchaseOrderItem.objects.create(
        shop=shop,
        order=order,
        product=standard_product,
        quantity=10,
        unit_cost=Decimal("7.00"),
        total_cost=Decimal("70.00"),
    )
    order.total_cost = Decimal("70.00")
    order.save()
    return order
