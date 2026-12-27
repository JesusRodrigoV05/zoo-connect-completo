from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_active_user
from app.core.security import verify_password
from app.crud import permission as crud_permission
from app.crud import user as crud_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserOut, UserProfileOut, UserUpdateProfile

router = APIRouter()


def _serialize_user_profile(user: User, db: Session) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "phone_number": user.phone_number,
        "phone_verified": user.phone_verified,
        "is_active": user.is_active,
        "is_admin": user.is_admin,
        "role_id": user.role_id,
        "photo_url": user.photo_url,
        "created_at": user.created_at,
        "permissions": crud_permission.get_effective_permission_codes(db, user.id),
    }


@router.get("/me", response_model=UserOut)
@router.get("/me", response_model=UserProfileOut)
def read_users_me(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    return _serialize_user_profile(current_user, db)


@router.put("/update-profile", response_model=UserOut)
@router.put("/update-profile", response_model=UserProfileOut)
async def update_users_me(
    user_in: UserUpdateProfile,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    if user_in.email and user_in.email != current_user.email:
        if not user_in.password:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Debes confirmar tu contraseña para cambiar el correo electrónico",
            )
        if not verify_password(user_in.password, current_user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Contraseña incorrecta",
            )
        existing_user_with_new_email = crud_user.get_user_by_email(
            db, email=user_in.email
        )
        if existing_user_with_new_email:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Este correo electronico ya esta registrado por otro usuario",
            )

    updated_user = crud_user.update_own_profile(
        db=db, db_user_to_update=current_user, user_in=user_in
    )
    return _serialize_user_profile(updated_user, db)
