import logging
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette import status

from app.core.password_policy import validate_password_strength_func
from app.core.security import get_password_hash
from app.crud.user_password import (
    _enforce_password_history_limit,
    _get_password_history_limit,
    _get_password_validity_days,
    _save_password_to_history,
    get_password_history,
    is_password_expired,
    is_password_in_history,
    update_password,
)
from app.crud.user_queries import (
    _get_visitante_role_id,
    get_user,
    get_user_by_email,
    get_user_by_identifier,
    get_user_by_phone,
    get_user_by_username,
    get_users_query,
    normalize_user_id,
)
from app.crud.user_verification import (
    create_sms_otp,
    mark_phone_verified,
    request_phone_update,
    resend_verification_code,
    verify_sms_otp,
    verify_user_email,
)
from app.models.user import User
from app.schemas.user import (
    AdminUserCreate,
    AdminUserUpdate,
    UserCreate,
    UserUpdateProfile,
)

logger = logging.getLogger(__name__)


def create_public_user(db: Session, user_in: UserCreate) -> User:
    hashed_password = get_password_hash(user_in.password)
    role_id = _get_visitante_role_id(db)
    user_id = normalize_user_id(user_in.username)

    user = User(
        id=user_id,
        email=user_in.email,
        username=user_id,
        phone_number=user_in.phone_number,
        hashed_password=hashed_password,
        is_active=False,
        email_verified=False,
        phone_verified=False,
        role_id=role_id,
        must_change_password=False,
        password_changed_at=datetime.now(timezone.utc),
    )

    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("Error de integridad creando usuario")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email o nombre de usuario ya existen",
        )
    db.refresh(user)
    return user


def create_user_by_admin(db: Session, user_in: AdminUserCreate) -> User:
    hashed_password = get_password_hash(user_in.password)
    user_id = normalize_user_id(user_in.username)

    user = User(
        id=user_id,
        email=user_in.email,
        username=user_id,
        phone_number=user_in.phone_number,
        hashed_password=hashed_password,
        is_active=user_in.is_active,
        email_verified=True,
        phone_verified=True,
        role_id=user_in.role_id,
        must_change_password=True,
        password_changed_at=datetime.now(timezone.utc),
    )

    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("Error de integridad creando usuario por admin")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email o nombre de usuario ya existen",
        )
    db.refresh(user)
    return user


def update_user_by_admin(
    db: Session, db_user_to_update: User, user_in: AdminUserUpdate
) -> User:
    update_data = user_in.model_dump(exclude_unset=True)
    if "username" in update_data and update_data["username"]:
        update_data["username"] = normalize_user_id(update_data["username"])
    for field, value in update_data.items():
        setattr(db_user_to_update, field, value)

    db.add(db_user_to_update)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("Conflicto de integridad actualizando usuario por admin")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Conflicto de datos"
        )
    db.refresh(db_user_to_update)
    return db_user_to_update


def delete_user_by_admin(db: Session, user_id_to_delete: str) -> Optional[User]:
    db_user = db.query(User).filter(User.id == user_id_to_delete).first()
    if not db_user:
        return None

    db.delete(db_user)
    db.commit()
    return db_user


def update_own_profile(
    db: Session, db_user_to_update: User, user_in: UserUpdateProfile
) -> User:
    update_data = user_in.model_dump(exclude_unset=True)

    password_raw = update_data.pop("password", None)
    if password_raw is not None:
        validate_password_strength_func(password_raw)
        if is_password_in_history(db, db_user_to_update, password_raw):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No puedes reutilizar una contraseña que ya has usado anteriormente",
            )
        _save_password_to_history(
            db, db_user_to_update, db_user_to_update.hashed_password
        )
        _enforce_password_history_limit(db, db_user_to_update)
        db_user_to_update.hashed_password = get_password_hash(password_raw)
        db_user_to_update.password_changed_at = datetime.now(timezone.utc)

    for field, value in update_data.items():
        setattr(db_user_to_update, field, value)

    db.add(db_user_to_update)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("Conflicto de integridad actualizando perfil propio")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="Conflicto de datos"
        )
    db.refresh(db_user_to_update)
    return db_user_to_update


__all__ = [
    "_get_visitante_role_id",
    "normalize_user_id",
    "get_user",
    "get_user_by_email",
    "get_user_by_phone",
    "get_user_by_identifier",
    "get_user_by_username",
    "get_users_query",
    "create_public_user",
    "create_user_by_admin",
    "update_user_by_admin",
    "delete_user_by_admin",
    "update_own_profile",
    "update_password",
    "verify_user_email",
    "request_phone_update",
    "create_sms_otp",
    "verify_sms_otp",
    "mark_phone_verified",
    "resend_verification_code",
    "_save_password_to_history",
    "_enforce_password_history_limit",
    "_get_password_history_limit",
    "_get_password_validity_days",
    "is_password_expired",
    "is_password_in_history",
    "get_password_history",
]
