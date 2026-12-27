"""Regression tests for Wave 3 Backend HIGH security, RBAC/IDOR, slowapi, WeasyPrint, SQLAlchemy 2.0, and tasks (T7)."""
import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import BackgroundTasks, HTTPException, Response
from jose import jwt
from slowapi.errors import RateLimitExceeded
from sqlalchemy import create_engine
from sqlalchemy.orm import Session as SASession
from starlette.requests import Request

from app.api.v1 import alimentacion as alimentacion_api
from app.api.v1 import animals as animals_api
from app.api.v1 import auth as auth_api
from app.api.v1 import favorite_animals as fav_api
from app.api.v1 import tareas as tareas_api
from app.api.v1 import veterinario as vet_api
from app.core import dependencies, policia
from app.core.config import settings
from app.core.enums import RolId, TipoTareaId, UserRole
from app.core.report_service import env as report_env
from app.crud import animal as crud_animal
from app.crud import tarea as crud_tarea
from app.crud import token as crud_token
from app.crud import veterinario as crud_vet
from app.db.base import Base
import app.models  # noqa: F401
from app.main import app
from app.models.animal import Animal, Especie, Habitat, MediaAnimal
from app.models.inventario import Producto, TipoProducto, UnidadMedida
from app.models.refresh_token import RefreshToken
from app.models.role import Role
from app.models.tarea import Tarea, TipoTarea
from app.models.user import User
from app.models.veterinario import HistorialMedico, TipoAtencion
from app.schemas.animal import AnimalFavoritoCreate
from app.schemas.auth import ResetPasswordRequest, TOTPLoginRequest
from app.schemas.veterinario import RecetaMedicaCreate


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    session = SASession(bind=engine)
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _seed_entities(db: SASession):
    roles = [
        Role(id=RolId.ADMIN, name=UserRole.ADMINISTRADOR.value),
        Role(id=RolId.VISITANTE, name=UserRole.VISITANTE.value),
        Role(id=RolId.CUIDADOR, name=UserRole.CUIDADOR.value),
        Role(id=RolId.VETERINARIO, name=UserRole.VETERINARIO.value),
    ]
    admin = User(id=1, email="admin@z.test", username="admin", hashed_password="h", is_active=True, role_id=RolId.ADMIN)
    visitante = User(id=2, email="visit@z.test", username="visit", hashed_password="h", is_active=True, role_id=RolId.VISITANTE)
    cuidador = User(id=3, email="keep@z.test", username="keep", hashed_password="h", is_active=True, role_id=RolId.CUIDADOR)
    vet = User(id=4, email="vet@z.test", username="vet", hashed_password="h", is_active=True, role_id=RolId.VETERINARIO)

    habitat = Habitat(id_habitat=1, nombre_habitat="Sabana", tipo_habitat="Seca", descripcion_habitat="d", condiciones_climaticas="c", is_active=True)
    especie = Especie(id_especie=1, nombre_cientifico="Panthera leo", nombre_especie="Leon", filo="C", clase="M", orden="Ca", familia="F", descripcion_especie="d", is_active=True)
    animal_priv = Animal(id_animal=1, nombre_animal="Privado", genero=True, fecha_nacimiento=date(2020, 1, 1), fecha_ingreso=date(2021, 1, 1), procedencia_animal="p", estado_operativo="SALUDABLE", es_publico=False, descripcion="d", especie_id=1, habitat_id=1, is_active=True)
    media = MediaAnimal(id_media_animal=1, animal_id=1, url_animal="https://x/y.png", tipo_medio=True, titulo_media_animal="foto")

    tipo_trat = TipoTarea(id_tipo_tarea=TipoTareaId.TRATAMIENTO_MEDICO, nombre_tipo_tarea="Tratamiento Médico", is_active=True)
    tipo_atencion = TipoAtencion(id_tipo_atencion=1, nombre_tipo_atencion="Consulta", is_active=True)
    tipo_prod = TipoProducto(id_tipo_producto=4, nombre_tipo_producto="Medicamento")
    unidad = UnidadMedida(id_unidad=1, nombre_unidad="Mililitro", abreviatura="ml")
    prod = Producto(id_producto=1, nombre_producto="Antibiotico", tipo_producto_id=4, unidad_medida_id=1, stock_actual=Decimal("10"), stock_minimo=Decimal("1"), is_active=True)

    db.add_all([*roles, admin, visitante, cuidador, vet, habitat, especie, animal_priv, media, tipo_trat, tipo_atencion, tipo_prod, unidad, prod])
    db.commit()
    return admin, visitante, cuidador, vet, animal_priv, prod


def _make_request(path: str = "/zooconnect/auth/2fa/verify-login") -> Request:
    return Request({"type": "http", "method": "POST", "path": path, "headers": [], "client": ("127.0.0.1", 1234)})


def test_slowapi_limiter_and_handler_wired_on_app():
    assert hasattr(app.state, "limiter")
    assert RateLimitExceeded in app.exception_handlers


def test_report_service_jinja_autoescape_enabled():
    assert report_env.autoescape is not False
    tpl = report_env.from_string("{{ x }}")
    rendered = tpl.render(x='<script>alert(1)</script>')
    assert "<script>" not in rendered
    assert "&lt;script&gt;" in rendered


def test_user_is_admin_sqlalchemy2_expression_works(db):
    admin, visitante, _c, _v, _a, _p = _seed_entities(db)
    admins = db.query(User).filter(User.is_admin == True).all()
    assert [u.id for u in admins] == [admin.id]
    assert visitante.is_admin is False


def test_refresh_token_rejects_inactive_and_locked_users(db):
    admin, _vis, _c, _v, _a, _p = _seed_entities(db)
    rt = jwt.encode(
        {"sub": admin.email, "jti": "jti-1", "type": "refresh", "exp": datetime.now(timezone.utc) + timedelta(days=1)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    crud_token.create_refresh_token_record(db, admin.id, "jti-1", datetime.now(timezone.utc) + timedelta(days=1))

    admin.is_active = False
    db.commit()
    with pytest.raises(HTTPException) as exc1:
        auth_api.refresh_token(response=Response(), refresh_token=rt, db=db)
    assert exc1.value.status_code == 403

    admin.is_active = True
    admin.locked_until = datetime.now(timezone.utc) + timedelta(minutes=20)
    crud_token.create_refresh_token_record(db, admin.id, "jti-2", datetime.now(timezone.utc) + timedelta(days=1))
    rt2 = jwt.encode(
        {"sub": admin.email, "jti": "jti-2", "type": "refresh", "exp": datetime.now(timezone.utc) + timedelta(days=1)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    db.commit()
    with pytest.raises(HTTPException) as exc2:
        auth_api.refresh_token(response=Response(), refresh_token=rt2, db=db)
    assert exc2.value.status_code == 403


def test_reset_password_revokes_refresh_tokens_and_clears_lockout(db):
    admin, _vis, _c, _v, _a, _p = _seed_entities(db)
    admin.locked_until = datetime.now(timezone.utc) + timedelta(minutes=20)
    db.commit()
    reset_tok = crud_token.create_password_reset_token(db, admin.id)
    crud_token.create_refresh_token_record(db, admin.id, "jti-active", datetime.now(timezone.utc) + timedelta(days=5))

    auth_api.reset_password(ResetPasswordRequest(token=reset_tok, new_password="NewStrong1Password"), db=db)
    db.refresh(admin)
    assert admin.locked_until is None
    assert crud_token.is_refresh_token_valid(db, "jti-active") is False


def test_verify_login_2fa_blocks_locked_user_and_tracks_failures(db):
    admin, _vis, _c, _v, _a, _p = _seed_entities(db)
    admin.is_totp_enabled = True
    admin.totp_secret = "dummy"
    admin.locked_until = datetime.now(timezone.utc) + timedelta(minutes=10)
    db.commit()

    pre_2fa = jwt.encode(
        {"sub": admin.email, "type": "pre_2fa", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    body = TOTPLoginRequest(session_token=pre_2fa, code="123456")

    with pytest.raises(HTTPException) as exc_locked:
        asyncio.run(auth_api.verify_login_2fa(
            request=_make_request(),
            body=body,
            response=Response(),
            background_tasks=BackgroundTasks(),
            db=db,
            cache=MagicMock(),
        ))
    assert exc_locked.value.status_code == 403

    admin.locked_until = None
    db.commit()
    with patch.object(policia, "increment_login_failure", new=AsyncMock()) as inc, \
         patch.object(policia, "get_login_failures", new=AsyncMock(return_value=1)):
        with pytest.raises(HTTPException) as exc_bad:
            asyncio.run(auth_api.verify_login_2fa(
                request=_make_request(),
                body=body,
                response=Response(),
                background_tasks=BackgroundTasks(),
                db=db,
                cache=MagicMock(),
            ))
        assert exc_bad.value.status_code == 401
        inc.assert_awaited_once()


def test_idor_guards_favorites_media_dieta_and_vet_permissions(db):
    admin, visitante, cuidador, _vet, animal_priv, _prod = _seed_entities(db)

    # Visitante cannot favorite private animal
    with pytest.raises(HTTPException) as exc_fav:
        fav_api.add_favorite(AnimalFavoritoCreate(animal_id=animal_priv.id_animal), db=db, current_user=visitante)
    assert exc_fav.value.status_code == 403

    # Visitante cannot fetch media of private animal
    with pytest.raises(HTTPException) as exc_media:
        animals_api.get_all_media_for_animal(animal_priv.id_animal, db=db, current_user=visitante)
    assert exc_media.value.status_code == 403

    # Cuidador cannot delete veterinary procedures; Admin is allowed by require_veterinario_or_admin
    assert hasattr(dependencies, "require_veterinario_or_admin")
    with pytest.raises(HTTPException) as exc_del:
        dependencies.require_veterinario_or_admin(current_user=cuidador)
    assert exc_del.value.status_code == 403
    assert dependencies.require_veterinario_or_admin(current_user=admin) is admin

    # Dieta suggestion requires animal management permission (not any logged-in visitante)
    assert any(
        d.call is dependencies.require_animal_management_permission
        for route in alimentacion_api.router.routes
        if getattr(route, "path", "").endswith("sugerencia-dieta")
        for d in route.dependant.dependencies
    )


def test_logout_clears_cookie_without_current_user(db):
    admin, _vis, _c, _v, _a, _p = _seed_entities(db)
    crud_token.create_refresh_token_record(db, admin.id, "jti-logout", datetime.now(timezone.utc) + timedelta(days=1))
    rt = jwt.encode(
        {"sub": admin.email, "jti": "jti-logout", "type": "refresh", "exp": datetime.now(timezone.utc) + timedelta(days=1)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    resp = Response()
    result = auth_api.logout(response=resp, db=db, refresh_token=rt, current_user=None)
    assert result == {"msg": "logout OK"}
    assert crud_token.is_refresh_token_valid(db, "jti-logout") is False
    assert "set-cookie" in {k.lower() for k in resp.headers.keys()}

    # Authenticated user A must not revoke user B's refresh token
    _a, visitante, _c, _v, _an, _p = db.query(User).order_by(User.id).all()[0:4] + [None, None] if False else (None, db.query(User).filter_by(id=2).one(), None, None, None, None)
    crud_token.create_refresh_token_record(db, admin.id, "jti-admin-other", datetime.now(timezone.utc) + timedelta(days=1))
    rt_admin = jwt.encode(
        {"sub": admin.email, "jti": "jti-admin-other", "type": "refresh", "exp": datetime.now(timezone.utc) + timedelta(days=1)},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    auth_api.logout(response=Response(), db=db, refresh_token=rt_admin, current_user=visitante)
    assert crud_token.is_refresh_token_valid(db, "jti-admin-other") is True


def test_tareas_fecha_query_param_is_honored(db):
    import inspect
    sig_mis = inspect.signature(tareas_api.list_mis_tareas)
    sig_asig = inspect.signature(tareas_api.list_tareas_asignadas_hoy)
    assert "fecha" in sig_mis.parameters
    assert "fecha" in sig_asig.parameters
    assert "Depends" not in repr(sig_mis.parameters["fecha"].annotation)
    assert "Depends" not in repr(sig_asig.parameters["fecha"].annotation)


def test_tareas_assign_vet_reject_simple_treatment_and_caso_b_receta(db):
    admin, _vis, _c, vet, animal_priv, prod = _seed_entities(db)
    tarea = Tarea(
        id_tarea=1,
        titulo="Tratamiento medico",
        descripcion_tarea="d",
        tipo_tarea_id=TipoTareaId.TRATAMIENTO_MEDICO,
        animal_id=animal_priv.id_animal,
        habitat_id=animal_priv.habitat_id,
        fecha_programada=date.today(),
        is_completed=False,
    )
    db.add(tarea)
    db.commit()

    # Assigning a Veterinario must succeed
    assigned = crud_tarea.asignar_tarea(db, tarea, vet)
    assert assigned.usuario_asignado_id == vet.id

    # Completing TRATAMIENTO_MEDICO via completar_tarea_simple must fail 400
    with pytest.raises(HTTPException) as exc:
        crud_tarea.completar_tarea_simple(db, tarea, vet, "done")
    assert exc.value.status_code == 400

    # CASO B single-dose receta (generar_tarea_automatica=True, frecuencia_cron=None) persists cleanly in SQLite
    historial = HistorialMedico(
        id_historial=1,
        animal_id=animal_priv.id_animal,
        veterinario_id=vet.id,
        tipo_atencion_id=1,
        anamnesis="Control",
        diagnostico_presuntivo="Leve",
        estado=True,
    )
    db.add(historial)
    db.commit()
    receta_in = RecetaMedicaCreate(
        producto_id=prod.id_producto,
        unidad_medida_id=1,
        dosis=Decimal("2.00"),
        frecuencia="Unica",
        duracion_dias=1,
        instrucciones_administracion="Aplicar ahora",
        generar_tarea_automatica=True,
        frecuencia_cron=None,
        usuario_asignado_id=vet.id,
    )
    receta = crud_vet.create_receta(db, historial_id=historial.id_historial, receta_in=receta_in)
    assert receta.id_receta is not None
    # New single-dose task should be created
    assert db.query(Tarea).filter(Tarea.titulo.like("Dosis Única:%")).count() == 1
