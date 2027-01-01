import { patchState, signalStore, withMethods, withState } from "@ngrx/signals";
import { inject } from "@angular/core";
import { rxMethod } from "@ngrx/signals/rxjs-interop";
import { EMPTY, pipe, switchMap, tap } from "rxjs";
import { tapResponse } from "@ngrx/operators";
import {
  SugerenciaDietaResponse,
  Tarea,
} from "@app/features/admin/models/tareas/tarea.model";
import { Receta } from "@features/veterinario/models/historiales/receta.model";
import { VetRecetas } from "@features/veterinario/services/historiales/vet-recetas";
import type { DetalleFormulario } from "../components/mis-tareas/completar-tarea-dialog/completar-tarea-dialog";
import { EjecucionTareas } from "../services/ejecucion-tareas";
import { ShowToast } from "../services";

export function isFeedingTask(tarea: Tarea | null): boolean {
  return tarea?.tipoTarea?.nombre?.toLowerCase().includes("aliment") ?? false;
}

export function extractRecipeIdFromTask(tarea: Tarea): number | null {
  const match = tarea.descripcion?.match(/receta\s*id\s*(\d+)/i);
  if (!match?.[1]) return null;
  const parsed = parseInt(match[1], 10);
  return Number.isNaN(parsed) ? null : parsed;
}

export function isRecipeViewTask(tarea: Tarea): boolean {
  const contieneId =
    tarea.descripcion?.toLowerCase().includes("receta id") ?? false;
  const esTipoReceta =
    tarea.tipoTarea?.nombre?.toLowerCase().includes("tratamiento") ?? false;
  return esTipoReceta && contieneId;
}

export function mapSugerenciaToDetalles(
  sugerencia: SugerenciaDietaResponse,
): DetalleFormulario[] {
  return sugerencia.detalles_dieta.map((d) => ({
    productoId: d.producto_id,
    nombreProducto: d.producto.nombre_producto,
    unidad: d.producto.unidad_medida.abreviatura,
    cantidadSugerida: parseFloat(d.cantidad),
    cantidadEntregada: parseFloat(d.cantidad),
    cantidadConsumida: null,
  }));
}

type MisTareasState = {
  tareas: Tarea[];
  sugerenciaDieta: SugerenciaDietaResponse | null;
  recetaSeleccionada: Receta | null;
  loading: boolean;
  loadingDieta: boolean;
  loadingReceta: boolean;
  saving: boolean;
  error: string | null;
  errorReceta: string | null;
};

const initialState: MisTareasState = {
  tareas: [],
  sugerenciaDieta: null,
  recetaSeleccionada: null,
  loading: false,
  loadingDieta: false,
  loadingReceta: false,
  saving: false,
  error: null,
  errorReceta: null,
};

export const MisTareasStore = signalStore(
  { providedIn: "root" },
  withState(initialState),

  withMethods(
    (
      store,
      ejecucionService = inject(EjecucionTareas),
      vetRecetasService = inject(VetRecetas),
      toast = inject(ShowToast),
    ) => ({
      loadMisTareas: rxMethod<{ completadas?: boolean }>(
        pipe(
          tap(() => patchState(store, { loading: true, error: null })),
          switchMap(({ completadas = false }) =>
            ejecucionService.getMyTasks(1, 50, completadas).pipe(
              tapResponse({
                next: (res) =>
                  patchState(store, {
                    tareas: res.items,
                    loading: false,
                  }),
                error: (err: any) => {
                  const errorMsg =
                    err?.error?.message || "Error cargando tus tareas";
                  toast.showError("Error de carga", errorMsg);
                  patchState(store, {
                    loading: false,
                    error: errorMsg,
                  });
                },
              }),
            ),
          ),
        ),
      ),

      completarTareaSimple: rxMethod<{ id: number; data: any }>(
        pipe(
          tap(() => patchState(store, { saving: true })),
          switchMap(({ id, data }) =>
            ejecucionService.completeSimpleTask(id, data).pipe(
              tapResponse({
                next: (tareaCompletada) => {
                  toast.showSuccess(
                    "Tarea Completada",
                    "La tarea se ha registrado correctamente.",
                  );

                  patchState(store, (state) => ({
                    tareas: state.tareas.map((t) =>
                      t.id === id
                        ? { ...tareaCompletada, completada: true }
                        : t,
                    ),
                    saving: false,
                  }));
                },
                error: (err: any) => {
                  const errorMsg =
                    err?.error?.message || "Error al completar tarea";
                  toast.showError("Error", errorMsg);

                  patchState(store, {
                    saving: false,
                    error: errorMsg,
                  });
                },
              }),
            ),
          ),
        ),
      ),

      loadSugerenciaDieta: rxMethod<number>(
        pipe(
          tap(() =>
            patchState(store, { loadingDieta: true, sugerenciaDieta: null }),
          ),
          switchMap((idTarea) =>
            ejecucionService.getSugerenciaDieta(idTarea).pipe(
              tapResponse({
                next: (res) =>
                  patchState(store, {
                    sugerenciaDieta: res,
                    loadingDieta: false,
                  }),
                error: () => {
                  toast.showError(
                    "Error",
                    "No se pudo cargar la dieta sugerida.",
                  );

                  patchState(store, {
                    loadingDieta: false,
                    error: "No se pudo cargar la dieta sugerida.",
                  });
                },
              }),
            ),
          ),
        ),
      ),

      loadRecetaParaTarea: rxMethod<Tarea>(
        pipe(
          tap(() =>
            patchState(store, {
              recetaSeleccionada: null,
              errorReceta: null,
              loadingReceta: true,
            }),
          ),
          switchMap((tarea) => {
            const recetaId = extractRecipeIdFromTask(tarea);
            if (!recetaId) {
              patchState(store, {
                errorReceta:
                  "No se pudo extraer el ID de la receta de la descripción.",
                loadingReceta: false,
              });
              return EMPTY;
            }

            return vetRecetasService.getRecetaById(recetaId).pipe(
              tapResponse({
                next: (receta) =>
                  patchState(store, {
                    recetaSeleccionada: receta,
                    loadingReceta: false,
                  }),
                error: (err) => {
                  console.error("Error al cargar la receta:", err);
                  patchState(store, {
                    errorReceta: "Error al cargar la receta. Intente más tarde.",
                    loadingReceta: false,
                  });
                },
              }),
            );
          }),
        ),
      ),

      resetSugerencia: () => {
        patchState(store, { sugerenciaDieta: null, loadingDieta: false });
      },

      completarTareaAlimentacion: rxMethod<{ id: number; data: any }>(
        pipe(
          tap(() => patchState(store, { saving: true })),
          switchMap(({ id, data }) =>
            ejecucionService.completeFeedingTask(id, data).pipe(
              tapResponse({
                next: () => {
                  toast.showSuccess(
                    "Alimentación Registrada",
                    "Se ha guardado el registro de alimentación.",
                  );

                  patchState(store, (state) => ({
                    tareas: state.tareas.map((t) =>
                      t.id === id
                        ? { ...t, completada: true, estado: "Completada" }
                        : t,
                    ),
                    saving: false,
                    sugerenciaDieta: null,
                  }));
                },
                error: (err: any) => {
                  const errorMsg =
                    err?.error?.message || "Error al registrar alimentación";
                  toast.showError("Error", errorMsg);

                  patchState(store, {
                    saving: false,
                    error: errorMsg,
                  });
                },
              }),
            ),
          ),
        ),
      ),
    }),
  ),
);
