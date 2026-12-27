import {
  InformationAsset,
  InformationAssetPayload,
} from "../services/information-asset.service";
import {
  RiskControlPayload,
  RiskMatrixEntryDto,
  RiskMatrixEntryPayload,
} from "./matriz-riesgos.service";

export type RiskLevel = "Bajo" | "Moderado" | "Alto" | "Extremo" | "Verifique valores";
export type RiskTab = "assets" | "risks" | "controls" | "residual" | "result";
export type SortField =
  | "asset"
  | "threat"
  | "probability"
  | "impact"
  | "inherent"
  | "residual"
  | null;

export interface RiskOption {
  readonly label: string;
  readonly value: string;
}

export interface RiskRow {
  id: number;
  informationAssetId?: number;
  asset: string;
  threat: string;
  vulnerability: string;
  riskEvent: string;
  consequence: string;
  probability: number;
  impact: number;
  treatment: string;
  residualProbability: number;
  residualImpact: number;
  controls: RiskControlPayload[];
}

export interface HeatmapCell {
  prob: number;
  imp: number;
  count: number;
  level: RiskLevel;
}

export const SCALE_VALUES = [1, 2, 3, 4, 5];
export const HEATMAP_VALUES = [5, 4, 3, 2, 1];

export const RISK_TABS: { key: RiskTab; label: string; icon: string }[] = [
  { key: "assets", label: "Activos", icon: "pi pi-list" },
  { key: "risks", label: "Riesgos", icon: "pi pi-exclamation-triangle" },
  { key: "controls", label: "Controles", icon: "pi pi-shield" },
  { key: "residual", label: "Residual", icon: "pi pi-chart-line" },
  { key: "result", label: "Resultado", icon: "pi pi-check-circle" },
];

export const CONTROL_TYPES: RiskOption[] = [
  { label: "P - Preventivo", value: "P" },
  { label: "D - Detectivo", value: "D" },
  { label: "C - Correctivo", value: "C" },
  { label: "Di - Disuasivo", value: "Di" },
];

export const AUTOMATION_LEVELS: RiskOption[] = [
  { label: "A - Automatico", value: "A" },
  { label: "S - Semiautomatico", value: "S" },
  { label: "M - Manual", value: "M" },
];

export const FREQUENCIES: RiskOption[] = [
  { label: "PT - Por evento/transaccion", value: "PT" },
  { label: "D - Diario", value: "D" },
  { label: "S - Semanal", value: "S" },
  { label: "M - Mensual", value: "M" },
  { label: "A - Anual", value: "A" },
  { label: "m - Masivo", value: "m" },
  { label: "s - Semestral", value: "s" },
];

export const TREATMENTS_BY_LEVEL: Record<RiskLevel, string[]> = {
  Bajo: ["Aceptar"],
  Moderado: ["Reducir o Mitigar"],
  Alto: ["Evitar o Eliminar", "Compartir o Transferir", "Reducir o Mitigar"],
  Extremo: ["Evitar o Eliminar", "Compartir o Transferir", "Reducir o Mitigar"],
  "Verifique valores": [],
};

export function normalizedScore(probability: number, impact: number): number {
  return Number(probability || 0) * Number(impact || 0);
}

export function inherentRisk(row: RiskRow): number {
  return normalizedScore(row.probability, row.impact);
}

export function residualScore(row: RiskRow): number {
  return normalizedScore(row.residualProbability, row.residualImpact);
}

export function riskReduction(row: RiskRow): number {
  return Math.max(inherentRisk(row) - residualScore(row), 0);
}

export function riskLevel(score: number): RiskLevel {
  if (score >= 1 && score <= 4) return "Bajo";
  if (score >= 5 && score <= 9) return "Moderado";
  if (score >= 10 && score <= 19) return "Alto";
  if (score >= 20) return "Extremo";
  return "Verifique valores";
}

export function riskClass(score: number): string {
  return riskLevel(score).toLowerCase().replace(/\s+/g, "-");
}

export function treatmentsFor(row: RiskRow): string[] {
  return TREATMENTS_BY_LEVEL[riskLevel(inherentRisk(row))];
}

export function controlSummary(row: RiskRow): string {
  if (!row.controls.length) return "Sin controles";
  return row.controls.map((control) => control.description || "Control pendiente").join(" | ");
}

export function assetCriticality(asset: InformationAsset): number {
  return Math.max(asset.confidentiality, asset.integrity, asset.availability);
}

export function threatOrVulnerability(row: RiskRow): string {
  return row.threat || row.vulnerability;
}

export function buildHeatmapData(rows: RiskRow[]): HeatmapCell[] {
  const counts: Record<string, number> = {};
  for (const row of rows) {
    const key = `${row.probability}-${row.impact}`;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const cells: HeatmapCell[] = [];
  for (const prob of HEATMAP_VALUES) {
    for (const imp of SCALE_VALUES) {
      cells.push({
        prob,
        imp,
        count: counts[`${prob}-${imp}`] ?? 0,
        level: riskLevel(prob * imp),
      });
    }
  }
  return cells;
}

export function emptyAsset(): InformationAssetPayload {
  return {
    name: "",
    description: "",
    category: "Manual",
    confidentiality: 1,
    integrity: 1,
    availability: 1,
  };
}

export function emptyRiskRow(): RiskRow {
  return {
    id: -Date.now(),
    asset: "",
    threat: "",
    vulnerability: "",
    riskEvent: "",
    consequence: "",
    probability: 1,
    impact: 1,
    treatment: "Aceptar",
    residualProbability: 1,
    residualImpact: 1,
    controls: [],
  };
}

export function fromDto(entry: RiskMatrixEntryDto): RiskRow {
  return {
    id: entry.id,
    informationAssetId: entry.information_asset_id,
    asset: entry.asset,
    threat: entry.threat,
    vulnerability: entry.vulnerability ?? "",
    riskEvent: entry.risk_event ?? "",
    consequence: entry.consequence,
    probability: entry.probability,
    impact: entry.impact,
    treatment: entry.treatment,
    residualProbability: entry.residual_probability,
    residualImpact: entry.residual_impact,
    controls: (entry.controls ?? []).map((control) => ({
      id: control.id,
      description: control.description,
      control_type: control.control_type,
      automation_level: control.automation_level,
      frequency: control.frequency,
    })),
  };
}

export function toPayload(row: RiskRow): RiskMatrixEntryPayload {
  return {
    information_asset_id: row.informationAssetId,
    asset: row.asset,
    threat: row.threat,
    vulnerability: row.vulnerability,
    risk_event: row.riskEvent,
    consequence: row.consequence,
    probability: Number(row.probability),
    impact: Number(row.impact),
    treatment: row.treatment,
    residual_probability: Number(row.residualProbability),
    residual_impact: Number(row.residualImpact),
    controls: row.controls.map((control) => ({
      description: control.description,
      control_type: control.control_type,
      automation_level: control.automation_level,
      frequency: control.frequency,
    })),
  };
}
