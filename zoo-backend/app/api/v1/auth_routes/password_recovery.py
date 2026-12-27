import logging

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.api.v1.auth_routes.helpers import _issue_tokens_for_user
from app.core import sms_service
from app.core.rsa_manager import RSAManager
from app.crud import user as crud_user
from app.crud.auth import set_refresh_cookie
from app.db.session import get_db
from app.schemas.auth import ForgotPasswordRequest, ResetPasswordRequest, TokenResponse

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/forgot-password", status_code=status.HTTP_200_OK)
async def forgot_password(
    body: ForgotPasswordRequest,
    db: Session = Depends(get_db),
):
    user = crud_user.get_user_by_identifier(db, body.identifier)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No existe una cuenta con ese usuario o telefono.",
        )
    if not user.phone_number:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tu cuenta no tiene un numero de celular registrado para recuperar contrasena.",
        )

    try:
        code = crud_user.create_sms_otp(db, user, "reset_password")
        await sms_service.send_otp(user.phone_number, code, "reset_password")
    except Exception as e:
        logger.error("Error al enviar SMS OTP de recuperacion: %s", str(e))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="No se pudo enviar el codigo SMS. Intenta nuevamente.",
        )

    masked_phone = (
        f"******{user.phone_number[-4:]}"
        if len(user.phone_number) >= 4
        else user.phone_number
    )
    return {
        "msg": f"Se envio un codigo SMS de recuperacion a tu numero {masked_phone}"
    }


@router.post("/reset-password", status_code=status.HTTP_200_OK)
async def reset_password(
    body: ResetPasswordRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    user = crud_user.get_user_by_identifier(db, body.identifier)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado.",
        )

    if not crud_user.verify_sms_otp(db, user, body.code, "reset_password"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Codigo SMS invalido o expirado.",
        )

    decrypted_password = body.new_password
    if len(body.new_password) > 100:
        try:
            decrypted_password = RSAManager.decrypt_password(body.new_password)
        except Exception as e:
            logger.warning(
                "Error decrypting reset password with RSA, trying as plain text: %s",
                str(e),
            )

    if crud_user.is_password_in_history(db, user, decrypted_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No puedes reutilizar una contrasena que ya has usado anteriormente.",
        )

    crud_user.update_password(db, db_user=user, new_password=decrypted_password)

    if user.must_change_password:
        user.must_change_password = False
        db.add(user)
        db.commit()

        if user.is_totp_enabled:
            return {
                "msg": "Contrasena actualizada exitosamente. Inicia sesion nuevamente."
            }

        access_token, refresh_token = _issue_tokens_for_user(user, db)
        set_refresh_cookie(response, refresh_token)
        return TokenResponse(access_token=access_token, token_type="bearer")

    return {"msg": "Contrasena actualizada exitosamente."}
