import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { Title } from "@angular/platform-browser";
import { RouterStateSnapshot } from "@angular/router";
import { vi } from "vitest";
import { EspecieStore } from "@stores/especies.store";
import { HabitatStore } from "@stores/habitat.store";
import { AuthStore } from "@stores/auth.store";
import { FavoriteStore } from "@app/features/public/animales/stores/favorite-animals.store";
import { FavoriteAnimals } from "@app/features/public/animales/services/favorite-animals";
import { CustomTitleStrategy } from "@app/core/services/custom-title-strategy";
import { HabitatAdapter } from "@app/core/adapters/habitat/habitat.adapter";
import { of } from "rxjs";

describe("Wave 4 frontend MEDIUM/LOW fixes (T10)", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it("EspecieStore.loadEspecies recovers after an HTTP 500 error", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(EspecieStore);

    store.loadEspecies();
    httpMock
      .expectOne((r) => r.url.includes("/animals/species/"))
      .flush("boom", { status: 500, statusText: "Server Error" });
    expect(store.error()).toBeTruthy();

    store.loadEspecies();
    httpMock
      .expectOne((r) => r.url.includes("/animals/species/"))
      .flush({
        items: [
          {
            id_especie: 1,
            nombre_cientifico: "Panthera leo",
            nombre_especie: "Leon",
            filo: "C",
            clase: "M",
            orden: "Ca",
            familia: "F",
            descripcion_especie: "d",
            is_active: true,
          },
        ],
        total: 1,
        page: 1,
        size: 100,
        pages: 1,
      });
    expect(store.especies().length).toBe(1);
    httpMock.verify();
  });

  it("HabitatStore.loadHabitats recovers after an HTTP 500 error", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(HabitatStore);

    store.loadHabitats();
    httpMock
      .expectOne((r) => r.url.includes("/animals/habitats/"))
      .flush("boom", { status: 500, statusText: "Server Error" });
    expect(store.error()).toBeTruthy();

    store.loadHabitats();
    httpMock
      .expectOne((r) => r.url.includes("/animals/habitats/"))
      .flush({
        items: [
          {
            id_habitat: 1,
            nombre_habitat: "Sabana",
            tipo_habitat: "Seca",
            descripcion_habitat: "Amplia",
            condiciones_climaticas: "Calido",
            is_active: true,
          },
        ],
        total: 1,
        page: 1,
        size: 100,
        pages: 1,
      });
    expect(store.habitats().length).toBe(1);
    httpMock.verify();
  });

  it("FavoriteStore does not call getFavoriteAnimals on init when unauthenticated", () => {
    const getFavoriteAnimals = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { isAuthenticated: () => false } },
        { provide: FavoriteAnimals, useValue: { getFavoriteAnimals } },
      ],
    });
    TestBed.inject(FavoriteStore);
    expect(getFavoriteAnimals).not.toHaveBeenCalled();
  });

  it("CustomTitleStrategy does not compound title suffix on untitled routes", () => {
    let currentTitle = "Inicio - ZooConnect";
    const mockTitle = {
      getTitle: () => currentTitle,
      setTitle: (t: string) => {
        currentTitle = t;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        CustomTitleStrategy,
        { provide: Title, useValue: mockTitle },
      ],
    });
    const strategy = TestBed.inject(CustomTitleStrategy);
    vi.spyOn(strategy, "buildTitle").mockReturnValue(undefined);

    strategy.updateTitle({} as RouterStateSnapshot);
    expect(currentTitle).toBe("ZooConnect");
  });

  it("HabitatAdapter.isValidBackendResponse accepts real snake_case keys", () => {
    expect(
      HabitatAdapter.isValidBackendResponse({
        id_habitat: 1,
        nombre_habitat: "Sabana",
        tipo_habitat: "Seca",
        descripcion_habitat: "Amplia",
        condiciones_climaticas: "Calido",
        is_active: true,
      }),
    ).toBe(true);
  });
});
