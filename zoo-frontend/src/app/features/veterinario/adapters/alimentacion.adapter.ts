import {
  AnimalAdapter,
  BackendAnimalResponse,
} from "@adapters/animales/animal.adapter";
import {
  EspecieAdapter,
  EspecieApiResponse,
} from "@adapters/animales/especie.adapter";
import {
  ProductoAdapter,
  ProductoBackend,
  UnidadMedidaAdapter,
  UnidadMedidaBackend,
} from "../../admin/adapters/producto.adapter";
import { CreateDietaRequest, Dieta } from "../models/alimentacion.model";

export interface DietaDetalleBackend {
  id_detalle_dieta: number;
  producto_id: number;
  producto?: ProductoBackend;
  unidad_medida_id: number;
  unidad_medida?: UnidadMedidaBackend;
  cantidad: number | string;
  frecuencia: string;
}

export interface DietaBackend {
  id_dieta: number;
  nombre_dieta: string;
  animal_id?: number;
  animal?: BackendAnimalResponse;
  especie_id?: number;
  especie?: EspecieApiResponse;
  detalles_dieta?: DietaDetalleBackend[];
  created_at?: string;
  updated_at?: string;
}

export interface DietaCreatePayload {
  nombre_dieta: string;
  animal_id?: number;
  especie_id?: number;
  detalles: {
    producto_id: number;
    unidad_medida_id: number;
    cantidad: number;
    frecuencia: string;
  }[];
}

export class DietaAdapter {
  static fromBackend(data: DietaBackend): Dieta {
    return {
      id: data.id_dieta,
      nombre: data.nombre_dieta,
      animalId: data.animal_id,
      animal: data.animal ? AnimalAdapter.fromBackend(data.animal) : undefined,
      especieId: data.especie_id,
      especie: data.especie ? EspecieAdapter.fromApi(data.especie) : undefined,
      detalles:
        data.detalles_dieta?.map((d) => ({
          id: d.id_detalle_dieta,
          productoId: d.producto_id,
          producto: d.producto
            ? ProductoAdapter.fromBackend(d.producto)
            : undefined,
          unidadMedidaId: d.unidad_medida_id,
          unidadMedida: d.unidad_medida
            ? UnidadMedidaAdapter.fromBackend(d.unidad_medida)
            : undefined,
          cantidad: Number(d.cantidad),
          frecuencia: d.frecuencia,
        })) || [],
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    };
  }

  static toCreate(data: CreateDietaRequest): DietaCreatePayload {
    return {
      nombre_dieta: data.nombre,
      animal_id: data.animalId,
      especie_id: data.especieId,
      detalles: data.detalles.map((d) => ({
        producto_id: d.productoId,
        unidad_medida_id: d.unidadMedidaId,
        cantidad: d.cantidad,
        frecuencia: d.frecuencia,
      })),
    };
  }
}
