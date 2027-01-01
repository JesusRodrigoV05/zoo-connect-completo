import { DestroyRef, Injectable, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ShowToast } from "@app/shared/services";
import { finalize } from "rxjs";
import {
  InformationAsset,
  InformationAssetPayload,
  InformationAssetService,
} from "../services/information-asset.service";
import {
  exportMatrixAsCsv,
  exportMatrixAsImage,
  exportMatrixAsPdf,
  exportMatrixAsTxt,
} from "./matriz-riesgos.export";
import {
  RiskMatrixEntryPayload,
  RiskMatrixService,
} from "./matriz-riesgos.service";
import {
  RiskLevel,
  RiskRow,
  SortField,
  buildHeatmapData,
  controlSummary,
  emptyRiskRow,
  fromDto,
  inherentRisk,
  residualScore,
  riskLevel,
  riskReduction,
  toPayload,
  treatmentsFor,
} from "./matriz-riesgos.utils";

@Injectable()
export class MatrizRiesgosStore {
  private readonly service = inject(RiskMatrixService);
  private readonly assetService = inject(InformationAssetService);
  private readonly toast = inject(ShowToast);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(true);
  readonly loadingAssets = signal(true);
  readonly saving = signal(false);
  readonly savingAsset = signal(false);
  readonly rows = signal<RiskRow[]>([]);
  readonly assets = signal<InformationAsset[]>([]);

  readonly searchQuery = signal("");
  readonly filterLevel = signal<RiskLevel | "">("");
  readonly sortField = signal<SortField>(null);
  readonly sortDir = signal<"asc" | "desc">("asc");

  private readonly riskSummary = computed(() => this.countByLevel(inherentRisk));
  private readonly residualSummary = computed(() => this.countByLevel(residualScore));

  readonly extremeCount = computed(() => this.riskSummary().Extremo);
  readonly highOrAboveCount = computed(
    () => this.riskSummary().Extremo + this.riskSummary().Alto,
  );
  readonly totalRisks = computed(() => this.rows().length);
  readonly pendingControlsCount = computed(
    () => this.rows().filter((row) => row.controls.length === 0).length,
  );
  readonly hasPendingControls = computed(() => this.pendingControlsCount() > 0);
  readonly residualHighOrAboveCount = computed(
    () => this.residualSummary().Extremo + this.residualSummary().Alto,
  );
  readonly totalResidualReduction = computed(() =>
    this.rows().reduce((total, row) => total + riskReduction(row), 0),
  );
  readonly heatmapData = computed(() => buildHeatmapData(this.rows()));

  readonly filteredRows = computed(() => {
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
    this.reload();
  }

  reload(): void {
    this.loadAssets();
    this.loadRows();
  }

  loadRows(): void {
    this.loading.set(true);
    this.service
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (entries) => this.rows.set(entries.map(fromDto)),
        error: () =>
          this.toast.showError("Error", "No se pudo cargar la matriz de riesgos"),
      });
  }

  loadAssets(): void {
    this.loadingAssets.set(true);
    this.assetService
      .list()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loadingAssets.set(false)),
      )
      .subscribe({
        next: (assets) => this.assets.set(assets),
        error: () =>
          this.toast.showError("Error", "No se pudieron cargar los activos"),
      });
  }

  saveRows(): void {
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
          this.toast.showSuccess(
            "Matriz guardada",
            "La matriz de riesgos fue actualizada",
          );
        },
        error: () =>
          this.toast.showError("Error", "No se pudo guardar la matriz de riesgos"),
      });
  }

  createRisk(entry: RiskMatrixEntryPayload, onSuccess?: () => void): void {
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
          onSuccess?.();
          this.toast.showSuccess(
            "Riesgo registrado",
            "El riesgo fue creado correctamente",
          );
        },
        error: () => this.toast.showError("Error", "No se pudo crear el riesgo"),
      });
  }

  createAsset(asset: InformationAssetPayload, onSuccess?: () => void): void {
    if (!asset.name.trim() || !asset.category.trim()) {
      this.toast.showWarning("Validacion", "Nombre y categoria son obligatorios");
      return;
    }

    this.savingAsset.set(true);
    this.assetService
      .create(asset)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.savingAsset.set(false)),
      )
      .subscribe({
        next: () => {
          onSuccess?.();
          this.loadAssets();
          this.toast.showSuccess("Activo creado", "El activo fue registrado");
        },
        error: () =>
          this.toast.showError("Error", "No se pudo guardar el activo"),
      });
  }

  addRow(): void {
    this.rows.update((rows) => [...rows, emptyRiskRow()]);
  }

  removeRow(row: RiskRow): void {
    if (row.id > 0) {
      this.service
        .delete(row.id)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.rows.update((rows) => rows.filter((item) => item.id !== row.id));
            this.toast.showSuccess("Eliminado", "Riesgo eliminado");
          },
          error: () =>
            this.toast.showError("Error", "No se pudo eliminar el riesgo"),
        });
    } else {
      this.rows.update((rows) => rows.filter((item) => item.id !== row.id));
    }
  }

  selectAsset(row: RiskRow, assetId: string): void {
    const asset = this.assets().find((item) => item.id === Number(assetId));
    row.informationAssetId = asset?.id;
    row.asset = asset?.name ?? row.asset;
    if (asset) {
      row.impact = Math.max(
        asset.confidentiality,
        asset.integrity,
        asset.availability,
      );
    }
    this.syncTreatment(row);
  }

  addControl(row: RiskRow): void {
    row.controls.push({
      description: "",
      control_type: "P",
      automation_level: "A",
      frequency: "PT",
    });
    this.touchRows();
  }

  removeControl(row: RiskRow, index: number): void {
    row.controls.splice(index, 1);
    this.touchRows();
  }

  sortBy(field: SortField): void {
    if (this.sortField() === field) {
      this.sortDir.update((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      this.sortField.set(field);
      this.sortDir.set("asc");
    }
  }

  sortIndicator(field: SortField): string {
    if (this.sortField() !== field) return "";
    return this.sortDir() === "asc" ? " ▲" : " ▼";
  }

  syncTreatment(row: RiskRow): void {
    const treatments = treatmentsFor(row);
    row.treatment = treatments.includes(row.treatment)
      ? row.treatment
      : (treatments[0] ?? "");
    this.touchRows();
  }

  updateThreatOrVulnerability(row: RiskRow, value: string): void {
    row.threat = value;
    row.vulnerability = "";
    this.touchRows();
  }

  touchRows(): void {
    this.rows.update((rows) => [...rows]);
  }

  exportMatrix(format: string): void {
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
