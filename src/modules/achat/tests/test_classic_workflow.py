"""
Tests for the Classic ERP workflow:
  PurchaseOrder → GoodsReceipt → PurchaseInvoice

Business rules:
  - PO: Draft → Sent → Partially Received → Fully Received (zero stock, zero finance)
  - GR: Draft → Validated (stock enters on validate, zero finance)
  - Invoice: Draft → Confirmed → Paid (zero stock, DEBIT on confirm, CREDIT on pay)
  - SupplierLedgerEntry tracks debt per supplier
"""
import pytest
from decimal import Decimal

from django.core.exceptions import ValidationError

from src.modules.achat import selectors, services
from src.modules.achat.models import (
    PurchaseOrder,
    PurchaseOrderItem,
    GoodsReceipt,
    GoodsReceiptItem,
    PurchaseInvoice,
    PurchaseInvoiceItem,
    SupplierLedgerEntry,
)
from src.modules.achat.schemas import (
    PurchaseOrderIn,
    PurchaseOrderItemIn,
    PurchaseOrderUpdateIn,
    GoodsReceiptIn,
    GoodsReceiptItemIn,
    PurchaseInvoiceIn,
    PurchaseInvoiceItemIn,
    InvoicePayIn,
)
from src.modules.inventory.models import Stock


# ===========================================================================
# Purchase Order (Bon de Commande) Tests
# ===========================================================================
class TestCreatePurchaseOrder:
    def test_create_purchase_order(self, shop, user, supplier, standard_product):
        data = PurchaseOrderIn(
            supplier_id=supplier.id,
            items=[
                PurchaseOrderItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
            notes="Test PO",
        )
        order = services.create_purchase_order(
            shop=shop, data=data, created_by=user
        )
        assert order.reference == "BC-00001"
        assert order.status == PurchaseOrder.Status.DRAFT
        assert order.supplier == supplier
        assert order.total_cost == Decimal("70.00")
        assert order.items.count() == 1

    def test_create_purchase_order_no_items(self, shop, user):
        data = PurchaseOrderIn(items=[], notes="Empty")
        with pytest.raises(ValidationError, match="at least one item"):
            services.create_purchase_order(
                shop=shop, data=data, created_by=user
            )

    def test_reference_auto_increment(self, shop, user, standard_product):
        for i in range(3):
            data = PurchaseOrderIn(
                items=[
                    PurchaseOrderItemIn(
                        product_id=standard_product.id,
                        quantity=1,
                        unit_cost=Decimal("5.00"),
                    ),
                ],
            )
            order = services.create_purchase_order(
                shop=shop, data=data, created_by=user
            )
        assert order.reference == "BC-00003"

    def test_tenant_isolation(self, shop, other_shop, user, standard_product):
        data = PurchaseOrderIn(
            items=[
                PurchaseOrderItemIn(
                    product_id=standard_product.id,
                    quantity=1,
                    unit_cost=Decimal("5.00"),
                ),
            ],
        )
        services.create_purchase_order(shop=shop, data=data, created_by=user)
        assert PurchaseOrder.objects.filter(shop=shop).count() == 1
        assert PurchaseOrder.objects.filter(shop=other_shop).count() == 0


class TestUpdatePurchaseOrder:
    def test_update_draft_order(self, shop, draft_purchase_order, supplier2):
        data = PurchaseOrderUpdateIn(
            supplier_id=supplier2.id, notes="Updated notes"
        )
        order = services.update_purchase_order(
            shop=shop, order_id=draft_purchase_order.id, data=data
        )
        assert order.supplier == supplier2
        assert order.notes == "Updated notes"

    def test_cannot_update_sent_order(
        self, shop, draft_purchase_order
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        data = PurchaseOrderUpdateIn(notes="Nope")
        with pytest.raises(ValidationError, match="draft"):
            services.update_purchase_order(
                shop=shop, order_id=draft_purchase_order.id, data=data
            )


class TestSendPurchaseOrder:
    def test_send_draft_order(self, shop, draft_purchase_order):
        order = services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        assert order.status == PurchaseOrder.Status.SENT
        assert order.sent_at is not None

    def test_cannot_send_already_sent(self, shop, draft_purchase_order):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        with pytest.raises(ValidationError, match="draft"):
            services.send_purchase_order(
                shop=shop, order_id=draft_purchase_order.id
            )


class TestDeletePurchaseOrder:
    def test_delete_draft_order(self, shop, draft_purchase_order):
        services.delete_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        assert PurchaseOrder.objects.filter(shop=shop).count() == 0

    def test_cannot_delete_sent_order(self, shop, draft_purchase_order):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        with pytest.raises(ValidationError, match="draft"):
            services.delete_purchase_order(
                shop=shop, order_id=draft_purchase_order.id
            )


# ===========================================================================
# Goods Receipt (Bon de Réception) Tests
# ===========================================================================
class TestCreateGoodsReceipt:
    def test_create_receipt_for_sent_order(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            notes="Partial receipt",
            supplier_bl_number="BL-TEST-001",
        )
        receipt = services.create_goods_receipt(
            shop=shop, data=data, created_by=user
        )
        assert receipt.reference == "BR-00001"
        assert receipt.status == GoodsReceipt.Status.DRAFT
        assert receipt.items.count() == 1

    def test_cannot_create_receipt_for_draft_order(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        po_item = draft_purchase_order.items.first()
        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        with pytest.raises(ValidationError, match="sent"):
            services.create_goods_receipt(
                shop=shop, data=data, created_by=user
            )

    def test_cannot_exceed_ordered_quantity(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=999,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        with pytest.raises(ValidationError, match="remaining"):
            services.create_goods_receipt(
                shop=shop, data=data, created_by=user
            )


class TestValidateGoodsReceipt:
    def test_validate_receipt_enters_stock(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        receipt = services.create_goods_receipt(
            shop=shop, data=data, created_by=user
        )
        validated = services.validate_goods_receipt(
            shop=shop, receipt_id=receipt.id
        )
        assert validated.status == GoodsReceipt.Status.VALIDATED
        assert validated.validated_at is not None

        stock = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        )
        assert stock.quantity == 5

        po_item.refresh_from_db()
        assert po_item.received_qty == 5

    def test_partial_then_full_receipt_updates_po_status(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        # Partial receipt (5 of 10)
        data1 = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        r1 = services.create_goods_receipt(
            shop=shop, data=data1, created_by=user
        )
        services.validate_goods_receipt(shop=shop, receipt_id=r1.id)

        draft_purchase_order.refresh_from_db()
        assert draft_purchase_order.status == PurchaseOrder.Status.PARTIALLY_RECEIVED

        # Remaining receipt (5 of 10)
        data2 = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-002",
        )
        r2 = services.create_goods_receipt(
            shop=shop, data=data2, created_by=user
        )
        services.validate_goods_receipt(shop=shop, receipt_id=r2.id)

        draft_purchase_order.refresh_from_db()
        assert draft_purchase_order.status == PurchaseOrder.Status.FULLY_RECEIVED

    def test_cannot_validate_without_location(
        self, shop, user, draft_purchase_order, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        receipt = services.create_goods_receipt(
            shop=shop, data=data, created_by=user
        )
        with pytest.raises(ValidationError, match="location"):
            services.validate_goods_receipt(shop=shop, receipt_id=receipt.id)


class TestDeleteGoodsReceipt:
    def test_delete_draft_receipt(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        receipt = services.create_goods_receipt(
            shop=shop, data=data, created_by=user
        )
        services.delete_goods_receipt(shop=shop, receipt_id=receipt.id)
        assert GoodsReceipt.objects.filter(shop=shop).count() == 0

    def test_cannot_delete_validated_receipt(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()

        data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        receipt = services.create_goods_receipt(
            shop=shop, data=data, created_by=user
        )
        services.validate_goods_receipt(shop=shop, receipt_id=receipt.id)
        with pytest.raises(ValidationError, match="draft"):
            services.delete_goods_receipt(shop=shop, receipt_id=receipt.id)


# ===========================================================================
# Purchase Invoice (Facture Fournisseur) Tests
# ===========================================================================
def _create_validated_receipt(shop, user, draft_purchase_order, location, standard_product, qty=10):
    """Helper: send PO, create + validate a goods receipt, return the receipt."""
    draft_purchase_order.refresh_from_db()
    if draft_purchase_order.status == PurchaseOrder.Status.DRAFT:
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )

    po_item = draft_purchase_order.items.first()
    data = GoodsReceiptIn(
        purchase_order_id=draft_purchase_order.id,
        location_id=location.id,
        items=[
            GoodsReceiptItemIn(
                po_item_id=po_item.id,
                product_id=standard_product.id,
                quantity=qty,
            ),
        ],
        supplier_bl_number="BL-TEST-001",
    )
    receipt = services.create_goods_receipt(
        shop=shop, data=data, created_by=user
    )
    services.validate_goods_receipt(shop=shop, receipt_id=receipt.id)
    return GoodsReceipt.objects.get(id=receipt.id)


class TestCreatePurchaseInvoice:
    def test_create_invoice_from_receipt(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        gr_item = receipt.items.first()

        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    gr_item_id=gr_item.id,
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
            notes="Invoice for receipt",
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        assert invoice.reference == "FA-00001"
        assert invoice.status == PurchaseInvoice.Status.DRAFT
        assert invoice.total_amount == Decimal("70.00")
        assert invoice.supplier == draft_purchase_order.supplier
        assert invoice.items.count() == 1
        assert list(invoice.goods_receipts.values_list("id", flat=True)) == [receipt.id]

    def test_create_invoice_no_receipts_fails(
        self, shop, user, standard_product
    ):
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=1,
                    unit_cost=Decimal("5.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        with pytest.raises(ValidationError, match="goods receipt"):
            services.create_purchase_invoice(
                shop=shop, data=data, created_by=user
            )

    def test_create_invoice_no_items_fails(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        with pytest.raises(ValidationError, match="at least one item"):
            services.create_purchase_invoice(
                shop=shop, data=data, created_by=user
            )

    def test_create_invoice_draft_receipt_fails(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        """Cannot create invoice from a non-validated receipt."""
        services.send_purchase_order(
            shop=shop, order_id=draft_purchase_order.id
        )
        po_item = draft_purchase_order.items.first()
        gr_data = GoodsReceiptIn(
            purchase_order_id=draft_purchase_order.id,
            location_id=location.id,
            items=[
                GoodsReceiptItemIn(
                    po_item_id=po_item.id,
                    product_id=standard_product.id,
                    quantity=5,
                ),
            ],
            supplier_bl_number="BL-TEST-001",
        )
        draft_receipt = services.create_goods_receipt(
            shop=shop, data=gr_data, created_by=user
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[draft_receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=5,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        with pytest.raises(ValidationError, match="not validated"):
            services.create_purchase_invoice(
                shop=shop, data=data, created_by=user
            )

    def test_invoice_zero_stock_impact(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        """Creating an invoice must NOT change stock levels."""
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        stock_before = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity

        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )

        stock_after = Stock.objects.get(
            shop=shop, product=standard_product, location=location
        ).quantity
        assert stock_after == stock_before


class TestConfirmPurchaseInvoice:
    def test_confirm_invoice_creates_debit_ledger(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        confirmed = services.confirm_purchase_invoice(
            shop=shop, invoice_id=invoice.id
        )
        assert confirmed.status == PurchaseInvoice.Status.CONFIRMED
        assert confirmed.confirmed_at is not None

        entries = SupplierLedgerEntry.objects.filter(
            shop=shop, invoice=invoice
        )
        assert entries.count() == 1
        entry = entries.first()
        assert entry.entry_type == SupplierLedgerEntry.EntryType.DEBIT
        assert entry.amount == Decimal("70.00")
        assert entry.supplier == draft_purchase_order.supplier

    def test_cannot_confirm_already_confirmed(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        with pytest.raises(ValidationError, match="draft"):
            services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)


class TestPayPurchaseInvoice:
    def test_pay_invoice_creates_credit_ledger(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        paid = services.pay_purchase_invoice(shop=shop, invoice_id=invoice.id, data=InvoicePayIn(amount=invoice.net_a_payer))

        assert paid.status == PurchaseInvoice.Status.PAID
        assert paid.paid_at is not None

        entries = SupplierLedgerEntry.objects.filter(
            shop=shop, invoice=invoice
        ).order_by("created_at")
        assert entries.count() == 2

        debit = entries[0]
        assert debit.entry_type == SupplierLedgerEntry.EntryType.DEBIT
        assert debit.amount == Decimal("70.00")

        credit = entries[1]
        assert credit.entry_type == SupplierLedgerEntry.EntryType.CREDIT
        assert credit.amount == Decimal("70.00")

    def test_cannot_pay_draft_invoice(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        with pytest.raises(ValidationError, match="confirmées"):
            services.pay_purchase_invoice(shop=shop, invoice_id=invoice.id, data=InvoicePayIn(amount=invoice.net_a_payer))

    def test_pay_does_not_close_po(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        """PO lifecycle ends at fully_received. Paying invoice does NOT change PO status."""
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )

        draft_purchase_order.refresh_from_db()
        assert draft_purchase_order.status == PurchaseOrder.Status.FULLY_RECEIVED

        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        services.pay_purchase_invoice(shop=shop, invoice_id=invoice.id, data=InvoicePayIn(amount=invoice.net_a_payer))

        draft_purchase_order.refresh_from_db()
        assert draft_purchase_order.status == PurchaseOrder.Status.FULLY_RECEIVED


class TestDeletePurchaseInvoice:
    def test_delete_draft_invoice(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.delete_purchase_invoice(shop=shop, invoice_id=invoice.id)
        assert PurchaseInvoice.objects.filter(shop=shop).count() == 0

    def test_cannot_delete_confirmed_invoice(
        self, shop, user, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        with pytest.raises(ValidationError, match="draft"):
            services.delete_purchase_invoice(shop=shop, invoice_id=invoice.id)


# ===========================================================================
# Supplier Ledger / Balance Tests
# ===========================================================================
class TestSupplierLedger:
    def test_supplier_balance_zero_initially(self, shop, supplier):
        balance = selectors.get_supplier_balance(
            shop=shop, supplier_id=supplier.id
        )
        assert balance["total_debit"] == 0
        assert balance["total_credit"] == 0
        assert balance["balance"] == 0

    def test_supplier_balance_after_confirm_and_pay(
        self, shop, user, supplier, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )

        # After confirm: debit = 70, credit = 0, balance = 70
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        balance = selectors.get_supplier_balance(
            shop=shop, supplier_id=supplier.id
        )
        assert balance["total_debit"] == Decimal("70.00")
        assert balance["total_credit"] == 0
        assert balance["balance"] == Decimal("70.00")

        # After pay: debit = 70, credit = 70, balance = 0
        services.pay_purchase_invoice(shop=shop, invoice_id=invoice.id, data=InvoicePayIn(amount=invoice.net_a_payer))
        balance = selectors.get_supplier_balance(
            shop=shop, supplier_id=supplier.id
        )
        assert balance["total_debit"] == Decimal("70.00")
        assert balance["total_credit"] == Decimal("70.00")
        assert balance["balance"] == Decimal("0.00")

    def test_supplier_ledger_entries_returned(
        self, shop, user, supplier, draft_purchase_order, location, standard_product
    ):
        receipt = _create_validated_receipt(
            shop, user, draft_purchase_order, location, standard_product
        )
        data = PurchaseInvoiceIn(
            goods_receipt_ids=[receipt.id],
            items=[
                PurchaseInvoiceItemIn(
                    product_id=standard_product.id,
                    quantity=10,
                    unit_cost=Decimal("7.00"),
                ),
            ],
                    tva_rate=Decimal("0"),
                    timbre_fiscal=Decimal("0"),
                    supplier_invoice_number="FA-FOURN-001",
        )
        invoice = services.create_purchase_invoice(
            shop=shop, data=data, created_by=user
        )
        services.confirm_purchase_invoice(shop=shop, invoice_id=invoice.id)
        services.pay_purchase_invoice(shop=shop, invoice_id=invoice.id, data=InvoicePayIn(amount=invoice.net_a_payer))

        ledger = selectors.get_supplier_ledger(
            shop=shop, supplier_id=supplier.id
        )
        assert ledger.count() == 2


# ===========================================================================
# Settings Tests
# ===========================================================================
class TestPurchaseWorkflowSetting:
    def test_default_workflow_is_simplified(self, shop):
        from src.modules.core.models import Shop

        shop.refresh_from_db()
        assert shop.purchase_workflow == Shop.PurchaseWorkflow.SIMPLIFIED

    def test_change_workflow_to_classic(self, shop):
        from src.modules.core.models import Shop

        shop.purchase_workflow = Shop.PurchaseWorkflow.CLASSIC
        shop.save()
        shop.refresh_from_db()
        assert shop.purchase_workflow == "classic"

    def test_selectors_for_purchase_orders(
        self, shop, draft_purchase_order
    ):
        orders = selectors.get_purchase_orders(shop=shop)
        assert orders.count() == 1
        assert orders.first().reference == "BC-00001"

    def test_selectors_for_goods_receipts(self, shop):
        receipts = selectors.get_goods_receipts(shop=shop)
        assert receipts.count() == 0

    def test_selectors_for_invoices(self, shop):
        invoices = selectors.get_purchase_invoices(shop=shop)
        assert invoices.count() == 0
