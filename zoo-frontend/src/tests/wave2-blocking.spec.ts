import { TestBed } from "@angular/core/testing";
import { PLATFORM_ID } from "@angular/core";
import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from "@angular/common/http";
import {
  HttpTestingController,
  provideHttpClientTesting,
} from "@angular/common/http/testing";
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from "@angular/router";
import { FormControl, FormGroup } from "@angular/forms";
import { ConfirmationService } from "primeng/api";
import { firstValueFrom, Observable, of, throwError } from "rxjs";
import { vi } from "vitest";

import { authGuard } from "@app/core/guards/auth-guard";
import { cuidadorGuard } from "@app/core/guards/cuidador-guard";
import { unsavedChangesGuard } from "@app/core/guards/unsaved-changes-guard";
import { authInterceptor } from "@app/core/interceptors/auth-interceptor";
import { AuthStore } from "@stores/auth.store";
import { Auth } from "@app/features/auth/services";
import { ShowToast } from "@app/shared/services";
import { generateSecurePassword } from "@app/features/private/admin/screens/gestion-usuarios/components/crear-usuario/crear-usuario";

describe("Wave 2 frontend blocking fixes (T5)", () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it("authGuard blocks non-admin on requiredRoles route and redirects to /inicio", async () => {
    const parseUrl = vi.fn((url: string) => ({ url }));
    const mockAuthStore = {
      isAuthenticated: () => true,
      accessToken: () => "tok",
      usuario: () => ({ id: "2", rol: { id: 2, nombre: "visitante" } }),
      userRole: () => ({ id: 2, nombre: "visitante" }),
      loadUserProfile: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { parseUrl, createUrlTree: vi.fn() } },
        { provide: AuthStore, useValue: mockAuthStore },
      ],
    });
    const route = { data: { requiredRoles: ["administrador"] } } as unknown as ActivatedRouteSnapshot;
    const state = { url: "/admin" } as RouterStateSnapshot;

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(parseUrl).toHaveBeenCalledWith("/inicio");
    expect(result).toEqual({ url: "/inicio" });
  });

  it("authGuard permits matching role case-insensitively", async () => {
    const mockAuthStore = {
      isAuthenticated: () => true,
      accessToken: () => "tok",
      usuario: () => ({ id: "1", rol: { id: 1, nombre: "Administrador" } }),
      userRole: () => ({ id: 1, nombre: "Administrador" }),
      loadUserProfile: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { parseUrl: vi.fn(), createUrlTree: vi.fn() } },
        { provide: AuthStore, useValue: mockAuthStore },
      ],
    });
    const route = { data: { requiredRoles: ["administrador"] } } as unknown as ActivatedRouteSnapshot;
    const state = { url: "/admin" } as RouterStateSnapshot;

    const result = await TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(result).toBe(true);
  });

  it("cuidadorGuard awaits loadUserProfile when token exists without usuario", async () => {
    let loaded = false;
    const loadUserProfile = vi.fn(async () => {
      loaded = true;
    });
    const parseUrl = vi.fn((url: string) => ({ url }));
    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { parseUrl } },
        {
          provide: AuthStore,
          useValue: {
            accessToken: () => "tok",
            usuario: () => (loaded ? { id: "3", rol: { id: 3, nombre: "cuidador" } } : null),
            isCuidador: () => loaded,
            loadUserProfile,
          },
        },
      ],
    });
    const result = await TestBed.runInInjectionContext(() =>
      cuidadorGuard({} as ActivatedRouteSnapshot, { url: "/cuidador" } as RouterStateSnapshot),
    );
    expect(loadUserProfile).toHaveBeenCalledOnce();
    expect(result).toBe(true);
  });

  it("unsavedChangesGuard opens PrimeNG confirm dialog with key confirm-dialog", () => {
    const confirm = vi.fn((opts: any) => opts.reject());
    TestBed.configureTestingModule({
      providers: [{ provide: ConfirmationService, useValue: { confirm } }],
    });
    const form = new FormGroup({ answer: new FormControl("dirty value") });
    form.markAsDirty();
    const component = { form: () => form, isSubmitting: () => false };

    let allowed: boolean | undefined;
    const res = TestBed.runInInjectionContext(() =>
      unsavedChangesGuard(component as any, {} as any, {} as any, {} as any),
    ) as Observable<boolean>;
    res.subscribe((val) => (allowed = val));

    expect(confirm).toHaveBeenCalledWith(
      expect.objectContaining({ key: "confirm-dialog" }),
    );
    expect(allowed).toBe(true);
  });

  it("authInterceptor fails queued 401 requests without deadlocking when refresh fails", async () => {
    const logoutSilently = vi.fn();
    let rejectRefresh!: (err: unknown) => void;
    const refreshTokens = vi.fn(
      () => new Promise((_, reject) => (rejectRefresh = reject)),
    );
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        {
          provide: AuthStore,
          useValue: {
            accessToken: () => "expired-token",
            refreshTokens,
            logoutSilently,
          },
        },
      ],
    });
    const http = TestBed.inject(HttpClient);
    const httpMock = TestBed.inject(HttpTestingController);

    const p1 = firstValueFrom(http.get("/zooconnect/a")).catch((e) => e);
    const p2 = firstValueFrom(http.get("/zooconnect/b")).catch((e) => e);

    httpMock.expectOne("/zooconnect/a").flush({}, { status: 401, statusText: "Unauthorized" });
    httpMock.expectOne("/zooconnect/b").flush({}, { status: 401, statusText: "Unauthorized" });

    rejectRefresh(new Error("Refresh failed"));
    const [e1, e2] = await Promise.all([p1, p2]);

    expect(refreshTokens).toHaveBeenCalledTimes(1);
    expect(e1).toBeTruthy();
    expect(e2).toBeTruthy();
    expect(logoutSilently).toHaveBeenCalled();
    httpMock.verify();
  });

  it("AuthStore.initializeAuth is a no-op during SSR (does not call refreshToken)", async () => {
    const refreshToken = vi.fn(() => of({ access_token: "nope", token_type: "bearer" }));
    TestBed.configureTestingModule({
      providers: [
        { provide: PLATFORM_ID, useValue: "server" },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: Auth, useValue: { refreshToken } },
        { provide: ShowToast, useValue: { showError: vi.fn(), showSuccess: vi.fn(), showWarning: vi.fn() } },
      ],
    });
    const store = TestBed.inject(AuthStore);
    await store.initializeAuth();
    expect(refreshToken).not.toHaveBeenCalled();
  });

  it("generateSecurePassword creates strong non-deterministic passwords", () => {
    const pw1 = generateSecurePassword();
    const pw2 = generateSecurePassword();
    expect(pw1.length).toBeGreaterThanOrEqual(12);
    expect(pw1).toMatch(/[A-Z]/);
    expect(pw1).toMatch(/[a-z]/);
    expect(pw1).toMatch(/\d/);
    expect(pw1).toMatch(/[^A-Za-z0-9]/);
    expect(pw1).not.toBe(pw2);
  });
});
