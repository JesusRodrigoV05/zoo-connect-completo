import logging
from typing import Optional

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    Query,
    UploadFile,
    status,
)
from fastapi_pagination import Page
from fastapi_pagination.ext.sqlalchemy import paginate
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.core.dependencies import (
    get_current_active_user,
    require_inventory_create_product_permission,
    require_inventory_read_permission,
)
from app.core.enums import AuditLogType
from app.core.uploader import delete_from_cloudinary, upload_to_cloudinary
from app.crud import audit as crud_audit
from app.crud import inventario
from app.db.session import get_db
from app.models import inventario as models_inv
from app.models.user import User
from app.schemas import inventario as schemas_inv

router = APIRouter()
logger = logging.getLogger(__name__)


def _get_producto_or_404(id: int, db: Session = Depends(get_db)) -> models_inv.Producto:
    db_obj = inventario.get_producto(db, id)
    if not db_obj:
        raise HTTPException(status_code=404, detail="Producto no encontrado")
    return db_obj


@router.post(
    "/productos",
    response_model=schemas_inv.ProductoOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_inventory_create_product_permission)],
)
def create_producto(
    db: Session = Depends(get_db),
    producto_data_json: str = Form(...),
    file: Optional[UploadFile] = File(
        None, description="La imagen opcional del producto"
    ),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    try:
        producto_in = schemas_inv.ProductoCreate.model_validate_json(producto_data_json)
    except ValidationError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Error en los datos JSON del producto: {e.errors()}",
        )

    photo_url = None
    public_id = None

    if file:
        try:
            upload_result = upload_to_cloudinary(file, folder="/productos")
            photo_url = upload_result.get("secure_url")
            public_id = upload_result.get("public_id")
        except Exception as e:
            raise HTTPException(
                status_code=500, detail=f"Error al subir la imagen: {e}"
            )

    try:
        new_producto = inventario.create_producto(
            db=db, producto_in=producto_in, photo_url=photo_url, public_id=public_id
        )
        background_tasks.add_task(
            crud_audit.create_audit_log,
            event="producto_created",
            log_type=AuditLogType.APPLICATION,
            action="Creación de producto",
            detail=f"Nombre: {producto_in.nombre_producto}",
            user_id=current_user.id,
        )
        return new_producto
    except Exception as e:
        if public_id:
            try:
                delete_from_cloudinary(public_id)
                logger.info(
                    "Rollback de imagen en Cloudinary tras error en BD",
                    extra={"public_id": public_id},
                )
            except Exception as e_cloud:
                logger.exception(
                    "No se pudo hacer rollback de imagen en Cloudinary",
                    extra={"public_id": public_id, "error": str(e_cloud)},
                )
        raise e


@router.get(
    "/productos",
    response_model=Page[schemas_inv.ProductoOut],
    dependencies=[Depends(require_inventory_read_permission)],
)
def list_productos(
    include_inactive: bool = False,
    tipo_producto_id: Optional[int] = Query(
        None, description="Filtrar por ID de tipo de producto"
    ),
    nombre: Optional[str] = Query(None, description="Buscar por nombre del producto"),
    db: Session = Depends(get_db),
):
    query = inventario.get_productos_query(
        db,
        include_inactive=include_inactive,
        tipo_producto_id=tipo_producto_id,
        nombre=nombre,
    )
    return paginate(query)


@router.get(
    "/productos/{id}",
    response_model=schemas_inv.ProductoOut,
    dependencies=[Depends(require_inventory_read_permission)],
)
def get_producto(
    db_obj: models_inv.Producto = Depends(_get_producto_or_404),
):
    return db_obj


@router.put(
    "/productos/{id}",
    response_model=schemas_inv.ProductoOut,
    dependencies=[Depends(require_inventory_create_product_permission)],
)
def update_producto(
    id: int,
    producto_in: schemas_inv.ProductoUpdate,
    db_obj: models_inv.Producto = Depends(_get_producto_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    updated_producto = inventario.update_producto(db, db_obj, producto_in)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="producto_updated",
        log_type=AuditLogType.APPLICATION,
        action="Actualización de producto",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return updated_producto


@router.put(
    "/productos/{id}/imagen",
    response_model=schemas_inv.ProductoOut,
    dependencies=[Depends(require_inventory_create_product_permission)],
)
def update_producto_imagen(
    id: int,
    db_obj: models_inv.Producto = Depends(_get_producto_or_404),
    file: UploadFile = File(
        ..., description="La nueva imagen para reemplazar la anterior"
    ),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    old_public_id = db_obj.public_id
    new_public_id = None

    try:
        upload_result = upload_to_cloudinary(file, folder="/productos")
        new_secure_url = upload_result.get("secure_url")
        new_public_id = upload_result.get("public_id")

        if not new_secure_url or not new_public_id:
            raise HTTPException(
                status_code=500,
                detail="Error en Cloudinary: no se recibieron credenciales",
            )

        db_producto_actualizado = inventario.update_producto_imagen(
            db=db, db_producto=db_obj, photo_url=new_secure_url, public_id=new_public_id
        )
        background_tasks.add_task(
            crud_audit.create_audit_log,
            event="producto_imagen_updated",
            log_type=AuditLogType.APPLICATION,
            action="Actualización de imagen de producto",
            detail=f"Producto ID: {id}",
            user_id=current_user.id,
        )
    except Exception as e:
        if new_public_id:
            delete_from_cloudinary(new_public_id)
        raise HTTPException(
            status_code=500, detail=f"Error al reemplazar la imagen: {e}"
        )

    if old_public_id:
        try:
            delete_from_cloudinary(old_public_id)
        except Exception as e:
            logger.warning(
                "No se pudo eliminar la imagen antigua de Cloudinary",
                extra={"public_id": old_public_id, "error": str(e)},
            )

    return db_producto_actualizado


@router.delete(
    "/productos/{id}",
    response_model=schemas_inv.ProductoOut,
    dependencies=[Depends(require_inventory_create_product_permission)],
)
def soft_delete_producto(
    id: int,
    db_obj: models_inv.Producto = Depends(_get_producto_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    deleted_producto = inventario.delete_producto(db, db_obj)
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="producto_deleted",
        log_type=AuditLogType.APPLICATION,
        action="Eliminación de producto",
        detail=f"ID: {id}",
        user_id=current_user.id,
    )
    return deleted_producto


@router.delete(
    "/productos/{id}/imagen",
    response_model=schemas_inv.ProductoOut,
    dependencies=[Depends(require_inventory_create_product_permission)],
)
def delete_producto_imagen(
    id: int,
    db_obj: models_inv.Producto = Depends(_get_producto_or_404),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user),
    background_tasks: BackgroundTasks = BackgroundTasks(),
):
    public_id_to_delete = db_obj.public_id

    db_producto_actualizado = inventario.update_producto_imagen(
        db=db, db_producto=db_obj, photo_url=None, public_id=None
    )
    background_tasks.add_task(
        crud_audit.create_audit_log,
        event="producto_imagen_deleted",
        log_type=AuditLogType.APPLICATION,
        action="Eliminación de imagen de producto",
        detail=f"Producto ID: {id}",
        user_id=current_user.id,
    )

    if public_id_to_delete:
        try:
            delete_from_cloudinary(public_id_to_delete)
        except Exception as e:
            logger.warning(
                "No se pudo eliminar imagen de Cloudinary",
                extra={"public_id": public_id_to_delete, "error": str(e)},
            )

    return db_producto_actualizado
