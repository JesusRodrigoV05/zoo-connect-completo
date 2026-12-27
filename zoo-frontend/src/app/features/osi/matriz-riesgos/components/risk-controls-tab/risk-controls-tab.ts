import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonModule } from "primeng/button";
import {
  AUTOMATION_LEVELS,
  CONTROL_TYPES,
  FREQUENCIES,
  RiskRow,
} from "../../matriz-riesgos.utils";

@Component({
  selector: "zoo-risk-controls-tab",
  imports: [FormsModule, ButtonModule],
  templateUrl: "./risk-controls-tab.html",
  styleUrl: "./risk-controls-tab.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskControlsTab {
  readonly rows = input.required<RiskRow[]>();
  readonly addControl = output<RiskRow>();
  readonly removeControl = output<{ row: RiskRow; index: number }>();
  readonly rowsChanged = output<void>();

  protected readonly controlTypes = CONTROL_TYPES;
  protected readonly automationLevels = AUTOMATION_LEVELS;
  protected readonly frequencies = FREQUENCIES;
}
