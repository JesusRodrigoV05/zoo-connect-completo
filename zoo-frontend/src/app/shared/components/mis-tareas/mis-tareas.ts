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
import {
  MisTareasStore,
  isFeedingTask,
  isRecipeViewTask,
  mapSugerenciaToDetalles,
} from "@app/shared/stores/ejecucion-tarea.store";
import { Tarea } from "@features/admin/models/tareas/tarea.model";
import { TaskStatusSeverityPipe } from "@shared/pipes";
import {
  AdminTourKey,
  OnboardingService,
} from "@shared/services/onboarding.service";
import { ButtonModule } from "primeng/button";
import {
  SelectButtonChangeEvent,
  SelectButtonModule,
} from "primeng/selectbutton";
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
    TaskStatusSeverityPipe,
    CompletarTareaDialog,
  ],
  templateUrl: "./mis-tareas.html",
  styleUrl: "./mis-tareas.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class MisTareas implements OnInit {
  readonly store = inject(MisTareasStore);
  private readonly onboarding = inject(OnboardingService);
  private readonly route = inject(ActivatedRoute);

  private readonly tourKey: AdminTourKey =
    (this.route.snapshot.data["tourKey"] as AdminTourKey) ??
    "cuidador-mis-tareas";

  readonly displayDialog = signal(false);
  readonly tareaSeleccionada = signal<Tarea | null>(null);
  readonly observaciones = signal("");
  readonly displayRecetaDialog = signal(false);
  readonly formDetalles = signal<DetalleFormulario[]>([]);
  readonly mostrarCompletadas = signal(false);

  readonly recetaSeleccionada = this.store.recetaSeleccionada;
  readonly loadingReceta = this.store.loadingReceta;
  readonly errorReceta = this.store.errorReceta;

  readonly esTareaAlimentacion = computed(() =>
    isFeedingTask(this.tareaSeleccionada()),
  );

  readonly esTareaDeVerReceta = isRecipeViewTask;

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

      this.formDetalles.set(mapSugerenciaToDetalles(sugerencia));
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

    if (isFeedingTask(tarea)) {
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

  verReceta(tarea: Tarea): void {
    this.displayRecetaDialog.set(true);
    this.store.loadRecetaParaTarea(tarea);
  }
}
