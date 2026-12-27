import re
import unicodedata
from typing import Optional

from sqlalchemy.orm import Query, Session, joinedload

from app.core.enums import UserRole
from app.models.role import Role
from app.models.user import User


def _get_visitante_role_id(db: Session) -> int:
    role = db.query(Role).filter(Role.name == UserRole.VISITANTE.value).first()
    if not role:
        raise RuntimeError(
            f"Rol por defecto '{UserRole.VISITANTE.value}' no encontrado en la base de datos"
        )
    return role.id


def normalize_user_id(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value.strip().lower())
    ascii_value = normalized.encode("ascii", "ignore").decode("ascii")
    ascii_value = re.sub(r"[^a-z0-9]+", ".", ascii_value).strip(".")
    ascii_value = re.sub(r"\.+", ".", ascii_value)
    parts = ascii_value.split(".")
    if len(parts) == 3:
        role_aliases = {
            "administrador": "admin",
            "administrator": "admin",
            "admin": "admin",
            "cuidador": "cuidador",
            "caregiver": "cuidador",
            "veterinario": "vet",
            "veterinaria": "vet",
            "veterinary": "vet",
            "vet": "vet",
            "visitante": "visitante",
            "visitor": "visitante",
            "osi": "osi",
        }
        parts[1] = role_aliases.get(parts[1], parts[1])
        ascii_value = ".".join(parts)
    return ascii_value


def get_user(db: Session, user_id: str) -> Optional[User]:
    """Obtiene un usuario por su ID."""
    return (
        db.query(User).options(joinedload(User.role)).filter(User.id == user_id).first()
    )


def get_user_by_email(db: Session, email: str) -> User | None:
    """Busca un usuario por su email, aplicando la misma normalizacion."""
    normalized_email = email.strip().lower()
    return (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.email == normalized_email)
        .first()
    )


def get_user_by_phone(db: Session, phone_number: str) -> User | None:
    return (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.phone_number == phone_number.strip())
        .first()
    )


def get_user_by_identifier(db: Session, identifier: str) -> User | None:
    normalized_identifier = identifier.strip().lower()
    query = db.query(User).options(joinedload(User.role))
    if normalized_identifier.startswith("+"):
        return query.filter(User.phone_number == normalized_identifier).first()
    return query.filter(
        (User.id == normalized_identifier)
        | (User.username == normalized_identifier)
        | (User.phone_number == normalized_identifier)
        | (User.email == normalized_identifier)
    ).first()


def get_user_by_username(db: Session, username: str) -> User | None:
    """Busca un usuario por su nombre de usuario."""
    return (
        db.query(User)
        .options(joinedload(User.role))
        .filter(User.username == username)
        .first()
    )


def get_users_query(
    db: Session,
    role_id: Optional[int] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
    sort_by: Optional[str] = "id",
    sort_type: Optional[str] = "desc",
) -> Query:
    query = db.query(User).options(joinedload(User.role))

    if role_id is not None:
        query = query.filter(User.role_id == role_id)

    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    if search:
        query = query.filter(
            (User.username.ilike(f"%{search}%")) | (User.email.ilike(f"%{search}%"))
        )

    valid_sort_fields = {
        "id": User.id,
        "email": User.email,
        "username": User.username,
        "created_at": User.created_at,
        "is_active": User.is_active,
    }

    sort_field = valid_sort_fields.get(sort_by, User.id)
    if (sort_type or "desc").lower() == "asc":
        query = query.order_by(sort_field.asc())
    else:
        query = query.order_by(sort_field.desc())

    return query
