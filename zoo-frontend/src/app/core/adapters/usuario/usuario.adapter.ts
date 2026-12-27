import { UpdateProfileRequest } from "@models/usuario";
import { Usuario, RolId } from "../../models/usuario/usuario.model";

export interface UsuarioBackendResponse {
  id: string;
  email: string | null;
  username: string;
  phone_number?: string | null;
  phone_verified?: boolean;
  photo_url: string | null;
  is_active: boolean;
  role_id: number;
  created_at: string;
  permissions?: string[];
}

export interface CreateUsuarioRequest {
  email?: string;
  username: string;
  phone_number?: string;
  password?: string;
  generate_password?: boolean;
  role_id: number;
}

export interface UpdateUsuarioRequest {
  email?: string;
  username?: string;
  password?: string;
  role_id?: number;
  is_active?: boolean;
}

export interface BackendUpdateProfileRequest {
  username?: string;
  email?: string;
  photo_url?: string;
}

export class UsuarioAdapter {
  static fromBackend(backendUser: UsuarioBackendResponse): Usuario {
    return {
      id: backendUser.id,
      email: backendUser.email || "",
      username: backendUser.username,
      phoneNumber: backendUser.phone_number ?? null,
      phoneVerified: backendUser.phone_verified ?? false,
      fotoUrl: backendUser.photo_url || "",
      activo: backendUser.is_active,
      rol: {
        id: backendUser.role_id as RolId,
        nombre: this.getRoleNameById(backendUser.role_id),
      },
      creadoEn: backendUser.created_at,
      permisos: backendUser.permissions ?? [],
    };
  }

  static fromBackendList(backendUsers: UsuarioBackendResponse[]): Usuario[] {
    return backendUsers.map((user) => this.fromBackend(user));
  }

  private static getRoleNameById(roleId: number): string {
    const roleNames: { [key: number]: string } = {
      1: "Administrador",
      2: "Visitante",
      3: "Cuidador",
      4: "Veterinario",
      5: "OSI",
    };
    return roleNames[roleId] || "Desconocido";
  }

  static toCreateRequest(
    frontendUser: Omit<Usuario, "id" | "creadoEn" | "activo"> & {
      generate_password?: boolean;
      phone_number?: string;
    },
  ): CreateUsuarioRequest {
    if (!frontendUser.email || frontendUser.email.trim().length < 3) {
      throw new Error(
        "El email es requerido y debe tener al menos 3 caracteres",
      );
    }

    if (!frontendUser.username || frontendUser.username.trim().length < 2) {
      throw new Error(
        "El nombre de usuario es requerido y debe tener al menos 2 caracteres",
      );
    }

    return {
      email: frontendUser.email.trim(),
      username: frontendUser.username.trim(),
      phone_number: frontendUser.phone_number?.trim(),
      generate_password: true,
      role_id: frontendUser.rol.id,
    };
  }

  static toUpdateProfileRequest(
    data: UpdateProfileRequest,
  ): BackendUpdateProfileRequest {
    const backendRequest: BackendUpdateProfileRequest = {};

    if (data.username !== undefined) {
      backendRequest.username = data.username.trim();
    }
    if (data.email !== undefined) {
      backendRequest.email = data.email.trim();
    }
    if (data.fotoUrl !== undefined) {
      backendRequest.photo_url = data.fotoUrl;
    }

    return backendRequest;
  }

  static toUpdateRequest(
    frontendUser: Partial<Omit<Usuario, "id" | "creadoEn">> & {
      password?: string;
    },
  ): UpdateUsuarioRequest {
    const request: UpdateUsuarioRequest = {};

    if (frontendUser.email !== undefined) {
      if (frontendUser.email.trim().length < 3) {
        throw new Error("El email debe tener al menos 3 caracteres");
      }
      request.email = frontendUser.email.trim();
    }

    if (frontendUser.username !== undefined) {
      if (frontendUser.username.trim().length < 2) {
        throw new Error(
          "El nombre de usuario debe tener al menos 2 caracteres",
        );
      }
      request.username = frontendUser.username.trim();
    }

    if (
      frontendUser.password !== undefined &&
      frontendUser.password.trim().length > 0
    ) {
      if (frontendUser.password.trim().length < 12) {
        throw new Error("La contraseña debe tener al menos 12 caracteres");
      }
      request.password = frontendUser.password.trim();
    }

    if (frontendUser.rol !== undefined) {
      request.role_id = frontendUser.rol.id;
    }

    if (frontendUser.activo !== undefined) {
      request.is_active = frontendUser.activo;
    }

    return request;
  }

  static isValidBackendResponse(obj: unknown): obj is UsuarioBackendResponse {
    if (typeof obj !== "object" || obj === null) return false;
    const candidate = obj as Record<string, unknown>;
    return (
      typeof candidate["id"] === "string" &&
      (candidate["email"] === null || typeof candidate["email"] === "string") &&
      typeof candidate["username"] === "string" &&
      (candidate["photo_url"] === null ||
        typeof candidate["photo_url"] === "string") &&
      typeof candidate["is_active"] === "boolean" &&
      typeof candidate["role_id"] === "number" &&
      typeof candidate["created_at"] === "string"
    );
  }

  static isValidFrontendModel(obj: unknown): obj is Usuario {
    if (typeof obj !== "object" || obj === null) return false;
    const candidate = obj as Record<string, unknown>;
    const rol = candidate["rol"];
    if (typeof rol !== "object" || rol === null) return false;
    const rolRecord = rol as Record<string, unknown>;
    return (
      typeof candidate["id"] === "string" &&
      typeof candidate["email"] === "string" &&
      typeof candidate["username"] === "string" &&
      typeof candidate["fotoUrl"] === "string" &&
      typeof candidate["activo"] === "boolean" &&
      typeof rolRecord["id"] === "number" &&
      typeof rolRecord["nombre"] === "string" &&
      (candidate["permisos"] === undefined ||
        Array.isArray(candidate["permisos"])) &&
      typeof candidate["creadoEn"] === "string"
    );
  }
}
