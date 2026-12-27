import logging
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session
from datetime import date, datetime, timedelta, timezone
from croniter import croniter

logger = logging.getLogger(__name__)
from app.core.config import settings
from app.db.session import SessionLocal
from app.models.audit_log import AuditLog
from app.models.password_reset_token import PasswordResetToken
from app.models.refresh_token import RefreshToken
from app.models.tarea import TareaRecurrente, Tarea
from app.models.user import User

def generar_tareas_diarias():

    db: Session = SessionLocal()
    logger.info("[%s] Iniciando job: 'generar_tareas_diarias'...", datetime.now())

    try:
        today = date.today()
        
        #obtener plantillas activas
        plantillas = db.query(TareaRecurrente).filter(
            TareaRecurrente.is_active == True
        ).all()

        tareas_creadas_count = 0
        errores_count = 0

        for plantilla in plantillas:
            try:
                midnight_today = datetime(today.year, today.month, today.day, 0, 0)
                base_time = midnight_today - timedelta(seconds=1) 
                
                cron = croniter(plantilla.frecuencia_cron, base_time)
                next_run = cron.get_next(datetime)

                if next_run.date() != today:
                    continue

                tarea_existente = db.query(Tarea).filter(
                    Tarea.tarea_recurrente_id == plantilla.id_tarea_recurrente,
                    Tarea.fecha_programada == today
                ).first()

                if tarea_existente:
                    continue

                logger.debug(" + Creando tarea automatica: '%s'...", plantilla.titulo_plantilla)

                nueva_tarea = Tarea(
                    titulo=plantilla.titulo_plantilla,
                    descripcion_tarea=plantilla.descripcion_plantilla,
                    tipo_tarea_id=plantilla.tipo_tarea_id,
                    animal_id=plantilla.animal_id,
                    habitat_id=plantilla.habitat_id,
                    tarea_recurrente_id=plantilla.id_tarea_recurrente,
                    fecha_programada=today,
                    usuario_asignado_id=plantilla.usuario_asignado_id, 
                    
                    is_completed=False
                )

                db.add(nueva_tarea)
                db.commit() 
                tareas_creadas_count += 1

            except Exception as e_inner:
                db.rollback()
                errores_count += 1
                logger.error("Error procesando plantilla ID %s: %s", plantilla.id_tarea_recurrente, e_inner)
                continue

        logger.info("Job completado. Creadas: %s. Errores: %s", tareas_creadas_count, errores_count)

    except Exception as e:
        logger.exception("El job 'generar_tareas_diarias' fallo a nivel general")
    
    finally:
        db.close()


def limpiar_usuarios_no_verificados(db: Session | None = None) -> int:
    owns_session = db is None
    if db is None:
        db = SessionLocal()

    now_utc = datetime.now(timezone.utc)
    retention_minutes = max(getattr(settings, "SMS_OTP_EXPIRE_MINUTES", 10), 30)
    cutoff_utc = now_utc - timedelta(minutes=retention_minutes)

    logger.info("[%s] Iniciando job: 'limpiar_usuarios_no_verificados'...", now_utc)

    try:
        usuarios_expirados = (
            db.query(User)
            .filter(
                User.phone_verified.is_(False),
                User.email_verified.is_(False),
                or_(
                    and_(
                        User.sms_otp_expires_at.isnot(None),
                        User.sms_otp_expires_at < now_utc,
                    ),
                    and_(
                        User.sms_otp_expires_at.is_(None),
                        User.created_at < cutoff_utc,
                    ),
                ),
            )
            .all()
        )

        eliminados = len(usuarios_expirados)
        if eliminados:
            user_ids = [usuario.id for usuario in usuarios_expirados]
            db.query(AuditLog).filter(AuditLog.user_id.in_(user_ids)).update(
                {AuditLog.user_id: None},
                synchronize_session=False,
            )
            db.query(RefreshToken).filter(RefreshToken.user_id.in_(user_ids)).delete(
                synchronize_session=False
            )
            db.query(PasswordResetToken).filter(
                PasswordResetToken.user_id.in_(user_ids)
            ).delete(synchronize_session=False)
            for usuario in usuarios_expirados:
                db.delete(usuario)
            db.commit()

        logger.info("Job 'limpiar_usuarios_no_verificados' completado. Eliminados: %s", eliminados)
        return eliminados
    except Exception:
        db.rollback()
        logger.exception("El job 'limpiar_usuarios_no_verificados' fallo")
        return 0
    finally:
        if owns_session:
            db.close()
