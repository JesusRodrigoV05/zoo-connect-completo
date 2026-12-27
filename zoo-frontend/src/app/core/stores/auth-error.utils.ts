import {
  asHttpErrorLike,
  extractHttpErrorMessage,
} from "@app/shared/utils/http-error.utils";

export interface AuthErrorResolution {
  message: string;
  redirectToVerifyPhone?: string;
  notifySuccess?: { title: string; message: string };
  shouldLogoutSilently: boolean;
  shouldClearState: boolean;
}

export function isJwtTokenValid(
  token: string | null,
  bufferSeconds = 300,
): boolean {
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split(".")[1])) as { exp?: number };
    if (typeof payload.exp !== "number") return false;
    return payload.exp * 1000 > Date.now() + bufferSeconds * 1000;
  } catch {
    return false;
  }
}

export function resolveAuthError(
  error: unknown,
  context: string,
): AuthErrorResolution {
  const httpError = asHttpErrorLike(error);
  const status = httpError.status;
  const detail = httpError.error?.detail;

  if (status === 400 && context === "register") {
    if (
      typeof detail === "object" &&
      detail !== null &&
      !Array.isArray(detail) &&
      detail.status === "ACCOUNT_UNVERIFIED"
    ) {
      return {
        message: "",
        redirectToVerifyPhone: detail.phone_number || "",
        notifySuccess: {
          title: "Cuenta creada",
          message: "Revisá tu celular para verificar tu cuenta.",
        },
        shouldLogoutSilently: false,
        shouldClearState: false,
      };
    }
  }

  let message = `Error en ${context}`;

  if (typeof error === "string") {
    message = error;
  } else if (status === 401) {
    message =
      context === "login"
        ? "Email o contraseña incorrectos"
        : "Sesión expirada o no autorizado";
  } else if (status === 400 && context === "login") {
    const isUnverified =
      detail === "ACCOUNT_UNVERIFIED" ||
      (typeof detail === "object" &&
        detail !== null &&
        !Array.isArray(detail) &&
        detail.status === "ACCOUNT_UNVERIFIED");

    if (isUnverified) {
      const phone =
        typeof detail === "object" && detail !== null && !Array.isArray(detail)
          ? detail.phone_number || ""
          : "";
      return {
        message: "",
        redirectToVerifyPhone: phone,
        shouldLogoutSilently: false,
        shouldClearState: false,
      };
    }
    message = "Usuario inactivo. Contacte al administrador";
  } else if (status === 403 && context === "login") {
    message =
      typeof detail === "string"
        ? detail
        : "Cuenta bloqueada temporalmente, intente más tarde";
  } else if (status === 400 && context === "register") {
    message = httpError.error?.message?.includes("email")
      ? "Este email ya está registrado. Intente con otro email"
      : "Datos de registro inválidos";
  } else if (status === 422 && context === "register") {
    message = "Formato de email inválido o contraseña muy débil";
  } else if (status === 429) {
    message = "Demasiados intentos. Intenta de nuevo más tarde";
  } else if (httpError.message?.includes("NetworkError") || status === 0) {
    message = "No se pudo conectar con el servidor. Verifique su conexión";
  } else {
    message = extractHttpErrorMessage(error, message);
  }

  const isAuthFailure = status === 401 || status === 403;
  return {
    message,
    shouldLogoutSilently:
      isAuthFailure && context !== "login" && context !== "register",
    shouldClearState: isAuthFailure && context === "login",
  };
}
