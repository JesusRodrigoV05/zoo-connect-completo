"""Regression tests for Wave 2 Backend BLOCKING runtime and seed bugs (T4)."""
import asyncio
from datetime import date, datetime, timedelta
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session as SASession

from app.api.v1 import animals as animals_api
from app.core import dependencies, scheduler_jobs
from app.core.config import settings
from app.core.enums import RolId, TipoSalidaId, TipoTareaId, UserRole
from app.crud import dieta as crud_dieta
from app.crud import tarea as crud_tarea
from app.db.base import Base
import app.models  # noqa: F401
from app.models.animal import Animal, Especie, Habitat
from app.models.inventario import (
    Producto,
    Proveedor,
    StockLote,
    TipoProducto,
    TipoSalida,
    UnidadMedida,
)
from app.models.role import Role
from app.models.tarea import DetalleDieta, Dieta, Tarea, TareaRecurrente, TipoTarea
from app.models.user import User
from app.schemas.dieta import DetalleDietaCreate, DietaUpdate
from app.schemas.tarea import DetalleTratamientoCreate, TareaTratamientoCompletar
from app.scripts import create_vet, seeds


@pytest.fixture
def sqlite_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    session = SASession(bind=engine)
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


def _seed_core_refs(db: SASession):
    admin_role = Role(id=RolId.ADMIN, name=UserRole.ADMINISTRADOR.value)
    visitante_role = Role(id=RolId.VISITANTE, name=UserRole.VISITANTE.value)
    cuidador_role = Role(id=RolId.CUIDADOR, name=UserRole.CUIDADOR.value)
    vet_role = Role(id=RolId.VETERINARIO, name=UserRole.VETERINARIO.value)
    tipo_alim = TipoTarea(id_tipo_tarea=TipoTareaId.ALIMENTACION, nombre_tipo_tarea="Alimentacion", is_active=True)
    tipo_trat = TipoTarea(id_tipo_tarea=TipoTareaId.TRATAMIENTO_MEDICO, nombre_tipo_tarea="Tratamiento Médico", is_active=True)
    tipo_prod = TipoProducto(id_tipo_producto=2, nombre_tipo_producto="Alimento")
    unidad = UnidadMedida(id_unidad=1, nombre_unidad="Kilogramo", abreviatura="kg")
    tipo_salida_trat = TipoSalida(id_tipo_salida=TipoSalidaId.CONSUMO_TRATAMIENTO, nombre_tipo_salida="Consumo Tratamiento", is_active=True)
    habitat = Habitat(
        id_habitat=1,
        nombre_habitat="Sabana",
        tipo_habitat="Terrestre",
        descripcion_habitat="Area amplia",
        condiciones_climaticas="Calido",
        is_active=True,
    )
    especie = Especie(
        id_especie=1,
        nombre_cientifico="Panthera leo",
        nombre_especie="Leon",
        filo="Chordata",
        clase="Mammalia",
        orden="Carnivora",
        familia="Felidae",
        descripcion_especie="Gran felino",
        is_active=True,
    )
    animal_public = Animal(
        id_animal=1,
        nombre_animal="Simba",
        genero=True,
        fecha_nacimiento=date(2020, 1, 1),
        fecha_ingreso=date(2021, 1, 1),
        procedencia_animal="Rescate",
        estado_operativo="SALUDABLE",
        es_publico=True,
        descripcion="Leon publico",
        especie_id=1,
        habitat_id=1,
        is_active=True,
    )
    animal_private = Animal(
        id_animal=2,
        nombre_animal="Nala",
        genero=False,
        fecha_nacimiento=date(2020, 6, 1),
        fecha_ingreso=date(2021, 6, 1),
        procedencia_animal="Rescate",
        estado_operativo="EN_TRATAMIENTO",
        es_publico=False,
        descripcion="Leona en cuarentena",
        especie_id=1,
        habitat_id=1,
        is_active=True,
    )
    producto = Producto(
        id_producto=1,
        nombre_producto="Antibiotico",
        tipo_producto_id=2,
        unidad_medida_id=1,
        stock_actual=Decimal("10.00"),
        stock_minimo=Decimal("1.00"),
        is_active=True,
    )
    vet = User(
        id=1,
        email=settings.DEFAULT_VET_EMAIL,
        username="vete",
        hashed_password="existing-custom-password-hash",
        is_active=False,
        role_id=RolId.VETERINARIO,
    )
    admin = User(
        id=2,
        email="admin@zconnect.com",
        username="admin",
        hashed_password="hash",
        is_active=True,
        role_id=RolId.ADMIN,
    )
    db.add_all([
        admin_role, visitante_role, cuidador_role, vet_role,
        tipo_alim, tipo_trat, tipo_prod, unidad, tipo_salida_trat,
        habitat, especie, animal_public, animal_private, producto, vet, admin,
    ])
    db.commit()
    return admin, vet, animal_public, animal_private, producto


def test_generar_tareas_diarias_persists_tarea(sqlite_session):
    admin, _vet, animal_pub, _animal_priv, _prod = _seed_core_refs(sqlite_session)
    plantilla = TareaRecurrente(
        id_tarea_recurrente=10,
        titulo_plantilla="Dar medicina",
        descripcion_plantilla="Receta ID 1",
        tipo_tarea_id=TipoTareaId.TRATAMIENTO_MEDICO,
        animal_id=animal_pub.id_animal,
        habitat_id=animal_pub.habitat_id,
        usuario_asignado_id=admin.id,
        frecuencia_cron="0 8 * * *",
        is_active=True,
    )
    sqlite_session.add(plantilla)
    sqlite_session.commit()

    sqlite_session.close = MagicMock()
    with patch.object(scheduler_jobs, "SessionLocal", return_value=sqlite_session):
        scheduler_jobs.generar_tareas_diarias()

    expected_today = datetime.now(ZoneInfo(settings.TIMEZONE)).date()
    tareas = sqlite_session.query(Tarea).all()
    assert len(tareas) == 1
    assert tareas[0].titulo == "Dar medicina"
    assert tareas[0].fecha_programada == expected_today


def test_animals_get_allows_optional_anon_and_staff_private_access(sqlite_session):
    admin, vet, animal_pub, animal_priv, _prod = _seed_core_refs(sqlite_session)

    # Optional dependency returns None when no bearer token is provided
    assert hasattr(dependencies, "get_optional_current_user")
    assert dependencies.get_optional_current_user(token=None, db=sqlite_session) is None

    # Anonymous user can view public animal and gets 403 for private animal
    assert animals_api.get_animal(animal_pub.id_animal, db=sqlite_session, current_user=None).id_animal == animal_pub.id_animal
    with pytest.raises(Exception) as exc:
        animals_api.get_animal(animal_priv.id_animal, db=sqlite_session, current_user=None)
    assert getattr(exc.value, "status_code", None) == 403

    # Admin and Veterinario CAN view private animal (uses role.name, not nombre_rol)
    assert animals_api.get_animal(animal_priv.id_animal, db=sqlite_session, current_user=admin).id_animal == animal_priv.id_animal
    assert animals_api.get_animal(animal_priv.id_animal, db=sqlite_session, current_user=vet).id_animal == animal_priv.id_animal

    # List query passes es_publico=None for staff and True for anonymous
    with patch.object(animals_api, "paginate", side_effect=lambda q: q.all()):
        assert len(animals_api.list_animals(db=sqlite_session, current_user=admin)) == 2
        assert len(animals_api.list_animals(db=sqlite_session, current_user=vet)) == 2
        assert len(animals_api.list_animals(db=sqlite_session, current_user=None)) == 1


def test_update_dieta_with_detalles_does_not_crash(sqlite_session):
    _admin, _vet, animal_pub, _animal_priv, prod = _seed_core_refs(sqlite_session)
    dieta = Dieta(
        id_dieta=1,
        nombre_dieta="Dieta base",
        animal_id=animal_pub.id_animal,
        especie_id=None,
    )
    sqlite_session.add(dieta)
    sqlite_session.commit()

    payload = DietaUpdate(
        nombre_dieta="Dieta actualizada",
        detalles=[
            DetalleDietaCreate(
                producto_id=prod.id_producto,
                unidad_medida_id=1,
                cantidad=Decimal("2.50"),
                frecuencia="Diaria",
            )
        ],
    )
    updated = crud_dieta.update_dieta(sqlite_session, dieta, payload)
    assert updated.nombre_dieta == "Dieta actualizada"
    detalles = sqlite_session.query(DetalleDieta).filter_by(dieta_id=dieta.id_dieta).all()
    assert len(detalles) == 1
    assert detalles[0].cantidad == Decimal("2.50")


def test_completar_tarea_tratamiento_allows_both_animal_and_habitat_on_tarea(sqlite_session):
    admin, _vet, animal_pub, _animal_priv, prod = _seed_core_refs(sqlite_session)
    lote = StockLote(
        producto_id=prod.id_producto,
        lote="L-MED-1",
        fecha_caducidad=date.today() + timedelta(days=90),
        cantidad_disponible=Decimal("10.00"),
    )
    tarea = Tarea(
        id_tarea=5,
        titulo="Tratamiento",
        descripcion_tarea="Aplicar dosis",
        tipo_tarea_id=TipoTareaId.TRATAMIENTO_MEDICO,
        animal_id=animal_pub.id_animal,
        habitat_id=animal_pub.habitat_id,
        usuario_asignado_id=admin.id,
        fecha_programada=date.today(),
        is_completed=False,
    )
    sqlite_session.add_all([lote, tarea])
    sqlite_session.commit()

    payload = TareaTratamientoCompletar(
        notas_observaciones="Aplicada sin novedades",
        detalles=[DetalleTratamientoCreate(producto_id=prod.id_producto, cantidad_consumida=Decimal("2.00"))],
    )
    completed = crud_tarea.completar_tarea_tratamiento(sqlite_session, tarea, admin, payload)
    assert completed.is_completed is True


def test_create_default_vet_preserves_existing_password_and_active_state(sqlite_session):
    _admin, vet, _animal_pub, _animal_priv, _prod = _seed_core_refs(sqlite_session)
    sqlite_session.close = MagicMock()

    with patch.object(create_vet, "SessionLocal", return_value=sqlite_session):
        create_vet.create_default_vet()

    refreshed = sqlite_session.query(User).filter_by(email=settings.DEFAULT_VET_EMAIL).one()
    assert refreshed.hashed_password == "existing-custom-password-hash"
    assert refreshed.is_active is False


def test_seeds_does_not_reinject_stock_for_depleted_product_with_existing_lote(sqlite_session):
    _admin, _vet, _animal_pub, _animal_priv, prod = _seed_core_refs(sqlite_session)
    # Mark product stock_actual == 0 WITH an existing depleted StockLote
    prod.stock_actual = Decimal("0.00")
    depleted_lote = StockLote(
        producto_id=prod.id_producto,
        lote="LOTE-CONSUMIDO",
        fecha_caducidad=date.today() + timedelta(days=30),
        cantidad_disponible=Decimal("0.00"),
    )
    sqlite_session.add(depleted_lote)
    sqlite_session.commit()

    sqlite_session.close = MagicMock()
    with patch.object(seeds, "SessionLocal", return_value=sqlite_session):
        seeds.init_db()

    refreshed_prod = sqlite_session.query(Producto).filter_by(id_producto=prod.id_producto).one()
    assert refreshed_prod.stock_actual == Decimal("0.00")
    lotes = sqlite_session.query(StockLote).filter_by(producto_id=prod.id_producto).all()
    assert len(lotes) == 1
    assert lotes[0].lote == "LOTE-CONSUMIDO"
