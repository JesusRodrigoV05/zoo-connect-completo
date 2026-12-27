import { DatePipe } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  OnInit,
  signal,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute } from "@angular/router";
import { MisTareasStore } from "@app/shared/stores/ejecucion-tarea.store";
import { Tarea } from "@features/admin/models/tareas/tarea.model";
import { Receta } from "@features/veterinario/models/historiales/receta.model";
import { VetRecetas } from "@features/veterinario/services/historiales/vet-recetas";
import { AdminTourKey, OnboardingService } from "@shared/services/onboarding.service";
import { ButtonModule } from "primeng/button";
import { SelectButtonChangeEvent, SelectButtonModule } from "primeng/selectbutton";
import { TableModule } from "primeng/table";
import { TagModule } from "primeng/tag";
import {
  CompletarTareaDialog,
  DetalleFormulario,
} from "./completar-tarea-dialog/completar-tarea-dialog";

@Component({
  selector: "zoo-mis-tareas",
  imports: [
    FormsModule,
    TableModule,
    ButtonModule,
    TagModule,
    SelectButtonModule,
    DatePipe,
    CompletarTareaDialog,
  ],
  templateUrl: "./mis-tareas.html",
  styleUrl: "./mis-tareas.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class MisTareas implements OnInit {
  readonly store = inject(MisTareasStore);
  private readonly vetRecetasService = inject(VetRecetas);
  private readonly onboarding = inject(OnboardingService);
  private readonly route = inject(ActivatedRoute);

  private readonly tourKey: AdminTourKey =
    (this.route.snapshot.data["tourKey"] as AdminTourKey) ?? "cuidador-mis-tareas";

  readonly displayDialog = signal(false);
  readonly tareaSeleccionada = signal<Tarea | null>(null);
  readonly observaciones = signal("");
  readonly displayRecetaDialog = signal(false);
  readonly recetaSeleccionada = signal<Receta | null>(null);
  readonly loadingReceta = signal(false);
  readonly errorReceta = signal<string | null>(null);
  readonly formDetalles = signal<DetalleFormulario[]>([]);
  readonly mostrarCompletadas = signal(false);

  readonly esTareaAlimentacion = computed(() =>
    this.tareaSeleccionada()?.tipoTarea?.nombre?.toLowerCase().includes("aliment") ?? false,
  );

  readonly estadoOptions = [
    { label: "Pendientes", value: false },
    { label: "Historial", value: true },
  ];

  constructor() {
    effect(() => {
      const sugerencia = this.store.sugerenciaDieta();
      if (!sugerencia || !this.displayDialog()) {
        return;
      }

      this.formDetalles.set(
        sugerencia.detalles_dieta.map((d) => ({
          productoId: d.producto_id,
          nombreProducto: d.producto.nombre_producto,
          unidad: d.producto.unidad_medida.abreviatura,
          cantidadSugerida: parseFloat(d.cantidad),
          cantidadEntregada: parseFloat(d.cantidad),
          cantidadConsumida: null,
        })),
      );
    });
  }

  ngOnInit(): void {
    this.cargarTareas();
  }

  startGuidedTour(): void {
    this.onboarding.startTour(this.tourKey);
  }

  cargarTareas(): void {
    this.store.loadMisTareas({ completadas: this.mostrarCompletadas() });
  }

  onFilterChange(event: SelectButtonChangeEvent): void {
    this.mostrarCompletadas.set(event.value);
    this.cargarTareas();
  }

  abrirCompletar(tarea: Tarea): void {
    this.tareaSeleccionada.set(tarea);
    this.observaciones.set("");
    this.formDetalles.set([]);
    this.store.resetSugerencia();

    if (tarea.tipoTarea?.nombre?.toLowerCase().includes("aliment")) {
      this.store.loadSugerenciaDieta(tarea.id);
    }

    this.displayDialog.set(true);
  }

  confirmarCompletar(): void {
    const tarea = this.tareaSeleccionada();
    if (!tarea) {
      return;
    }

    if (this.esTareaAlimentacion()) {
      const detalles = this.formDetalles();
      if (detalles.length === 0) {
        return;
      }

      this.store.completarTareaAlimentacion({
        id: tarea.id,
        data: {
          notasObservaciones: this.observaciones(),
          detalles: detalles.map((item) => ({
            productoId: item.productoId,
            cantidadEntregada: item.cantidadEntregada || 0,
            cantidadConsumida: item.cantidadConsumida || 0,
          })),
        },
      });
    } else {
      this.store.completarTareaSimple({
        id: tarea.id,
        data: { notasCompletacion: this.observaciones() },
      });
    }

    this.displayDialog.set(false);
  }

  getSeverity(estado: boolean): "success" | "info" {
    return estado ? "success" : "info";
  }

  esTareaDeVerReceta(tarea: Tarea): boolean {
    const contieneId = tarea.descripcion?.toLowerCase().includes("receta id") ?? false;
    const esTipoReceta = tarea.tipoTarea?.nombre?.toLowerCase().includes("tratamiento") ?? false;
    return esTipoReceta && contieneId;
  }

  verReceta(tarea: Tarea): void {
    this.recetaSeleccionada.set(null);
    this.errorReceta.set(null);
    this.loadingReceta.set(true);
    this.displayRecetaDialog.set(true);

    const match = tarea.descripcion.match(/receta\s*id\s*(\d+)/i);
    if (!match?.[1]) {
      this.errorReceta.set("No se pudo extraer el ID de la receta de la descripción.");
      this.loadingReceta.set(false);
      return;
    }

    this.vetRecetasService.getRecetaById(parseInt(match[1], 10)).subscribe({
      next: (receta) => {
        this.recetaSeleccionada.set(receta);
        this.loadingReceta.set(false);
      },
      error: (err) => {
        console.error("Error al cargar la receta:", err);
        this.errorReceta.set("Error al cargar la receta. Intente más tarde.");
        this.loadingReceta.set(false);
      },
    });
  }
}
