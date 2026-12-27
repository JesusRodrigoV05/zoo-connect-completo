from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi_pagination import Page
from fastapi_pagination.ext.sqlalchemy import paginate
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_active_user,
    require_inventory_manage_permission,
    require_inventory_read_permission,
)
from app.core.enums import AuditLogType
from app.crud import audit as crud_audit
from app.crud import inventario
from app.db.session import get_db
from app.models import inventario as models_inv
from app.models.user import User
from app.schemas import inventario as schemas_inv

router = APIRouter()


def _get_unidad_medida_or_404(
    id: int, db: Session = Depends(get_db)
) -> models_inv.UnidadMedida:
    db_obj = inventario.get_unidad_medida(db, id)
    if not db_obj:
        raise HTTPException(status_code=404, detail="Unidad de medida no encontrada")
    return db_obj


@router.post(
    "/unidades-medida",
    response_model=schemas_inv.UnidadMedidaOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def create_unidad_medida(
    unidad_in: schemas_inv.UnidadMedidaCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    new_unidad = inventario.create_unidad_medida(db, unidad_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="unidad_medida_created",
        log_type=AuditLogType.APPLICATION,
        action="Creación de unidad de medida",
        detail=f"Nombre: {unidad_in.nombre_unidad}",
        user_id=current_user.id,
    )
    return new_unidad


@router.get(
    "/unidades-medida",
    response_model=Page[schemas_inv.UnidadMedidaOut],
    dependencies=[Depends(require_inventory_read_permission)],
)
def list_unidades_medida(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
):
    query = inventario.get_unidades_medida_query(db, include_inactive)
    return paginate(query)


@router.get(
    "/unidades-medida/{id}",
    response_model=schemas_inv.UnidadMedidaOut,
    dependencies=[Depends(require_inventory_read_permission)],
)
def get_unidad_medida(
    db_obj: models_inv.UnidadMedida = Depends(_get_unidad_medida_or_404),
):
    return db_obj


@router.put(
    "/unidades-medida/{id}",
    response_model=schemas_inv.UnidadMedidaOut,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def update_unidad_medida(
    id: int,
    unidad_in: schemas_inv.UnidadMedidaUpdate,
    db_obj: models_inv.UnidadMedida = Depends(_get_unidad_medida_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    updated_unidad = inventario.update_unidad_medida(db, db_obj, unidad_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="unidad_medida_updated",
        log_type=AuditLogType.APPLICATION,
        action="Actualización de unidad de medida",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return updated_unidad


@router.delete(
    "/unidades-medida/{id}",
    response_model=schemas_inv.UnidadMedidaOut,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def soft_delete_unidad_medida(
    id: int,
    db_obj: models_inv.UnidadMedida = Depends(_get_unidad_medida_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    deleted_unidad = inventario.delete_unidad_medida(db, db_obj)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="unidad_medida_deleted",
        log_type=AuditLogType.APPLICATION,
        action="Eliminación de unidad de medida",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return deleted_unidad
