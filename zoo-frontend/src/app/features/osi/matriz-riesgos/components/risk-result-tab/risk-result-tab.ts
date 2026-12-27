import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import {
  RiskRow,
  controlSummary,
  inherentRisk,
  residualScore,
  riskClass,
  riskLevel,
  riskReduction,
} from "../../matriz-riesgos.utils";

@Component({
  selector: "zoo-risk-result-tab",
  templateUrl: "./risk-result-tab.html",
  styleUrl: "./risk-result-tab.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskResultTab {
  readonly rows = input.required<RiskRow[]>();
  readonly totalRisks = input.required<number>();
  readonly residualHighOrAboveCount = input.required<number>();
  readonly totalResidualReduction = input.required<number>();
  readonly pendingControlsCount = input.required<number>();
  readonly hasPendingControls = input.required<boolean>();

  protected readonly inherentRisk = inherentRisk;
  protected readonly residualScore = residualScore;
  protected readonly riskReduction = riskReduction;
  protected readonly riskLevel = riskLevel;
  protected readonly riskClass = riskClass;
  protected readonly controlSummary = controlSummary;
}
