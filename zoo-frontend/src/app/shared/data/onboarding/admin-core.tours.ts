import { DriveStep } from "driver.js";
import { AdminTourKey } from "./tour-keys";

function buildUsuarioFormSteps(isEdit: boolean): DriveStep[] {
  return [
    {
      element: ".tour-user-form-header",
      popover: {
        title: isEdit ? "Crear Actualizar Usuario" : "Crear Nuevo Usuario",
        description:
          "Encabezado del formulario para registrar o modificar una cuenta de usuario.",
      },
    },
    {
      element: "#email",
      popover: {
        title: "Email",
        description:
          "Dirección de correo que identifica al usuario y se usa para acceso o notificaciones. <br><strong>Ejemplo:</strong> usuario@zoo.com.",
      },
    },
    {
      element: "#username",
      popover: {
        title: "Nombre de usuario",
        description:
          "Nombre corto con el que el usuario iniciará sesión o será reconocido en el sistema. <br><strong>Ejemplo:</strong> jlopez.",
      },
    },
    {
      element: "#rol",
      popover: {
        title: "Rol",
        description:
          "Define los permisos y el alcance de acciones del usuario dentro de la plataforma. <br><strong>Ejemplo:</strong> Veterinario.",
      },
    },
    {
      element: ".tour-user-cancel-btn",
      popover: {
        title: "Botón de cancelar",
        description:
          "Descarta los cambios y vuelve a la lista de usuarios. <br><strong>Ejemplo:</strong> salir sin guardar un registro incompleto.",
      },
    },
    {
      element: ".tour-user-submit-btn",
      popover: {
        title: isEdit ? "Crear Actualizar Usuario" : "Crear Usuario",
        description:
          "Guarda los datos ingresados en el sistema. <br><strong>Ejemplo:</strong> registrar una nueva cuenta o actualizar una existente.",
      },
    },
  ];
}

export const ADMIN_CORE_TOURS: Partial<Record<AdminTourKey, DriveStep[]>> = {
  "admin-dashboard": [
    {
      element: ".tour-menu-toggle",
      popover: {
        title: "Abrir menú lateral",
        description:
          "Usa este botón para desplegar la navegación y entrar a los módulos administrativos del sistema.",
        side: "bottom",
        align: "start",
      },
    },
    {
      element: ".tour-dashboard-new-user",
      popover: {
        title: "Nuevo Usuario",
        description: "Crea rápidamente una nueva cuenta del personal.",
      },
    },
    {
      element: ".tour-dashboard-register-animal",
      popover: {
        title: "Registrar animal",
        description:
          "Abre el formulario completo para registrar un nuevo animal.",
      },
    },
    {
      element: ".tour-dashboard-new-task",
      popover: {
        title: "Nueva tarea",
        description:
          "Crea una tarea operativa para el equipo del zoológico.",
      },
    },
    {
      element: ".tour-dashboard-inventory",
      popover: {
        title: "Gestionar inventario",
        description:
          "Accede al módulo de inventario, entradas, salidas y stock.",
      },
    },
    {
      element: ".tour-dashboard-daily-report",
      popover: {
        title: "Descargar reporte diario",
        description:
          "Genera y descarga el reporte diario consolidado en un clic.",
      },
    },
    {
      element: ".tour-kpi-total-animales",
      popover: {
        title: "Total Animales",
        description: "Métrica global de animales registrados.",
      },
    },
    {
      element: ".tour-kpi-total-usuarios",
      popover: {
        title: "Total Usuarios",
        description: "Cantidad de usuarios activos del portal admin.",
      },
    },
    {
      element: ".tour-kpi-alertas-stock",
      popover: {
        title: "Alertas Stock",
        description:
          "Productos con niveles críticos o por debajo del umbral mínimo.",
      },
    },
    {
      element: ".tour-kpi-tareas-pendientes",
      popover: {
        title: "Tareas Pendientes",
        description:
          "Tareas operativas aún pendientes para el día actual.",
      },
    },
    {
      element: ".tour-chart-fauna",
      popover: {
        title: "Distribución de Fauna",
        description:
          "Visualiza la distribución por clase, familia u orden.",
      },
    },
    {
      element: ".tour-chart-rendimiento",
      popover: {
        title: "Rendimiento Operativo",
        description:
          "Monitorea el estado de tareas de hoy para control operativo.",
      },
    },
  ],
  "admin-roles-lista": [
    {
      element: ".tour-roles-header",
      popover: {
        title: "Gestión de roles",
        description:
          "Desde esta vista administras los perfiles de acceso del sistema y revisas su uso actual.",
      },
    },
    {
      element: ".tour-roles-refresh-btn",
      popover: {
        title: "Actualizar listado",
        description:
          "Recarga los roles para ver cambios recientes sin salir de la pantalla.",
      },
    },
    {
      element: ".tour-roles-new-btn",
      popover: {
        title: "Nuevo rol",
        description:
          "Abre el flujo para crear un rol con permisos adecuados para un grupo de usuarios.",
      },
    },
    {
      element: ".tour-roles-search",
      popover: {
        title: "Buscar roles",
        description:
          "Filtra el listado por nombre para ubicar rápidamente un rol específico.",
      },
    },
    {
      element: ".tour-roles-table",
      popover: {
        title: "Tabla de roles",
        description:
          "Concentra los roles disponibles, su asignación de usuarios y su configuración de permisos.",
      },
    },
    {
      element: ".tour-roles-col-users",
      popover: {
        title: "Usuarios asignados",
        description:
          "Indica cuántas cuentas usan cada rol. Un rol con usuarios asignados requiere revisión antes de eliminarse.",
      },
    },
    {
      element: ".tour-roles-col-custom",
      popover: {
        title: "Permisos personalizados",
        description:
          "Muestra si el rol tiene ajustes específicos más allá de su configuración base.",
      },
    },
    {
      element: ".tour-roles-actions",
      popover: {
        title: "Acciones del rol",
        description:
          "Permite editar o eliminar roles según las reglas de seguridad y uso del sistema.",
      },
    },
    {
      element: ".tour-roles-paginator",
      popover: {
        title: "Paginación",
        description:
          "Navega entre páginas cuando el catálogo de roles supera el tamaño visible.",
      },
    },
  ],
  "admin-matriz-riesgos": [
    {
      element: ".tour-risk-header",
      popover: {
        title: "Matriz de riesgos",
        description:
          "Vista para registrar activos, amenazas, controles y riesgo residual con cálculo automático.",
      },
    },
    {
      element: ".tour-risk-refresh-btn",
      popover: {
        title: "Actualizar matriz",
        description:
          "Recarga los registros guardados para revisar la versión más reciente.",
      },
    },
    {
      element: ".tour-risk-add-btn",
      popover: {
        title: "Agregar fila",
        description:
          "Añade un nuevo riesgo para documentar un activo, amenaza y control asociado.",
      },
    },
    {
      element: ".tour-risk-save-btn",
      popover: {
        title: "Guardar matriz",
        description:
          "Persiste los cambios realizados en la matriz después de completar los datos obligatorios.",
      },
    },
    {
      element: ".tour-risk-help",
      popover: {
        title: "Ayuda de cálculo",
        description:
          "Resume cómo se interpreta la multiplicación de probabilidad e impacto.",
      },
    },
    {
      element: ".tour-risk-heatmap",
      popover: {
        title: "Mapa de calor",
        description:
          "Visualiza el nivel de riesgo resultante para cada combinación de probabilidad e impacto.",
      },
    },
    {
      element: ".tour-risk-table",
      popover: {
        title: "Tabla editable",
        description:
          "Aquí se documentan activos, amenazas, consecuencias, controles y puntuaciones residuales.",
      },
    },
    {
      element: ".tour-risk-export-select",
      popover: {
        title: "Formato de exportación",
        description:
          "Selecciona el tipo de archivo que necesitas generar para compartir o archivar la matriz.",
      },
    },
    {
      element: ".tour-risk-export-btn",
      popover: {
        title: "Exportar",
        description:
          "Genera la matriz en el formato seleccionado para reportes o evidencia documental.",
      },
    },
  ],
  "admin-usuarios-lista": [
    {
      element: ".tour-users-header",
      popover: {
        title: "Gestión de Usuarios",
        description:
          "Sección principal para administrar la cuenta y el estado de los usuarios del sistema.",
      },
    },
    {
      element: ".tour-users-dataview",
      popover: {
        title: "Lista de los Usuarios",
        description:
          "Muestra el listado paginado de usuarios registrados con sus acciones disponibles.",
      },
    },
    {
      element: ".tour-users-total",
      popover: {
        title: "Total de usuarios",
        description:
          "Indica cuántos usuarios están cargados en la consulta actual.",
      },
    },
    {
      element: ".tour-users-dataview .p-paginator",
      popover: {
        title: "Paginación",
        description:
          "Permite navegar entre páginas y ajustar la cantidad de usuarios visibles.",
      },
    },
    {
      element: ".tour-users-refresh-btn",
      popover: {
        title: "Refrescar / Actualizar",
        description:
          "Vuelve a consultar la lista para traer los datos más recientes. <br><strong>Ejemplo:</strong> ver usuarios creados hace unos segundos.",
      },
    },
    {
      element: ".tour-users-create-btn",
      popover: {
        title: "Crear Usuario",
        description:
          "Abre el formulario para registrar una nueva cuenta. <br><strong>Ejemplo:</strong> crear un usuario para un nuevo colaborador.",
      },
    },
    {
      element: ".tour-users-edit-btn",
      popover: {
        title: "Botón de editar usuario",
        description:
          "Permite modificar los datos principales del usuario seleccionado. <br><strong>Ejemplo:</strong> cambiar su nombre de usuario.",
      },
    },
    {
      element: ".tour-users-disable-btn",
      popover: {
        title: "Botón de desactivar usuario",
        description:
          "Cambia el estado del usuario para impedir su acceso temporalmente. <br><strong>Ejemplo:</strong> desactivar una cuenta inactiva.",
      },
    },
  ],
  "admin-usuarios-crear": buildUsuarioFormSteps(false),
  "admin-usuarios-editar": buildUsuarioFormSteps(true),
  "admin-permisos-osi": [
    {
      element: ".tour-permissions-title",
      popover: {
        title: "Gestión de permisos por rol",
        description:
          "Vista para revisar y ajustar los permisos asignados a cada rol.",
      },
    },
    {
      element: ".tour-permissions-search",
      popover: {
        title: "Buscar por rol",
        description:
          "Filtra la matriz por nombre de rol. <br><strong>Ejemplo:</strong> escribir OIS 1 para ubicar el rol.",
      },
    },
    {
      element: ".tour-permissions-refresh-btn",
      popover: {
        title: "Botón de recargar",
        description:
          "Vuelve a cargar la matriz completa para ver cambios recientes. <br><strong>Ejemplo:</strong> refrescar después de modificar un permiso.",
      },
    },
    {
      element: ".tour-permissions-table",
      popover: {
        title: "Tabla",
        description:
          "Muestra los roles y sus permisos asociados en columnas comparables.",
      },
    },
    {
      element: ".tour-permissions-col-role",
      popover: {
        title: "Rol",
        description:
          "Identifica el rol al que se le asignan o revisan permisos. <br><strong>Ejemplo:</strong> OIS 1.",
      },
    },
    {
      element: ".tour-permissions-col-permission",
      popover: {
        title: "Columnas de permisos",
        description:
          "Cada columna representa un permiso del catálogo y permite activarlo o desactivarlo. <br><strong>Ejemplo:</strong> acceso a inventario, auditoría o usuarios.",
      },
    },
    {
      element: ".tour-permissions-col-actions",
      popover: {
        title: "Acciones",
        description:
          "Botón para guardar los cambios realizados en la fila. <br><strong>Ejemplo:</strong> confirmar permisos después de marcar casillas.",
      },
    },
  ],
  "admin-encuestas-lista": [
    {
      element: ".tour-encuestas-header",
      popover: {
        title: "Gestión de Encuestas",
        description:
          "Sección principal para administrar todas las encuestas creadas. <br><strong>Ejemplo:</strong> revisar encuestas activas del mes.",
      },
    },
    {
      element: ".tour-encuestas-main-create-btn",
      popover: {
        title: "Botón Crear Encuesta",
        description:
          "Abre el formulario para registrar una nueva encuesta. <br><strong>Ejemplo:</strong> crear encuesta de satisfacción para visitantes.",
      },
    },
    {
      element: ".tour-encuestas-total",
      popover: {
        title: "Total de encuestas",
        description:
          "Muestra cuántas encuestas hay en el listado actual. <br><strong>Ejemplo:</strong> Total: 12 encuestas.",
      },
    },
    {
      element: ".tour-encuestas-dataview",
      popover: {
        title: "Lista de encuestas",
        description:
          "Aquí se visualizan las encuestas con sus acciones disponibles. <br><strong>Ejemplo:</strong> ver, editar o desactivar una encuesta.",
      },
    },
    {
      element: ".tour-encuestas-dataview",
      popover: {
        title: "Estado del listado",
        description:
          "El contenedor muestra las encuestas disponibles o el estado vacío con la opción de crear la primera.",
      },
    },
    {
      element: ".tour-encuestas-main-create-btn",
      popover: {
        title: "Crear o editar contenido",
        description:
          "Desde esta acción ingresas al formulario para crear una encuesta; las acciones por registro aparecen dentro del listado cuando existen datos.",
      },
    },
  ],
  "admin-encuestas-crear": [
    {
      element: ".tour-encuesta-create-header",
      popover: {
        title: "Crear Nueva Encuesta",
        description:
          "Encabezado del formulario de creación de encuesta. <br><strong>Ejemplo:</strong> alta de encuesta para control de calidad.",
      },
    },
    {
      element: ".tour-encuesta-campo-titulo",
      popover: {
        title: "Título (campo)",
        description:
          "Define el nombre principal de la encuesta para identificarla rápidamente. <br><strong>Ejemplo:</strong> Encuesta de bienestar animal.",
      },
    },
    {
      element: ".tour-encuesta-campo-descripcion",
      popover: {
        title: "Descripción (campo)",
        description:
          "Explica el objetivo o alcance de la encuesta. <br><strong>Ejemplo:</strong> Evaluar percepción de limpieza y orden en recintos.",
      },
    },
    {
      element: ".tour-encuesta-campo-fecha-inicio",
      popover: {
        title: "Fecha inicio (campo)",
        description:
          "Indica desde cuándo estará disponible la encuesta. <br><strong>Ejemplo:</strong> 01-05-2026.",
      },
    },
    {
      element: ".tour-encuesta-campo-fecha-fin",
      popover: {
        title: "Fecha fin (campo)",
        description:
          "Define la fecha límite para responder la encuesta. <br><strong>Ejemplo:</strong> 31-05-2026.",
      },
    },
    {
      element: ".tour-encuesta-seccion-preguntas",
      popover: {
        title: "Preguntas",
        description:
          "Bloque donde se administran las preguntas de la encuesta. <br><strong>Ejemplo:</strong> agregar 5 preguntas de opción única.",
      },
    },
    {
      element: ".tour-encuesta-add-question-btn",
      popover: {
        title: "Botón para agregar pregunta",
        description:
          "Añade una nueva pregunta al cuestionario. <br><strong>Ejemplo:</strong> ¿Cómo califica el servicio de guía?.",
      },
    },
    {
      element: ".tour-encuesta-cancel-btn",
      popover: {
        title: "Botón cancelar",
        description:
          "Cancela la operación y regresa al listado sin guardar cambios. <br><strong>Ejemplo:</strong> salir del formulario por datos incompletos.",
      },
    },
    {
      element: ".tour-encuesta-submit-btn",
      popover: {
        title: "Botón crear encuesta",
        description:
          "Guarda la encuesta con sus preguntas y fechas configuradas. <br><strong>Ejemplo:</strong> publicar nueva encuesta institucional.",
      },
    },
  ],
  "admin-auditoria-lista": [
    {
      element: ".audit-page-header",
      popover: {
        title: "Auditoría del sistema",
        description:
          "Encabezado del historial con acceso al tour, actualización y conteo de registros encontrados.",
      },
    },
    {
      element: ".tour-audit-filters",
      popover: {
        title: "Filtros de auditoría",
        description:
          "Permiten buscar por texto, rango de fechas y usuario sin depender de que existan filas cargadas.",
      },
    },
    {
      element: ".tour-audit-dataview",
      popover: {
        title: "Listado de eventos",
        description:
          "Contenedor principal del historial. Muestra los eventos cuando existen datos o un mensaje vacío si no hay resultados.",
      },
    },
    {
      element: ".tour-audit-dataview .audit-table-header",
      popover: {
        title: "Columnas de auditoría",
        description:
          "Organiza evento, usuario, detalle, origen y fecha para revisar trazabilidad de forma consistente.",
      },
    },
    {
      element: ".tour-audit-dataview .p-paginator",
      popover: {
        title: "Paginación",
        description:
          "Permite navegar entre páginas del historial de auditoría. <br><strong>Ejemplo:</strong> pasar de página 1 a página 2.",
      },
    },
  ],
};
