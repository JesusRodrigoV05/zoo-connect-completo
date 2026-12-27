import logging
import secrets
import string
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.crud.user_queries import get_user_by_email, get_user_by_phone
from app.models.user import User

logger = logging.getLogger(__name__)


def verify_user_email(db: Session, email: str, code: str) -> bool:
    """Verifica el código y activa al usuario."""
    user = get_user_by_email(db, email=email)
    if not user:
        return False

    if user.verification_code == code:
        user.email_verified = True
        user.is_active = True
        user.verification_code = None
        db.add(user)
        db.commit()
        return True

    return False


def request_phone_update(db: Session, user: User, new_phone: str) -> str:
    """Actualiza temporalmente el número de teléfono y genera un código de verificación."""
    user.phone_number = new_phone
    user.phone_verified = False

    code = create_sms_otp(db, user, "verify_phone")
    db.commit()
    db.refresh(user)
    return code


def create_sms_otp(db: Session, user: User, purpose: str) -> str:
    code = f"{secrets.randbelow(1_000_000):06d}"
    user.sms_otp_code = code
    user.sms_otp_purpose = purpose
    user.sms_otp_expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.SMS_OTP_EXPIRE_MINUTES
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return code


def verify_sms_otp(db: Session, user: User, code: str, purpose: str) -> bool:
    now = datetime.now(timezone.utc)
    expires_at = user.sms_otp_expires_at
    if expires_at and expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)

    is_valid = (
        user.sms_otp_code == code
        and user.sms_otp_purpose == purpose
        and expires_at is not None
        and expires_at >= now
    )
    if not is_valid:
        return False

    user.sms_otp_code = None
    user.sms_otp_purpose = None
    user.sms_otp_expires_at = None
    db.add(user)
    db.commit()
    db.refresh(user)
    return True


def mark_phone_verified(db: Session, phone_number: str) -> bool:
    user = get_user_by_phone(db, phone_number=phone_number)
    if not user:
        return False

    user.phone_verified = True
    user.email_verified = True
    user.is_active = True
    db.add(user)
    db.commit()
    db.refresh(user)
    return True


def resend_verification_code(db: Session, email: str) -> Optional[User]:
    """Genera un nuevo código de verificación para un usuario no verificado."""
    user = get_user_by_email(db, email=email)
    if not user:
        logger.warning("Intento de reenvío para email no encontrado: %s", email)
        return None

    if user.email_verified:
        logger.info("Intento de reenvío para email ya verificado: %s", email)
        return None

    new_code = "".join(secrets.choice(string.digits) for _ in range(6))
    user.verification_code = new_code
    db.add(user)
    db.commit()
    db.refresh(user)

    logger.info("NUEVO CODIGO GENERADO para %s: %s", email, new_code)
    return user
