import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonModule } from "primeng/button";
import { DialogModule } from "primeng/dialog";
import { InputNumberModule } from "primeng/inputnumber";
import { TextareaModule } from "primeng/textarea";

export interface DetalleFormulario {
  productoId: number;
  nombreProducto: string;
  unidad: string;
  cantidadSugerida: number;
  cantidadEntregada: number | null;
  cantidadConsumida: number | null;
}

@Component({
  selector: "zoo-completar-tarea-dialog",
  imports: [FormsModule, ButtonModule, DialogModule, InputNumberModule, TextareaModule],
  templateUrl: "./completar-tarea-dialog.html",
  styleUrl: "./completar-tarea-dialog.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompletarTareaDialog {
  readonly visible = input.required<boolean>();
  readonly esTareaAlimentacion = input.required<boolean>();
  readonly loadingDieta = input(false);
  readonly dietaNombre = input<string | null>(null);
  readonly formDetalles = input<DetalleFormulario[]>([]);
  readonly observaciones = input("");
  readonly saving = input(false);

  readonly visibleChange = output<boolean>();
  readonly observacionesChange = output<string>();
  readonly confirmar = output<void>();
}
