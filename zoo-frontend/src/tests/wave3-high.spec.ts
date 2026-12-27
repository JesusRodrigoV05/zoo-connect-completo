import { TestBed } from "@angular/core/testing";
import { PLATFORM_ID } from "@angular/core";
import { provideHttpClient } from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { vi } from "vitest";
import { VetExamenes } from "@app/features/private/veterinario/services/historiales/vet-examenes";
import { AdminAnimalesMultimedia } from "@app/features/private/admin/services/media/admin-animales-media";
import { AdminQuizzes } from "@app/features/private/admin/services/admin-quizzes";
import { MisTareasStore } from "@app/shared/stores/ejecucion-tarea.store";
import { ShowToast } from "@app/shared/services";
import { EncuestaItem } from "@app/features/private/admin/screens/gestion-encuestas/components/encuesta-item/encuesta-item";
import { UsuarioAdapter } from "@app/core/adapters/usuario/usuario.adapter";
import { environment } from "@env";

describe("Wave 3 frontend HIGH fixes (T8)", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it("VetExamenes.deleteResultado sends DELETE with slash before resultados-examen", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const svc = TestBed.inject(VetExamenes);
    const httpMock = TestBed.inject(HttpTestingController);
    svc.deleteResultado(7).subscribe();
    const req = httpMock.expectOne(
      `${environment.apiUrl}/veterinario/resultados-examen/7`,
    );
    expect(req.request.method).toBe("DELETE");
    req.flush(null);
    httpMock.verify();
  });

  it("AdminAnimalesMultimedia.getAllAnimalMedia hits /animals/media/animals/", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const svc = TestBed.inject(AdminAnimalesMultimedia);
    const httpMock = TestBed.inject(HttpTestingController);
    svc.getAllAnimalMedia(1, 10).subscribe();
    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/animals/media/animals/`,
    );
    req.flush({ items: [], total: 0, page: 1, size: 10, totalPages: 0 });
    httpMock.verify();
  });

  it("AdminQuizzes.getAllTrivias and getParticipaciones accept plain array responses", () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const svc = TestBed.inject(AdminQuizzes);
    const httpMock = TestBed.inject(HttpTestingController);

    let trivias: any;
    svc.getAllTrivias(1, 10).subscribe((r) => (trivias = r));
    httpMock
      .expectOne((r) => r.url === `${environment.apiUrl}/trivia/`)
      .flush([
        {
          id_trivia: 1,
          tema: "Felinos",
          dificultad: "medio",
          cantidad_preguntas: 5,
          usuario_creador_id: 1,
          fecha_creacion: "2026-01-01T00:00:00Z",
        },
      ]);
    expect(trivias.items.length).toBe(1);
    expect(trivias.total).toBe(1);

    let participaciones: any;
    svc.getParticipaciones(1, 1, 10).subscribe((r) => (participaciones = r));
    httpMock
      .expectOne((r) => r.url === `${environment.apiUrl}/trivia/1/participaciones`)
      .flush([]);
    expect(participaciones.items).toEqual([]);
    httpMock.verify();
  });

  it("MisTareasStore marks isCompleted=true and surfaces FastAPI err.error.detail", () => {
    const showError = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ShowToast,
          useValue: { showSuccess: vi.fn(), showError },
        },
      ],
    });
    const httpMock = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(MisTareasStore);

    // Preload a task
    store.loadMisTareas({ completadas: false });
    httpMock.expectOne((r) => r.url.includes("/tareas/mis-tareas")).flush({
      items: [
        {
          id_tarea: 10,
          titulo: "Limpiar",
          descripcion_tarea: "d",
          fecha_programada: "2026-01-01",
          is_completed: false,
          tipo_tarea: { id_tipo_tarea: 3, nombre_tipo_tarea: "Limpieza", is_active: true },
        },
      ],
      total: 1,
      page: 1,
      size: 50,
      pages: 1,
    });

    store.completarTareaSimple({ id: 10, data: { notasCompletacion: "ok" } });
    httpMock.expectOne((r) => r.url.includes("/completar-simple")).flush({
      id_tarea: 10,
      titulo: "Limpiar",
      descripcion_tarea: "d",
      fecha_programada: "2026-01-01",
      is_completed: true,
      tipo_tarea: { id_tipo_tarea: 3, nombre_tipo_tarea: "Limpieza", is_active: true },
    });
    expect(store.tareas()[0].isCompleted).toBe(true);

    store.completarTareaSimple({ id: 10, data: { notasCompletacion: "dup" } });
    httpMock
      .expectOne((r) => r.url.includes("/completar-simple"))
      .flush({ detail: "La tarea ya ha sido completada" }, { status: 409, statusText: "Conflict" });
    expect(showError).toHaveBeenCalledWith("Error", "La tarea ya ha sido completada");
    httpMock.verify();
  });

  it("UsuarioAdapter maps optional is_totp_enabled to isTotpEnabled", () => {
    const mapped = UsuarioAdapter.fromBackend({
      id: 1,
      email: "a@b.com",
      username: "user",
      photo_url: null,
      is_active: true,
      role_id: 1,
      created_at: "2026-01-01T00:00:00Z",
      is_totp_enabled: true,
    } as any);
    expect((mapped as any).isTotpEnabled).toBe(true);
  });

  it("EncuestaItem.urlQR does not crash on SSR (PLATFORM_ID=server)", () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: "server" },
        { provide: ShowToast, useValue: { showError: vi.fn(), showSuccess: vi.fn(), showWarning: vi.fn() } },
      ],
    });
    const fixture = TestBed.createComponent(EncuestaItem);
    fixture.componentRef.setInput("encuesta", {
      idEncuesta: 42,
      titulo: "Enc",
      descripcion: "d",
      fechaInicio: "2026-01-01",
      fechaFin: "2026-01-10",
      isActive: true,
      preguntas: [],
    });
    expect(() => fixture.componentInstance.urlQR()).not.toThrow();
    expect(fixture.componentInstance.urlQR()).toBe("/encuestas/42");
  });
});
