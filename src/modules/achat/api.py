from typing import Optional

from ninja import Router

from src.modules.achat import selectors, services
from src.modules.achat.schemas import (
    PurchaseIn,
    PurchaseItemIn,
    PurchaseItemUpdateIn,
    PurchaseListOut,
    PurchaseOut,
    PurchaseUpdateIn,
    SupplierIn,
    SupplierOut,
    # Classic workflow schemas
    PurchaseOrderIn,
    PurchaseOrderUpdateIn,
    PurchaseOrderOut,
    PurchaseOrderListOut,
    GoodsReceiptIn,
    GoodsReceiptOut,
    GoodsReceiptListOut,
    PurchaseInvoiceIn,
    PurchaseInvoiceOut,
    PurchaseInvoiceListOut,
    PayIn,
    InvoicePayIn,
    PurchasePaymentOut,
    SupplierLedgerEntryOut,
    SupplierBalanceOut,
    # Credit Note schemas
    CreditNoteIn,
    CreditNoteOut,
    CreditNoteListOut,
)

router = Router(tags=["Achat"])


# ===========================================================================
# Supplier Endpoints
# ===========================================================================
@router.get("/suppliers", response=list[SupplierOut])
def list_suppliers(request, search: Optional[str] = None):
    shop = request.user.shop
    return selectors.get_suppliers(shop=shop, search=search)


@router.post("/suppliers", response={201: SupplierOut})
def create_supplier(request, payload: SupplierIn):
    shop = request.user.shop
    supplier = services.create_supplier(shop=shop, data=payload)
    return 201, supplier


@router.get("/suppliers/{supplier_id}", response=SupplierOut)
def get_supplier(request, supplier_id: int):
    shop = request.user.shop
    return selectors.get_supplier_by_id(shop=shop, supplier_id=supplier_id)


@router.put("/suppliers/{supplier_id}", response=SupplierOut)
def update_supplier(request, supplier_id: int, payload: SupplierIn):
    shop = request.user.shop
    return services.update_supplier(
        shop=shop, supplier_id=supplier_id, data=payload
    )


@router.delete("/suppliers/{supplier_id}", response={204: None})
def delete_supplier(request, supplier_id: int):
    shop = request.user.shop
    services.delete_supplier(shop=shop, supplier_id=supplier_id)
    return 204, None


# ===========================================================================
# Purchase Endpoints
# ===========================================================================
@router.get("/purchases", response=list[PurchaseListOut])
def list_purchases(
    request,
    status: Optional[str] = None,
    supplier_id: Optional[int] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_purchases(
        shop=shop, status=status, supplier_id=supplier_id, search=search
    )


@router.post("/purchases", response={201: PurchaseOut})
def create_purchase(request, payload: PurchaseIn):
    shop = request.user.shop
    purchase = services.create_purchase(
        shop=shop, data=payload, created_by=request.user
    )
    return 201, purchase


@router.get("/purchases/{purchase_id}", response=PurchaseOut)
def get_purchase(request, purchase_id: int):
    shop = request.user.shop
    return selectors.get_purchase_by_id(shop=shop, purchase_id=purchase_id)


@router.put("/purchases/{purchase_id}", response=PurchaseOut)
def update_purchase(request, purchase_id: int, payload: PurchaseUpdateIn):
    shop = request.user.shop
    return services.update_purchase(
        shop=shop, purchase_id=purchase_id, data=payload
    )


# ===========================================================================
# Purchase Item Endpoints
# ===========================================================================
@router.post("/purchases/{purchase_id}/items", response=PurchaseOut)
def add_item(request, purchase_id: int, payload: PurchaseItemIn):
    shop = request.user.shop
    return services.add_item_to_purchase(
        shop=shop, purchase_id=purchase_id, data=payload
    )


@router.delete(
    "/purchases/{purchase_id}/items/{item_id}", response=PurchaseOut
)
def remove_item(request, purchase_id: int, item_id: int):
    shop = request.user.shop
    return services.remove_item_from_purchase(
        shop=shop, purchase_id=purchase_id, item_id=item_id
    )


@router.put(
    "/purchases/{purchase_id}/items/{item_id}", response=PurchaseOut
)
def update_item(request, purchase_id: int, item_id: int, payload: PurchaseItemUpdateIn):
    shop = request.user.shop
    return services.update_purchase_item(
        shop=shop, purchase_id=purchase_id, item_id=item_id, data=payload
    )


# ===========================================================================
# Purchase Lifecycle Endpoints
# ===========================================================================
@router.post("/purchases/{purchase_id}/validate", response=PurchaseOut)
def validate_purchase(request, purchase_id: int):
    shop = request.user.shop
    return services.validate_purchase(shop=shop, purchase_id=purchase_id)


@router.post("/purchases/{purchase_id}/pay", response=PurchaseOut)
def pay_purchase(request, purchase_id: int, payload: PayIn = None):
    shop = request.user.shop
    data = payload or PayIn()
    return services.pay_purchase(
        shop=shop, purchase_id=purchase_id,
        payment_method=data.payment_method,
        cheque_number=data.cheque_number,
        cheque_due_date=data.cheque_due_date,
    )


@router.delete("/purchases/{purchase_id}", response={204: None})
def delete_purchase(request, purchase_id: int):
    shop = request.user.shop
    services.delete_purchase(shop=shop, purchase_id=purchase_id)
    return 204, None


# ===========================================================================
# Classic Workflow — Purchase Orders (Bons de Commande)
# ===========================================================================
@router.get("/orders", response=list[PurchaseOrderListOut])
def list_purchase_orders(
    request,
    status: Optional[str] = None,
    supplier_id: Optional[int] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_purchase_orders(
        shop=shop, status=status, supplier_id=supplier_id, search=search
    )


@router.post("/orders", response={201: PurchaseOrderOut})
def create_purchase_order(request, payload: PurchaseOrderIn):
    shop = request.user.shop
    order = services.create_purchase_order(
        shop=shop, data=payload, created_by=request.user
    )
    return 201, order


@router.get("/orders/{order_id}", response=PurchaseOrderOut)
def get_purchase_order(request, order_id: int):
    shop = request.user.shop
    return selectors.get_purchase_order_by_id(shop=shop, order_id=order_id)


@router.put("/orders/{order_id}", response=PurchaseOrderOut)
def update_purchase_order(request, order_id: int, payload: PurchaseOrderUpdateIn):
    shop = request.user.shop
    return services.update_purchase_order(
        shop=shop, order_id=order_id, data=payload
    )


@router.post("/orders/{order_id}/send", response=PurchaseOrderOut)
def send_purchase_order(request, order_id: int):
    shop = request.user.shop
    return services.send_purchase_order(shop=shop, order_id=order_id)


@router.delete("/orders/{order_id}", response={204: None})
def delete_purchase_order(request, order_id: int):
    shop = request.user.shop
    services.delete_purchase_order(shop=shop, order_id=order_id)
    return 204, None


# ===========================================================================
# Classic Workflow — Goods Receipts (Bons de Réception)
# ===========================================================================
@router.get("/receipts", response=list[GoodsReceiptListOut])
def list_goods_receipts(
    request,
    purchase_order_id: Optional[int] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    invoiced: Optional[bool] = None,
):
    shop = request.user.shop
    return selectors.get_goods_receipts(
        shop=shop, purchase_order_id=purchase_order_id, status=status, search=search, invoiced=invoiced
    )


@router.post("/receipts", response={201: GoodsReceiptOut})
def create_goods_receipt(request, payload: GoodsReceiptIn):
    shop = request.user.shop
    receipt = services.create_goods_receipt(
        shop=shop, data=payload, created_by=request.user
    )
    return 201, receipt


@router.get("/receipts/{receipt_id}", response=GoodsReceiptOut)
def get_goods_receipt(request, receipt_id: int):
    shop = request.user.shop
    return selectors.get_goods_receipt_by_id(shop=shop, receipt_id=receipt_id)


@router.post("/receipts/{receipt_id}/validate", response=GoodsReceiptOut)
def validate_goods_receipt(request, receipt_id: int):
    shop = request.user.shop
    return services.validate_goods_receipt(shop=shop, receipt_id=receipt_id)


@router.delete("/receipts/{receipt_id}", response={204: None})
def delete_goods_receipt(request, receipt_id: int):
    shop = request.user.shop
    services.delete_goods_receipt(shop=shop, receipt_id=receipt_id)
    return 204, None


# ===========================================================================
# Classic Workflow — Purchase Invoices (Factures Fournisseur)
# ===========================================================================
@router.get("/invoices", response=list[PurchaseInvoiceListOut])
def list_purchase_invoices(
    request,
    status: Optional[str] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_purchase_invoices(
        shop=shop, status=status, search=search
    )


@router.post("/invoices", response={201: PurchaseInvoiceOut})
def create_purchase_invoice(request, payload: PurchaseInvoiceIn):
    shop = request.user.shop
    invoice = services.create_purchase_invoice(
        shop=shop, data=payload, created_by=request.user
    )
    return 201, invoice


@router.get("/invoices/{invoice_id}", response=PurchaseInvoiceOut)
def get_purchase_invoice(request, invoice_id: int):
    shop = request.user.shop
    return selectors.get_purchase_invoice_by_id(shop=shop, invoice_id=invoice_id)


@router.post("/invoices/{invoice_id}/confirm", response=PurchaseInvoiceOut)
def confirm_purchase_invoice(request, invoice_id: int):
    shop = request.user.shop
    return services.confirm_purchase_invoice(shop=shop, invoice_id=invoice_id)


@router.post("/invoices/{invoice_id}/pay", response=PurchaseInvoiceOut)
def pay_purchase_invoice(request, invoice_id: int, payload: InvoicePayIn):
    shop = request.user.shop
    return services.pay_purchase_invoice(
        shop=shop, invoice_id=invoice_id, data=payload,
    )


@router.delete("/invoices/{invoice_id}", response={204: None})
def delete_purchase_invoice(request, invoice_id: int):
    shop = request.user.shop
    services.delete_purchase_invoice(shop=shop, invoice_id=invoice_id)
    return 204, None


# ===========================================================================
# Supplier Balance / Ledger Endpoints
# ===========================================================================
@router.get("/suppliers/{supplier_id}/balance", response=SupplierBalanceOut)
def get_supplier_balance(request, supplier_id: int):
    shop = request.user.shop
    return selectors.get_supplier_balance(shop=shop, supplier_id=supplier_id)


@router.get(
    "/suppliers/{supplier_id}/ledger", response=list[SupplierLedgerEntryOut]
)
def get_supplier_ledger(request, supplier_id: int):
    shop = request.user.shop
    return selectors.get_supplier_ledger(shop=shop, supplier_id=supplier_id)


# ===========================================================================
# Avoir Fournisseur (Credit Note) Endpoints
# ===========================================================================
@router.post("/invoices/{invoice_id}/credit-notes", response={201: CreditNoteOut})
def create_credit_note(request, invoice_id: int, payload: CreditNoteIn):
    shop = request.user.shop
    cn = services.create_supplier_credit_note(
        shop=shop, invoice_id=invoice_id, data=payload, created_by=request.user
    )
    return 201, cn


@router.get("/invoices/{invoice_id}/credit-notes", response=list[CreditNoteListOut])
def list_invoice_credit_notes(request, invoice_id: int):
    shop = request.user.shop
    return selectors.get_credit_notes_for_invoice(shop=shop, invoice_id=invoice_id)


@router.get("/credit-notes/{cn_id}", response=CreditNoteOut)
def get_credit_note(request, cn_id: int):
    shop = request.user.shop
    return selectors.get_credit_note_by_id(shop=shop, credit_note_id=cn_id)


@router.post("/credit-notes/{cn_id}/validate", response=CreditNoteOut)
def validate_credit_note(request, cn_id: int):
    shop = request.user.shop
    return services.validate_supplier_credit_note(shop=shop, credit_note_id=cn_id)


@router.delete("/credit-notes/{cn_id}", response={204: None})
def delete_credit_note(request, cn_id: int):
    shop = request.user.shop
    services.delete_supplier_credit_note(shop=shop, credit_note_id=cn_id)
    return 204, None
