from ninja import Router

from src.modules.dashboard import selectors
from src.modules.dashboard.schemas import DashboardOut

router = Router(tags=["Dashboard"])


@router.get("/", response=DashboardOut)
def get_dashboard(request):
    """
    Returns aggregated KPIs, chart data, payment breakdown
    and recent sales for the authenticated shop.
    """
    shop = request.user.shop
    return selectors.get_dashboard(shop=shop)
