"""Regression tests for Wave 4 Backend MEDIUM/LOW fixes (T9)."""
import asyncio
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session as SASession

from app.api.v1 import surveys as surveys_api
from app.core import email_service
from app.core.enums import RolId, UserRole
from app.core.report_service import env as report_env
from app.crud import survey as crud_survey
from app.crud import transacciones as crud_trans
from app.db.base import Base
import app.models  # noqa: F401
from app.models.survey import (
    Encuesta,
    OpcionEncuesta,
    ParticipacionEncuesta,
    PreguntaEncuesta,
    RespuestaUsuario,
)
from app.models.inventario import (
    Producto,
    Proveedor,
    StockLote,
    TipoProducto,
    UnidadMedida,
)
from app.models.role import Role
from app.models.user import User
from app.schemas.animal import EspecieUpdate, HabitatUpdate
from app.schemas.transacciones import DetalleEntradaCreate, EntradaInventarioCreate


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


def test_survey_stats_ignores_incomplete_participations_and_404s_missing(db):
    role = Role(id=RolId.ADMIN, name=UserRole.ADMINISTRADOR.value)
    user = User(id=1, email="a@z.test", username="a", hashed_password="h", is_active=True, role_id=RolId.ADMIN)
    now = datetime.now(timezone.utc)
    encuesta = Encuesta(
        id_encuesta=1,
        titulo="Satisfaccion",
        descripcion="d",
        fecha_inicio=now - timedelta(days=1),
        fecha_fin=now + timedelta(days=5),
        is_active=True,
        usuario_creador_id=1,
    )
    pregunta = PreguntaEncuesta(id_pregunta=1, encuesta_id=1, texto_pregunta="Calidad?", es_opcion_unica=True, orden=1)
    opcion = OpcionEncuesta(id_opcion=1, pregunta_id=1, texto_opcion="Excelente", orden=1)
    part_done = ParticipacionEncuesta(id_participacion=1, encuesta_id=1, usuario_id=1, fecha_participacion=now, completada=True)
    part_draft = ParticipacionEncuesta(id_participacion=2, encuesta_id=1, usuario_id=1, fecha_participacion=now, completada=False)
    resp_done = RespuestaUsuario(id_respuesta=1, participacion_id=1, pregunta_id=1, opcion_id=1)
    resp_draft = RespuestaUsuario(id_respuesta=2, participacion_id=2, pregunta_id=1, opcion_id=1)
    db.add_all([role, user, encuesta, pregunta, opcion, part_done, part_draft, resp_done, resp_draft])
    db.commit()

    stats = crud_survey.get_survey_stats(db, 1)
    assert stats["total_participaciones"] == 1
    assert stats["estadisticas_preguntas"]["1"]["opciones"]["1"]["conteo_respuestas"] == 1

    with pytest.raises(HTTPException) as exc:
        surveys_api.get_survey_stats(999, db=db)
    assert exc.value.status_code == 404


def test_create_entrada_deduplicates_same_new_stock_lote_in_tx(db):
    role = Role(id=RolId.ADMIN, name=UserRole.ADMINISTRADOR.value)
    user = User(id=1, email="a@z.test", username="a", hashed_password="h", is_active=True, role_id=RolId.ADMIN)
    tp = TipoProducto(id_tipo_producto=1, nombre_tipo_producto="Alimento")
    um = UnidadMedida(id_unidad=1, nombre_unidad="Kilogramo", abreviatura="kg")
    prov = Proveedor(id_proveedor=1, nombre_proveedor="Prov", is_active=True)
    prod = Producto(
        id_producto=1,
        nombre_producto="Carne",
        tipo_producto_id=1,
        unidad_medida_id=1,
        stock_actual=Decimal("0.00"),
        stock_minimo=Decimal("1.00"),
        is_active=True,
    )
    db.add_all([role, user, tp, um, prov, prod])
    db.commit()

    exp = date.today() + timedelta(days=60)
    payload = EntradaInventarioCreate(
        proveedor_id=1,
        detalles=[
            DetalleEntradaCreate(producto_id=1, cantidad_entrada=Decimal("5.00"), lote="L-NEW-1", fecha_caducidad=exp),
            DetalleEntradaCreate(producto_id=1, cantidad_entrada=Decimal("7.50"), lote="L-NEW-1", fecha_caducidad=exp),
        ],
    )
    crud_trans.create_entrada_inventario(db, payload, usuario_id=1)

    lotes = db.query(StockLote).filter_by(producto_id=1, lote="L-NEW-1").all()
    assert len(lotes) == 1
    assert lotes[0].cantidad_disponible == Decimal("12.50")


def test_kardex_template_renders_single_minus_for_salida():
    tpl = report_env.get_template("inventario/kardex.html")
    rendered = tpl.render(
        fecha_inicio="01/01/2026",
        fecha_fin="31/01/2026",
        logo_path="file:///logo.png",
        css_path="file:///styles.css",
        fecha_generacion="01/01/2026 10:00",
        empresa="ZooConnect",
        usuario_generador="admin@z.test",
        movimientos=[
            {
                "fecha": "01/01/2026 10:00",
                "tipo": "Salida",
                "producto": "Carne",
                "cantidad": "-10.00",
                "usuario": "admin@z.test",
                "detalle": "Consumo",
            }
        ],
    )
    assert "-10.00" in rendered
    assert "--10.00" not in rendered


def test_partial_update_schemas_and_no_duplicate_definitions():
    esp = EspecieUpdate(nombre_especie="Nuevo")
    hab = HabitatUpdate(nombre_habitat="Nuevo")
    assert esp.is_active is None
    assert hab.is_active is None

    base = Path(__file__).resolve().parent.parent / "app" / "schemas"
    tarea_src = (base / "tarea.py").read_text(encoding="utf-8")
    dash_src = (base / "dashboard.py").read_text(encoding="utf-8")
    assert tarea_src.count("class TareaOut(") == 1
    assert dash_src.count("resumen:") == 1


def test_requirements_includes_weasyprint():
    req_path = Path(__file__).resolve().parent.parent / "requirements.txt"
    assert "weasyprint==68.1" in req_path.read_text(encoding="utf-8")


def test_email_service_escapes_username_and_fixes_closing_tag():
    captured = {}

    async def fake_send(msg):
        captured["body"] = msg.body

    with patch.object(email_service.fm, "send_message", new=AsyncMock(side_effect=fake_send)):
        asyncio.run(
            email_service.send_password_reset_email(
                email_to="user@example.com",
                token="abc",
                username="<script>alert(1)</script>",
            )
        )

    assert "<script>" not in captured["body"]
    assert "&lt;script&gt;" in captured["body"]
    assert "</sppan>" not in captured["body"]
