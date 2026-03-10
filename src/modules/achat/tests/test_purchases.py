import pytest
from decimal import Decimal

from django.core.exceptions import ValidationError

from src.modules.achat import selectors, services
from src.modules.achat.models import Purchase, PurchaseItem
from src.modules.achat.schemas import PurchaseIn, PurchaseItemIn
from src.modules.inventory.models import SerialUnit, Stock, StockMovement


# ===========================================================================
# Purchase Selectors
# ===========================================================================
class TestGetPurchases:
    def test_returns_all_for_shop(self, shop, draft_purchase):
        result = selectors.get_purchases(shop=shop)
        assert result.count() == 1

    def test_tenant_isolation(self, other_shop, draft_purchase):
        result = selectors.get_purchases(shop=other_shop)
        assert result.count() == 0

    def test_filter_by_status(self, shop, draft_purchase):
        result = selectors.get_purchases(shop=shop, status="draft")
        assert result.count() == 1
        result = selectors.get_purchases(shop=shop, status="received")
        assert result.count() == 0

    def test_filter_by_supplier(self, shop, supplier, draft_purchase):
        result = selectors.get_purchases(
            shop=shop, supplier_id=supplier.id
        )
        assert result.count() == 1

    def test_search_by_reference(self, shop, draft_purchase):
        result = selectors.get_purchases(shop=shop, search="PO-00001")
        assert result.count() == 1

    def test_search_by_supplier_name(self, shop, draft_purchase, supplier):
        result = selectors.get_purchases(shop=shop, search="TechDistrib")
        assert result.count() == 1


class TestGetPurchaseById:
    def test_returns_purchase(self, shop, draft_purchase):
        result = selectors.get_purchase_by_id(
            shop=shop, purchase_id=draft_purchase.id
        )
        assert result.reference == "PO-00001"

    def test_404_for_wrong_shop(self, other_shop, draft_purchase):
        with pytest.raises(Exception):
            selectors.get_purchase_by_id(
                shop=other_shop, purchase_id=draft_purchase.id
            )


class TestGetPurchaseItems:
    def test_returns_items(self, shop, draft_purchase):
        result = selectors.get_purchase_items(
            shop=shop, purchase_id=draft_purchase.id
        )
        assert result.count() == 1

    def test_tenant_isolation(self, other_shop, draft_purchase):
        result = selectors.get_purchase_items(
            shop=other_shop, purchase_id=draft_purchase.id
        )
        assert result.count() == 0


# ===========================================================================
# Purchase Services — Create
# ===========================================================================
class TestCreatePurchase:
    def test_creates_draft_purchase_with_standard_item(
        self, shop, user, supplier, location, standard_product
    ):
        data = PurchaseIn(
            supplier_id=supplier.id,
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.50"),
                ),
            ],
            notes="Test purchase",
        )
        purchase = services.create_purchase(
            shop=shop, data=data, created_by=user
        )
        assert purchase.status == "draft"
        assert purchase.reference.startswith("PO-")
        assert purchase.supplier_id == supplier.id
        assert purchase.total_cost == Decimal("75.00")
        assert purchase.items.count() == 1

    def test_creates_purchase_with_serialized_item(
        self, shop, user, location, product
    ):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=product.id,
                    quantity=1,
                    unit_cost=Decimal("2500.00"),
                    serial_numbers=["IMEI001", "IMEI002", "IMEI003"],
                ),
            ],
        )
        purchase = services.create_purchase(
            shop=shop, data=data, created_by=user
        )
        item = purchase.items.first()
        assert item.quantity == 3  # derived from serial_numbers
        assert item.serial_numbers == ["IMEI001", "IMEI002", "IMEI003"]
        assert purchase.total_cost == Decimal("7500.00")

    def test_creates_purchase_with_multiple_items(
        self, shop, user, location, standard_product, product
    ):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=20,
                    unit_cost=Decimal("5.00"),
                ),
                PurchaseItemIn(
                    product_id=product.id,
                    quantity=1,
                    unit_cost=Decimal("2000.00"),
                    serial_numbers=["SN-A", "SN-B"],
                ),
            ],
        )
        purchase = services.create_purchase(
            shop=shop, data=data, created_by=user
        )
        assert purchase.items.count() == 2
        # 20 × 5 + 2 × 2000 = 100 + 4000 = 4100
        assert purchase.total_cost == Decimal("4100.00")

    def test_creates_purchase_without_supplier(self, shop, user, location, standard_product):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=5,
                    unit_cost=Decimal("3.00"),
                ),
            ],
        )
        purchase = services.create_purchase(
            shop=shop, data=data, created_by=user
        )
        assert purchase.supplier is None

    def test_creates_purchase_without_location(self, shop, user, standard_product, location):
        data = PurchaseIn(
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=5,
                    unit_cost=Decimal("3.00"),
                ),
            ],
        )
        purchase = services.create_purchase(
            shop=shop, data=data, created_by=user
        )
        assert purchase.location is None

    def test_no_items_raises(self, shop, user):
        data = PurchaseIn(items=[])
        with pytest.raises(ValidationError, match="at least one item"):
            services.create_purchase(shop=shop, data=data, created_by=user)

    def test_serialized_product_without_serial_numbers_raises(
        self, shop, user, location, product
    ):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=product.id,
                    quantity=1,
                    unit_cost=Decimal("2000.00"),
                    serial_numbers=[],
                ),
            ],
        )
        with pytest.raises(ValidationError, match="serial numbers"):
            services.create_purchase(shop=shop, data=data, created_by=user)

    def test_standard_product_with_serial_numbers_raises(
        self, shop, user, location, standard_product
    ):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=5,
                    unit_cost=Decimal("5.00"),
                    serial_numbers=["SN-1"],
                ),
            ],
        )
        with pytest.raises(ValidationError, match="standard"):
            services.create_purchase(shop=shop, data=data, created_by=user)

    def test_auto_generates_unique_references(
        self, shop, user, location, standard_product
    ):
        refs = set()
        for _ in range(3):
            data = PurchaseIn(
                location_id=location.id,
                items=[
                    PurchaseItemIn(
                        product_id=standard_product.id,
                        quantity=1,
                        unit_cost=Decimal("1.00"),
                    ),
                ],
            )
            p = services.create_purchase(
                shop=shop, data=data, created_by=user
            )
            refs.add(p.reference)
        assert len(refs) == 3

    def test_zero_quantity_raises(self, shop, user, location, standard_product):
        data = PurchaseIn(
            location_id=location.id,
            items=[
                PurchaseItemIn(
                    product_id=standard_product.id,
                    quantity=0,
                    unit_cost=Decimal("5.00"),
                ),
            ],
        )
        with pytest.raises(ValidationError, match="positive"):
            services.create_purchase(shop=shop, data=data, created_by=user)


# ===========================================================================
# Purchase Services — Add / Remove Items
# ===========================================================================
class TestAddItemToPurchase:
    def test_adds_item(self, shop, draft_purchase, product):
        data = PurchaseItemIn(
            product_id=product.id,
            quantity=1,
            unit_cost=Decimal("2500.00"),
            serial_numbers=["IMEI-NEW-1"],
        )
        purchase = services.add_item_to_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )
        assert purchase.items.count() == 2
        # Original 35 + 1 × 2500 = 2535
        assert purchase.total_cost == Decimal("2535.00")

    def test_add_item_to_validated_creates_stock(
        self, shop, draft_purchase, standard_product, location, stock
    ):
        """Adding items to a validated purchase immediately updates stock."""
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        old_qty = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity

        data = PurchaseItemIn(
            product_id=standard_product.id,
            quantity=3,
            unit_cost=Decimal("5.00"),
        )
        services.add_item_to_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )

        new_qty = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity
        assert new_qty == old_qty + 3

    def test_add_item_to_paid_raises(
        self, shop, draft_purchase, standard_product, location, stock
    ):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        services.pay_purchase(shop=shop, purchase_id=draft_purchase.id)
        data = PurchaseItemIn(
            product_id=standard_product.id,
            quantity=1,
            unit_cost=Decimal("1.00"),
        )
        with pytest.raises(ValidationError, match="paid"):
            services.add_item_to_purchase(
                shop=shop, purchase_id=draft_purchase.id, data=data
            )


class TestRemoveItemFromPurchase:
    def test_removes_item(self, shop, draft_purchase):
        item = draft_purchase.items.first()
        purchase = services.remove_item_from_purchase(
            shop=shop, purchase_id=draft_purchase.id, item_id=item.id
        )
        assert purchase.items.count() == 0
        assert purchase.total_cost == Decimal("0")

    def test_remove_from_validated_reverses_stock(
        self, shop, draft_purchase, standard_product, location, stock
    ):
        """Removing an item from a validated purchase decreases stock."""
        old_qty = stock.quantity
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        stock.refresh_from_db()
        qty_after_validate = stock.quantity
        assert qty_after_validate == old_qty + 5  # draft has qty=5

        item_id = draft_purchase.items.first().id
        services.remove_item_from_purchase(
            shop=shop, purchase_id=draft_purchase.id, item_id=item_id
        )
        stock.refresh_from_db()
        assert stock.quantity == qty_after_validate - 5

    def test_remove_from_paid_raises(
        self, shop, draft_purchase, location, stock
    ):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        services.pay_purchase(shop=shop, purchase_id=draft_purchase.id)
        item_id = draft_purchase.items.first().id
        with pytest.raises(ValidationError, match="paid"):
            services.remove_item_from_purchase(
                shop=shop, purchase_id=draft_purchase.id, item_id=item_id
            )

    def test_remove_nonexistent_raises(self, shop, draft_purchase):
        with pytest.raises(ValidationError, match="not found"):
            services.remove_item_from_purchase(
                shop=shop, purchase_id=draft_purchase.id, item_id=999
            )


# ===========================================================================
# Purchase Services — Validate  (⭐ THE KEY INTEGRATION TEST)
# ===========================================================================
class TestValidatePurchase:
    def test_validate_increases_standard_stock(
        self, shop, draft_purchase, standard_product, location, stock
    ):
        """Validating a purchase should add stock for standard products."""
        old_qty = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity

        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)

        new_qty = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity
        assert new_qty == old_qty + 5  # draft_purchase has qty=5

    def test_validate_creates_stock_movement(
        self, shop, draft_purchase, standard_product
    ):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)

        mov = StockMovement.objects.filter(
            shop=shop,
            product=standard_product,
            movement_type=StockMovement.MovementType.PURCHASE,
            reference=draft_purchase.reference,
        )
        assert mov.exists()

    def test_validate_creates_serial_units(
        self, shop, user, product, location
    ):
        """Validating a purchase with serialized products creates SerialUnit records."""
        purchase = Purchase.objects.create(
            shop=shop,
            reference="PO-SER-01",
            location=location,
            status=Purchase.Status.DRAFT,
            created_by=user,
        )
        PurchaseItem.objects.create(
            shop=shop,
            purchase=purchase,
            product=product,
            quantity=3,
            unit_cost=Decimal("2500.00"),
            total_cost=Decimal("7500.00"),
            serial_numbers=["IMEI-A1", "IMEI-A2", "IMEI-A3"],
        )
        purchase.total_cost = Decimal("7500.00")
        purchase.save()

        services.validate_purchase(shop=shop, purchase_id=purchase.id)

        units = SerialUnit.objects.filter(
            shop=shop, product=product, serial_number__in=["IMEI-A1", "IMEI-A2", "IMEI-A3"]
        )
        assert units.count() == 3
        for unit in units:
            assert unit.status == SerialUnit.Status.IN_STOCK
            assert unit.location == location
            assert unit.cost_price == Decimal("2500.00")

    def test_validate_sets_status_and_timestamp(self, shop, draft_purchase):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        purchase = selectors.get_purchase_by_id(
            shop=shop, purchase_id=draft_purchase.id
        )
        assert purchase.status == "validated"
        assert purchase.validated_at is not None

    def test_validate_already_validated_raises(self, shop, draft_purchase, location, stock):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        with pytest.raises(ValidationError, match="draft"):
            services.validate_purchase(
                shop=shop, purchase_id=draft_purchase.id
            )

    def test_validate_paid_raises(self, shop, draft_purchase, location, stock):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        services.pay_purchase(shop=shop, purchase_id=draft_purchase.id)
        with pytest.raises(ValidationError, match="draft"):
            services.validate_purchase(
                shop=shop, purchase_id=draft_purchase.id
            )

    def test_validate_falls_back_to_default_location(
        self, shop, user, standard_product, location
    ):
        """If no location is set, falls back to the default stock location."""
        purchase = Purchase.objects.create(
            shop=shop,
            reference="PO-NODEF",
            location=None,  # no location
            status=Purchase.Status.DRAFT,
            created_by=user,
        )
        PurchaseItem.objects.create(
            shop=shop,
            purchase=purchase,
            product=standard_product,
            quantity=3,
            unit_cost=Decimal("5.00"),
            total_cost=Decimal("15.00"),
        )
        purchase.total_cost = Decimal("15.00")
        purchase.save()

        services.validate_purchase(shop=shop, purchase_id=purchase.id)

        # Stock should be at the default location
        stock = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        )
        assert stock.quantity >= 3

    def test_validate_no_location_no_default_raises(
        self, shop, user, standard_product
    ):
        """If no location is set and no default location exists, raise."""
        from src.modules.inventory.models import Emplacement

        Emplacement.objects.filter(shop=shop).delete()

        purchase = Purchase.objects.create(
            shop=shop,
            reference="PO-NOLOC",
            location=None,
            status=Purchase.Status.DRAFT,
            created_by=user,
        )
        PurchaseItem.objects.create(
            shop=shop,
            purchase=purchase,
            product=standard_product,
            quantity=1,
            unit_cost=Decimal("5.00"),
            total_cost=Decimal("5.00"),
        )

        with pytest.raises(ValidationError, match="emplacement"):
            services.validate_purchase(shop=shop, purchase_id=purchase.id)

    def test_validate_mixed_purchase(
        self, shop, user, supplier, location, standard_product, product
    ):
        """Validate a purchase with both standard and serialized items."""
        purchase = Purchase.objects.create(
            shop=shop,
            reference="PO-MIX-01",
            supplier=supplier,
            location=location,
            status=Purchase.Status.DRAFT,
            created_by=user,
        )
        PurchaseItem.objects.create(
            shop=shop,
            purchase=purchase,
            product=standard_product,
            quantity=10,
            unit_cost=Decimal("5.00"),
            total_cost=Decimal("50.00"),
        )
        PurchaseItem.objects.create(
            shop=shop,
            purchase=purchase,
            product=product,
            quantity=2,
            unit_cost=Decimal("2000.00"),
            total_cost=Decimal("4000.00"),
            serial_numbers=["MIX-IMEI-1", "MIX-IMEI-2"],
        )
        purchase.total_cost = Decimal("4050.00")
        purchase.save()

        services.validate_purchase(shop=shop, purchase_id=purchase.id)

        # Standard stock increased
        stock = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        )
        assert stock.quantity >= 10

        # Serial units created
        serials = SerialUnit.objects.filter(
            shop=shop,
            serial_number__in=["MIX-IMEI-1", "MIX-IMEI-2"],
        )
        assert serials.count() == 2

    def test_validate_empty_purchase_raises(self, shop, user, location):
        purchase = Purchase.objects.create(
            shop=shop,
            reference="PO-EMPTY",
            location=location,
            status=Purchase.Status.DRAFT,
            created_by=user,
        )
        with pytest.raises(ValidationError, match="no items"):
            services.validate_purchase(shop=shop, purchase_id=purchase.id)


# ===========================================================================
# Purchase Services — Pay
# ===========================================================================
class TestPayPurchase:
    def test_pay_validated(self, shop, draft_purchase, location, stock):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        purchase = services.pay_purchase(
            shop=shop, purchase_id=draft_purchase.id
        )
        assert purchase.status == "paid"
        assert purchase.paid_at is not None

    def test_pay_draft_raises(self, shop, draft_purchase):
        with pytest.raises(ValidationError, match="validated"):
            services.pay_purchase(
                shop=shop, purchase_id=draft_purchase.id
            )

    def test_pay_already_paid_raises(self, shop, draft_purchase, location, stock):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        services.pay_purchase(shop=shop, purchase_id=draft_purchase.id)
        with pytest.raises(ValidationError, match="validated"):
            services.pay_purchase(
                shop=shop, purchase_id=draft_purchase.id
            )


# ===========================================================================
# Purchase Services — Update Header
# ===========================================================================
class TestUpdatePurchase:
    def test_update_supplier(self, shop, draft_purchase, supplier2):
        from src.modules.achat.schemas import PurchaseUpdateIn
        data = PurchaseUpdateIn(supplier_id=supplier2.id)
        purchase = services.update_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )
        assert purchase.supplier_id == supplier2.id

    def test_update_notes(self, shop, draft_purchase):
        from src.modules.achat.schemas import PurchaseUpdateIn
        data = PurchaseUpdateIn(notes="Updated notes")
        purchase = services.update_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )
        assert purchase.notes == "Updated notes"

    def test_update_validated_purchase(
        self, shop, draft_purchase, supplier2, location, stock
    ):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        from src.modules.achat.schemas import PurchaseUpdateIn
        data = PurchaseUpdateIn(supplier_id=supplier2.id)
        purchase = services.update_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )
        assert purchase.supplier_id == supplier2.id

    def test_update_paid_raises(
        self, shop, draft_purchase, location, stock
    ):
        services.validate_purchase(shop=shop, purchase_id=draft_purchase.id)
        services.pay_purchase(shop=shop, purchase_id=draft_purchase.id)
        from src.modules.achat.schemas import PurchaseUpdateIn
        data = PurchaseUpdateIn(notes="Should fail")
        with pytest.raises(ValidationError, match="paid"):
            services.update_purchase(
                shop=shop, purchase_id=draft_purchase.id, data=data
            )

    def test_clear_supplier(self, shop, draft_purchase):
        from src.modules.achat.schemas import PurchaseUpdateIn
        data = PurchaseUpdateIn(supplier_id=0)
        purchase = services.update_purchase(
            shop=shop, purchase_id=draft_purchase.id, data=data
        )
        assert purchase.supplier is None


# ===========================================================================
# Tenant Isolation
# ===========================================================================
class TestTenantIsolation:
    def test_cannot_validate_other_shops_purchase(
        self, other_shop, draft_purchase
    ):
        with pytest.raises(Exception):
            services.validate_purchase(
                shop=other_shop, purchase_id=draft_purchase.id
            )

    def test_cannot_add_item_to_other_shops_purchase(
        self, other_shop, draft_purchase, standard_product
    ):
        data = PurchaseItemIn(
            product_id=standard_product.id,
            quantity=1,
            unit_cost=Decimal("1.00"),
        )
        with pytest.raises(Exception):
            services.add_item_to_purchase(
                shop=other_shop,
                purchase_id=draft_purchase.id,
                data=data,
            )
