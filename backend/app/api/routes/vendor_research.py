from fastapi import APIRouter

from app.agents.vendor_research import run_vendor_research
from app.schemas.vendor_research import VendorResearchRequest, VendorResearchResponse

router = APIRouter(prefix="/api/agents/vendor-research", tags=["vendor-research-agent"])


@router.post(
    "/evaluate",
    response_model=VendorResearchResponse,
)
def evaluate_vendor_quotes(request: VendorResearchRequest) -> VendorResearchResponse:
    """Compare submitted quotes and supplied delivery-history data."""
    return run_vendor_research(request)
