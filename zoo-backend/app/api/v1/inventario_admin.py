from fastapi import APIRouter

from app.api.v1.inventario import (
    productos,
    proveedores,
    tipos_producto,
    unidades_medida,
)

router = APIRouter()
router.include_router(tipos_producto.router)
router.include_router(unidades_medida.router)
router.include_router(proveedores.router)
router.include_router(productos.router)
