export type FrecuenciaType = "diario" | "semanal" | "mensual" | "avanzado";

export interface CronScheduleState {
  frecuenciaType: FrecuenciaType;
  horaProgramada: Date | null;
  diasSemana: number[];
  diaMes: number;
  frecuenciaCron: string;
}

export const FRECUENCIA_OPTIONS = [
  { label: "Diariamente", value: "diario" as FrecuenciaType, icon: "pi pi-clock" },
  { label: "Semanalmente", value: "semanal" as FrecuenciaType, icon: "pi pi-calendar" },
  { label: "Mensualmente", value: "mensual" as FrecuenciaType, icon: "pi pi-calendar-plus" },
  { label: "Avanzado (Cron)", value: "avanzado" as FrecuenciaType, icon: "pi pi-cog" },
];

export const WEEK_DAYS_OPTIONS = [
  { label: "Lu", value: 1 },
  { label: "Ma", value: 2 },
  { label: "Mi", value: 3 },
  { label: "Ju", value: 4 },
  { label: "Vi", value: 5 },
  { label: "Sa", value: 6 },
  { label: "Do", value: 0 },
];

export const MONTH_DAYS_GRID = Array.from({ length: 31 }, (_, i) => i + 1);

export function buildCronFromSchedule(
  state: Partial<CronScheduleState>,
): string | null {
  if (!state.horaProgramada || state.frecuenciaType === "avanzado") {
    return null;
  }

  const min = state.horaProgramada.getMinutes();
  const hour = state.horaProgramada.getHours();

  switch (state.frecuenciaType) {
    case "diario":
      return `${min} ${hour} * * *`;
    case "semanal": {
      const daysStr =
        state.diasSemana && state.diasSemana.length
          ? state.diasSemana.join(",")
          : "*";
      return `${min} ${hour} * * ${daysStr}`;
    }
    case "mensual":
      return `${min} ${hour} ${state.diaMes ?? 1} * *`;
    default:
      return null;
  }
}

export function parseCronToSchedule(cron: string): Partial<CronScheduleState> {
  if (!cron) return {};

  const parts = cron.split(" ");
  if (parts.length < 5) {
    return { frecuenciaType: "avanzado" };
  }

  const [min, hour, dayOfMonth, month, dayOfWeek] = parts;
  const timeDate = new Date();
  timeDate.setHours(parseInt(hour, 10) || 0);
  timeDate.setMinutes(parseInt(min, 10) || 0);

  if (dayOfMonth === "*" && month === "*" && dayOfWeek === "*") {
    return {
      frecuenciaType: "diario",
      horaProgramada: timeDate,
    };
  }

  if (dayOfMonth === "*" && month === "*" && dayOfWeek !== "*") {
    return {
      frecuenciaType: "semanal",
      horaProgramada: timeDate,
      diasSemana: dayOfWeek.split(",").map((d) => parseInt(d, 10)),
    };
  }

  if (dayOfMonth !== "*" && month === "*" && dayOfWeek === "*") {
    return {
      frecuenciaType: "mensual",
      horaProgramada: timeDate,
      diaMes: parseInt(dayOfMonth, 10),
    };
  }

  return {
    frecuenciaType: "avanzado",
    frecuenciaCron: cron,
  };
}
