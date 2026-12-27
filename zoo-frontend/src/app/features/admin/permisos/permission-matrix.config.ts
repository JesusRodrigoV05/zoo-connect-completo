import { PermissionCatalogItem } from "../services/permissions";
import { RoleDetail } from "../services/admin-roles";

export interface AccessSubColumn {
  key: string;
  label: string;
  permissionCodes: string[];
}

export interface AccessGroup {
  key: string;
  label: string;
  headerPermissionCodes: string[];
  children: AccessSubColumn[];
}

export interface StandaloneAccessColumn {
  key: string;
  label: string;
  permissionCodes: string[];
}

export const ACCESS_GROUPS: AccessGroup[] = [
  {
    key: "animals",
    label: "Gestión de Animales",
    headerPermissionCodes: [
      "access_animals_management",
      "manage_animals",
      "manage_animal_catalog",
    ],
    children: [
      { key: "species-list", label: "Lista de Especies", permissionCodes: ["animals_list_species"] },
      { key: "species-create", label: "Añadir Especie", permissionCodes: ["animals_create_species"] },
      { key: "habitats-list", label: "Lista de Hábitats", permissionCodes: ["animals_list_habitats"] },
      { key: "habitats-create", label: "Añadir Hábitat", permissionCodes: ["animals_create_habitats"] },
      { key: "animals-list", label: "Lista de Animales", permissionCodes: ["animals_list_animals"] },
      { key: "animals-create", label: "Añadir Animal", permissionCodes: ["animals_create_animals"] },
    ],
  },
  {
    key: "tasks",
    label: "Gestión de Tareas",
    headerPermissionCodes: ["access_tasks_management", "manage_tasks"],
    children: [
      { key: "operations", label: "Tablero de Operaciones", permissionCodes: ["tasks_operations_board"] },
      { key: "planner", label: "Planificador de Rutinas", permissionCodes: ["tasks_routines_planner"] },
      { key: "types", label: "Configuración Tipos", permissionCodes: ["tasks_types_config"] },
    ],
  },
  {
    key: "inventory",
    label: "Gestión Inventario",
    headerPermissionCodes: [
      "access_inventory_management",
      "view_inventory",
      "manage_inventory",
    ],
    children: [
      { key: "product-create", label: "Crear producto", permissionCodes: ["inventory_create_product"] },
      { key: "products-list", label: "Lista de Productos", permissionCodes: ["inventory_list_products"] },
      { key: "supplier-create", label: "Crear proveedor", permissionCodes: ["inventory_create_supplier"] },
      { key: "suppliers-list", label: "Lista de Proveedores", permissionCodes: ["inventory_list_suppliers"] },
      { key: "types-list", label: "Lista de tipos", permissionCodes: ["inventory_list_types"] },
      { key: "units-list", label: "Lista de unidades", permissionCodes: ["inventory_list_units"] },
      { key: "movements", label: "Historial de movimientos", permissionCodes: ["inventory_movements_history"] },
    ],
  },
  {
    key: "users",
    label: "Gestión de Usuarios",
    headerPermissionCodes: ["access_users_management", "manage_users"],
    children: [
      { key: "user-create", label: "Crear Usuario", permissionCodes: ["users_create"] },
      { key: "users-list", label: "Lista de Usuarios", permissionCodes: ["users_list"] },
    ],
  },
  {
    key: "surveys",
    label: "Gestión de Encuestas",
    headerPermissionCodes: ["access_surveys_management", "manage_surveys"],
    children: [
      { key: "surveys-list", label: "Lista", permissionCodes: ["surveys_list"] },
      { key: "surveys-create", label: "Crear Encuesta", permissionCodes: ["surveys_create"] },
    ],
  },
  {
    key: "audit",
    label: "Auxiliar Auditoría",
    headerPermissionCodes: ["access_audit_assistant", "view_audit_logs"],
    children: [
      { key: "app-logs", label: "Log de Aplicación", permissionCodes: ["audit_application_logs"] },
      { key: "security-logs", label: "Log de Seguridad OSI", permissionCodes: ["audit_security_logs"] },
    ],
  },
];

export const STANDALONE_COLUMNS: StandaloneAccessColumn[] = [
  { key: "dashboard", label: "Dashboard", permissionCodes: ["view_admin_dashboard"] },
  { key: "roles", label: "Roles", permissionCodes: ["manage_permissions"] },
  {
    key: "caregiver-tasks",
    label: "Mis tareas (Cuidador)",
    permissionCodes: ["caregiver_my_tasks", "manage_tasks"],
  },
  {
    key: "medical-tasks",
    label: "Mis Tareas (Médico)",
    permissionCodes: ["medical_my_tasks", "manage_veterinary_module"],
  },
  {
    key: "medical-diets",
    label: "Gestión de Dietas",
    permissionCodes: ["medical_diets", "manage_veterinary_module"],
  },
  {
    key: "medical-records",
    label: "Historiales Clínicos",
    permissionCodes: ["medical_clinical_records", "manage_veterinary_module"],
  },
  { key: "risk-matrix", label: "Matriz de Riesgos", permissionCodes: ["risk_matrix_access"] },
];

export function roleHasPermission(
  role: RoleDetail,
  permissionCode: string,
): boolean {
  return role.permissions.some(
    (permission) => permission.code === permissionCode && permission.allowed,
  );
}

export function applyRolePermissionCodes(
  role: RoleDetail,
  catalog: PermissionCatalogItem[],
  permissionCodes: string[],
  allowed: boolean,
): RoleDetail {
  let nextPermissions = [...role.permissions];

  for (const permissionCode of permissionCodes) {
    const existingPermission = nextPermissions.find(
      (permission) => permission.code === permissionCode,
    );

    if (existingPermission) {
      nextPermissions = nextPermissions.map((permission) =>
        permission.code === permissionCode
          ? { ...permission, allowed }
          : permission,
      );
      continue;
    }

    const permissionDefinition = catalog.find(
      (permission) => permission.code === permissionCode,
    );

    if (permissionDefinition) {
      nextPermissions.push({
        ...permissionDefinition,
        allowed,
      });
    }
  }

  return { ...role, permissions: nextPermissions };
}
