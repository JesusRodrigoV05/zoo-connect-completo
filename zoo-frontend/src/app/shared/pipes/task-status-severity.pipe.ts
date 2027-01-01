import { Pipe, PipeTransform } from "@angular/core";

export type TaskStatusSeverity = "success" | "info";

@Pipe({
  name: "taskStatusSeverity",
  pure: true,
})
export class TaskStatusSeverityPipe implements PipeTransform {
  transform(completed: boolean): TaskStatusSeverity {
    return completed ? "success" : "info";
  }
}
