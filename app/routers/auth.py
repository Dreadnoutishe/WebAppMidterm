from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import DB
from ..models import Operator
from ..schemas import AuthSession, Login, OperatorRead, PasswordChange, PasswordCheck, Signup, UsernameChange
from ..security import CurrentOperator, dummy_hash, new_session, passwords, unauthorized


router = APIRouter(prefix="/auth", tags=["Operator accounts"])


def lock_account(db: Session, current: Operator) -> Operator:
    operator = db.get(Operator, current.id, with_for_update=True)
    if operator is None or operator.token_version != current.token_version:
        raise unauthorized()
    return operator


def check_password(operator: Operator, password: str) -> None:
    if not passwords.verify(password, operator.password_hash):
        raise HTTPException(400, "Current password is incorrect.")


@router.post("/signup", response_model=AuthSession, status_code=201)
def signup(payload: Signup, db: DB):
    operator = Operator(
        username=payload.username,
        password_hash=passwords.hash(payload.password.get_secret_value()),
    )
    try:
        with db.begin():
            db.add(operator)
            db.flush()
    except IntegrityError:
        raise HTTPException(409, "That username is already in use.") from None
    return new_session(operator)


@router.post("/login", response_model=AuthSession)
def login(payload: Login, db: DB):
    operator = db.scalar(select(Operator).where(Operator.username == payload.username))
    stored_hash = operator.password_hash if operator else None
    verified = passwords.verify(payload.password.get_secret_value(), stored_hash or dummy_hash)
    if not stored_hash or not verified:
        raise unauthorized("Username or password is incorrect.")
    return new_session(operator)


@router.get("/me", response_model=OperatorRead)
def profile(operator: CurrentOperator):
    return operator


@router.patch("/me", response_model=OperatorRead)
def update_username(payload: UsernameChange, current: CurrentOperator, db: DB):
    try:
        with db.begin():
            operator = lock_account(db, current)
            operator.username = payload.username
    except IntegrityError:
        raise HTTPException(409, "That username is already in use.") from None
    return operator


@router.patch("/me/password", response_model=AuthSession)
def change_password(payload: PasswordChange, current: CurrentOperator, db: DB):
    old_password = payload.current_password.get_secret_value()
    new_password = payload.new_password.get_secret_value()
    with db.begin():
        operator = lock_account(db, current)
        check_password(operator, old_password)
        if new_password == old_password:
            raise HTTPException(400, "Choose a different new password.")
        operator.password_hash = passwords.hash(new_password)
        operator.token_version += 1
    return new_session(operator)


@router.delete("/me", status_code=204)
def delete_account(payload: PasswordCheck, current: CurrentOperator, db: DB):
    with db.begin():
        operator = lock_account(db, current)
        check_password(operator, payload.current_password.get_secret_value())
        db.delete(operator)
    return Response(status_code=204)
