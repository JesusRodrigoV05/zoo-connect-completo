import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormsModule } from "@angular/forms";
import { MainContainer } from "@app/shared/components/main-container";
import { ShowToast } from "@app/shared/services";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { ConfirmationService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { ConfirmDialog } from "primeng/confirmdialog";
import { DialogModule } from "primeng/dialog";
import { TooltipModule } from "primeng/tooltip";
import { finalize } from "rxjs";
import {
  InformationAsset,
  InformationAssetPayload,
  InformationAssetService,
} from "../services/information-asset.service";
import { RiskAssetsTab } from "./components/risk-assets-tab/risk-assets-tab";
import { RiskControlsTab } from "./components/risk-controls-tab/risk-controls-tab";
import { RiskResidualTab } from "./components/risk-residual-tab/risk-residual-tab";
import { RiskResultTab } from "./components/risk-result-tab/risk-result-tab";
import { RiskSummaryHeatmap } from "./components/risk-summary-heatmap/risk-summary-heatmap";
import { RiskWizard } from "./components/risk-wizard/risk-wizard";
import {
  exportMatrixAsCsv,
  exportMatrixAsImage,
  exportMatrixAsPdf,
  exportMatrixAsTxt,
} from "./matriz-riesgos.export";
import { RiskMatrixEntryPayload, RiskMatrixService } from "./matriz-riesgos.service";
import {
  RISK_TABS,
  RiskLevel,
  RiskRow,
  RiskTab,
  SCALE_VALUES,
  SortField,
  buildHeatmapData,
  controlSummary,
  emptyAsset,
  emptyRiskRow,
  fromDto,
  inherentRisk,
  residualScore,
  riskClass,
  riskLevel,
  riskReduction,
  threatOrVulnerability,
  toPayload,
  treatmentsFor,
} from "./matriz-riesgos.utils";

@Component({
  selector: "app-matriz-riesgos",
  standalone: true,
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
  templateUrl: "./matriz-riesgos.html",
  styleUrl: "./matriz-riesgos.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class MatrizRiesgos {
  private readonly service = inject(RiskMatrixService);
  private readonly assetService = inject(InformationAssetService);
  private readonly toast = inject(ShowToast);
  private readonly confirmService = inject(ConfirmationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly onboarding = inject(OnboardingService);

  protected readonly scaleValues = SCALE_VALUES;
  protected readonly tabs = RISK_TABS;
  protected readonly inherentRisk = inherentRisk;
  protected readonly riskLevel = riskLevel;
  protected readonly riskClass = riskClass;
  protected readonly treatmentsFor = treatmentsFor;
  protected readonly threatOrVulnerability = threatOrVulnerability;

  protected readonly loading = signal(true);
  protected readonly loadingAssets = signal(true);
  protected readonly saving = signal(false);
  protected readonly savingAsset = signal(false);
  protected readonly showWizard = signal(false);
  protected readonly showAssetDialog = signal(false);
  protected readonly activeTab = signal<RiskTab>("risks");
  protected readonly rows = signal<RiskRow[]>([]);
  protected readonly assets = signal<InformationAsset[]>([]);

  protected readonly searchQuery = signal("");
  protected readonly filterLevel = signal<RiskLevel | "">("");
  protected readonly sortField = signal<SortField>(null);
  protected readonly sortDir = signal<"asc" | "desc">("asc");

  protected currentAsset: InformationAssetPayload = emptyAsset();

  private readonly riskSummary = computed(() => this.countByLevel(inherentRisk));
  private readonly residualSummary = computed(() => this.countByLevel(residualScore));

  protected readonly extremeCount = computed(() => this.riskSummary().Extremo);
  protected readonly highOrAboveCount = computed(
    () => this.riskSummary().Extremo + this.riskSummary().Alto,
  );
  protected readonly totalRisks = computed(() => this.rows().length);
  protected readonly pendingControlsCount = computed(
    () => this.rows().filter((row) => row.controls.length === 0).length,
  );
  protected readonly hasPendingControls = computed(() => this.pendingControlsCount() > 0);
  protected readonly residualHighOrAboveCount = computed(
    () => this.residualSummary().Extremo + this.residualSummary().Alto,
  );
  protected readonly totalResidualReduction = computed(() =>
    this.rows().reduce((total, row) => total + riskReduction(row), 0),
  );
  protected readonly heatmapData = computed(() => buildHeatmapData(this.rows()));

  protected readonly filteredRows = computed(() => {
    let data = this.rows();
    const query = this.searchQuery().trim().toLowerCase();
    const level = this.filterLevel();

    if (query) {
      data = data.filter((row) =>
        [
          row.asset,
          row.threat,
          row.vulnerability,
          row.riskEvent,
          row.consequence,
          controlSummary(row),
        ].some((value) => value.toLowerCase().includes(query)),
      );
    }

    if (level) {
      data = data.filter((row) => riskLevel(inherentRisk(row)) === level);
    }

    const field = this.sortField();
    if (!field) return data;

    return [...data].sort((a, b) => {
      let cmp = 0;
      if (field === "asset") cmp = a.asset.localeCompare(b.asset);
      else if (field === "threat") cmp = a.threat.localeCompare(b.threat);
      else if (field === "probability") cmp = a.probability - b.probability;
      else if (field === "impact") cmp = a.impact - b.impact;
      else if (field === "inherent") cmp = inherentRisk(a) - inherentRisk(b);
      else if (field === "residual") cmp = residualScore(a) - residualScore(b);
      return this.sortDir() === "asc" ? cmp : -cmp;
    });
  });

  constructor() {
    this.loadAssets();
    this.loadRows();
  }

  protected loadRows(): void {
    this.loading.set(true);
    this.service
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (entries) => this.rows.set(entries.map(fromDto)),
        error: () => this.toast.showError("Error", "No se pudo cargar la matriz de riesgos"),
      });
  }

  protected loadAssets(): void {
    this.loadingAssets.set(true);
    this.assetService
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAssets.set(false)),
      )
      .subscribe({
        next: (assets) => this.assets.set(assets),
        error: () => this.toast.showError("Error", "No se pudieron cargar los activos"),
      });
  }

  protected saveRows(): void {
    const invalid = this.rows().some(
      (row) => !row.asset.trim() || !row.threat.trim() || !row.riskEvent.trim(),
    );
    if (invalid) {
      this.toast.showWarning(
        "Validacion",
        "Completa activo, amenaza y evento de riesgo antes de guardar",
      );
      return;
    }

    this.saving.set(true);
    this.service
      .replaceAll(this.rows().map(toPayload))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (entries) => {
          this.rows.set(entries.map(fromDto));
          this.toast.showSuccess("Matriz guardada", "La matriz de riesgos fue actualizada");
        },
        error: () => this.toast.showError("Error", "No se pudo guardar la matriz de riesgos"),
      });
  }

  protected onWizardCompleted(entry: RiskMatrixEntryPayload): void {
    this.saving.set(true);
    this.service
      .create(entry)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.saving.set(false)),
      )
      .subscribe({
        next: (created) => {
          this.rows.update((rows) => [...rows, fromDto(created)]);
          this.showWizard.set(false);
          this.toast.showSuccess("Riesgo registrado", "El riesgo fue creado correctamente");
        },
        error: () => this.toast.showError("Error", "No se pudo crear el riesgo"),
      });
  }

  protected addRow(): void {
    this.rows.update((rows) => [...rows, emptyRiskRow()]);
    this.activeTab.set("risks");
  }

  protected openAssetDialog(): void {
    this.currentAsset = emptyAsset();
    this.showAssetDialog.set(true);
  }

  protected saveAsset(): void {
    if (!this.currentAsset.name.trim() || !this.currentAsset.category.trim()) {
      this.toast.showWarning("Validacion", "Nombre y categoria son obligatorios");
      return;
    }

    this.savingAsset.set(true);
    this.assetService
      .create(this.currentAsset)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingAsset.set(false)),
      )
      .subscribe({
        next: () => {
          this.showAssetDialog.set(false);
          this.loadAssets();
          this.toast.showSuccess("Activo creado", "El activo fue registrado");
        },
        error: () => this.toast.showError("Error", "No se pudo guardar el activo"),
      });
  }

  protected selectAsset(row: RiskRow, assetId: string): void {
    const asset = this.assets().find((item) => item.id === Number(assetId));
    row.informationAssetId = asset?.id;
    row.asset = asset?.name ?? row.asset;
    if (asset) {
      row.impact = Math.max(asset.confidentiality, asset.integrity, asset.availability);
    }
    this.syncTreatment(row);
  }

  protected addControl(row: RiskRow): void {
    row.controls.push({
      description: "",
      control_type: "P",
      automation_level: "A",
      frequency: "PT",
    });
    this.touchRows();
  }

  protected removeControl(row: RiskRow, index: number): void {
    row.controls.splice(index, 1);
    this.touchRows();
  }

  protected confirmRemoveRow(row: RiskRow): void {
    this.confirmService.confirm({
      message: "Seguro que deseas eliminar este riesgo?",
      header: "Confirmar eliminacion",
      icon: "pi pi-exclamation-triangle",
      accept: () => {
        if (row.id > 0) {
          this.service.delete(row.id).subscribe({
            next: () => {
              this.rows.update((rows) => rows.filter((item) => item.id !== row.id));
              this.toast.showSuccess("Eliminado", "Riesgo eliminado");
            },
            error: () => this.toast.showError("Error", "No se pudo eliminar el riesgo"),
          });
        } else {
          this.rows.update((rows) => rows.filter((item) => item.id !== row.id));
        }
      },
    });
  }

  protected sortBy(field: SortField): void {
    if (this.sortField() === field) {
      this.sortDir.update((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      this.sortField.set(field);
      this.sortDir.set("asc");
    }
  }

  protected sortIndicator(field: SortField): string {
    if (this.sortField() !== field) return "";
    return this.sortDir() === "asc" ? " ▲" : " ▼";
  }

  protected syncTreatment(row: RiskRow): void {
    const treatments = treatmentsFor(row);
    row.treatment = treatments.includes(row.treatment) ? row.treatment : (treatments[0] ?? "");
    this.touchRows();
  }

  protected updateThreatOrVulnerability(row: RiskRow, value: string): void {
    row.threat = value;
    row.vulnerability = "";
    this.touchRows();
  }

  protected touchRows(): void {
    this.rows.update((rows) => [...rows]);
  }

  protected exportMatrix(format: string): void {
    const rows = this.rows();
    if (!rows.length) {
      this.toast.showWarning("Validacion", "No hay datos para exportar");
      return;
    }
    if (format === "pdf" && !exportMatrixAsPdf(rows)) {
      this.toast.showError("Error", "No se pudo abrir la ventana de impresion");
    } else if (format === "xlsx") {
      exportMatrixAsCsv(rows);
    } else if (format === "txt") {
      exportMatrixAsTxt(rows);
    } else if (format === "png") {
      exportMatrixAsImage(rows);
    }
  }

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-matriz-riesgos");
  }

  private countByLevel(scoreFn: (row: RiskRow) => number): Record<RiskLevel, number> {
    const counts: Record<RiskLevel, number> = {
      Bajo: 0,
      Moderado: 0,
      Alto: 0,
      Extremo: 0,
      "Verifique valores": 0,
    };
    for (const row of this.rows()) {
      counts[riskLevel(scoreFn(row))]++;
    }
    return counts;
  }
}
