import { ChangeDetectionStrategy, Component, input, output } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  RiskRow,
  SCALE_VALUES,
  SortField,
  controlSummary,
  inherentRisk,
  residualScore,
  riskClass,
  riskLevel,
} from "../../matriz-riesgos.utils";

@Component({
  selector: "zoo-risk-residual-tab",
  imports: [FormsModule],
  templateUrl: "./risk-residual-tab.html",
  styleUrl: "./risk-residual-tab.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskResidualTab {
  readonly rows = input.required<RiskRow[]>();
  readonly sortField = input<SortField>(null);
  readonly sortDir = input<"asc" | "desc">("asc");

  readonly sortBy = output<SortField>();
  readonly rowsChanged = output<void>();

  protected readonly scaleValues = SCALE_VALUES;
  protected readonly inherentRisk = inherentRisk;
  protected readonly residualScore = residualScore;
  protected readonly riskLevel = riskLevel;
  protected readonly riskClass = riskClass;
  protected readonly controlSummary = controlSummary;

  protected sortIndicator(field: SortField): string {
    if (this.sortField() !== field) return "";
    return this.sortDir() === "asc" ? " ▲" : " ▼";
  }
}
