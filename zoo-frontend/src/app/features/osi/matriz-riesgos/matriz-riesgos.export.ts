import {
  RiskRow,
  controlSummary,
  inherentRisk,
  residualScore,
  riskLevel,
} from "./matriz-riesgos.utils";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function truncateText(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 3)}...` : value;
}

function downloadBlob(content: string, type: string, extension: string): void {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.download = `Matriz_Riesgos_${new Date().toISOString().slice(0, 10)}.${extension}`;
  link.href = URL.createObjectURL(blob);
  link.click();
  URL.revokeObjectURL(link.href);
}

function buildExportHtml(rows: RiskRow[]): string {
  const body = rows
    .map((row, index) => {
      const inherent = inherentRisk(row);
      const residual = residualScore(row);
      return `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(row.asset)}</td>
          <td>${escapeHtml(row.threat)}</td>
          <td>${escapeHtml(row.vulnerability)}</td>
          <td>${escapeHtml(row.riskEvent)}</td>
          <td>${escapeHtml(row.consequence)}</td>
          <td>${row.probability}</td>
          <td>${row.impact}</td>
          <td>${inherent} (${riskLevel(inherent)})</td>
          <td>${escapeHtml(controlSummary(row))}</td>
          <td>${row.residualProbability}</td>
          <td>${row.residualImpact}</td>
          <td>${residual} (${riskLevel(residual)})</td>
        </tr>
      `;
    })
    .join("");

  return `
    <!doctype html>
    <html>
    <head>
      <title>Matriz de Riesgos</title>
      <style>
        body { font-family: Arial, sans-serif; color: #111827; margin: 24px; }
        h1 { font-size: 22px; margin: 0 0 4px; }
        p { margin: 0 0 16px; color: #64748b; }
        table { width: 100%; border-collapse: collapse; font-size: 10px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px; vertical-align: top; }
        th { background: #1f2937; color: #fff; }
      </style>
    </head>
    <body>
      <h1>Matriz de Analisis de Riesgos</h1>
      <p>ZooConnect | ${new Date().toLocaleDateString()} | ${rows.length} riesgos</p>
      <table>
        <thead>
          <tr>
            <th>No.</th><th>Activo</th><th>Amenaza</th><th>Vulnerabilidad</th>
            <th>Evento</th><th>Consecuencia</th><th>P</th><th>I</th>
            <th>Inherente</th><th>Controles</th><th>PR</th><th>IR</th><th>Residual</th>
          </tr>
        </thead>
        <tbody>${body}</tbody>
      </table>
      <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
    </body>
    </html>
  `;
}

export function exportMatrixAsPdf(rows: RiskRow[]): boolean {
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    return false;
  }
  printWindow.document.open();
  printWindow.document.write(buildExportHtml(rows));
  printWindow.document.close();
  return true;
}

export function exportMatrixAsCsv(rows: RiskRow[]): void {
  const headers = [
    "No.",
    "Activo",
    "Amenaza",
    "Vulnerabilidad",
    "Evento de riesgo",
    "Consecuencia",
    "Probabilidad",
    "Impacto",
    "Riesgo inherente",
    "Nivel inherente",
    "Tratamiento",
    "Controles",
    "Probabilidad residual",
    "Impacto residual",
    "Riesgo residual",
    "Nivel residual",
  ];
  const lines = rows.map((row, index) =>
    [
      index + 1,
      row.asset,
      row.threat,
      row.vulnerability,
      row.riskEvent,
      row.consequence,
      row.probability,
      row.impact,
      inherentRisk(row),
      riskLevel(inherentRisk(row)),
      row.treatment,
      controlSummary(row),
      row.residualProbability,
      row.residualImpact,
      residualScore(row),
      riskLevel(residualScore(row)),
    ]
      .map((value) => `"${String(value).replace(/"/g, '""')}"`)
      .join(";"),
  );
  downloadBlob([headers.join(";"), ...lines].join("\n"), "text/csv;charset=utf-8", "csv");
}

export function exportMatrixAsTxt(rows: RiskRow[]): void {
  const text = rows
    .map((row, index) => {
      const inherent = inherentRisk(row);
      const residual = residualScore(row);
      return [
        `${index + 1}. ACTIVO: ${row.asset}`,
        `AMENAZA: ${row.threat}`,
        `VULNERABILIDAD: ${row.vulnerability || "N/A"}`,
        `EVENTO: ${row.riskEvent}`,
        `CONSECUENCIA: ${row.consequence || "N/A"}`,
        `INHERENTE: P${row.probability} x I${row.impact} = ${inherent} (${riskLevel(inherent)})`,
        `CONTROLES: ${controlSummary(row)}`,
        `RESIDUAL: P${row.residualProbability} x I${row.residualImpact} = ${residual} (${riskLevel(residual)})`,
      ].join("\n");
    })
    .join("\n\n");
  downloadBlob(text, "text/plain;charset=utf-8", "txt");
}

export function exportMatrixAsImage(rows: RiskRow[]): void {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = 1400;
  canvas.height = 160 + rows.length * 54;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#111827";
  ctx.font = "bold 26px Arial";
  ctx.fillText("Matriz de Analisis de Riesgos - ZooConnect", 32, 48);
  ctx.font = "13px Arial";
  ctx.fillText(`Generado el ${new Date().toLocaleDateString()} | Total: ${rows.length}`, 32, 74);

  const headers = ["No.", "Activo", "Amenaza", "Evento", "Inherente", "Controles", "Residual"];
  const widths = [50, 210, 210, 290, 120, 320, 120];
  let x = 32;
  let y = 110;
  ctx.fillStyle = "#1f2937";
  ctx.fillRect(32, y - 28, 1320, 38);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Arial";
  headers.forEach((header, i) => {
    ctx.fillText(header, x + 8, y - 5);
    x += widths[i];
  });

  ctx.font = "12px Arial";
  rows.forEach((row, index) => {
    y += 54;
    x = 32;
    ctx.fillStyle = index % 2 === 0 ? "#f8fafc" : "#ffffff";
    ctx.fillRect(32, y - 32, 1320, 46);
    ctx.fillStyle = "#111827";
    const values = [
      index + 1,
      row.asset,
      row.threat,
      row.riskEvent,
      `${inherentRisk(row)} ${riskLevel(inherentRisk(row))}`,
      controlSummary(row),
      `${residualScore(row)} ${riskLevel(residualScore(row))}`,
    ];
    values.forEach((value, i) => {
      ctx.fillText(truncateText(String(value), i === 5 ? 42 : 28), x + 8, y - 5);
      x += widths[i];
    });
  });

  const link = document.createElement("a");
  link.download = `Matriz_Riesgos_${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
