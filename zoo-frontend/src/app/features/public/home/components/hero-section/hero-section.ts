import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from "@angular/core";
import { RouterLink } from "@angular/router";
import { SplitTextDirective } from "@directive/split-text";
import { AuthStore } from "@stores/auth.store";
import { OnboardingService } from "@app/shared/services/onboarding.service";
import { ButtonModule } from "primeng/button";
import { GalleriaModule } from "primeng/galleria";

@Component({
  selector: "app-hero-section",
  imports: [RouterLink, ButtonModule, GalleriaModule, SplitTextDirective],
  templateUrl: "./hero-section.html",
  styleUrl: "./hero-section.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeroSection {
  private readonly authStore = inject(AuthStore);
  private readonly onboarding = inject(OnboardingService);
  protected readonly autenticado = computed(() => !!this.authStore.usuario());

  protected readonly stats = [
    { number: "200+", label: "Especies" },
    { number: "30", label: "Años" },
    { number: "1M+", label: "Visitantes" },
  ];
  protected readonly heroImages = [
    {
      url: "assets/images/hero-carousel/1.jpg",
      alt: "León majestuoso",
    },
    {
      url: "assets/images/hero-carousel/2.jpg",
      alt: "Tigre caminando",
    },
    {
      url: "assets/images/hero-carousel/3.jpeg",
      alt: "Panda comiendo bambú",
    },
    {
      url: "assets/images/hero-carousel/4.jpg",
      alt: "Panda comiendo bambú",
    },
    {
      url: "assets/images/hero-carousel/5.jpg",
      alt: "Panda comiendo bambú",
    },
    {
      url: "assets/images/hero-carousel/6.jpg",
      alt: "Panda comiendo bambú",
    },
  ];

  protected startGuidedTour(): void {
    this.onboarding.startTour("public-inicio");
  }
}
