from fastapi import APIRouter, Depends

from app.agents.vendor_research import run_vendor_research
from app.api.auth import require_rag_access
from app.schemas.vendor_research import VendorResearchRequest, VendorResearchResponse

router = APIRouter(prefix="/api/agents/vendor-research", tags=["vendor-research-agent"])


@router.post(
    "/evaluate",
    response_model=VendorResearchResponse,
    dependencies=[Depends(require_rag_access)],
)
def evaluate_vendor_quotes(request: VendorResearchRequest) -> VendorResearchResponse:
    """Compare submitted quotes and supplied delivery-history data."""
    return run_vendor_research(request)
