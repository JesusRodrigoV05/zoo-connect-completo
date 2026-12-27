import os

from pathlib import Path
from datetime import datetime, date
from typing import List, Optional
from jinja2 import Environment, FileSystemLoader, select_autoescape
try:
    from weasyprint import HTML, CSS
    WEASYPRINT_AVAILABLE = True
except Exception:
    HTML = None
    CSS = None
    WEASYPRINT_AVAILABLE = False

from sqlalchemy.orm import Session
from sqlalchemy import func, text

from app.models.tarea import Tarea
from app.models.user import User
from app.models import veterinario as models_vet
from app.models import inventario as models_inv
from app.crud import veterinario as crud_vet
from app.crud import transacciones as crud_trans

BASE_DIR = Path(__file__).resolve().parent.parent 
TEMPLATE_DIR = BASE_DIR / "templates"
STATIC_DIR = BASE_DIR / "templates" / "assets"
CSS_DIR = BASE_DIR / "templates" / "css"

env = Environment(
    loader=FileSystemLoader(str(TEMPLATE_DIR)),
    autoescape=select_autoescape(["html", "xml"]),
)


def _safe_text(value) -> str:
    if value is None:
        return ""
    return str(value)


def _escape_pdf_text(text: str) -> str:
    latin = text.encode("latin-1", errors="replace").decode("latin-1")
    return latin.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_fallback_pdf(
    title: str,
    sections: list[tuple[str, str]],
    tables: list[tuple[str, list[list[str]]]] | None = None,
) -> bytes:
    lines: list[str] = [title, ""]
    for heading, body in sections:
        lines.append(heading)
        lines.append(_safe_text(body))
        lines.append("")

    for table_title, table_data in tables or []:
        lines.append(table_title)
        for row in table_data:
            lines.append(" | ".join(_safe_text(cell) for cell in row))
        lines.append("")

    # Build a minimal valid PDF-1.4 document using Helvetica with zero external dependencies.
    content_cmds = ["BT", "/F1 10 Tf", "50 750 Td", "14 TL"]
    for idx, line in enumerate(lines[:50]):
        escaped = _escape_pdf_text(line[:110])
        if idx == 0:
            content_cmds.append(f"({escaped}) Tj")
        else:
            content_cmds.append(f"T* ({escaped}) Tj")
    content_cmds.append("ET")
    stream_bytes = "\n".join(content_cmds).encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream\nendobj\n"
        ),
    ]

    output = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(len(output))
        output.extend(obj)

    xref_offset = len(output)
    output.extend(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    output.extend(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        output.extend(f"{offset:010d} 00000 n \n".encode("ascii"))

    output.extend(
        (
            f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_offset}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(output)


def _build_diario_fallback_pdf(context: dict) -> bytes:
    tareas_data = context.get("tareas", [])
    table_data = [["Hora", "Descripcion", "Zona", "Asignado a", "Estado"]]
    for tarea in tareas_data:
        table_data.append([
            _safe_text(tarea.get("hora")),
            _safe_text(tarea.get("descripcion")),
            _safe_text(tarea.get("zona")),
            _safe_text(tarea.get("asignado_a")),
            _safe_text(tarea.get("estado")),
        ])

    sections = [
        ("Usuario generador", _safe_text(context.get("usuario_generador"))),
        (
            "Resumen",
            "Tareas totales: " + _safe_text(context.get("tareas_total"))
            + " | Completadas: " + _safe_text(context.get("tareas_completadas"))
            + " | Pendientes: " + _safe_text(context.get("tareas_pendientes")),
        ),
        (
            "Alertas",
            "Tareas sin asignar o vencidas: " + _safe_text(len(context.get("alertas_tareas", []))),
        ),
    ]
    return _build_fallback_pdf("Diario Operativo", sections, [("Tareas", table_data)])


def _build_ficha_fallback_pdf(context: dict) -> bytes:
    historial = context.get("historial", {})
    animal = context.get("animal", {})
    recetas = context.get("recetas", [])

    table_data = [["Producto", "Dosis", "Unidad", "Frecuencia", "Duracion"]]
    for receta in recetas:
        table_data.append([
            _safe_text(receta.get("producto")),
            _safe_text(receta.get("dosis")),
            _safe_text(receta.get("unidad")),
            _safe_text(receta.get("frecuencia")),
            _safe_text(receta.get("duracion")),
        ])

    sections = [
        ("Usuario generador", _safe_text(context.get("usuario_generador"))),
        (
            "Informacion de la atencion",
            "Fecha: " + _safe_text(historial.get("fecha"))
            + " | Veterinario: " + _safe_text(historial.get("veterinario")),
        ),
        (
            "Animal",
            "Nombre: " + _safe_text(animal.get("nombre"))
            + " | Especie: " + _safe_text(animal.get("especie"))
            + " | Sexo: " + _safe_text(animal.get("sexo"))
            + " | Edad: " + _safe_text(animal.get("edad")),
        ),
        (
            "Diagnostico",
            "Presuntivo: " + _safe_text(historial.get("diagnostico_presuntivo"))
            + " | Definitivo: " + _safe_text(historial.get("diagnostico_definitivo")),
        ),
    ]
    return _build_fallback_pdf("Ficha Clinica", sections, [("Recetas", table_data)])


def _build_kardex_fallback_pdf(context: dict) -> bytes:
    movimientos = context.get("movimientos", [])
    table_data = [["Fecha", "Tipo", "Producto", "Cantidad", "Usuario", "Detalle"]]
    for movimiento in movimientos:
        table_data.append([
            _safe_text(movimiento.get("fecha")),
            _safe_text(movimiento.get("tipo")),
            _safe_text(movimiento.get("producto")),
            _safe_text(movimiento.get("cantidad")),
            _safe_text(movimiento.get("usuario")),
            _safe_text(movimiento.get("detalle")),
        ])

    sections = [
        ("Usuario generador", _safe_text(context.get("usuario_generador"))),
        (
            "Rango de fechas",
            "Desde: " + _safe_text(context.get("fecha_inicio"))
            + " | Hasta: " + _safe_text(context.get("fecha_fin")),
        ),
    ]
    return _build_fallback_pdf("Kardex de Inventario", sections, [("Movimientos", table_data)])


class ReportService:

    @staticmethod
    def _render_pdf(template_name: str, context: dict) -> bytes:
        context["logo_path"] = f"file://{STATIC_DIR}/logo.png"
        context["css_path"] = f"file://{CSS_DIR}/styles.css"
        context["fecha_generacion"] = datetime.now().strftime("%d/%m/%Y %H:%M")
        context["empresa"] = "ZooConnect"

        if WEASYPRINT_AVAILABLE and HTML is not None:
            template = env.get_template(template_name)
            html_string = template.render(context)
            return HTML(string=html_string, base_url=str(BASE_DIR)).write_pdf()

        if template_name == "operativo/diario.html":
            return _build_diario_fallback_pdf(context)
        if template_name == "veterinaria/ficha_clinica.html":
            return _build_ficha_fallback_pdf(context)
        if template_name == "inventario/kardex.html":
            return _build_kardex_fallback_pdf(context)

        raise RuntimeError(f"No hay un motor PDF disponible para renderizar {template_name}")


    @classmethod
    def generate_diario_operativo(cls, db: Session, fecha: date, usuario_solicitante: User) -> bytes:
        
        tareas = db.query(Tarea).filter(Tarea.fecha_programada == fecha).all()

        total = len(tareas)
        completadas = sum(1 for t in tareas if t.is_completed)
        pendientes = total - completadas
        
        alertas = [t for t in tareas if not t.is_completed and not t.usuario_asignado_id]

        tareas_data = []
        for t in tareas:
            estado_str = "Completada" if t.is_completed else "Pendiente"
            asignado = t.usuario_asignado.email if t.usuario_asignado else "SIN ASIGNAR"
            ubicacion = f"{t.habitat.nombre_habitat}" if t.habitat else (t.animal.nombre_animal if t.animal else "General")

            tareas_data.append({
                "hora": "08:00",
                "descripcion": t.titulo,
                "zona": ubicacion,
                "asignado_a": asignado,
                "estado": estado_str
            })

        context = {
            "usuario_generador": usuario_solicitante.email,
            "tareas_total": total,
            "tareas_completadas": completadas,
            "tareas_pendientes": pendientes,
            "alertas_tareas": alertas,
            "tareas": tareas_data
        }

        return cls._render_pdf("operativo/diario.html", context)

    @classmethod
    def generate_ficha_clinica(cls, db: Session, historial_id: int, usuario_solicitante: User) -> bytes:
        
        historial = crud_vet.get_historial(db, historial_id)
        if not historial:
            raise ValueError("Historial no encontrado")

        animal = historial.animal
        
        recetas_data = []
        for r in historial.recetas:
            recetas_data.append({
                "producto": r.producto.nombre_producto,
                "dosis": r.dosis,
                "unidad": r.unidad_medida.abreviatura if r.unidad_medida else "u",
                "frecuencia": r.frecuencia,
                "duracion": r.duracion_dias
            })

        context = {
            "usuario_generador": usuario_solicitante.email,
            "historial": {
                "id": historial.id_historial,
                "fecha": historial.fecha_atencion.strftime("%d/%m/%Y"),
                "veterinario": historial.veterinario.email,
                "anamnesis": historial.anamnesis,
                "peso": historial.peso_actual,
                "temperatura": historial.temperatura,
                "fc": historial.frecuencia_cardiaca,
                "fr": historial.frecuencia_respiratoria,
                "observaciones_fisicas": historial.examen_fisico_obs,
                "diagnostico_presuntivo": historial.diagnostico_presuntivo,
                "diagnostico_definitivo": historial.diagnostico_definitivo
            },
            "animal": {
                "nombre": animal.nombre_animal,
                "especie": animal.especie.nombre_especie,
                "sexo": "Macho" if animal.genero else "Hembra",
                "edad": f"{animal.age} años" if animal.age else "Desc."
            },
            "recetas": recetas_data
        }

        return cls._render_pdf("veterinaria/ficha_clinica.html", context)


    @classmethod
    def generate_kardex(cls, db: Session, start_date: date, end_date: date, usuario_solicitante: User) -> bytes:
        
        entradas = db.query(models_inv.EntradaInventario).filter(
            func.date(models_inv.EntradaInventario.fecha_entrada) >= start_date,
            func.date(models_inv.EntradaInventario.fecha_entrada) <= end_date
        ).all()


        salidas = db.query(models_inv.Salida).filter(
            func.date(models_inv.Salida.fecha_salida) >= start_date,
            func.date(models_inv.Salida.fecha_salida) <= end_date
        ).all()

        movimientos = []

        for ent in entradas:
            for det in ent.detalles:
                movimientos.append({
                    "fecha_obj": ent.fecha_entrada,
                    "fecha": ent.fecha_entrada.strftime("%d/%m/%Y %H:%M"),
                    "tipo": "Entrada",
                    "producto": det.producto.nombre_producto,
                    "cantidad": f"+{det.cantidad_entrada}",
                    "usuario": ent.usuario.email,
                    "detalle": f"Prov: {ent.proveedor.nombre_proveedor} | Lote: {det.lote}"
                })

        for sal in salidas:
            for det in sal.detalles:
                destino = ""
                if det.animal: destino = f"Animal: {det.animal.nombre_animal}"
                elif det.habitat: destino = f"Hábitat: {det.habitat.nombre_habitat}"
                
                movimientos.append({
                    "fecha_obj": sal.fecha_salida,
                    "fecha": sal.fecha_salida.strftime("%d/%m/%Y %H:%M"),
                    "tipo": "Salida",
                    "producto": det.producto.nombre_producto,
                    "cantidad": f"-{det.cantidad_salida}",
                    "usuario": sal.usuario.email,
                    "detalle": f"Tipo: {sal.tipo_salida.nombre_tipo_salida} | {destino}"
                })

        movimientos.sort(key=lambda x: x["fecha_obj"], reverse=True)

        context = {
            "usuario_generador": usuario_solicitante.email,
            "fecha_inicio": start_date.strftime("%d/%m/%Y"),
            "fecha_fin": end_date.strftime("%d/%m/%Y"),
            "movimientos": movimientos
        }

        return cls._render_pdf("inventario/kardex.html", context)
