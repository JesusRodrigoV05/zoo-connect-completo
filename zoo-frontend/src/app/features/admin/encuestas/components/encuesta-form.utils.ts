import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidatorFn,
} from "@angular/forms";
import { CreatePregunta } from "@models/encuestas";

export type OpcionFormValue = {
  idOpcion: number | null;
  texto_opcion: string;
};

export type PreguntaFormValue = {
  idPregunta: number | null;
  texto_pregunta: string;
  es_opcion_unica: boolean;
  opciones: OpcionFormValue[];
};

const FIELD_DISPLAY_NAMES: Record<string, string> = {
  titulo: "El título",
  descripcion: "La descripción",
  fechaInicio: "La fecha de inicio",
  fechaFin: "La fecha de fin",
};

export function createPreguntaFormGroup(
  fb: FormBuilder,
  data: {
    idPregunta: number | null;
    textoPregunta: string;
    esOpcionUnica: boolean;
    opciones: { idOpcion: number | null; textoOpcion: string }[];
  },
  basicValidators: ValidatorFn[],
): FormGroup {
  const opcionesArray = fb.array(
    data.opciones.map((op) =>
      fb.group({
        idOpcion: [op.idOpcion],
        texto_opcion: [op.textoOpcion, basicValidators],
      }),
    ),
  );

  return fb.group({
    idPregunta: [data.idPregunta],
    texto_pregunta: [data.textoPregunta, basicValidators],
    es_opcion_unica: [data.esOpcionUnica],
    opciones: opcionesArray,
  });
}

export function buildCreateSurveyPayload(formValue: {
  titulo: string | null;
  descripcion: string | null;
  fechaInicio: Date | null;
  fechaFin: Date | null;
  preguntas: PreguntaFormValue[];
}) {
  return {
    titulo: formValue.titulo,
    descripcion: formValue.descripcion,
    fecha_inicio: (formValue.fechaInicio as Date).toISOString(),
    fecha_fin: (formValue.fechaFin as Date).toISOString(),
    preguntas: formValue.preguntas.map((p, i) => ({
      texto_pregunta: p.texto_pregunta,
      es_opcion_unica: p.es_opcion_unica,
      orden: i + 1,
      opciones: p.es_opcion_unica
        ? p.opciones.map((op, j) => ({
            texto_opcion: op.texto_opcion,
            orden: j + 1,
          }))
        : [],
    })),
  };
}

export function buildUpdateSurveyBasePayload(formValue: {
  titulo: string | null;
  descripcion: string | null;
  fechaInicio: Date | null;
  fechaFin: Date | null;
}) {
  return {
    titulo: formValue.titulo,
    descripcion: formValue.descripcion,
    fecha_inicio: (formValue.fechaInicio as Date).toISOString(),
    fecha_fin: (formValue.fechaFin as Date).toISOString(),
    is_active: true,
  };
}

export function buildNewPreguntasPayloads(
  preguntas: PreguntaFormValue[],
): CreatePregunta[] {
  const payloads: CreatePregunta[] = [];
  preguntas.forEach((pregunta, index) => {
    if (pregunta.idPregunta === null) {
      payloads.push({
        textoPregunta: pregunta.texto_pregunta,
        esOpcionUnica: pregunta.es_opcion_unica,
        orden: index + 1,
        opciones: pregunta.opciones.map((op, j) => ({
          textoOpcion: op.texto_opcion,
          orden: j + 1,
        })),
      });
    }
  });
  return payloads;
}

export function getPreguntaTipoLabel(pregunta: AbstractControl): string {
  const esOpcionUnica = pregunta.get("es_opcion_unica")?.value;
  if (esOpcionUnica) {
    const opciones = pregunta.get("opciones") as FormArray | null;
    const length = opciones?.controls.length ?? 0;
    return `${length} ${length === 1 ? "opción" : "opciones"}`;
  }
  return "Respuesta de texto";
}

export function getEncuestaFieldErrorMessage(
  fieldName: string,
  formGroup: AbstractControl,
): string {
  const field = formGroup.get(fieldName);
  if (!field?.errors) return "";

  const displayName = FIELD_DISPLAY_NAMES[fieldName] || fieldName;
  if (field.errors["required"]) {
    return `${displayName} es requerido`;
  }
  if (field.errors["minlength"]) {
    const requiredLength = field.errors["minlength"].requiredLength;
    return `${displayName} debe tener al menos ${requiredLength} caracteres`;
  }
  if (field.errors["maxlength"]) {
    const requiredLength = field.errors["maxlength"].requiredLength;
    return `${displayName} no debe exceder ${requiredLength} caracteres`;
  }
  return "";
}
