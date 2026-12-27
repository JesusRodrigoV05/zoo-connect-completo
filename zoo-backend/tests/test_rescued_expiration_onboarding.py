from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

import app.models  # noqa: F401
from app.api.v1 import onboarding
from app.core.dependencies import get_db
from app.core.scheduler_jobs import limpiar_usuarios_no_verificados
from app.db.base import Base
from app.models.audit_log import AuditLog
from app.models.password_reset_token import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.role import Role
from app.models.user import User


def _make_session():
    engine = create_engine("sqlite:///:memory:")

    @event.listens_for(engine, "connect")
    def _enable_sqlite_fks(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)()


def _make_onboarding_client(db):
    test_app = FastAPI()
    test_app.include_router(onboarding.router, prefix="/zooconnect/onboarding")
    test_app.dependency_overrides[get_db] = lambda: db
    return TestClient(test_app)


def test_onboarding_tour_status_is_public_and_returns_false():
    db = _make_session()
    client = _make_onboarding_client(db)

    response = client.get("/zooconnect/onboarding/tours/dashboard")

    assert response.status_code == 200
    assert response.json() == {
        "tour_key": "dashboard",
        "completed": False,
        "completed_at": None,
    }


def test_onboarding_tour_status_with_invalid_token_returns_uncompleted():
    db = _make_session()
    client = _make_onboarding_client(db)

    response = client.get(
        "/zooconnect/onboarding/tours/dashboard",
        headers={"Authorization": "Bearer not-a-valid-token"},
    )

    assert response.status_code == 200
    assert response.json()["completed"] is False


def test_onboarding_tour_complete_requires_authentication():
    db = _make_session()
    client = _make_onboarding_client(db)

    response = client.post("/zooconnect/onboarding/tours/dashboard/complete")

    assert response.status_code == 401


def test_limpiar_usuarios_no_verificados_only_removes_expired_unverified():
    db = _make_session()
    role = Role(id=1, name="visitante")
    db.add(role)
    db.commit()

    now = datetime.now(timezone.utc)
    users = [
        User(
            id="uno.visitante.expotp",
            username="uno.visitante.expotp",
            email="expired-otp@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=False,
            email_verified=False,
            sms_otp_expires_at=now - timedelta(minutes=5),
            created_at=now - timedelta(minutes=10),
        ),
        User(
            id="dos.visitante.expnootp",
            username="dos.visitante.expnootp",
            email="expired-no-otp@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=False,
            email_verified=False,
            sms_otp_expires_at=None,
            created_at=now - timedelta(minutes=45),
        ),
        User(
            id="tres.visitante.actotp",
            username="tres.visitante.actotp",
            email="active-otp@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=False,
            email_verified=False,
            sms_otp_expires_at=now + timedelta(minutes=10),
            created_at=now - timedelta(minutes=2),
        ),
        User(
            id="cuatro.visitante.recnootp",
            username="cuatro.visitante.recnootp",
            email="recent-no-otp@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=False,
            email_verified=False,
            sms_otp_expires_at=None,
            created_at=now - timedelta(minutes=5),
        ),
        User(
            id="cinco.visitante.phver",
            username="cinco.visitante.phver",
            email="phone-verified@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=True,
            email_verified=False,
            sms_otp_expires_at=now - timedelta(days=1),
            created_at=now - timedelta(days=2),
        ),
        User(
            id="seis.visitante.emver",
            username="seis.visitante.emver",
            email="email-verified@example.com",
            hashed_password="x",
            role_id=1,
            phone_verified=False,
            email_verified=True,
            sms_otp_expires_at=None,
            created_at=now - timedelta(days=2),
        ),
    ]
    db.add_all(users)
    db.commit()

    db.add(
        AuditLog(
            event="login_fallido",
            log_type="security",
            action="auth.login",
            user_id="uno.visitante.expotp",
            attempted_email="expired-otp@example.com",
        )
    )
    db.add(
        RefreshToken(
            user_id="uno.visitante.expotp",
            jti="expired-user-jti",
            expires_at=now + timedelta(days=1),
        )
    )
    db.add(
        PasswordResetToken(
            user_id="uno.visitante.expotp",
            token="expired-user-reset-token",
            expires_at=now + timedelta(hours=1),
        )
    )
    db.commit()

    deleted = limpiar_usuarios_no_verificados(db=db)
    remaining_ids = {u.id for u in db.query(User).all()}

    assert deleted == 2
    assert remaining_ids == {
        "tres.visitante.actotp",
        "cuatro.visitante.recnootp",
        "cinco.visitante.phver",
        "seis.visitante.emver",
    }
    audit_row = db.query(AuditLog).one()
    assert audit_row.user_id is None
    assert db.query(RefreshToken).count() == 0
    assert db.query(PasswordResetToken).count() == 0
