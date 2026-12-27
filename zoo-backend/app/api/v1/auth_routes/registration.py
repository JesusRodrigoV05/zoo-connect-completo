import logging

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.api.v1.auth_routes.helpers import check_recaptcha
from app.core import sms_service
from app.core.config import settings
from app.core.dependencies import get_current_active_user
from app.core.password_utils import generate_strong_password
from app.core.rsa_manager import RSAManager
from app.crud import user as crud_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import (
    EmailVerificationRequest,
    ResendVerificationRequest,
    UpdatePhoneRequest,
)
from app.schemas.user import UserCreate, UserCreateResponse

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/register", response_model=UserCreateResponse, status_code=201)
async def register(
    request: Request,
    user_in: UserCreate,
    db: Session = Depends(get_db),
):
    if settings.REQUIRE_RECAPTCHA:
        if not user_in.recaptcha_token:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Verificacion de seguridad requerida.",
            )
        client_ip = request.client.host if request.client else None
        if not await check_recaptcha(user_in.recaptcha_token, client_ip):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Verificación de seguridad fallida. Intenta nuevamente.",
            )

    if user_in.password and not user_in.generate_password:
        try:
            user_in.password = RSAManager.decrypt_password(user_in.password)
        except Exception:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Error de seguridad: La contraseña debe estar cifrada con la llave del día.",
            )

    data = user_in.model_dump()
    if data.get("generate_password", False):
        data["password"] = generate_strong_password()

    try:
        user_in_with_password = UserCreate(**data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if not user_in_with_password.phone_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El telefono es requerido para verificar la cuenta por SMS.",
        )

    user_in_with_password.username = crud_user.normalize_user_id(
        user_in_with_password.username
    )
    logger.debug("Iniciando registro para username: %s", user_in_with_password.username)

    existing_user_email = (
        crud_user.get_user_by_email(db, email=user_in_with_password.email)
        if user_in_with_password.email
        else None
    )
    existing_user_username = crud_user.get_user_by_username(
        db, username=user_in_with_password.username
    )
    existing_user_phone = (
        crud_user.get_user_by_phone(db, phone_number=user_in_with_password.phone_number)
        if user_in_with_password.phone_number
        else None
    )

    existing_user = existing_user_email or existing_user_username or existing_user_phone

    if existing_user:
        logger.debug(
            "Usuario ya existe: email=%s, username=%s, verificado=%s",
            existing_user.email,
            existing_user.username,
            existing_user.phone_verified,
        )
        if not existing_user.phone_verified:
            logger.info("Reenviando SMS de verificación a %s", existing_user.phone_number)
            try:
                code = crud_user.create_sms_otp(db, existing_user, "verify_phone")
                await sms_service.send_otp(
                    existing_user.phone_number, code, "verify_phone"
                )
                logger.info("SMS de verificación reenviado a %s", existing_user.phone_number)
            except Exception as e:
                logger.error(
                    "Error reenviando SMS de verificación a %s: %s",
                    existing_user.phone_number,
                    str(e),
                    exc_info=True,
                )

            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={
                    "status": "ACCOUNT_UNVERIFIED",
                    "phone_number": existing_user.phone_number,
                },
            )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Usuario, telefono o email ya registrado",
        )

    try:
        user = crud_user.create_public_user(db=db, user_in=user_in_with_password)
        logger.info("Usuario creado exitosamente: id=%s", user.id)
    except Exception as e:
        logger.error("Error al crear usuario en BD: %s", str(e))
        raise e

    try:
        logger.debug("Intentando enviar SMS de verificacion a %s", user.phone_number)
        code = crud_user.create_sms_otp(db, user, "verify_phone")
        await sms_service.send_otp(user.phone_number, code, "verify_phone")
        logger.info("SMS de verificacion enviado a %s", user.phone_number)
    except Exception as e:
        logger.error(
            "Error enviando SMS de verificacion a %s: %s",
            user.phone_number,
            str(e),
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No se pudo enviar el SMS de verificacion.",
        )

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
    }


@router.post("/verify-email", status_code=status.HTTP_200_OK)
@router.post("/verify-phone", status_code=status.HTTP_200_OK)
async def verify_email(
    request: Request,
    body: EmailVerificationRequest,
    db: Session = Depends(get_db),
):
    user = crud_user.get_user_by_phone(db, phone_number=body.phone_number)
    is_code_valid = bool(user) and crud_user.verify_sms_otp(
        db, user, body.code, "verify_phone"
    )
    if not is_code_valid or not crud_user.mark_phone_verified(
        db, phone_number=body.phone_number
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Codigo SMS invalido o usuario no encontrado.",
        )
    return {"message": "Telefono verificado exitosamente. Ahora puedes iniciar sesion."}


@router.post("/resend-verification", status_code=status.HTTP_200_OK)
@router.post("/resend-phone-verification", status_code=status.HTTP_200_OK)
async def resend_verification(
    request: Request,
    body: ResendVerificationRequest,
    db: Session = Depends(get_db),
):
    identifier = body.phone_number or body.email
    if not identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Telefono o email requerido.",
        )

    user = crud_user.get_user_by_phone(db, phone_number=identifier)
    if not user:
        user = crud_user.get_user_by_email(db, email=identifier)

    if not user or user.phone_verified:
        return {
            "message": "Si la cuenta existe y no esta verificada, se ha enviado un nuevo codigo."
        }

    try:
        code = crud_user.create_sms_otp(db, user, "verify_phone")
        await sms_service.send_otp(user.phone_number, code, "verify_phone")
    except Exception:
        logger.exception("Error reenviando SMS de verificacion")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No se pudo enviar el SMS de verificacion.",
        )

    return {"message": "Codigo SMS reenviado exitosamente."}


@router.patch("/update-phone", status_code=status.HTTP_200_OK)
async def update_phone(
    request: Request,
    body: UpdatePhoneRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
):
    existing_user = crud_user.get_user_by_phone(db, phone_number=body.phone_number)
    if existing_user and existing_user.id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El número de teléfono ya está registrado por otro usuario.",
        )

    try:
        code = crud_user.request_phone_update(db, current_user, body.phone_number)
        await sms_service.send_otp(body.phone_number, code, "verify_phone")
        return {"message": "Código de verificación enviado al nuevo número."}
    except Exception as e:
        logger.error("Error al solicitar actualización de teléfono: %s", str(e))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No se pudo enviar el SMS de verificación.",
        )
