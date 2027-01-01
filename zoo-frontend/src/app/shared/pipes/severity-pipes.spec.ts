import { AuditSeverityPipe } from "./audit-severity.pipe";
import { TaskStatusSeverityPipe } from "./task-status-severity.pipe";

describe("severity pipes", () => {
  it("maps audit events to PrimeNG severities", () => {
    const pipe = new AuditSeverityPipe();
    expect(pipe.transform("login_exitoso")).toBe("success");
    expect(pipe.transform("login_fallido")).toBe("danger");
    expect(pipe.transform("user_created")).toBe("info");
    expect(pipe.transform("role_deleted")).toBe("warn");
    expect(pipe.transform("other_event")).toBe("info");
  });

  it("maps task completion status to PrimeNG severities", () => {
    const pipe = new TaskStatusSeverityPipe();
    expect(pipe.transform(true)).toBe("success");
    expect(pipe.transform(false)).toBe("info");
  });
});
