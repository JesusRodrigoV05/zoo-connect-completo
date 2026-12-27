import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { Router } from "@angular/router";
import { vi } from "vitest";
import { AdminAnimales } from "@app/features/private/admin/services/admin-animales";
import { AdminEspecies } from "@app/features/private/admin/services/admin-especies";
import { AdminHabitat } from "@app/features/private/admin/services/admin-habitat";
import { GetAnimales } from "@app/features/public/animales/services/animales";
import { TransaccionesStore } from "@app/features/private/admin/stores/admin-transacciones.store";
import { ShowToast } from "@app/shared/services";
import { environment } from "@env";

describe("Wave 1 selective backports", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it("uses trailing slash on base GET/POST collection URLs for animals, species, and habitats", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const adminAnimales = TestBed.inject(AdminAnimales);
    const adminEspecies = TestBed.inject(AdminEspecies);
    const adminHabitat = TestBed.inject(AdminHabitat);
    const publicAnimales = TestBed.inject(GetAnimales);

    adminAnimales.getAllAnimals(1, 10).subscribe();
    adminEspecies.getAllSpecies(1, 10).subscribe();
    adminHabitat.getAllHabitats(1, 10).subscribe();
    publicAnimales.getAllAnimals(1, 10).subscribe();

    const empty = { items: [], total: 0, page: 1, size: 10, totalPages: 0 };
    const animalReqs = httpMock.match(
      (r) =>
        r.url === `${environment.apiUrl}/animals/animals/` &&
        r.method === "GET",
    );
    expect(animalReqs.length).toBe(2);
    animalReqs.forEach((r) => r.flush(empty));

    httpMock
      .expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/animals/species/` &&
          r.method === "GET",
      )
      .flush(empty);
    httpMock
      .expectOne(
        (r) =>
          r.url === `${environment.apiUrl}/animals/habitats/` &&
          r.method === "GET",
      )
      .flush(empty);
    httpMock.verify();
  });

  it("navigates to /admin/inventario/transacciones on navigateToList()", () => {
    const navigateSpy = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: navigateSpy } },
        {
          provide: ShowToast,
          useValue: { showSuccess: vi.fn(), showError: vi.fn() },
        },
      ],
    });
    const store = TestBed.inject(TransaccionesStore);
    store.navigateToList();
    expect(navigateSpy).toHaveBeenCalledWith([
      "/admin/inventario/transacciones",
    ]);
  });

  it("redirects after registrarSalida success and surfaces backend detail on error", () => {
    const navigateSpy = vi.fn();
    const showErrorSpy = vi.fn();
    const showSuccessSpy = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { navigate: navigateSpy } },
        {
          provide: ShowToast,
          useValue: { showSuccess: showSuccessSpy, showError: showErrorSpy },
        },
      ],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(TransaccionesStore);

    store.registrarSalida({
      tipoSalidaId: 1,
      detalles: [{ productoId: 1, cantidadSalida: 2, animalId: 1 }],
    } as any);
    const okReq = httpMock.expectOne((r) => r.method === "POST");
    okReq.flush({ id_salida: 1, tipo_salida_id: 1, fecha_salida: "2026-01-01", detalles: [] });
    expect(navigateSpy).toHaveBeenCalledWith(["/admin/inventario/transacciones"]);

    store.registrarSalida({
      tipoSalidaId: 1,
      detalles: [{ productoId: 1, cantidadSalida: 99, animalId: 1 }],
    } as any);
    const errReq = httpMock.expectOne((r) => r.method === "POST");
    errReq.flush(
      { detail: "Stock insuficiente" },
      { status: 400, statusText: "Bad Request" },
    );
    expect(showErrorSpy).toHaveBeenCalledWith("Error", "Stock insuficiente");
    httpMock.verify();
  });
});
