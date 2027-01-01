import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from "@angular/forms";
import { NgTemplateOutlet } from "@angular/common";
import { ActivatedRoute, Router } from "@angular/router";
import { forkJoin, Observable, of } from "rxjs";
import { finalize } from "rxjs/operators";
import { DatePickerModule } from "primeng/datepicker";
import { MessageModule } from "primeng/message";
import { InputTextModule } from "primeng/inputtext";
import { FloatLabel } from "primeng/floatlabel";
import { TextareaModule } from "primeng/textarea";
import { DialogModule } from "primeng/dialog";
import { CardModule } from "primeng/card";
import { ButtonModule } from "primeng/button";
import { ShowToast } from "@app/shared/services";
import { Loader } from "@app/shared/components";
import { ZooConfirmationService } from "@app/shared/services/zoo-confirmation-service";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { AdminEncuestas } from "@app/features/admin/services/admin-encuestas";
import { Encuesta } from "@models/encuestas";
import { AgregarPregunta, PreguntaDialogResult } from "../agregar-pregunta";
import { PreguntasList } from "../preguntas-list/preguntas-list";
import {
  buildCreateSurveyPayload,
  buildNewPreguntasPayloads,
  buildUpdateSurveyBasePayload,
  createPreguntaFormGroup,
  getEncuestaFieldErrorMessage,
  PreguntaFormValue,
} from "../encuesta-form.utils";

@Component({
  selector: "app-crear-encuesta",
  imports: [
    NgTemplateOutlet,
    DialogModule,
    ReactiveFormsModule,
    DatePickerModule,
    MessageModule,
    InputTextModule,
    TextareaModule,
    FloatLabel,
    AgregarPregunta,
    PreguntasList,
    CardModule,
    ButtonModule,
    Loader,
  ],
  templateUrl: "./crear-encuesta.html",
  styleUrl: "./crear-encuesta.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CrearEncuesta implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly zooToast = inject(ShowToast);
  readonly confirmation = inject(ZooConfirmationService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly adminEncuestas = inject(AdminEncuestas);
  private readonly onboarding = inject(OnboardingService);

  private readonly today = new Date();
  private readonly basicValidator: ValidatorFn[] = [
    Validators.required,
    Validators.minLength(2),
  ];

  protected readonly formSubmitted = signal(false);
  protected readonly isCreating = signal(false);
  protected readonly showDialog = signal(false);
  protected readonly isEditMode = signal(false);
  protected readonly preguntasCount = signal(0);

  protected readonly pageTitle = computed(() =>
    this.isEditMode() ? "Actualizar Encuesta" : "Crear Nueva Encuesta",
  );
  protected readonly buttonText = computed(() =>
    this.isEditMode() ? "Guardar Cambios" : "Crear Encuesta",
  );
  protected readonly minDateInicio = computed(() =>
    this.isEditMode() ? null : this.today,
  );

  private encuestaId: string | null = null;
  private preguntasAEliminar: number[] = [];

  protected readonly encuestaForm = this.fb.group({
    titulo: ["", [...this.basicValidator, Validators.maxLength(255)]],
    descripcion: ["", [...this.basicValidator, Validators.maxLength(1000)]],
    fechaInicio: [new Date(), Validators.required],
    fechaFin: [new Date(), Validators.required],
    preguntas: this.fb.array([] as FormGroup[], [
      Validators.required,
      Validators.minLength(1),
    ]),
  });

  private readonly fechaInicioValue = toSignal(
    this.encuestaForm.controls.fechaInicio.valueChanges,
    { initialValue: this.encuestaForm.controls.fechaInicio.value },
  );

  protected readonly minDateFin = computed(() => {
    const fechaInicio = this.fechaInicioValue();
    return fechaInicio ? new Date(fechaInicio) : new Date();
  });

  get preguntas(): FormArray {
    return this.encuestaForm.get("preguntas") as FormArray;
  }

  ngOnInit(): void {
    this.encuestaId = this.route.snapshot.paramMap.get("id");

    if (this.encuestaId) {
      this.isEditMode.set(true);
      this.loadEncuestaData(this.encuestaId);
    }
  }

  private loadEncuestaData(id: string): void {
    this.isCreating.set(true);
    this.adminEncuestas
      .getSurveyById(id)
      .pipe(finalize(() => this.isCreating.set(false)))
      .subscribe({
        next: (encuesta: Encuesta) => {
          this.encuestaForm.patchValue({
            titulo: encuesta.titulo,
            descripcion: encuesta.descripcion,
            fechaInicio: new Date(encuesta.fechaInicio),
            fechaFin: new Date(encuesta.fechaFin),
          });

          this.preguntas.clear();
          encuesta.preguntas.forEach((pregunta) => {
            this.preguntas.push(
              createPreguntaFormGroup(
                this.fb,
                {
                  idPregunta: pregunta.idPregunta,
                  textoPregunta: pregunta.textoPregunta,
                  esOpcionUnica: pregunta.esOpcionUnica,
                  opciones: pregunta.opciones.map((op) => ({
                    idOpcion: op.idOpcion,
                    textoOpcion: op.textoOpcion,
                  })),
                },
                this.basicValidator,
              ),
            );
          });
          this.preguntasCount.set(this.preguntas.length);
        },
        error: (err) => {
          this.zooToast.showError(
            "Error",
            `No se pudo cargar la encuesta: ${err.message}`,
          );
          this.router.navigate(["/admin/encuestas"]);
        },
      });
  }

  protected onSubmit(): void {
    this.formSubmitted.set(true);

    if (this.encuestaForm.invalid) {
      this.zooToast.showError(
        "Error",
        "Por favor, completa todos los campos requeridos",
      );
      return;
    }

    if (this.preguntas.length === 0) {
      this.zooToast.showError("Error", "Debes agregar al menos una pregunta.");
      return;
    }

    this.isCreating.set(true);

    if (this.isEditMode() && this.encuestaId) {
      this.handleUpdateSurvey(this.encuestaId);
    } else {
      this.handleCreateSurvey();
    }
  }

  private handleCreateSurvey(): void {
    const formValue = this.encuestaForm.getRawValue();
    const payload = buildCreateSurveyPayload({
      titulo: formValue.titulo,
      descripcion: formValue.descripcion,
      fechaInicio: formValue.fechaInicio,
      fechaFin: formValue.fechaFin,
      preguntas: formValue.preguntas as PreguntaFormValue[],
    });

    this.adminEncuestas
      .createSurvey(payload)
      .pipe(finalize(() => this.isCreating.set(false)))
      .subscribe({
        next: () => {
          this.zooToast.showSuccess("Éxito", "Encuesta creada exitosamente");
          this.router.navigate(["/admin/encuestas"]);
        },
        error: (err) => {
          this.zooToast.showError("Error", `No se pudo crear: ${err.message}`);
        },
      });
  }

  private handleUpdateSurvey(encuestaId: string): void {
    const formValue = this.encuestaForm.getRawValue();
    const parsedId = parseInt(encuestaId, 10);
    const observables: Observable<any>[] = [
      this.adminEncuestas.updateSurvey(
        parsedId,
        buildUpdateSurveyBasePayload(formValue),
      ),
    ];

    this.preguntasAEliminar.forEach((idPregunta) => {
      observables.push(this.adminEncuestas.deletePregunta(idPregunta));
    });

    const newPreguntas = buildNewPreguntasPayloads(
      formValue.preguntas as PreguntaFormValue[],
    );
    newPreguntas.forEach((preguntaPayload) => {
      observables.push(
        this.adminEncuestas.addPreguntaToSurvey(parsedId, preguntaPayload),
      );
    });

    if (observables.length === 0) {
      observables.push(of(null));
    }

    forkJoin(observables)
      .pipe(finalize(() => this.isCreating.set(false)))
      .subscribe({
        next: () => {
          this.zooToast.showSuccess(
            "Éxito",
            "Encuesta actualizada exitosamente",
          );
          this.router.navigate(["/admin/encuestas"]);
        },
        error: (err) => {
          this.zooToast.showError(
            "Error",
            `No se pudo actualizar: ${err.message}`,
          );
        },
      });
  }

  protected onCancel(): void {
    this.router.navigate(["/admin/encuestas"]);
  }

  protected addPregunta(): void {
    this.showDialog.set(true);
  }

  protected onDialogResult(result: PreguntaDialogResult | null): void {
    this.showDialog.set(false);

    if (result) {
      this.preguntas.push(
        createPreguntaFormGroup(
          this.fb,
          {
            idPregunta: null,
            textoPregunta: result.texto_pregunta,
            esOpcionUnica: result.es_opcion_unica,
            opciones: result.opciones.map((op) => ({
              idOpcion: null,
              textoOpcion: op.texto_opcion,
            })),
          },
          this.basicValidator,
        ),
      );
      this.preguntasCount.set(this.preguntas.length);
      this.zooToast.showSuccess("Éxito", "Pregunta agregada");
    }
  }

  protected removePregunta(index: number, event: Event): void {
    this.confirmation.delete({
      key: "confirm-popup",
      target: event.currentTarget as EventTarget,
      message: "¿Estás seguro de que deseas eliminar esta pregunta?",
      accept: () => {
        if (this.isEditMode()) {
          const idPregunta = this.preguntas.at(index).get("idPregunta")?.value;
          if (idPregunta) {
            this.preguntasAEliminar.push(idPregunta);
          }
        }
        this.preguntas.removeAt(index);
        this.preguntasCount.set(this.preguntas.length);
        this.zooToast.showSuccess("Éxito", "Pregunta eliminada");
      },
    });
  }

  protected isInvalid(
    fieldName: string,
    formGroup: AbstractControl = this.encuestaForm,
  ): boolean {
    const field = formGroup.get(fieldName);
    return !!(
      field?.invalid &&
      (field?.dirty || field?.touched || this.formSubmitted())
    );
  }

  protected getErrorMessage(
    fieldName: string,
    formGroup: AbstractControl = this.encuestaForm,
  ): string {
    return getEncuestaFieldErrorMessage(fieldName, formGroup);
  }

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-encuestas-crear");
  }
}
