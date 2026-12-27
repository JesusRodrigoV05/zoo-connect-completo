import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import {
  AbstractControl,
  FormBuilder,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { RestorePassword } from "../../services/restore-password";
import { ShowToast } from "@app/shared/services";
import { AuthStore } from "@stores/auth.store";
import { finalize } from "rxjs/operators";
import { CardModule } from "primeng/card";
import { ButtonModule } from "primeng/button";
import { InputTextModule } from "primeng/inputtext";
import { FloatLabel } from "primeng/floatlabel";
import { MessageModule } from "primeng/message";
import { NgTemplateOutlet } from "@angular/common";
import { PasswordModule } from "primeng/password";
import { Loader } from "@app/shared/components/loader";
import { LogoImage } from "@app/shared/components";
import { PasswordStrengthMeter } from "@app/shared/components/password-strength-meter/password-strength-meter";
import {
  evaluatePasswordStrength,
  isPasswordStrong,
} from "@app/shared/utils/password-strength";
import { EncryptionService } from "@app/core/services/encryption.service";

interface ResetPasswordResponse {
  access_token?: string;
  msg?: string;
}

@Component({
  selector: "app-reset-password",
  imports: [
    ReactiveFormsModule,
    FormsModule,
    CardModule,
    ButtonModule,
    InputTextModule,
    FloatLabel,
    MessageModule,
    NgTemplateOutlet,
    PasswordModule,
    RouterLink,
    Loader,
    LogoImage,
    PasswordStrengthMeter,
  ],
  templateUrl: "./reset-password.html",
  styleUrl: "../../auth.styles.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ResetPassword implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly restorePasswordService = inject(RestorePassword);
  private readonly toastService = inject(ShowToast);
  private readonly authStore = inject(AuthStore);
  private readonly encryptionService = inject(EncryptionService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly isResetting = signal(false);
  protected readonly formSubmitted = signal(false);
  protected readonly passwordValue = signal("");
  protected readonly resetForm = this.fb.group(
    {
      identifier: ["", [Validators.required]],
      code: ["", [Validators.required, Validators.minLength(4)]],
      password: ["", [Validators.required, Validators.minLength(12)]],
      confirmPassword: ["", [Validators.required]],
    },
    {
      validators: this.passwordMatchValidator,
    },
  );

  protected readonly strength = computed(() =>
    evaluatePasswordStrength(this.passwordValue()),
  );

  ngOnInit(): void {
    this.resetForm
      .get("password")
      ?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((v: string | null) => this.passwordValue.set(v || ""));
  }

  protected isPasswordStrong(): boolean {
    return isPasswordStrong(this.strength().rules);
  }

  private passwordMatchValidator(form: AbstractControl) {
    const password = form.get("password")?.value;
    const confirmPassword = form.get("confirmPassword")?.value;

    if (password !== confirmPassword) {
      form.get("confirmPassword")?.setErrors({ passwordMismatch: true });
      return { passwordMismatch: true };
    }

    return null;
  }

  protected isInvalid(fieldName: string): boolean {
    const field = this.resetForm.get(fieldName);
    return !!(
      field?.invalid &&
      (field?.dirty || field?.touched || this.formSubmitted())
    );
  }

  protected getErrorMessage(fieldName: string): string {
    const field = this.resetForm.get(fieldName);

    if (field?.errors) {
      if (field.errors["required"]) {
        return `El campo ${this.getFieldDisplayName(fieldName)} es requerido`;
      }
      if (field.errors["minlength"]) {
        const requiredLength = field.errors["minlength"].requiredLength;
        return `La contraseña debe tener al menos ${requiredLength} caracteres`;
      }
      if (field.errors["passwordMismatch"]) {
        return "Las contraseñas no coinciden";
      }
    }

    return "";
  }

  private getFieldDisplayName(fieldName: string): string {
    const fieldNames: { [key: string]: string } = {
      password: "Contraseña",
      confirmPassword: "Confirmación de contraseña",
    };
    return fieldNames[fieldName] || fieldName;
  }

  protected async onSubmit(): Promise<void> {
    this.formSubmitted.set(true);

    if (!this.resetForm.valid) {
      this.toastService.showError(
        "Error",
        "Por favor, completa todos los campos correctamente",
      );
      return;
    }

    if (!this.isPasswordStrong()) {
      this.toastService.showError(
        "Contraseña Insegura",
        "La contraseña debe cumplir con todos los requisitos.",
      );
      return;
    }

    this.isResetting.set(true);

    const { identifier, code, password } = this.resetForm.value;

    try {
      const encryptedPassword = await this.encryptionService.encrypt(password!);
      this.restorePasswordService
        .resetPassword(identifier!, code!, encryptedPassword)
        .pipe(finalize(() => this.isResetting.set(false)))
        .subscribe({
          next: (response: ResetPasswordResponse) => {
            if (response.access_token) {
              this.authStore.setTokens(response.access_token);
              this.authStore.loadUserProfile().then(() => {
                this.router.navigate(["/inicio"]);
              });
            } else {
              this.toastService.showSuccess("Éxito", response.msg ?? "Contraseña actualizada");
              this.router.navigate(["/login"]);
            }
          },
          error: (error) => {
            let errorMessage = "Error al restablecer contraseña";
            if (error.status === 400) {
              errorMessage = error.error?.detail || "Token inválido o expirado";
            } else if (error.status === 404) {
              errorMessage = "Usuario no encontrado";
            }
            this.toastService.showError("Error", errorMessage);
          },
        });
    } catch (e) {
      this.isResetting.set(false);
      this.toastService.showError("Error", "Error al cifrar la contraseña");
    }
  }
}
