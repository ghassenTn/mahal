import pytest
from decimal import Decimal
from django.utils import timezone
from src.modules.achat.models import PurchaseInvoice, PurchaseInvoiceItem, SupplierCreditNote
from src.modules.achat.services import create_supplier_credit_note, validate_supplier_credit_note
from src.modules.achat.schemas import CreditNoteIn, CreditNoteItemIn
from src.modules.inventory.models import Stock, SerialUnit, StockMovement

@pytest.fixture
def purchase_invoice(db, shop, supplier, user):
    """Fixture to create a confirmed purchase invoice."""
    return PurchaseInvoice.objects.create(
        shop=shop,
        reference="FAC-TEST-01",
        supplier=supplier,
        status=PurchaseInvoice.Status.CONFIRMED,
        created_by=user,
        total_ht=Decimal("1000.00"),
        tva_amount=Decimal("190.00"),
        total_amount=Decimal("1190.00"),
        net_a_payer=Decimal("1190.00")
    )

@pytest.mark.django_db
class TestSupplierCreditNote:
    def test_create_credit_note_standard_product(self, shop, user, standard_product, purchase_invoice):
        # 1. Add line to invoice
        inv_item = PurchaseInvoiceItem.objects.create(
            shop=shop, invoice=purchase_invoice, product=standard_product, 
            quantity=10, unit_cost=Decimal("10.00"), 
            total_cost=Decimal("100.00"), tva_rate=Decimal("19")
        )
        
        # 2. Create CN for 2 units
        data = CreditNoteIn(
            items=[CreditNoteItemIn(invoice_item_id=inv_item.id, quantity=2)]
        )
        cn = create_supplier_credit_note(shop=shop, invoice_id=purchase_invoice.id, data=data, created_by=user)
        
        assert cn.status == SupplierCreditNote.Status.DRAFT
        assert cn.items.count() == 1
        assert cn.total_ht == Decimal("20.00")
        # 20 * 1.19 = 23.8
        assert cn.total_amount == Decimal("23.800")

    def test_validate_credit_note_stock_impact(self, shop, standard_product, purchase_invoice, location, user, stock):
        # 1. Setup invoice line
        inv_item = PurchaseInvoiceItem.objects.create(
            shop=shop, invoice=purchase_invoice, product=standard_product, 
            quantity=10, unit_cost=Decimal("10.00")
        )
        
        # 2. Create and Validate CN for 3 units (stock starts at 10 from fixture)
        data = CreditNoteIn(items=[CreditNoteItemIn(invoice_item_id=inv_item.id, quantity=3)])
        cn = create_supplier_credit_note(shop=shop, invoice_id=purchase_invoice.id, data=data, created_by=user)
        validate_supplier_credit_note(shop=shop, credit_note_id=cn.id)
        
        # 3. Verify Stock (10 - 3 = 7)
        stock.refresh_from_db()
        assert stock.quantity == 7
        assert StockMovement.objects.filter(reference=cn.reference, quantity=-3).exists()

    def test_validate_credit_note_serialized_impact(self, shop, product, purchase_invoice, location, user, serial_unit):
        # 1. Setup invoice line (product is serialized from fixture)
        inv_item = PurchaseInvoiceItem.objects.create(
            shop=shop, invoice=purchase_invoice, product=product, 
            quantity=5, unit_cost=Decimal("100.00")
        )
        
        # 2. Create CN for the serial unit (IMEI123456789 from fixture)
        sn = "IMEI123456789"
        data = CreditNoteIn(items=[CreditNoteItemIn(invoice_item_id=inv_item.id, quantity=1, serial_numbers=[sn])])
        cn = create_supplier_credit_note(shop=shop, invoice_id=purchase_invoice.id, data=data, created_by=user)
        validate_supplier_credit_note(shop=shop, credit_note_id=cn.id)
        
        # 3. Verify: Serial unit deleted
        assert not SerialUnit.objects.filter(serial_number=sn).exists()
        assert StockMovement.objects.filter(reference=cn.reference, quantity=-1).exists()
