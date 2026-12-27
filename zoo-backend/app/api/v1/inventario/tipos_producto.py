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


def _get_tipo_producto_or_404(
    id: int, db: Session = Depends(get_db)
) -> models_inv.TipoProducto:
    db_obj = inventario.get_tipo_producto(db, id)
    if not db_obj:
        raise HTTPException(status_code=404, detail="Tipo de producto no encontrado")
    return db_obj


@router.post(
    "/tipos-producto",
    response_model=schemas_inv.TipoProductoOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def create_tipo_producto(
    tipo_producto_in: schemas_inv.TipoProductoCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    db_obj = inventario.get_tipo_producto_by_nombre(
        db, tipo_producto_in.nombre_tipo_producto
    )
    if db_obj:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El tipo de producto con este nombre ya existe",
        )
    new_tipo = inventario.create_tipo_producto(db, tipo_producto_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="tipo_producto_created",
        log_type=AuditLogType.APPLICATION,
        action="Creación de tipo de producto",
        detail=f"Nombre: {tipo_producto_in.nombre_tipo_producto}",
        user_id=current_user.id,
    )
    return new_tipo


@router.get(
    "/tipos-producto",
    response_model=Page[schemas_inv.TipoProductoOut],
    dependencies=[Depends(require_inventory_read_permission)],
)
def list_tipos_producto(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
):
    query = inventario.get_tipos_producto_query(db, include_inactive)
    return paginate(query)


@router.get(
    "/tipos-producto/{id}",
    response_model=schemas_inv.TipoProductoOut,
    dependencies=[Depends(require_inventory_read_permission)],
)
def get_tipo_producto(
    db_obj: models_inv.TipoProducto = Depends(_get_tipo_producto_or_404),
):
    return db_obj


@router.put(
    "/tipos-producto/{id}",
    response_model=schemas_inv.TipoProductoOut,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def update_tipo_producto(
    id: int,
    tipo_producto_in: schemas_inv.TipoProductoUpdate,
    db_obj: models_inv.TipoProducto = Depends(_get_tipo_producto_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    updated_tipo = inventario.update_tipo_producto(db, db_obj, tipo_producto_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="tipo_producto_updated",
        log_type=AuditLogType.APPLICATION,
        action="Actualización de tipo de producto",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return updated_tipo


@router.delete(
    "/tipos-producto/{id}",
    response_model=schemas_inv.TipoProductoOut,
    dependencies=[Depends(require_inventory_manage_permission)],
)
def soft_delete_tipo_producto(
    id: int,
    db_obj: models_inv.TipoProducto = Depends(_get_tipo_producto_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    deleted_tipo = inventario.delete_tipo_producto(db, db_obj)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="tipo_producto_deleted",
        log_type=AuditLogType.APPLICATION,
        action="Eliminación de tipo de producto",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return deleted_tipo
