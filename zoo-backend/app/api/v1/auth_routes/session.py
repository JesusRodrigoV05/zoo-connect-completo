from datetime import datetime, timezone
import logging
from typing import Optional, Union

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Cookie,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from jose import JWTError, jwt
from redis.asyncio import Redis
from sqlalchemy.orm import Session

from app.api.v1.auth_routes.helpers import (
    _issue_tokens_for_user,
    _send_password_reset_otp,
    check_recaptcha,
)
from app.core import policia, sms_service
from app.core.config import settings
from app.core.dependencies import get_current_active_user
from app.core.encryption import decrypt_data
from app.core.enums import AuditEvent
from app.core.request_context import resolve_client_ip
from app.core.rsa_manager import RSAManager
from app.core.security import create_2fa_session_token, verify_password
from app.crud import audit as crud_audit
from app.crud import token as crud_token
from app.crud import two_factor as crud_2fa
from app.crud import user as crud_user
from app.crud.auth import clear_refresh_cookie, set_refresh_cookie
from app.db.cache import get_cache_client
from app.db.session import get_db
from app.models.user import User
from app.rate_limiting import limiter
from app.schemas.auth import (
    LoginRequest,
    LoginStep2Response,
    MustChangePasswordResponse,
    TokenResponse,
    TOTPLoginRequest,
)

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post(
    "/login",
    response_model=Union[TokenResponse, LoginStep2Response, MustChangePasswordResponse],
)
@limiter.limit("10/minute")
async def login(
    request: Request,
    background_tasks: BackgroundTasks,
    response: Response,
    payload: LoginRequest,
    db: Session = Depends(get_db),
    cache: Redis = Depends(get_cache_client),
):
    if settings.REQUIRE_RECAPTCHA:
        if not payload.recaptcha_token:
            background_tasks.add_task(
                crud_audit.create_audit_log,
                event=AuditEvent.LOGIN_FAILURE,
                attempted_email=payload.identifier,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Verificacion de seguridad requerida.",
            )
        client_ip = resolve_client_ip(request)
        if not await check_recaptcha(payload.recaptcha_token, client_ip):
            background_tasks.add_task(
                crud_audit.create_audit_log,
                event=AuditEvent.LOGIN_FAILURE,
                attempted_email=payload.identifier,
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Verificación de seguridad fallida. Intenta nuevamente.",
            )

    try:
        payload.password = RSAManager.decrypt_password(payload.password)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Error de seguridad: Credenciales no cifradas correctamente.",
        )

    logger.debug("DEBUG LOGIN: Intentando login para: %s", payload.identifier)
    user = crud_user.get_user_by_identifier(db, payload.identifier)
    if not user:
        logger.debug("DEBUG LOGIN: Usuario no encontrado en BD: %s", payload.identifier)
        background_tasks.add_task(
            crud_audit.create_audit_log,
            event=AuditEvent.LOGIN_FAILURE,
            attempted_email=payload.identifier,
        )
        await policia.increment_login_failure(payload.identifier, cache)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales invalidas"
        )

    logger.debug(
        "DEBUG LOGIN: Usuario encontrado: %s, email_verified=%s, is_active=%s",
        user.email,
        user.email_verified,
        user.is_active,
    )
    if policia.is_account_locked(user):
        locked_until = user.locked_until
        if locked_until.tzinfo is None:
            locked_until = locked_until.replace(tzinfo=timezone.utc)
        remaining = locked_until - datetime.now(timezone.utc)
        minutes_left = max(1, int(remaining.total_seconds() / 60))
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Cuenta bloqueada temporalmente. Intente nuevamente en {minutes_left} minuto(s).",
        )

    if not verify_password(payload.password, user.hashed_password):
        background_tasks.add_task(
            crud_audit.create_audit_log,
            event=AuditEvent.LOGIN_FAILURE,
            user_id=user.id,
            attempted_email=user.email,
        )
        await policia.increment_login_failure(payload.identifier, cache)

        failures = await policia.get_login_failures(payload.identifier, cache)
        if failures >= policia.MAX_FAILED_ATTEMPTS:
            background_tasks.add_task(policia.lock_account, user_id=user.id)
            await policia.clear_login_failures(payload.identifier, cache)

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Credenciales invalidas"
        )

    if not user.phone_verified:
        logger.info("Intento de login para usuario no verificado: %s", user.email)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "status": "ACCOUNT_UNVERIFIED",
                "phone_number": user.phone_number,
                "message": "Tu cuenta no ha sido verificada. Por favor, verifica tu telefono.",
            },
        )

    if not user.is_active:
        logger.info("Intento de login para usuario inactivo: %s", user.email)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuario inactivo. Contacte al administrador.",
        )

    await policia.clear_login_failures(payload.identifier, cache)

    if user.is_totp_enabled:
        if user.phone_number:
            try:
                code = crud_user.create_sms_otp(db, user, "login_2fa")
                await sms_service.send_otp(user.phone_number, code, "login_2fa")
            except Exception:
                logger.exception("Error enviando SMS OTP para 2FA")
        session_token = create_2fa_session_token(subject=user.id)
        return LoginStep2Response(session_token=session_token)

    if user.must_change_password or crud_user.is_password_expired(user):
        reset_token = crud_token.create_password_reset_token(db, user.id)
        await _send_password_reset_otp(db, user)
        return MustChangePasswordResponse(reset_token=reset_token)

    background_tasks.add_task(
        crud_audit.create_audit_log,
        event=AuditEvent.LOGIN_SUCCESS,
        user_id=user.id,
        attempted_email=user.email,
    )

    access_token, refresh_token = _issue_tokens_for_user(user, db)
    set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=access_token, token_type="bearer")


@router.post(
    "/2fa/verify-login",
    response_model=Union[TokenResponse, MustChangePasswordResponse],
)
async def verify_login_2fa(
    body: TOTPLoginRequest,
    response: Response,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    cache: Redis = Depends(get_cache_client),
):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token de sesion 2FA invalido",
    )

    try:
        payload = jwt.decode(
            body.session_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        if payload.get("type") != "pre_2fa":
            raise credentials_exception
        user_sub = payload.get("sub")
        if not user_sub:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    user = crud_user.get_user(db, user_sub)
    if not user or not user.is_active or not user.is_totp_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Usuario no válido para 2FA"
        )

    is_code_valid = False
    if len(body.code) == 6:
        try:
            secret = decrypt_data(user.totp_secret)
            is_code_valid = crud_2fa.verify_totp_code(secret, body.code)
        except Exception:
            is_code_valid = False
        if not is_code_valid:
            is_code_valid = crud_user.verify_sms_otp(db, user, body.code, "login_2fa")
    else:
        is_code_valid = crud_2fa.validate_backup_code(db, user, body.code)

    if not is_code_valid:
        background_tasks.add_task(
            crud_audit.create_audit_log,
            event=AuditEvent.LOGIN_FAILURE,
            user_id=user.id,
            attempted_email=user.email,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Codigo 2fa invalido"
        )

    background_tasks.add_task(
        crud_audit.create_audit_log,
        event=AuditEvent.V2P_SUCCESS,
        user_id=user.id,
        attempted_email=user.email,
    )

    await policia.clear_login_failures(user.id, cache)

    if user.must_change_password or crud_user.is_password_expired(user):
        reset_token = crud_token.create_password_reset_token(db, user.id)
        await _send_password_reset_otp(db, user)
        return MustChangePasswordResponse(reset_token=reset_token)

    access_token, refresh_token = _issue_tokens_for_user(user, db)
    set_refresh_cookie(response, refresh_token)
    return TokenResponse(access_token=access_token, token_type="bearer")


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(
    response: Response,
    refresh_token: Optional[str] = Cookie(None),
    db: Session = Depends(get_db),
):
    if refresh_token is None:
        raise HTTPException(status_code=401, detail="No se encontro refresh token")

    try:
        decoded = jwt.decode(
            refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
        )
        if decoded.get("type") != "refresh":
            raise HTTPException(status_code=400, detail="Token invalido")
        jti, sub = decoded.get("jti"), decoded.get("sub")
    except JWTError:
        raise HTTPException(status_code=401, detail="Refresh token invalido")

    if not crud_token.is_refresh_token_valid(db, jti):
        raise HTTPException(status_code=401, detail="Refresh token inalido")

    crud_token.revoke_refresh_token_by_jti(db, jti)
    user = crud_user.get_user(db, sub)
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    new_access_token, new_refresh_token = _issue_tokens_for_user(user, db)
    set_refresh_cookie(response, new_refresh_token)
    return TokenResponse(access_token=new_access_token, token_type="bearer")


@router.post("/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    refresh_token: Optional[str] = Cookie(None),
    current_user: User = Depends(get_current_active_user),
):
    if refresh_token:
        try:
            decoded = jwt.decode(
                refresh_token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM]
            )
            jti = decoded.get("jti")
            if jti:
                crud_token.revoke_refresh_token_by_jti(db, jti)
        except JWTError:
            pass
    clear_refresh_cookie(response)
    return {"msg": "logout OK"}
