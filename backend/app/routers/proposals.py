from fastapi import APIRouter, Depends, status
from pydantic import BaseModel, ConfigDict
from sqlalchemy.orm import Session

from app.auth.security import authorize, get_current_user
from app.core.database import get_db
from app.schemas.order import OrderOut
from app.schemas.proposal import ProposalCreate, ProposalOut, ProposalUpdate
from app.services.proposal_service import (
    convert_proposal,
    create_proposal,
    decide_proposal,
    list_proposals,
    send_proposal,
    update_proposal,
)

router = APIRouter(prefix="/proposals", tags=["proposals"])
staff = authorize(["gerente", "vendedor"])
customer = authorize(["cliente"])


class ProposalDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    approve: bool


@router.get("", response_model=list[ProposalOut])
def proposals(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_proposals(db, current_user)


@router.post("", response_model=ProposalOut, status_code=status.HTTP_201_CREATED)
def add_proposal(
    data: ProposalCreate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return create_proposal(db, current_user["id"], data)


@router.patch("/{proposal_id}", response_model=ProposalOut)
def edit_proposal(
    proposal_id: int,
    data: ProposalUpdate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return update_proposal(db, current_user["id"], proposal_id, data)


@router.post("/{proposal_id}/send", response_model=ProposalOut)
def send(
    proposal_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return send_proposal(db, current_user["id"], proposal_id)


@router.post("/{proposal_id}/decision", response_model=ProposalOut)
def decide(
    proposal_id: int,
    decision: ProposalDecision,
    current_user: dict = Depends(customer),
    db: Session = Depends(get_db),
):
    return decide_proposal(db, proposal_id, current_user["id"], decision.approve)


@router.post("/{proposal_id}/convert", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def convert(
    proposal_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return convert_proposal(db, current_user["id"], proposal_id)