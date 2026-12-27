import {
  CreateProducto,
  CreateProveedor,
  CreateTipoProducto,
  CreateUnidadMedida,
  Producto,
  Proveedor,
  TipoProducto,
  UnidadMedida,
  UpdateProducto,
  UpdateProveedor,
  UpdateTipoProducto,
  UpdateUnidadMedida,
} from "../models/productos.model";

export interface TipoProductoBackend {
  id_tipo_producto: number;
  nombre_tipo_producto: string;
  descripcion_tipo_producto: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TipoProductoCreatePayload {
  nombre_tipo_producto: string;
  descripcion_tipo_producto?: string;
}

export interface TipoProductoUpdatePayload {
  nombre_tipo_producto?: string;
  descripcion_tipo_producto?: string;
  is_active?: boolean;
}

export interface UnidadMedidaBackend {
  id_unidad: number;
  nombre_unidad: string;
  abreviatura: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface UnidadMedidaCreatePayload {
  nombre_unidad: string;
  abreviatura: string;
}

export interface UnidadMedidaUpdatePayload {
  nombre_unidad?: string;
  abreviatura?: string;
  is_active?: boolean;
}

export interface ProveedorBackend {
  id_proveedor: number;
  nombre_proveedor: string;
  telefono_proveedor?: string;
  email_proveedor?: string;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ProveedorCreatePayload {
  nombre_proveedor: string;
  telefono_proveedor?: string;
  email_proveedor?: string;
}

export interface ProveedorUpdatePayload {
  nombre_proveedor?: string;
  telefono_proveedor?: string;
  email_proveedor?: string;
  is_active?: boolean;
}

export interface ProductoBackend {
  id_producto: number;
  nombre_producto: string;
  descripcion_producto?: string;
  stock_minimo: number | string;
  stock_actual: number | string;
  photo_url?: string;
  is_active: boolean;
  public_id?: string;
  tipo_producto_id: number;
  unidad_medida_id: number;
  tipo_producto: TipoProductoBackend;
  unidad_medida: UnidadMedidaBackend;
}

export interface ProductoCreatePayload {
  nombre_producto: string;
  descripcion_producto?: string;
  stock_minimo: number;
  tipo_producto_id: number;
  unidad_medida_id: number;
}

export interface ProductoUpdatePayload {
  nombre_producto?: string;
  descripcion_producto?: string;
  stock_minimo?: number;
  tipo_producto_id?: number;
  unidad_medida_id?: number;
  is_active?: boolean;
}

export class TipoProductoAdapter {
  static fromBackend(data: TipoProductoBackend): TipoProducto {
    return {
      id: data.id_tipo_producto,
      nombre: data.nombre_tipo_producto,
      descripcion: data.descripcion_tipo_producto,
      isActive: data.is_active,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static toCreate(data: CreateTipoProducto): TipoProductoCreatePayload {
    return {
      nombre_tipo_producto: data.nombre,
      descripcion_tipo_producto: data.descripcion,
    };
  }

  static toUpdate(data: UpdateTipoProducto): TipoProductoUpdatePayload {
    return {
      nombre_tipo_producto: data.nombre,
      descripcion_tipo_producto: data.descripcion,
      is_active: data.isActive,
    };
  }
}

export class UnidadMedidaAdapter {
  static fromBackend(data: UnidadMedidaBackend): UnidadMedida {
    return {
      id: data.id_unidad,
      nombre: data.nombre_unidad,
      abreviatura: data.abreviatura,
      isActive: data.is_active,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static toCreate(data: CreateUnidadMedida): UnidadMedidaCreatePayload {
    return {
      nombre_unidad: data.nombre,
      abreviatura: data.abreviatura,
    };
  }

  static toUpdate(data: UpdateUnidadMedida): UnidadMedidaUpdatePayload {
    return {
      nombre_unidad: data.nombre,
      abreviatura: data.abreviatura,
      is_active: data.isActive,
    };
  }
}

export class ProveedorAdapter {
  static fromBackend(data: ProveedorBackend): Proveedor {
    return {
      id: data.id_proveedor,
      nombre: data.nombre_proveedor,
      telefono: data.telefono_proveedor ?? "",
      email: data.email_proveedor ?? "",
      isActive: data.is_active,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static toCreate(data: CreateProveedor): ProveedorCreatePayload {
    return {
      nombre_proveedor: data.nombre,
      telefono_proveedor: data.telefono,
      email_proveedor: data.email,
    };
  }

  static toUpdate(data: UpdateProveedor): ProveedorUpdatePayload {
    return {
      nombre_proveedor: data.nombre,
      telefono_proveedor: data.telefono,
      email_proveedor: data.email,
      is_active: data.isActive,
    };
  }
}

export class ProductoAdapter {
  static fromBackend(data: ProductoBackend): Producto {
    return {
      id: data.id_producto,
      nombre: data.nombre_producto,
      descripcion: data.descripcion_producto ?? "",
      stockMinimo: Number(data.stock_minimo),
      stockActual: Number(data.stock_actual),
      photoUrl: data.photo_url,
      isActive: data.is_active,
      publicId: data.public_id,
      tipoProductoId: data.tipo_producto_id,
      unidadMedidaId: data.unidad_medida_id,
      tipoProducto: TipoProductoAdapter.fromBackend(data.tipo_producto),
      unidadMedida: UnidadMedidaAdapter.fromBackend(data.unidad_medida),
    };
  }

  static toCreate(data: CreateProducto): ProductoCreatePayload {
    return {
      nombre_producto: data.nombre,
      descripcion_producto: data.descripcion,
      stock_minimo: data.stockMinimo,
      tipo_producto_id: data.tipoProductoId,
      unidad_medida_id: data.unidadMedidaId,
    };
  }

  static toUpdate(data: UpdateProducto): ProductoUpdatePayload {
    return {
      nombre_producto: data.nombre,
      descripcion_producto: data.descripcion,
      stock_minimo: data.stockMinimo,
      tipo_producto_id: data.tipoProductoId,
      unidad_medida_id: data.unidadMedidaId,
      is_active: data.isActive,
    };
  }
}
