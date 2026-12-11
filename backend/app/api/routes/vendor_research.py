from fastapi import APIRouter, Depends

from app.api.auth import require_model_quota
from app.agents.vendor_research import run_vendor_research
from app.core.config import get_settings
from app.core.tracing import langsmith_trace_context
from app.schemas.vendor_research import VendorResearchRequest, VendorResearchResponse

router = APIRouter(prefix="/api/agents/vendor-research", tags=["vendor-research-agent"])


@router.post(
    "/evaluate",
    dependencies=[Depends(require_model_quota)],
    response_model=VendorResearchResponse,
)
def evaluate_vendor_quotes(request: VendorResearchRequest) -> VendorResearchResponse:
    """Compare submitted quotes and supplied delivery-history data."""
    with langsmith_trace_context(get_settings(), "agent", "vendor-research"):
        return run_vendor_research(request)
