import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ButtonModule } from "primeng/button";
import { InputTextModule } from "primeng/inputtext";
import { TagModule } from "primeng/tag";
import { ProgressSpinnerModule } from "primeng/progressspinner";
import { MainContainer } from "@app/shared/components/main-container";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { PermissionMatrixStore } from "./permission-matrix.store";

@Component({
  selector: "app-gestion-permisos",
  imports: [
    CommonModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    ProgressSpinnerModule,
    MainContainer,
  ],
  providers: [PermissionMatrixStore],
  templateUrl: "./gestion-permisos.html",
  styleUrl: "./gestion-permisos.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class GestionPermisos {
  protected readonly store = inject(PermissionMatrixStore);
  private readonly onboarding = inject(OnboardingService);

  protected startGuidedTour(): void {
    this.onboarding.startTour("admin-permisos-osi");
  }
}
