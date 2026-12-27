import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { CardModule } from "primeng/card";
import { ToggleSwitchModule } from "primeng/toggleswitch";
import { ButtonModule } from "primeng/button";
import { TooltipModule } from "primeng/tooltip";
import { FloatLabelModule } from "primeng/floatlabel";
import { InputTextModule } from "primeng/inputtext";
import { Enable2faDialog } from "../enable-2fa-dialog/enable-2fa-dialog";
import { Disable2faDialog } from "../disable-2fa-dialog";
import { AuthStore } from "@stores/auth.store";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { PasswordHistoryComponent } from "../password-history/password-history";
import { Auth } from "@features/auth/services/auth";
import { ShowToast } from "@app/shared/services";
import { ChangePasswordCard } from "../change-password-card/change-password-card";

@Component({
  selector: "seguridad-ajustes",
  imports: [
    FormsModule,
    CardModule,
    ToggleSwitchModule,
    ButtonModule,
    TooltipModule,
    FloatLabelModule,
    InputTextModule,
    Enable2faDialog,
    Disable2faDialog,
    PasswordHistoryComponent,
    ChangePasswordCard,
  ],
  templateUrl: "./seguridad-ajustes.html",
  styleUrls: ["./seguridad-ajustes.scss", "../settings-content.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SeguridadAjustes {
  private readonly authStore = inject(AuthStore);
  private readonly onboarding = inject(OnboardingService);
  private readonly authService = inject(Auth);
  private readonly toast = inject(ShowToast);

  private readonly passwordHistory = viewChild(PasswordHistoryComponent);

  protected readonly showEnable2FA = signal(false);
  protected readonly showDisable2FA = signal(false);
  protected readonly updatingPhone = signal(false);
  protected newPhoneNumber = "";
  protected twoFaModel = signal(this.authStore.twoFAenabled());

  protected on2FAToggle(enabled: boolean): void {
    if (enabled && !this.authStore.twoFAenabled()) {
      this.showEnable2FA.set(true);
    } else if (!enabled && this.authStore.twoFAenabled()) {
      this.showDisable2FA.set(true);
    } else {
      this.twoFaModel.set(this.authStore.twoFAenabled());
    }
  }

  /**
   * Inicia el tour guiado de la página de Seguridad.
   */
  protected startGuidedTour(): void {
    this.onboarding.startTour("settings-seguridad");
  }

  protected on2FAEnabled(): void {
    this.authStore.set2FAStatus(true);
    this.showEnable2FA.set(false);
  }

  protected on2FADisabled(): void {
    this.authStore.set2FAStatus(false);
    this.showDisable2FA.set(false);
  }

  protected onEnable2FACancelled(): void {
    this.twoFaModel.set(false);
    this.showEnable2FA.set(false);
  }

  protected onDisable2FACancelled(): void {
    this.twoFaModel.set(true);
    this.showDisable2FA.set(false);
  }

  protected onPasswordChanged(): void {
    this.passwordHistory()?.refresh();
  }

  protected updatePhoneNumber(): void {
    if (!this.newPhoneNumber) {
      this.toast.showError("Error", "Ingresa un número de teléfono válido.");
      return;
    }

    this.updatingPhone.set(true);
    this.authService.updatePhone(this.newPhoneNumber).subscribe({
      next: (response) => {
        this.updatingPhone.set(false);
        this.toast.showSuccess("Código enviado", response.message);
      },
      error: (error) => {
        this.updatingPhone.set(false);
        this.toast.showError("Error", this.getErrorDetail(error));
      },
    });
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
