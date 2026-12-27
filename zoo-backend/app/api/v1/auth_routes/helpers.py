import logging

from fastapi import APIRouter
from sqlalchemy.orm import Session

from app.core import sms_service
from app.core.rsa_manager import RSAManager
from app.core.security import create_access_token, create_refresh_token
from app.crud import token as crud_token
from app.crud import user as crud_user
from app.models.user import User

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/public-key")
def get_public_key():
    """
    Retorna la llave pública RSA del día para cifrar datos sensibles en el cliente.
    """
    _, public_key_pem = RSAManager.get_keys()
    return {"public_key": public_key_pem}


def _get_role_claim(user: User) -> str | None:
    if user.role:
        return user.role.name
    return None


def _issue_tokens_for_user(user: User, db: Session):
    role_claim = _get_role_claim(user)
    extra_claims = {"role": role_claim} if role_claim else None
    access_token = create_access_token(subject=user.id, extra_claims=extra_claims)

    rt = create_refresh_token(subject=user.id)
    crud_token.create_refresh_token_record(
        db,
        user_id=user.id,
        jti=rt["jti"],
        expires_at=rt["expires_at"],
        device_info=rt.get("device_info"),
    )

    return access_token, rt["token"]


async def _send_password_reset_otp(db: Session, user: User) -> None:
    if not user.phone_number:
        return
    try:
        code = crud_user.create_sms_otp(db, user, "reset_password")
        await sms_service.send_otp(user.phone_number, code, "reset_password")
    except Exception:
        logger.exception("Error enviando SMS OTP para cambio de contraseña")


async def check_recaptcha(token: str, client_ip: str | None) -> bool:
    """Invoke recaptcha checks through app.api.v1.auth so test monkeypatches apply."""
    from app.api.v1 import auth as auth_module

    result = await auth_module.verify_recaptcha(token, client_ip)
    return bool(auth_module.is_valid_recaptcha(result))
