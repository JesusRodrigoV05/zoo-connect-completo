import { Pipe, PipeTransform } from "@angular/core";

export type AuditSeverity = "success" | "info" | "warn" | "danger";

export function getAuditEventSeverity(event: string): AuditSeverity {
  if (event.includes("login_exitoso")) return "success";
  if (event.includes("login_fallido")) return "danger";
  if (event.includes("created")) return "info";
  if (event.includes("deleted")) return "warn";
  return "info";
}

@Pipe({
  name: "auditSeverity",
  pure: true,
})
export class AuditSeverityPipe implements PipeTransform {
  transform(event: string): AuditSeverity {
    return getAuditEventSeverity(event);
  }
}
