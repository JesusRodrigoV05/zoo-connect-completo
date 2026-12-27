import {
  CreateEntradaRequest,
  CreateSalidaRequest,
  CreateTipoSalida,
  EntradaInventario,
  SalidaInventario,
  TipoSalida,
  UpdateTipoSalida,
} from "../models/entradas-salidas/transacciones.model";
import {
  ProductoAdapter,
  ProductoBackend,
  ProveedorAdapter,
  ProveedorBackend,
} from "./producto.adapter";

export interface TipoSalidaBackend {
  id_tipo_salida: number;
  nombre_tipo_salida: string;
  descripcion_tipo_salida?: string;
  is_active: boolean;
}

export interface TipoSalidaCreatePayload {
  nombre_tipo_salida: string;
  descripcion_tipo_salida?: string;
}

export interface TipoSalidaUpdatePayload {
  nombre_tipo_salida?: string;
  descripcion_tipo_salida?: string;
  is_active?: boolean;
}

export interface EntradaDetalleBackend {
  id_detalle_entrada: number;
  producto_id: number;
  producto?: ProductoBackend;
  cantidad_entrada: number | string;
  fecha_caducidad?: string;
  lote?: string;
}

export interface EntradaBackend {
  id_entrada_inventario: number;
  fecha_entrada: string;
  usuario_id: string;
  proveedor_id?: number;
  proveedor?: ProveedorBackend;
  detalles?: EntradaDetalleBackend[];
}

export interface EntradaCreatePayload {
  proveedor_id?: number;
  detalles: {
    producto_id: number;
    cantidad_entrada: number;
    fecha_caducidad?: string;
    lote?: string;
  }[];
}

export interface SalidaDetalleBackend {
  id_detalle_salida: number;
  producto?: ProductoBackend;
  cantidad_salida: number | string;
  animal?: { id_animal: number };
  habitat?: { id_habitat: number };
}

export interface SalidaBackend {
  id_salida: number;
  fecha_salida: string;
  usuario_id: string;
  tipo_salida?: TipoSalidaBackend;
  detalles?: SalidaDetalleBackend[];
}

export interface SalidaCreatePayload {
  tipo_salida: number;
  detalles: {
    producto_id: number;
    cantidad_salida: number;
    animal_id?: number;
    habitat_id?: number;
  }[];
}

export class TipoSalidaAdapter {
  static fromBackend(data: TipoSalidaBackend): TipoSalida {
    return {
      id: data.id_tipo_salida,
      nombre: data.nombre_tipo_salida,
      descripcion: data.descripcion_tipo_salida ?? "",
      isActive: data.is_active,
    };
  }

  static toCreate(data: CreateTipoSalida): TipoSalidaCreatePayload {
    return {
      nombre_tipo_salida: data.nombre,
      descripcion_tipo_salida: data.descripcion,
    };
  }

  static toUpdate(data: UpdateTipoSalida): TipoSalidaUpdatePayload {
    return {
      nombre_tipo_salida: data.nombre,
      descripcion_tipo_salida: data.descripcion,
      is_active: data.isActive,
    };
  }
}

export class EntradaAdapter {
  static fromBackend(data: EntradaBackend): EntradaInventario {
    return {
      id: data.id_entrada_inventario,
      fecha: data.fecha_entrada,
      usuarioId: data.usuario_id,
      proveedorId: data.proveedor_id,
      proveedor: data.proveedor
        ? ProveedorAdapter.fromBackend(data.proveedor)
        : undefined,
      detalles:
        data.detalles?.map((d) => ({
          id: d.id_detalle_entrada,
          productoId: d.producto_id,
          producto: d.producto
            ? ProductoAdapter.fromBackend(d.producto)
            : undefined,
          cantidad: Number(d.cantidad_entrada),
          fechaCaducidad: d.fecha_caducidad,
          lote: d.lote,
        })) || [],
    };
  }

  static toCreate(data: CreateEntradaRequest): EntradaCreatePayload {
    return {
      proveedor_id: data.proveedorId,
      detalles: data.detalles.map((d) => ({
        producto_id: d.productoId,
        cantidad_entrada: d.cantidad,
        fecha_caducidad: d.fechaCaducidad,
        lote: d.lote,
      })),
    };
  }
}

export class SalidaAdapter {
  static fromBackend(data: SalidaBackend): SalidaInventario {
    return {
      id: data.id_salida,
      fecha: data.fecha_salida,
      usuarioId: data.usuario_id,
      tipoSalidaId: data.tipo_salida?.id_tipo_salida ?? 0,
      tipoSalida: data.tipo_salida
        ? TipoSalidaAdapter.fromBackend(data.tipo_salida)
        : undefined,
      detalles:
        data.detalles?.map((d) => ({
          id: d.id_detalle_salida,
          productoId: d.producto?.id_producto ?? 0,
          producto: d.producto
            ? ProductoAdapter.fromBackend(d.producto)
            : undefined,
          cantidad: Number(d.cantidad_salida),
          animalId: d.animal?.id_animal,
          habitatId: d.habitat?.id_habitat,
        })) || [],
    };
  }

  static toCreate(data: CreateSalidaRequest): SalidaCreatePayload {
    return {
      tipo_salida: data.tipoSalidaId,
      detalles: data.detalles.map((d) => ({
        producto_id: d.productoId,
        cantidad_salida: d.cantidad,
        animal_id: d.animalId,
        habitat_id: d.habitatId,
      })),
    };
  }
}
