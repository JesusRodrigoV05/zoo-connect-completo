from fastapi import APIRouter

from app.api.v1.auth_routes import (
    helpers,
    password_recovery,
    profile,
    registration,
    session,
)
from app.api.v1.auth_routes.helpers import _get_role_claim, _issue_tokens_for_user
from app.core.recaptcha import is_valid_recaptcha, verify_recaptcha

router = APIRouter()
router.include_router(helpers.router)
router.include_router(registration.router)
router.include_router(session.router)
router.include_router(password_recovery.router)
router.include_router(profile.router)

__all__ = [
    "router",
    "_get_role_claim",
    "_issue_tokens_for_user",
    "verify_recaptcha",
    "is_valid_recaptcha",
]
