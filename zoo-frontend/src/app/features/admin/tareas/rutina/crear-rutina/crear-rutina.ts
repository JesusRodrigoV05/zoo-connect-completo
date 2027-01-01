import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
  untracked,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute } from "@angular/router";
import { Location } from "@angular/common";
import { forkJoin, of } from "rxjs";
import { catchError, finalize } from "rxjs/operators";
import { ButtonModule } from "primeng/button";
import { InputTextModule } from "primeng/inputtext";
import { TextareaModule } from "primeng/textarea";
import { SelectModule } from "primeng/select";
import { TooltipModule } from "primeng/tooltip";
import { FloatLabelModule } from "primeng/floatlabel";
import { CardModule } from "primeng/card";
import {
  CreateTareaRecurrente,
  TareaRecurrente,
} from "@app/features/admin/models/tareas/tarea.model";
import { RecurrentesStore } from "@app/features/admin/stores/tareas/admin-recurrentes.store";
import { TiposTareaStore } from "@app/features/admin/stores/tareas/admin-tipo-tares.store";
import { AdminAnimales } from "@app/features/admin/services/admin-animales";
import { AdminHabitat } from "@app/features/admin/services/admin-habitat";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { CronSchedulePicker } from "../cron-schedule-picker/cron-schedule-picker";
import {
  buildCronFromSchedule,
  FrecuenciaType,
  parseCronToSchedule,
} from "../cron-schedule.utils";

interface LugarOption {
  label: string;
  value: number | null;
  tipo: "animal" | "habitat" | "general";
}

@Component({
  selector: "zoo-crear-rutina",
  imports: [
    ButtonModule,
    ReactiveFormsModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    TooltipModule,
    FloatLabelModule,
    CardModule,
    CronSchedulePicker,
  ],
  templateUrl: "./crear-rutina.html",
  styleUrl: "./crear-rutina.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CrearRutina implements OnInit {
  private readonly location = inject(Location);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly onboarding = inject(OnboardingService);

  readonly store = inject(RecurrentesStore);
  readonly tiposStore = inject(TiposTareaStore);
  private readonly animalesService = inject(AdminAnimales);
  private readonly habitatService = inject(AdminHabitat);

  protected isLoadingData = signal(false);
  protected currentId = signal<number | null>(null);
  protected isEditMode = computed(() => !!this.currentId());
  private hasPatchedItem = false;

  protected animales = signal<{ label: string; value: number }[]>([]);
  protected habitats = signal<{ label: string; value: number }[]>([]);

  protected lugares = computed<LugarOption[]>(() => [
    { label: "Todas las áreas (General)", value: null, tipo: "general" },
    ...this.animales().map((a) => ({
      label: `Animal: ${a.label}`,
      value: a.value,
      tipo: "animal" as const,
    })),
    ...this.habitats().map((h) => ({
      label: `Hábitat: ${h.label}`,
      value: h.value,
      tipo: "habitat" as const,
    })),
  ]);

  protected pageTitle = computed(() =>
    this.isEditMode() ? "Editar Rutina" : "Nueva Rutina",
  );

  protected isProcessing = computed(() => this.store.isSaving());

  protected form = this.fb.group({
    titulo: ["", [Validators.required, Validators.minLength(3)]],
    descripcion: [""],
    tipoTareaId: [null as number | null, [Validators.required]],
    lugarSeleccionado: [null as LugarOption | null],
    frecuenciaType: ["diario" as FrecuenciaType],
    horaProgramada: [new Date()],
    diasSemana: [[1, 2, 3, 4, 5] as number[]],
    diaMes: [1],
    frecuenciaCron: ["", [Validators.required]],
  });

  constructor() {
    this.form.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((val) => {
        const cron = buildCronFromSchedule({
          frecuenciaType: val.frecuenciaType ?? "diario",
          horaProgramada: val.horaProgramada ?? null,
          diasSemana: val.diasSemana ?? [],
          diaMes: val.diaMes ?? 1,
        });
        if (cron !== null) {
          this.form.patchValue({ frecuenciaCron: cron }, { emitEvent: false });
        }
      });

    effect(() => {
      const id = this.currentId();
      if (!id || this.hasPatchedItem) return;

      const item = this.store.items().find((i) => i.id === id);
      if (item && this.lugares().length > 1) {
        this.hasPatchedItem = true;
        untracked(() => this.patchFormWithItem(item));
      }
    });
  }

  ngOnInit(): void {
    this.loadCatalogos();

    const idParam = this.route.snapshot.paramMap.get("id");
    if (idParam) {
      const id = +idParam;
      this.currentId.set(id);
      if (!this.store.items().some((i) => i.id === id)) {
        this.store.loadItems();
      }
    } else {
      this.initializeDefaultForm();
    }
  }

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-tareas-rutina-crear");
  }

  private patchFormWithItem(item: TareaRecurrente): void {
    const options = this.lugares();
    let seleccion: LugarOption | undefined;

    if (item.animalId) {
      seleccion = options.find(
        (l) => l.value === item.animalId && l.tipo === "animal",
      );
    } else if (item.habitatId) {
      seleccion = options.find(
        (l) => l.value === item.habitatId && l.tipo === "habitat",
      );
    } else {
      seleccion = options.find((l) => l.tipo === "general");
    }

    this.form.patchValue({
      titulo: item.titulo,
      descripcion: item.descripcion,
      tipoTareaId: item.tipoTareaId,
      lugarSeleccionado: seleccion || null,
      frecuenciaCron: item.frecuenciaCron,
    });

    this.form.patchValue(parseCronToSchedule(item.frecuenciaCron));
  }

  private initializeDefaultForm(): void {
    const now = new Date();
    const defaultDays = [1, 2, 3, 4, 5];
    const cron = buildCronFromSchedule({
      frecuenciaType: "diario",
      horaProgramada: now,
      diasSemana: defaultDays,
      diaMes: 1,
    });
    this.form.patchValue({
      frecuenciaType: "diario",
      horaProgramada: now,
      diasSemana: defaultDays,
      diaMes: 1,
      frecuenciaCron: cron ?? "",
    });
  }

  private loadCatalogos(): void {
    this.isLoadingData.set(true);
    this.tiposStore.loadItems();

    forkJoin({
      animales: this.animalesService
        .getAllAnimals(1, 100)
        .pipe(catchError(() => of({ items: [] }))),
      habitats: this.habitatService
        .getAllHabitats(1, 100)
        .pipe(catchError(() => of({ items: [] }))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoadingData.set(false)),
      )
      .subscribe(({ animales, habitats }) => {
        this.animales.set(
          animales.items.map((a) => ({ label: a.nombre, value: a.id_animal })),
        );
        this.habitats.set(
          habitats.items.map((h) => ({ label: h.nombre, value: h.id })),
        );
      });
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const val = this.form.value;
    const seleccion = val.lugarSeleccionado;

    const data: CreateTareaRecurrente = {
      titulo: val.titulo!,
      descripcion: val.descripcion || "",
      tipoTareaId: val.tipoTareaId!,
      frecuenciaCron: val.frecuenciaCron!,
      isActive: true,
      animalId: seleccion?.tipo === "animal" ? seleccion.value! : undefined,
      habitatId: seleccion?.tipo === "habitat" ? seleccion.value! : undefined,
    };

    if (this.isEditMode() && this.currentId()) {
      this.store.updateItem({ id: this.currentId()!, data });
    } else {
      this.store.createItem(data);
    }

    this.cancel();
  }

  cancel(): void {
    this.location.back();
  }
}
