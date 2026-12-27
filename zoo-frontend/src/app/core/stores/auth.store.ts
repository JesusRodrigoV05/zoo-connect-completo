import { computed, inject } from "@angular/core";
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from "@ngrx/signals";
import { Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import { RolId, Usuario } from "@models/usuario/usuario.model";
import { Auth } from "@app/features/auth/services";
import {
  LoginResponse,
  RegisterResponse,
  UpdateProfileRequest,
} from "@models/usuario/request_response.model";
import { ShowToast } from "@app/shared/services";
import { Theme } from "@app/features/settings/services/theme-service";
import { environment } from "@env";
import { EncryptionService } from "../services/encryption.service";
import { isJwtTokenValid, resolveAuthError } from "./auth-error.utils";

interface AuthState {
  usuario: Usuario | null;
  nombreMarca: string;
  twoFA: boolean;
  accessToken: string | null;
  loading: boolean;
  error: string | null;
}

function getInitialState(): AuthState {
  return {
    usuario: null,
    nombreMarca: environment.marca,
    twoFA: false,
    accessToken: null,
    loading: false,
    error: null,
  };
}

export const AuthStore = signalStore(
  { providedIn: "root" },
  withState(getInitialState()),
  withComputed(({ usuario, accessToken, twoFA }) => ({
    suggest2FA: computed(() => {
      const u = usuario();
      return !!u && Number(u.rol?.id) !== RolId.VISITANTE && !twoFA();
    }),
    twoFAenabled: computed(() => twoFA()),
    isAuthenticated: computed(() => !!usuario() && !!accessToken()),
    userRole: computed(() => usuario()?.rol),
    isAdmin: computed(() => usuario()?.rol.id === RolId.ADMIN),
    isVeterinario: computed(() => usuario()?.rol.id === RolId.VETERINARIO),
    isCuidador: computed(() => usuario()?.rol.id === RolId.CUIDADOR),
    isOsi: computed(() => usuario()?.rol.id === RolId.OSI),
    isVisitante: computed(() => usuario()?.rol.id === RolId.VISITANTE),
    permissions: computed(() => usuario()?.permisos ?? []),
    userId: computed(() => usuario()?.id ?? ""),
  })),
  withMethods(
    (
      store,
      authService = inject(Auth),
      router = inject(Router),
      toastService = inject(ShowToast),
      themeService = inject(Theme),
      encryptionService = inject(EncryptionService),
    ) => {
      const clearAuthStateAndStorage = () => {
        patchState(store, getInitialState());
      };

      const handleError = (error: unknown, context: string): string => {
        const resolution = resolveAuthError(error, context);

        if (resolution.redirectToVerifyPhone !== undefined) {
          if (resolution.notifySuccess) {
            toastService.showSuccess(
              resolution.notifySuccess.title,
              resolution.notifySuccess.message,
            );
          }
          router.navigate(["/verify-email"], {
            queryParams: { phone: resolution.redirectToVerifyPhone },
          });
          patchState(store, { loading: false });
          return "";
        }

        patchState(store, { error: resolution.message, loading: false });
        toastService.showError(`Error en ${context}`, resolution.message);

        if (resolution.shouldLogoutSilently) {
          methods.logoutSilently();
        } else if (resolution.shouldClearState) {
          clearAuthStateAndStorage();
        }

        return resolution.message;
      };

      const methods = {
        async login(
          identifier: string,
          password: string,
          recaptchaToken?: string,
        ) {
          patchState(store, { loading: true, error: null });

          try {
            const encryptedPassword = await encryptionService.encrypt(password);
            const loginResponse: LoginResponse = await firstValueFrom(
              authService.login(identifier, encryptedPassword, recaptchaToken),
            );

            if (
              "session_token" in loginResponse &&
              loginResponse.session_token
            ) {
              patchState(store, { twoFA: true, loading: false });
              await router.navigate(["/verify-2fa"], {
                queryParams: { session_token: loginResponse.session_token },
              });
              return;
            }

            if (
              "status" in loginResponse &&
              loginResponse.status === "must_change_password"
            ) {
              patchState(store, { loading: false });
              await router.navigate(["/reset-password"], {
                queryParams: { token: loginResponse.reset_token },
              });
              return;
            }

            methods.setTokens(loginResponse.access_token);
            await methods.loadUserProfile();

            const currentUser = store.usuario();
            if (currentUser && !currentUser.fotoUrl) {
              const imagen = Math.floor(Math.random() * 10) + 1;
              const update: UpdateProfileRequest = {
                fotoUrl: `/assets/images/profile-icons/${imagen}.png`,
              };

              try {
                const updatedUser = await firstValueFrom(
                  authService.updateProfile(update),
                );
                patchState(store, { usuario: updatedUser });
              } catch {
                // Non-critical default avatar assignment
              }
            }

            toastService.showSuccess("Inicio de sesión exitoso", "Éxito");

            if (store.suggest2FA()) {
              toastService.showWarning(
                "Habilitación de Verificacion en dos pasos",
                "Tu cuenta puede ser más segura si habilitas la verificación en dos pasos.",
              );
            }
            await router.navigate(["/inicio"]);
          } catch (error: unknown) {
            handleError(error, "login");
          }
        },

        set2FAStatus(status: boolean) {
          patchState(store, { twoFA: status });
        },

        async register(
          email: string,
          username: string,
          phoneNumber: string,
          password?: string,
          generate_password = false,
          recaptchaToken?: string,
        ): Promise<RegisterResponse | undefined> {
          patchState(store, { loading: true, twoFA: false, error: null });
          try {
            const finalPassword =
              password && !generate_password
                ? await encryptionService.encrypt(password)
                : password;

            const response: RegisterResponse = await firstValueFrom(
              authService.register(
                email,
                username,
                phoneNumber,
                finalPassword,
                generate_password,
                recaptchaToken,
              ),
            );
            patchState(store, { loading: false });
            toastService.showSuccess(
              "Éxito",
              "Registro exitoso. Por favor, inicie sesión.",
            );
            return response;
          } catch (error: unknown) {
            handleError(error, "register");
            throw error;
          }
        },

        async verifyEmail(
          phoneNumber: string,
          code: string,
          recaptchaToken?: string,
        ): Promise<void> {
          patchState(store, { loading: true, error: null });
          try {
            await firstValueFrom(
              authService.verifyEmail(phoneNumber, code, recaptchaToken),
            );
            patchState(store, { loading: false });
            toastService.showSuccess(
              "¡Éxito!",
              "Correo verificado correctamente. Ya puedes iniciar sesión.",
            );
            await router.navigate(["/login"]);
          } catch (error: unknown) {
            handleError(error, "verificación de email");
            throw error;
          }
        },

        async updateProfilePicture(fotoUrl: string, silent = false) {
          patchState(store, { loading: true, error: null });
          const update: UpdateProfileRequest = { fotoUrl };

          try {
            const updatedUser = await firstValueFrom(
              authService.updateProfile(update),
            );
            patchState(store, { usuario: updatedUser, loading: false });
            if (!silent) {
              toastService.showSuccess("¡Avatar actualizado!", "Éxito");
            }
          } catch (error: unknown) {
            handleError(error, "actualizar foto de perfil");
          }
        },

        async logout() {
          patchState(store, { loading: true, twoFA: false, error: null });
          try {
            await firstValueFrom(authService.logout());
          } catch {
            // Server logout failure should not block local cleanup
          } finally {
            clearAuthStateAndStorage();
            themeService.setTheme("light");
            toastService.showSuccess("Sesión cerrada exitosamente", "Éxito");
            await router.navigate(["/login"]);
          }
        },

        logoutSilently() {
          clearAuthStateAndStorage();
          themeService.setTheme("light");
          router.navigate(["/login"], {
            queryParams: { sessionExpired: true },
          });
        },

        async loadUserProfile() {
          const currentToken = store.accessToken();
          if (!currentToken || !isJwtTokenValid(currentToken, 0)) {
            try {
              await methods.refreshTokens();
            } catch (error: unknown) {
              patchState(store, { usuario: null, twoFA: false });
              handleError(error, "cargar perfil (refresh fallido)");
              return;
            }
          }

          patchState(store, { loading: true, error: null });
          try {
            const usuario = await firstValueFrom(authService.getProfile());
            patchState(store, { usuario, loading: false, error: null });
          } catch (error: unknown) {
            handleError(error, "cargar perfil");
          } finally {
            patchState(store, { loading: false });
          }
        },

        async refreshTokens(): Promise<LoginResponse> {
          try {
            patchState(store, { loading: true });
            const response: LoginResponse = await firstValueFrom(
              authService.refreshToken(),
            );
            methods.setTokens(response.access_token);
            patchState(store, { loading: false });
            return response;
          } catch (error: unknown) {
            handleError(error, "refrescar token");
            throw error;
          }
        },

        clearError() {
          patchState(store, { error: null });
        },

        setTokens(accessToken: string) {
          patchState(store, { accessToken, error: null });
        },

        hasPermission(permission: string): boolean {
          return store.usuario()?.permisos?.includes(permission) ?? false;
        },

        async initializeAuth() {
          patchState(store, { loading: true });
          try {
            const response: LoginResponse = await firstValueFrom(
              authService.refreshToken(),
            );
            methods.setTokens(response.access_token);
            await methods.loadUserProfile();
          } catch {
            clearAuthStateAndStorage();
          } finally {
            patchState(store, { loading: false });
          }
        },
      };
      return methods;
    },
  ),
);
