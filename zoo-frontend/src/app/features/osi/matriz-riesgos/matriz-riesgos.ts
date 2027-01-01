import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { MainContainer } from "@app/shared/components/main-container";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { ConfirmationService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { ConfirmDialog } from "primeng/confirmdialog";
import { DialogModule } from "primeng/dialog";
import { TooltipModule } from "primeng/tooltip";
import { InformationAssetPayload } from "../services/information-asset.service";
import { RiskAssetsTab } from "./components/risk-assets-tab/risk-assets-tab";
import { RiskControlsTab } from "./components/risk-controls-tab/risk-controls-tab";
import { RiskResidualTab } from "./components/risk-residual-tab/risk-residual-tab";
import { RiskResultTab } from "./components/risk-result-tab/risk-result-tab";
import { RiskSummaryHeatmap } from "./components/risk-summary-heatmap/risk-summary-heatmap";
import { RiskWizard } from "./components/risk-wizard/risk-wizard";
import { RiskMatrixEntryPayload } from "./matriz-riesgos.service";
import { MatrizRiesgosStore } from "./matriz-riesgos.store";
import {
  RISK_TABS,
  RiskRow,
  RiskTab,
  SCALE_VALUES,
  emptyAsset,
  inherentRisk,
  riskClass,
  riskLevel,
  threatOrVulnerability,
  treatmentsFor,
} from "./matriz-riesgos.utils";

@Component({
  selector: "app-matriz-riesgos",
  imports: [
    FormsModule,
    ButtonModule,
    TooltipModule,
    ConfirmDialog,
    DialogModule,
    MainContainer,
    RiskWizard,
    RiskSummaryHeatmap,
    RiskAssetsTab,
    RiskControlsTab,
    RiskResidualTab,
    RiskResultTab,
  ],
  providers: [MatrizRiesgosStore],
  templateUrl: "./matriz-riesgos.html",
  styleUrl: "./matriz-riesgos.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class MatrizRiesgos {
  protected readonly store = inject(MatrizRiesgosStore);
  private readonly confirmService = inject(ConfirmationService);
  private readonly onboarding = inject(OnboardingService);

  protected readonly scaleValues = SCALE_VALUES;
  protected readonly tabs = RISK_TABS;
  protected readonly inherentRisk = inherentRisk;
  protected readonly riskLevel = riskLevel;
  protected readonly riskClass = riskClass;
  protected readonly treatmentsFor = treatmentsFor;
  protected readonly threatOrVulnerability = threatOrVulnerability;

  protected readonly showWizard = signal(false);
  protected readonly showAssetDialog = signal(false);
  protected readonly activeTab = signal<RiskTab>("risks");

  protected currentAsset: InformationAssetPayload = emptyAsset();

  protected onWizardCompleted(entry: RiskMatrixEntryPayload): void {
    this.store.createRisk(entry, () => this.showWizard.set(false));
  }

  protected addRow(): void {
    this.store.addRow();
    this.activeTab.set("risks");
  }

  protected openAssetDialog(): void {
    this.currentAsset = emptyAsset();
    this.showAssetDialog.set(true);
  }

  protected saveAsset(): void {
    this.store.createAsset(this.currentAsset, () => this.showAssetDialog.set(false));
  }

  protected confirmRemoveRow(row: RiskRow): void {
    this.confirmService.confirm({
      message: "Seguro que deseas eliminar este riesgo?",
      header: "Confirmar eliminacion",
      icon: "pi pi-exclamation-triangle",
      accept: () => this.store.removeRow(row),
    });
  }

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-matriz-riesgos");
  }
}
