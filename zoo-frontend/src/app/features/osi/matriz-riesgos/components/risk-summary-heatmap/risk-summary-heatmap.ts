import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { TooltipModule } from "primeng/tooltip";
import { HeatmapCell, riskClass } from "../../matriz-riesgos.utils";

@Component({
  selector: "zoo-risk-summary-heatmap",
  imports: [TooltipModule],
  templateUrl: "./risk-summary-heatmap.html",
  styleUrl: "./risk-summary-heatmap.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskSummaryHeatmap {
  readonly totalRisks = input.required<number>();
  readonly extremeCount = input.required<number>();
  readonly highOrAboveCount = input.required<number>();
  readonly pendingControlsCount = input.required<number>();
  readonly hasPendingControls = input.required<boolean>();
  readonly heatmapData = input.required<HeatmapCell[]>();

  protected readonly riskClass = riskClass;
}
