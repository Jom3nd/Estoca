from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.security import authorize
from app.core.database import get_db
from app.core.exceptions import DomainError
from app.models.customer import Customer
from app.models.notice import Notice
from app.schemas.notice import NoticeOut
from app.services.notice_service import list_notices

router = APIRouter(prefix="/notices", tags=["notices"])
business_user = authorize(["gerente", "vendedor", "cliente"])


@router.get("", response_model=list[NoticeOut])
def notices(
    current_user: dict = Depends(business_user),
    db: Session = Depends(get_db),
):
    return list_notices(db, current_user)


@router.post("/{notice_id}/read", response_model=NoticeOut)
def mark_read(
    notice_id: int,
    current_user: dict = Depends(business_user),
    db: Session = Depends(get_db),
):
    query = db.query(Notice).filter(Notice.id == notice_id)
    if current_user["role"] == "cliente":
        query = query.join(Customer, Notice.customer_id == Customer.id).filter(
            Customer.account_user_id == current_user["id"]
        )
    else:
        query = query.filter(
            Notice.owner_id == current_user["id"],
            Notice.roles.contains([current_user["role"]]),
        )
    notice = query.first()
    if notice is None:
        raise DomainError(404, "Aviso não encontrado.")
    notice.read = True
    db.commit()
    db.refresh(notice)
    return notice