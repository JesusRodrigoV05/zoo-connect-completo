import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from "@angular/core";
import {
  PASSWORD_TIPS,
  evaluatePasswordStrength,
} from "@app/shared/utils/password-strength";

@Component({
  selector: "zoo-password-strength-meter",
  imports: [],
  templateUrl: "./password-strength-meter.html",
  styleUrl: "./password-strength-meter.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordStrengthMeter {
  readonly password = input<string>("");
  readonly showTips = input<boolean>(false);

  protected readonly passwordTips = PASSWORD_TIPS;
  protected readonly strength = computed(() =>
    evaluatePasswordStrength(this.password()),
  );
}
