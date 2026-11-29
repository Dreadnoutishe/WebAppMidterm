from datetime import datetime, timedelta, timezone
from secrets import token_urlsafe
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash

from .config import JWT_SECRET, JWT_TTL_MINUTES
from .database import SessionLocal
from .models import Operator
from .schemas import AuthSession, OperatorRead


ISSUER = "mars-mission-control"
AUDIENCE = "mars-operators"
ALGORITHM = "HS256"
passwords = PasswordHash.recommended()
dummy_hash = passwords.hash(token_urlsafe(32))
bearer = HTTPBearer(auto_error=False, bearerFormat="JWT")
Credentials = Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]


def unauthorized(detail: str = "Sign in with a valid operator session.") -> HTTPException:
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def new_session(operator: Operator) -> AuthSession:
    now = datetime.now(timezone.utc)
    lifetime = timedelta(minutes=JWT_TTL_MINUTES)
    token = jwt.encode(
        {
            "sub": str(operator.id), "ver": operator.token_version,
            "iss": ISSUER, "aud": AUDIENCE, "iat": now, "exp": now + lifetime,
        },
        JWT_SECRET,
        algorithm=ALGORITHM,
    )
    return AuthSession(
        access_token=token, expires_in=int(lifetime.total_seconds()),
        user=OperatorRead.model_validate(operator),
    )


def current_operator(credentials: Credentials) -> Operator:
    if credentials is None:
        raise unauthorized()
    try:
        claims = jwt.decode(
            credentials.credentials, JWT_SECRET, algorithms=[ALGORITHM],
            issuer=ISSUER, audience=AUDIENCE,
            options={"require": ["sub", "ver", "iss", "aud", "iat", "exp"]},
        )
        operator_id = int(claims["sub"])
    except jwt.ExpiredSignatureError:
        raise unauthorized("Your session expired. Sign in again.") from None
    except (jwt.InvalidTokenError, ValueError, TypeError):
        raise unauthorized() from None

    # Keep the authorization read separate from the domain write transaction.
    with SessionLocal() as db:
        operator = db.get(Operator, operator_id)
        if (
            operator is None or operator.password_hash is None
            or type(claims["ver"]) is not int or claims["ver"] != operator.token_version
        ):
            raise unauthorized()
        return operator


CurrentOperator = Annotated[Operator, Depends(current_operator)]
