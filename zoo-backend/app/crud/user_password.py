from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import get_password_hash, verify_password
from app.models.password_history import PasswordHistory
from app.models.user import User


def _save_password_to_history(db: Session, user: User, password_hash: str) -> None:
    """Guarda el hash de la contraseña actual en el histórico."""
    history_entry = PasswordHistory(user_id=user.id, password_hash=password_hash)
    db.add(history_entry)
    db.commit()


def _get_password_history_limit(role_name: str) -> int:
    role_limits = {
        "administrador": settings.PASSWORD_HISTORY_ADMIN_MAX,
        "osi": settings.PASSWORD_HISTORY_ESPECIALISTA_MAX,
        "veterinario": settings.PASSWORD_HISTORY_ESPECIALISTA_MAX,
        "cuidador": settings.PASSWORD_HISTORY_ESPECIALISTA_MAX,
        "visitante": settings.PASSWORD_HISTORY_PACIENTE_MAX,
    }
    return role_limits.get(role_name, settings.PASSWORD_HISTORY_USUARIO_BASICO_MAX)


def _get_password_validity_days(role_name: str) -> int:
    role_validity = {
        "administrador": settings.PASSWORD_VALIDITY_ADMIN_DAYS,
        "osi": settings.PASSWORD_VALIDITY_ESPECIALISTA_DAYS,
        "veterinario": settings.PASSWORD_VALIDITY_ESPECIALISTA_DAYS,
        "cuidador": settings.PASSWORD_VALIDITY_ESPECIALISTA_DAYS,
        "visitante": settings.PASSWORD_VALIDITY_PACIENTE_DAYS,
    }
    return role_validity.get(role_name, settings.PASSWORD_VALIDITY_USUARIO_BASICO_DAYS)


def _enforce_password_history_limit(db: Session, user: User) -> None:
    """Elimina entradas antiguas del histórico si se excede el límite del rol."""
    if not user.role:
        return

    limit = _get_password_history_limit(user.role.name)
    if limit <= 0:
        return

    history_records = (
        db.query(PasswordHistory)
        .filter(PasswordHistory.user_id == user.id)
        .order_by(PasswordHistory.created_at.desc())
        .all()
    )

    if len(history_records) > limit:
        for record in history_records[limit:]:
            db.delete(record)
        db.commit()


def update_password(db: Session, db_user: User, new_password: str) -> User:
    _save_password_to_history(db, db_user, db_user.hashed_password)
    _enforce_password_history_limit(db, db_user)

    db_user.hashed_password = get_password_hash(new_password)
    db_user.password_changed_at = datetime.now(timezone.utc)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def is_password_expired(user: User) -> bool:
    if user.password_changed_at is None:
        return False
    validity_days = _get_password_validity_days(
        user.role.name if user.role else "visitante"
    )
    expiry = user.password_changed_at + timedelta(days=validity_days)
    return expiry < datetime.now(timezone.utc)


def is_password_in_history(db: Session, user: User, new_password: str) -> bool:
    """Verifica si la nueva contraseña es la actual o ya estuvo en el histórico del rol."""
    if verify_password(new_password, user.hashed_password):
        return True

    role_name = user.role.name if user.role else "visitante"
    limit = _get_password_history_limit(role_name)

    history_records = (
        db.query(PasswordHistory)
        .filter(PasswordHistory.user_id == user.id)
        .order_by(PasswordHistory.created_at.desc())
        .limit(limit)
        .all()
    )

    for record in history_records:
        if verify_password(new_password, record.password_hash):
            return True
    return False


def get_password_history(db: Session, user_id: str, limit: int = 10) -> list:
    """Obtiene el histórico de contraseñas de un usuario."""
    return (
        db.query(PasswordHistory)
        .filter(PasswordHistory.user_id == user_id)
        .order_by(PasswordHistory.created_at.desc())
        .limit(limit)
        .all()
    )
