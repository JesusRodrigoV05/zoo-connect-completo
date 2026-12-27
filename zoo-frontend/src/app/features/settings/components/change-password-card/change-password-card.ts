import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  output,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  FormBuilder,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { CardModule } from "primeng/card";
import { ButtonModule } from "primeng/button";
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
import { PasswordModule } from "primeng/password";
import { MessageModule } from "primeng/message";
import { AuthStore } from "@stores/auth.store";
import { Auth } from "@features/auth/services/auth";
import { ShowToast } from "@app/shared/services";
import { EncryptionService } from "@app/core/services/encryption.service";
import {
  evaluatePasswordStrength,
  isPasswordStrong,
} from "@app/shared/utils/password-strength";
import { PasswordStrengthMeter } from "@app/shared/components/password-strength-meter/password-strength-meter";

@Component({
  selector: "zoo-change-password-card",
  imports: [
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    FloatLabelModule,
    InputTextModule,
    PasswordModule,
    MessageModule,
    PasswordStrengthMeter,
  ],
  templateUrl: "./change-password-card.html",
  styleUrls: ["./change-password-card.scss", "../settings-content.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordCard implements OnInit {
  private readonly authStore = inject(AuthStore);
  private readonly authService = inject(Auth);
  private readonly toast = inject(ShowToast);
  private readonly encryption = inject(EncryptionService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly passwordChanged = output<void>();

  protected readonly requestingCode = signal(false);
  protected readonly codeRequested = signal(false);
  protected readonly submittingPassword = signal(false);
  protected readonly maskedPhoneFromServer = signal<string | null>(null);
  protected readonly codeCooldown = signal(0);
  protected readonly passwordValue = signal("");

  private cooldownTimer?: ReturnType<typeof setInterval>;

  protected readonly strength = computed(() =>
    evaluatePasswordStrength(this.passwordValue()),
  );

  protected readonly maskedPhone = computed(() => {
    const serverPhone = this.maskedPhoneFromServer();
    if (serverPhone) return serverPhone;

    const phone = this.authStore.usuario()?.phoneNumber;
    if (!phone) return "tu numero registrado";

    const visible = phone.slice(-3);
    return `${"*".repeat(Math.max(phone.length - 3, 0))}${visible}`;
  });

  protected readonly canRequestCode = computed(
    () => this.codeCooldown() === 0 && !this.requestingCode(),
  );

  protected readonly changePasswordForm: FormGroup = this.fb.group(
    {
      currentPassword: ["", [Validators.required]],
      newPassword: ["", [Validators.required, Validators.minLength(12)]],
      confirmPassword: ["", [Validators.required]],
      verificationCode: ["", [Validators.required, Validators.minLength(6)]],
    },
    { validators: this.passwordMatchValidator },
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.clearCooldownTimer());
  }

  ngOnInit(): void {
    this.newPassword.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value: string) => this.passwordValue.set(value || ""));
  }

  protected get canChangePassword(): boolean {
    return (
      this.changePasswordForm.valid &&
      this.codeRequested() &&
      isPasswordStrong(this.strength().rules) &&
      !this.submittingPassword()
    );
  }

  protected requestPasswordCode(): void {
    if (!this.canRequestCode()) return;

    this.requestingCode.set(true);
    this.authService.requestChangePasswordCode().subscribe({
      next: (response) => {
        this.maskedPhoneFromServer.set(response.masked_phone);
        this.codeRequested.set(true);
        this.requestingCode.set(false);
        this.startCooldown();
        this.toast.showSuccess(
          "Codigo enviado",
          "Revisa el SMS enviado a tu celular registrado.",
        );
      },
      error: (error) => {
        this.requestingCode.set(false);
        this.toast.showError(
          "No se pudo enviar el codigo",
          this.getErrorDetail(error),
        );
      },
    });
  }

  protected async changePassword(): Promise<void> {
    if (!this.canChangePassword) {
      this.markFormGroupTouched();
      return;
    }

    this.submittingPassword.set(true);
    try {
      const currentPassword = await this.encryption.encrypt(
        this.currentPassword.value,
      );
      const newPassword = await this.encryption.encrypt(this.newPassword.value);

      this.authService
        .changePasswordWithCode({
          current_password: currentPassword,
          new_password: newPassword,
          code: this.verificationCode.value,
        })
        .subscribe({
          next: () => {
            this.toast.showSuccess(
              "Contrasena actualizada",
              "Tu nueva contrasena ya esta activa.",
            );
            this.resetChangePasswordForm();
            this.passwordChanged.emit();
            this.submittingPassword.set(false);
          },
          error: (error) => {
            this.toast.showError(
              "No se pudo cambiar la contrasena",
              this.getErrorDetail(error),
            );
            this.submittingPassword.set(false);
          },
        });
    } catch (error: any) {
      this.toast.showError(
        "Conexion segura no disponible",
        error?.message || "Intenta nuevamente.",
      );
      this.submittingPassword.set(false);
    }
  }

  protected resetChangePasswordForm(): void {
    this.changePasswordForm.reset();
    this.codeRequested.set(false);
    this.maskedPhoneFromServer.set(null);
    this.passwordValue.set("");
  }

  protected getCurrentPasswordError(): string | null {
    if (
      this.currentPassword.touched &&
      this.currentPassword.errors?.["required"]
    ) {
      return "Ingresa tu contrasena actual";
    }
    return null;
  }

  protected getNewPasswordError(): string | null {
    if (this.newPassword.touched && this.newPassword.errors?.["required"]) {
      return "Ingresa una nueva contrasena";
    }
    if (this.newPassword.touched && this.newPassword.errors?.["minlength"]) {
      return "La contrasena debe tener al menos 12 caracteres";
    }
    return null;
  }

  protected getConfirmPasswordError(): string | null {
    if (
      this.confirmPassword.touched &&
      this.confirmPassword.errors?.["required"]
    ) {
      return "Repite la nueva contrasena";
    }
    if (
      this.changePasswordForm.errors?.["passwordMismatch"] &&
      this.confirmPassword.touched
    ) {
      return "Las contrasenas no coinciden";
    }
    return null;
  }

  protected getVerificationCodeError(): string | null {
    if (
      this.verificationCode.touched &&
      this.verificationCode.errors?.["required"]
    ) {
      return "Ingresa el codigo recibido";
    }
    if (
      this.verificationCode.touched &&
      this.verificationCode.errors?.["minlength"]
    ) {
      return "El codigo debe tener al menos 6 digitos";
    }
    return null;
  }

  protected get currentPassword(): FormControl {
    return this.changePasswordForm.get("currentPassword") as FormControl;
  }

  protected get newPassword(): FormControl {
    return this.changePasswordForm.get("newPassword") as FormControl;
  }

  protected get confirmPassword(): FormControl {
    return this.changePasswordForm.get("confirmPassword") as FormControl;
  }

  protected get verificationCode(): FormControl {
    return this.changePasswordForm.get("verificationCode") as FormControl;
  }

  private passwordMatchValidator(form: FormGroup) {
    const newPassword = form.get("newPassword")?.value;
    const confirmPassword = form.get("confirmPassword")?.value;
    return newPassword && confirmPassword && newPassword !== confirmPassword
      ? { passwordMismatch: true }
      : null;
  }

  private markFormGroupTouched(): void {
    Object.values(this.changePasswordForm.controls).forEach((control) =>
      control.markAsTouched(),
    );
  }

  private startCooldown(): void {
    this.codeCooldown.set(60);
    this.clearCooldownTimer();
    this.cooldownTimer = setInterval(() => {
      const next = this.codeCooldown() - 1;
      this.codeCooldown.set(Math.max(next, 0));
      if (next <= 0) {
        this.clearCooldownTimer();
      }
    }, 1000);
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = undefined;
    }
  }

  private getErrorDetail(error: any): string {
    const detail = error?.error?.detail;
    if (Array.isArray(detail)) {
      return detail[0]?.msg || "Revisa los datos e intenta nuevamente.";
    }
    if (typeof detail === "string") return detail;
    return error?.message || "Revisa los datos e intenta nuevamente.";
  }
}
