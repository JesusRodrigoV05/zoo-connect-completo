import { ChangeDetectionStrategy, Component, input } from "@angular/core";
import { FormGroup, ReactiveFormsModule } from "@angular/forms";
import { DatePickerModule } from "primeng/datepicker";
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
import { SelectModule } from "primeng/select";
import { SelectButtonModule } from "primeng/selectbutton";
import {
  FRECUENCIA_OPTIONS,
  MONTH_DAYS_GRID,
  WEEK_DAYS_OPTIONS,
} from "../cron-schedule.utils";

@Component({
  selector: "zoo-cron-schedule-picker",
  imports: [
    ReactiveFormsModule,
    FloatLabelModule,
    SelectModule,
    DatePickerModule,
    SelectButtonModule,
    InputTextModule,
  ],
  templateUrl: "./cron-schedule-picker.html",
  styleUrl: "./cron-schedule-picker.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CronSchedulePicker {
  readonly formGroup = input.required<FormGroup>();

  protected readonly frecuenciaOptions = FRECUENCIA_OPTIONS;
  protected readonly weekDaysOptions = WEEK_DAYS_OPTIONS;
  protected readonly monthDaysGrid = MONTH_DAYS_GRID;

  protected selectMonthDay(day: number): void {
    this.formGroup().patchValue({ diaMes: day });
  }
}
