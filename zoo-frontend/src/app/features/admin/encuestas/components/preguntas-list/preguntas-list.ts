import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from "@angular/core";
import { AbstractControl, FormArray } from "@angular/forms";
import { AccordionModule } from "primeng/accordion";
import { ButtonModule } from "primeng/button";
import { TooltipModule } from "primeng/tooltip";
import { getPreguntaTipoLabel } from "../encuesta-form.utils";

@Component({
  selector: "zoo-preguntas-list",
  imports: [AccordionModule, ButtonModule, TooltipModule],
  templateUrl: "./preguntas-list.html",
  styleUrl: "./preguntas-list.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreguntasList {
  readonly preguntas = input.required<FormArray>();
  readonly preguntasCount = input<number>(0);
  readonly disabled = input<boolean>(false);

  readonly addRequested = output<void>();
  readonly removeRequested = output<{ index: number; event: Event }>();

  protected getOpciones(pregunta: AbstractControl): FormArray {
    return pregunta.get("opciones") as FormArray;
  }

  protected getPreguntaTipoTexto(pregunta: AbstractControl): string {
    return getPreguntaTipoLabel(pregunta);
  }
}
