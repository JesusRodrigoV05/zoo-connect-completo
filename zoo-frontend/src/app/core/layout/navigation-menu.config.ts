import { NavigationItem } from "@app/shared/components/sidebar-menu/sidebar-menu";

function firstAllowedRoute(
  children: NavigationItem[],
  fallback: string,
): string {
  return children[0]?.route ?? fallback;
}

export function buildSidebarMenuItems(
  hasPermission: (permission: string) => boolean,
  isOsi: boolean,
): NavigationItem[] {
  const items: NavigationItem[] = [];

  if (hasPermission("view_admin_dashboard")) {
    items.push({
      text: "Dashboard",
      icon: "pi pi-th-large",
      route: isOsi ? "/osi/dashboard" : "/admin/dashboard",
    });
  }

  if (hasPermission("manage_permissions")) {
    items.push({
      text: "Roles",
      icon: "pi pi-shield",
      route: "/admin/roles",
    });

    if (isOsi) {
      items.push({
        text: "Matriz de Roles",
        icon: "pi pi-table",
        route: "/osi/roles-accesos",
      });
    }
  }

  if (hasPermission("risk_matrix_access")) {
    items.push({
      text: "Matriz de Riesgos",
      icon: "pi pi-exclamation-triangle",
      route: isOsi ? "/osi/matriz-riesgos" : "/admin/matriz-riesgos",
    });
  }

  const animalsChildren: NavigationItem[] = [
    hasPermission("animals_list_species") && {
      text: "Lista de Especies",
      icon: "pi pi-list",
      route: "/admin/animales/especies/lista",
    },
    hasPermission("animals_create_species") && {
      text: "Añadir Especie",
      icon: "pi pi-plus",
      route: "/admin/animales/especies/crear",
    },
    hasPermission("animals_list_habitats") && {
      text: "Lista de Hábitats",
      icon: "pi pi-list",
      route: "/admin/animales/habitat/lista",
    },
    hasPermission("animals_create_habitats") && {
      text: "Añadir Hábitat",
      icon: "pi pi-plus",
      route: "/admin/animales/habitat/crear",
    },
    hasPermission("animals_list_animals") && {
      text: "Lista de Animales",
      icon: "pi pi-list",
      route: "/admin/animales/lista",
    },
    hasPermission("animals_create_animals") && {
      text: "Añadir Animal",
      icon: "pi pi-plus",
      route: "/admin/animales/crear",
    },
  ].filter(Boolean) as NavigationItem[];

  if (animalsChildren.length) {
    items.push({
      text: "Gestión de Animales",
      icon: "pi pi-id-card",
      route: firstAllowedRoute(animalsChildren, "/admin/animales"),
      children: animalsChildren,
    });
  }

  const tasksChildren: NavigationItem[] = [
    hasPermission("tasks_operations_board") && {
      text: "Tablero de Operaciones",
      icon: "pi pi-th-large",
      route: "/admin/tareas/operaciones",
    },
    hasPermission("tasks_routines_planner") && {
      text: "Planificador de Rutinas",
      icon: "pi pi-calendar",
      route: "/admin/tareas/planificador",
    },
    hasPermission("tasks_types_config") && {
      text: "Configuración Tipos",
      icon: "pi pi-cog",
      route: "/admin/tareas/configuracion",
    },
  ].filter(Boolean) as NavigationItem[];

  if (tasksChildren.length) {
    items.push({
      text: "Gestión de Tareas",
      icon: "pi pi-list-check",
      route: firstAllowedRoute(tasksChildren, "/admin/tareas"),
      children: tasksChildren,
    });
  }

  const inventoryChildren: NavigationItem[] = [
    hasPermission("inventory_create_product") && {
      text: "Crear producto",
      icon: "pi pi-plus",
      route: "/admin/inventario/crear",
    },
    hasPermission("inventory_list_products") && {
      text: "Lista de Productos",
      icon: "pi pi-list",
      route: "/admin/inventario/lista",
    },
    hasPermission("inventory_create_supplier") && {
      text: "Crear proveedor",
      icon: "pi pi-plus",
      route: "/admin/inventario/proveedor/crear",
    },
    hasPermission("inventory_list_suppliers") && {
      text: "Lista de Proveedores",
      icon: "pi pi-list",
      route: "/admin/inventario/proveedor/lista",
    },
    hasPermission("inventory_list_types") && {
      text: "Lista de tipos",
      icon: "pi pi-tags",
      route: "/admin/inventario/tipo/lista",
    },
    hasPermission("inventory_list_units") && {
      text: "Lista de unidades",
      icon: "pi pi-table",
      route: "/admin/inventario/unidades/lista",
    },
    hasPermission("inventory_movements_history") && {
      text: "Historial de movimientos",
      icon: "pi pi-history",
      route: "/admin/inventario/transacciones/lista",
    },
  ].filter(Boolean) as NavigationItem[];

  if (inventoryChildren.length) {
    items.push({
      text: "Gestión Inventario",
      icon: "pi pi-box",
      route: firstAllowedRoute(inventoryChildren, "/admin/inventario"),
      children: inventoryChildren,
    });
  }

  const usersChildren: NavigationItem[] = [
    hasPermission("users_create") && {
      text: "Crear Usuario",
      icon: "pi pi-user-plus",
      route: "/admin/usuarios/crear",
    },
    hasPermission("users_list") && {
      text: "Lista de Usuarios",
      icon: "pi pi-users",
      route: "/admin/usuarios/lista",
    },
  ].filter(Boolean) as NavigationItem[];

  if (usersChildren.length) {
    items.push({
      text: "Gestión de Usuarios",
      icon: "pi pi-users",
      route: firstAllowedRoute(usersChildren, "/admin/usuarios"),
      children: usersChildren,
    });
  }

  const surveysChildren: NavigationItem[] = [
    hasPermission("surveys_list") && {
      text: "Lista",
      icon: "pi pi-list",
      route: "/admin/encuestas/lista",
    },
    hasPermission("surveys_create") && {
      text: "Crear Encuesta",
      icon: "pi pi-plus",
      route: "/admin/encuestas/crear",
    },
  ].filter(Boolean) as NavigationItem[];

  if (surveysChildren.length) {
    items.push({
      text: "Gestión de Encuestas",
      icon: "pi pi-chart-line",
      route: firstAllowedRoute(surveysChildren, "/admin/encuestas"),
      children: surveysChildren,
    });
  }

  const auditChildren: NavigationItem[] = [
    hasPermission("audit_application_logs") && {
      text: "Log de Aplicación",
      icon: "pi pi-database",
      route: "/admin/audit/aplicacion",
    },
    hasPermission("audit_security_logs") && {
      text: "Log de Seguridad",
      icon: "pi pi-shield",
      route: "/admin/audit/seguridad",
    },
  ].filter(Boolean) as NavigationItem[];

  if (auditChildren.length) {
    items.push({
      text: "Auditoría",
      icon: "pi pi-history",
      route: firstAllowedRoute(auditChildren, "/admin/audit/seguridad"),
      children: auditChildren,
    });
  }

  const hasCaregiverTasks =
    hasPermission("manage_tasks") && hasPermission("caregiver_my_tasks");
  const hasMedicalTasks =
    hasPermission("manage_veterinary_module") &&
    hasPermission("medical_my_tasks");

  if (hasCaregiverTasks || hasMedicalTasks) {
    const misTareasChildren: NavigationItem[] = [];

    if (hasCaregiverTasks) {
      misTareasChildren.push({
        text: "Cuidador",
        icon: "pi pi-user",
        route: "/cuidador/mis-tareas",
      });
    }

    if (hasMedicalTasks) {
      misTareasChildren.push({
        text: "Veterinario",
        icon: "pi pi-user-md",
        route: "/vet/mis-tareas",
      });
    }

    items.push({
      text: "Mis Tareas",
      icon: "pi pi-check-square",
      route: firstAllowedRoute(misTareasChildren, "/cuidador/mis-tareas"),
      children: misTareasChildren,
    });
  }

  if (
    hasPermission("manage_veterinary_module") &&
    hasPermission("medical_diets")
  ) {
    items.push({
      text: "Gestión de Dietas",
      icon: "pi pi-apple",
      route: "/vet/dietas/lista",
      tooltip: "Planificación nutricional",
    });
  }

  if (
    hasPermission("manage_veterinary_module") &&
    hasPermission("medical_clinical_records")
  ) {
    items.push({
      text: "Historiales Clínicos",
      icon: "pi pi-clipboard",
      route: "/vet/historiales/lista",
      tooltip: "Registro médico y seguimiento",
    });
  }

  return items;
}
