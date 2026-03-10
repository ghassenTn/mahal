from typing import Optional

from ninja import Router

from src.modules.sales import selectors, services
from src.modules.sales.schemas import (
    CompleteSaleIn,
    CreateAvoirIn,
    CustomerIn,
    CustomerOut,
    ExchangeItemIn,
    PaymentIn,
    PaymentOut,
    RefundCashIn,
    SaleIn,
    SaleItemIn,
    SaleListOut,
    SaleOut,
    StoreCreditVoucherOut,
    VoucherPaymentIn,
)

router = Router(tags=["Sales"])


# ===========================================================================
# Customer Endpoints
# ===========================================================================
@router.get("/customers", response=list[CustomerOut])
def list_customers(request, search: Optional[str] = None):
    shop = request.user.shop
    return selectors.get_customers(shop=shop, search=search)


@router.post("/customers", response={201: CustomerOut})
def create_customer(request, payload: CustomerIn):
    shop = request.user.shop
    customer = services.create_customer(shop=shop, data=payload)
    return 201, customer


@router.get("/customers/{customer_id}", response=CustomerOut)
def get_customer(request, customer_id: int):
    shop = request.user.shop
    return selectors.get_customer_by_id(shop=shop, customer_id=customer_id)


@router.put("/customers/{customer_id}", response=CustomerOut)
def update_customer(request, customer_id: int, payload: CustomerIn):
    shop = request.user.shop
    return services.update_customer(
        shop=shop, customer_id=customer_id, data=payload
    )


@router.delete("/customers/{customer_id}", response={204: None})
def delete_customer(request, customer_id: int):
    shop = request.user.shop
    services.delete_customer(shop=shop, customer_id=customer_id)
    return 204, None


# ===========================================================================
# Sale Endpoints
# ===========================================================================
@router.get("/sales", response=list[SaleListOut])
def list_sales(
    request,
    status: Optional[str] = None,
    customer_id: Optional[int] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_sales(
        shop=shop, status=status, customer_id=customer_id, search=search
    )


@router.post("/sales", response={201: SaleOut})
def create_sale(request, payload: SaleIn):
    shop = request.user.shop
    sale = services.create_sale(
        shop=shop, data=payload, created_by=request.user
    )
    return 201, sale


@router.get("/sales/{sale_id}", response=SaleOut)
def get_sale(request, sale_id: int):
    shop = request.user.shop
    return selectors.get_sale_by_id(shop=shop, sale_id=sale_id)


@router.get("/sales/lookup/{invoice_number}", response=SaleOut)
def lookup_sale(request, invoice_number: str):
    shop = request.user.shop
    return selectors.get_sale_by_invoice(
        shop=shop, invoice_number=invoice_number
    )


# ===========================================================================
# Sale Item Endpoints
# ===========================================================================
@router.post("/sales/{sale_id}/items", response=SaleOut)
def add_item(request, sale_id: int, payload: SaleItemIn):
    shop = request.user.shop
    return services.add_item_to_sale(shop=shop, sale_id=sale_id, data=payload)


@router.delete("/sales/{sale_id}/items/{item_id}", response=SaleOut)
def remove_item(request, sale_id: int, item_id: int):
    shop = request.user.shop
    return services.remove_item_from_sale(
        shop=shop, sale_id=sale_id, item_id=item_id
    )


# ===========================================================================
# Sale Lifecycle Endpoints
# ===========================================================================
@router.post("/sales/{sale_id}/complete", response=SaleOut)
def complete_sale(request, sale_id: int, payload: CompleteSaleIn):
    shop = request.user.shop
    return services.complete_sale(shop=shop, sale_id=sale_id, data=payload)


@router.post("/sales/{sale_id}/return", response=SaleOut)
def return_sale(request, sale_id: int):
    shop = request.user.shop
    return services.return_sale(shop=shop, sale_id=sale_id)


@router.post("/sales/{sale_id}/exchange", response=SaleOut)
def exchange_item(request, sale_id: int, payload: ExchangeItemIn):
    """Scenario 1: Exchange a serialized item (IMEI swap, no money moves)."""
    shop = request.user.shop
    return services.exchange_sale_item(shop=shop, sale_id=sale_id, data=payload)


@router.post("/sales/{sale_id}/avoir", response={201: StoreCreditVoucherOut})
def create_avoir(request, sale_id: int, payload: CreateAvoirIn):
    """Scenario 2: Return items and generate a store-credit voucher (Bon d'Avoir)."""
    shop = request.user.shop
    voucher = services.create_avoir(shop=shop, sale_id=sale_id, data=payload)
    return 201, voucher


@router.post("/sales/{sale_id}/refund", response=SaleOut)
def refund_cash(request, sale_id: int, payload: RefundCashIn):
    """Scenario 3: Return items and refund cash from register."""
    shop = request.user.shop
    return services.refund_cash(shop=shop, sale_id=sale_id, data=payload)


# ===========================================================================
# Payment Endpoints
# ===========================================================================
@router.post("/sales/{sale_id}/payments", response={201: PaymentOut})
def add_payment(request, sale_id: int, payload: PaymentIn):
    shop = request.user.shop
    payment = services.add_payment(shop=shop, sale_id=sale_id, data=payload)
    return 201, payment


@router.get("/sales/{sale_id}/payments", response=list[PaymentOut])
def list_payments(request, sale_id: int):
    shop = request.user.shop
    return selectors.get_payments(shop=shop, sale_id=sale_id)


# ===========================================================================
# Voucher Endpoints
# ===========================================================================
@router.get("/vouchers", response=list[StoreCreditVoucherOut])
def list_vouchers(
    request,
    is_used: Optional[bool] = None,
    search: Optional[str] = None,
):
    shop = request.user.shop
    return selectors.get_vouchers(shop=shop, is_used=is_used, search=search)


@router.get("/vouchers/{code}", response=StoreCreditVoucherOut)
def get_voucher(request, code: str):
    shop = request.user.shop
    return selectors.get_voucher_by_code(shop=shop, code=code)


@router.post("/sales/{sale_id}/redeem-voucher", response=StoreCreditVoucherOut)
def redeem_voucher(request, sale_id: int, payload: VoucherPaymentIn):
    """Apply a store-credit voucher as payment on a draft sale."""
    shop = request.user.shop
    return services.redeem_voucher(shop=shop, sale_id=sale_id, data=payload)
