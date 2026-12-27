import { isPlatformBrowser } from "@angular/common";
import { HttpClient } from "@angular/common/http";
import { Injectable, PLATFORM_ID, inject } from "@angular/core";
import { Router } from "@angular/router";
import { environment } from "@env";
import { AdminTourKey, getOnboardingTours } from "@shared/data/onboarding";
import { DriveStep, driver } from "driver.js";
import { take } from "rxjs";

export type { AdminTourKey } from "@shared/data/onboarding";

interface TourStatusResponse {
  tour_key: string;
  completed: boolean;
  completed_at: string | null;
}

interface TourRouteRule {
  match: (url: string) => boolean;
  key: AdminTourKey;
}

const TOUR_ROUTE_RULES: TourRouteRule[] = [
  { match: (u) => u === "/inicio" || u === "/", key: "public-inicio" },
  { match: (u) => u.startsWith("/animales"), key: "public-animales" },
  { match: (u) => u.startsWith("/quizzes"), key: "public-quizzes" },
  { match: (u) => u.startsWith("/encuestas"), key: "public-encuestas" },
  { match: (u) => u.startsWith("/acerca-de"), key: "public-acerca-de" },
  { match: (u) => u.startsWith("/perfil"), key: "profile" },
  { match: (u) => u.startsWith("/ajustes/perfil"), key: "settings-perfil" },
  { match: (u) => u.startsWith("/ajustes/seguridad"), key: "settings-seguridad" },
  { match: (u) => u.startsWith("/ajustes/notificaciones"), key: "settings-notificaciones" },
  { match: (u) => u.startsWith("/admin/dashboard"), key: "admin-dashboard" },
  { match: (u) => u.startsWith("/admin/roles"), key: "admin-roles-lista" },
  {
    match: (u) => u.startsWith("/admin/matriz-riesgos") || u.startsWith("/osi/matriz-riesgos"),
    key: "admin-matriz-riesgos",
  },
  { match: (u) => u.startsWith("/admin/animales/especies/lista"), key: "admin-especies-lista" },
  { match: (u) => u.startsWith("/admin/animales/especies/crear"), key: "admin-especies-crear" },
  { match: (u) => u.startsWith("/admin/animales/habitat/lista"), key: "admin-habitat-lista" },
  { match: (u) => u.startsWith("/admin/animales/habitat/crear"), key: "admin-habitat-crear" },
  { match: (u) => u.startsWith("/admin/animales/lista"), key: "admin-animales-lista" },
  { match: (u) => u.startsWith("/admin/animales/crear"), key: "admin-animales-crear" },
  { match: (u) => u.startsWith("/admin/usuarios/editar"), key: "admin-usuarios-editar" },
  { match: (u) => u.startsWith("/admin/usuarios/crear"), key: "admin-usuarios-crear" },
  {
    match: (u) => u.startsWith("/admin/usuarios/lista") || u === "/admin/usuarios",
    key: "admin-usuarios-lista",
  },
  { match: (u) => u.startsWith("/admin/permisos"), key: "admin-permisos-osi" },
  { match: (u) => u.startsWith("/admin/inventario/crear"), key: "admin-inventario-producto-crear" },
  {
    match: (u) => u.startsWith("/admin/inventario/lista") || u === "/admin/inventario",
    key: "admin-inventario-producto-lista",
  },
  {
    match: (u) => u.startsWith("/admin/inventario/proveedor/crear"),
    key: "admin-inventario-proveedor-crear",
  },
  {
    match: (u) =>
      u.startsWith("/admin/inventario/proveedor/lista") ||
      u.startsWith("/admin/inventario/proveedor"),
    key: "admin-inventario-proveedor-lista",
  },
  {
    match: (u) =>
      u.startsWith("/admin/inventario/tipo/lista") || u.startsWith("/admin/inventario/tipo"),
    key: "admin-inventario-tipo-lista",
  },
  {
    match: (u) => u.startsWith("/admin/inventario/unidades/crear"),
    key: "admin-inventario-unidad-crear",
  },
  {
    match: (u) =>
      u.startsWith("/admin/inventario/unidades/lista") ||
      u.startsWith("/admin/inventario/unidades"),
    key: "admin-inventario-unidad-lista",
  },
  {
    match: (u) => u.startsWith("/admin/inventario/transacciones/crear-entrada"),
    key: "admin-inventario-entrada-crear",
  },
  {
    match: (u) => u.startsWith("/admin/inventario/transacciones/crear-salida"),
    key: "admin-inventario-salida-crear",
  },
  {
    match: (u) =>
      u.startsWith("/admin/inventario/transacciones/lista") ||
      u.startsWith("/admin/inventario/transacciones"),
    key: "admin-inventario-historial",
  },
  { match: (u) => u.startsWith("/admin/encuestas/crear"), key: "admin-encuestas-crear" },
  { match: (u) => u.startsWith("/admin/encuestas"), key: "admin-encuestas-lista" },
  {
    match: (u) => u.startsWith("/admin/audit") || u.startsWith("/admin/auditoria"),
    key: "admin-auditoria-lista",
  },
  { match: (u) => u.startsWith("/vet/historiales/crear"), key: "vet-historiales-crear" },
  {
    match: (u) => u.startsWith("/vet/historiales/configuracion/tipos-atencion"),
    key: "vet-tipos-atencion-lista",
  },
  {
    match: (u) => u.startsWith("/vet/historiales/configuracion/tipos-examen"),
    key: "vet-tipos-examen-lista",
  },
  { match: (u) => u.startsWith("/vet/historiales"), key: "vet-historiales-lista" },
  { match: (u) => u.startsWith("/vet/dietas/crear"), key: "vet-dietas-crear" },
  { match: (u) => u.startsWith("/vet/dietas"), key: "vet-dietas-lista" },
  { match: (u) => u.startsWith("/cuidador/mis-tareas"), key: "cuidador-mis-tareas" },
  { match: (u) => u.startsWith("/vet/mis-tareas"), key: "vet-mis-tareas" },
  { match: (u) => u.startsWith("/admin/tareas/operaciones"), key: "admin-tareas-operaciones" },
  {
    match: (u) => u.startsWith("/admin/tareas/planificador/crear"),
    key: "admin-tareas-rutina-crear",
  },
  { match: (u) => u.startsWith("/admin/tareas/planificador"), key: "admin-tareas-planificador" },
  { match: (u) => u.startsWith("/admin/tareas/configuracion"), key: "admin-tareas-configuracion" },
];

@Injectable({
  providedIn: "root",
})
export class OnboardingService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly onboardingApi = `${environment.apiUrl}/onboarding/tours`;

  private driverRef: ReturnType<typeof driver> | null = null;
  private completedThroughDone = false;
  private currentTourKey: AdminTourKey | null = null;

  startTour(tourKey?: AdminTourKey): void {
    this.launchDriver(tourKey);
  }

  startTourFromStep(index: number, tourKey?: AdminTourKey): void {
    this.launchDriver(tourKey, index);
  }

  destroyTour(): void {
    if (this.driverRef) {
      this.driverRef.destroy();
      this.driverRef = null;
      this.currentTourKey = null;
      this.completedThroughDone = false;
    }
  }

  startTourIfFirstVisit(tourKey?: AdminTourKey): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const key = this.resolveTourKey(tourKey);
    if (!key) {
      return;
    }

    this.getTourStatus(key)
      .pipe(take(1))
      .subscribe({
        next: (status) => {
          if (!status.completed) {
            setTimeout(() => this.startTour(key), 220);
          }
        },
      });
  }

  private launchDriver(explicitKey?: AdminTourKey, startIndex?: number): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const key = this.resolveTourKey(explicitKey);
    if (!key) {
      return;
    }

    this.destroyTour();

    const tours = getOnboardingTours(() => this.driverRef?.moveNext());
    const steps = this.getAvailableTourSteps(tours[key] ?? []);
    if (steps.length === 0) {
      return;
    }

    this.currentTourKey = key;
    this.completedThroughDone = false;

    const lastStepIndex = steps.length - 1;
    const stepsWithDoneHook = steps.map((step, i) =>
      i !== lastStepIndex
        ? step
        : {
            ...step,
            popover: {
              ...step.popover,
              onNextClick: () => {
                this.completedThroughDone = true;
                this.driverRef?.moveNext();
              },
            },
          },
    );

    this.driverRef = driver({
      animate: true,
      smoothScroll: true,
      overlayOpacity: 0.6,
      stageRadius: 14,
      stagePadding: 10,
      showProgress: true,
      popoverClass: "driverjs-theme-green",
      nextBtnText: "Siguiente",
      prevBtnText: "Anterior",
      doneBtnText: "Finalizar",
      allowClose: true,
      showButtons: ["previous", "next", "close"],
      steps: stepsWithDoneHook,
      onDestroyed: () => {
        const completed = this.completedThroughDone;
        const tourKeyToMark = this.currentTourKey;

        this.driverRef = null;
        this.currentTourKey = null;
        this.completedThroughDone = false;

        if (completed && tourKeyToMark) {
          this.markTourCompleted(tourKeyToMark).pipe(take(1)).subscribe();
        }
      },
    });

    if (startIndex !== undefined) {
      const safeIndex = Math.min(Math.max(startIndex, 0), lastStepIndex);
      this.driverRef.drive(safeIndex);
    } else {
      this.driverRef.drive();
    }
  }

  private getTourStatus(tourKey: AdminTourKey) {
    return this.http.get<TourStatusResponse>(`${this.onboardingApi}/${tourKey}`);
  }

  private markTourCompleted(tourKey: AdminTourKey) {
    return this.http.post<TourStatusResponse>(`${this.onboardingApi}/${tourKey}/complete`, {});
  }

  private getAvailableTourSteps(steps: DriveStep[]): DriveStep[] {
    return steps.filter((step) => {
      if (!step.element || typeof step.element !== "string") {
        return true;
      }

      const target = document.querySelector(step.element);
      if (!(target instanceof HTMLElement)) {
        return false;
      }

      const rect = target.getBoundingClientRect();
      const style = window.getComputedStyle(target);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0"
      );
    });
  }

  private resolveTourKey(explicitKey?: AdminTourKey): AdminTourKey | null {
    if (explicitKey) {
      return explicitKey;
    }

    const url = this.router.url;
    return TOUR_ROUTE_RULES.find((rule) => rule.match(url))?.key ?? null;
  }
}
