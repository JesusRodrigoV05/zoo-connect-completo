from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi_pagination import Page
from fastapi_pagination.ext.sqlalchemy import paginate
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_active_user,
    require_inventory_create_supplier_permission,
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


def _get_proveedor_or_404(
    id: int, db: Session = Depends(get_db)
) -> models_inv.Proveedor:
    db_obj = inventario.get_proveedor(db, id)
    if not db_obj:
        raise HTTPException(status_code=404, detail="Proveedor no encontrado")
    return db_obj


@router.post(
    "/proveedores",
    response_model=schemas_inv.ProveedorOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_inventory_create_supplier_permission)],
)
def create_proveedor(
    proveedor_in: schemas_inv.ProveedorCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    new_proveedor = inventario.create_proveedor(db, proveedor_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="proveedor_created",
        log_type=AuditLogType.APPLICATION,
        action="Creación de proveedor",
        detail=f"Nombre: {proveedor_in.nombre_proveedor}",
        user_id=current_user.id,
    )
    return new_proveedor


@router.get(
    "/proveedores",
    response_model=Page[schemas_inv.ProveedorOut],
    dependencies=[Depends(require_inventory_read_permission)],
)
def list_proveedores(
    include_inactive: bool = False,
    db: Session = Depends(get_db),
):
    query = inventario.get_proveedores_query(db, include_inactive)
    return paginate(query)


@router.get(
    "/proveedores/{id}",
    response_model=schemas_inv.ProveedorOut,
    dependencies=[Depends(require_inventory_read_permission)],
)
def get_proveedor(
    db_obj: models_inv.Proveedor = Depends(_get_proveedor_or_404),
):
    return db_obj


@router.put(
    "/proveedores/{id}",
    response_model=schemas_inv.ProveedorOut,
    dependencies=[Depends(require_inventory_create_supplier_permission)],
)
def update_proveedor(
    id: int,
    proveedor_in: schemas_inv.ProveedorUpdate,
    db_obj: models_inv.Proveedor = Depends(_get_proveedor_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    updated_proveedor = inventario.update_proveedor(db, db_obj, proveedor_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="proveedor_updated",
        log_type=AuditLogType.APPLICATION,
        action="Actualización de proveedor",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return updated_proveedor


@router.delete(
    "/proveedores/{id}",
    response_model=schemas_inv.ProveedorOut,
    dependencies=[Depends(require_inventory_create_supplier_permission)],
)
def soft_delete_proveedor(
    id: int,
    db_obj: models_inv.Proveedor = Depends(_get_proveedor_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    deleted_proveedor = inventario.delete_proveedor(db, db_obj)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="proveedor_deleted",
        log_type=AuditLogType.APPLICATION,
        action="Eliminación de proveedor",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return deleted_proveedor
