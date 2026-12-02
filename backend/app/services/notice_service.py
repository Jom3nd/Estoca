from sqlalchemy.orm import Session

from app.models.notice import Notice


def add_notice(
    db: Session,
    owner_id: int,
    text: str,
    tone: str,
    roles: list[str],
    customer_id: int | None = None,
    event_key: str | None = None,
) -> Notice:
    notice = Notice(
        owner_id=owner_id,
        customer_id=customer_id,
        event_key=event_key,
        text=text,
        tone=tone,
        roles=roles,
    )
    db.add(notice)
    return notice


def list_notices(db: Session, current_user: dict) -> list[Notice]:
    query = db.query(Notice)
    if current_user["role"] == "cliente":
        from app.models.customer import Customer

        query = query.join(Customer, Notice.customer_id == Customer.id).filter(
            Customer.account_user_id == current_user["id"]
        )
    else:
        query = query.filter(
            Notice.owner_id == current_user["id"],
            Notice.roles.contains([current_user["role"]]),
        )
    return query.order_by(Notice.created_at.desc(), Notice.id.desc()).all()