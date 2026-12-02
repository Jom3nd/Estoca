from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.security import authorize
from app.core.database import get_db
from app.schemas.reports import ReportSummary
from app.services.report_service import summary

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/summary", response_model=ReportSummary)
def report_summary(
    current_user: dict = Depends(authorize(["gerente", "vendedor"])),
    db: Session = Depends(get_db),
):
    return summary(db, current_user["id"])