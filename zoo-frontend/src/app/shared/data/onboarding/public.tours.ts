import { DriveStep } from "driver.js";
import { AdminTourKey } from "./tour-keys";

export const PUBLIC_TOURS: Partial<Record<AdminTourKey, DriveStep[]>> = {
  "public-inicio": [
    {
      element: ".tour-public-home-badge-row",
      popover: {
        title: "Inicio del recorrido",
        description:
          "Desde aqui puedes iniciar el tour cuando quieras para conocer cada bloque de la pagina principal.",
      },
    },
    {
      element: ".tour-public-home-hero-title",
      popover: {
        title: "Presentacion principal",
        description:
          "Este mensaje introduce la propuesta del refugio y su enfoque de conservacion.",
      },
    },
    {
      element: ".tour-public-home-gallery",
      popover: {
        title: "Galeria visual",
        description:
          "Muestra imagenes destacadas para explorar el entorno y especies del zoologico.",
      },
    },
    {
      element: ".tour-public-home-about-title",
      popover: {
        title: "Sobre nosotros",
        description:
          "Seccion para conocer la identidad del refugio y su historia de conservacion.",
      },
    },
    {
      element: ".tour-public-home-programs",
      popover: {
        title: "Programas",
        description:
          "Aqui se detallan los bloques de actividades, educacion y conservacion disponibles.",
      },
    },
    {
      element: ".tour-public-home-cta",
      popover: {
        title: "Llamado a la accion",
        description:
          "Acceso rapido para planificar una visita y apoyar los programas del refugio.",
      },
    },
    {
      element: ".tour-public-home-news",
      popover: {
        title: "Noticias",
        description:
          "Panel de actualizaciones sobre rescates, eventos y novedades institucionales.",
      },
    },
    {
      element: ".tour-public-home-weather",
      popover: {
        title: "Clima",
        description:
          "Resumen meteorologico para planificar una visita con mejores condiciones.",
      },
    },
    {
      element: ".tour-public-home-contact",
      popover: {
        title: "Contacto",
        description:
          "Bloque para enviar consultas directas al equipo del zoologico.",
      },
    },
    {
      element: ".tour-public-home-contact-name",
      popover: {
        title: "Campo Nombre Completo",
        description:
          "Escribe el nombre de quien realiza la consulta. <br><strong>Ejemplo:</strong> Maria Perez.",
      },
    },
    {
      element: ".tour-public-home-contact-email",
      popover: {
        title: "Campo Correo Electronico",
        description:
          "Ingresa un correo valido para recibir respuesta. <br><strong>Ejemplo:</strong> maria.perez@gmail.com.",
      },
    },
    {
      element: ".tour-public-home-contact-subject",
      popover: {
        title: "Campo Asunto",
        description:
          "Resume el motivo del mensaje. <br><strong>Ejemplo:</strong> Consulta sobre horarios de visita.",
      },
    },
    {
      element: ".tour-public-home-contact-message",
      popover: {
        title: "Campo Mensaje",
        description:
          "Describe tu solicitud con detalle. <br><strong>Ejemplo:</strong> Deseo agendar una visita guiada para 20 estudiantes.",
      },
    },
    {
      element: ".tour-public-home-social",
      popover: {
        title: "Redes sociales",
        description:
          "Accesos a nuestros canales oficiales para seguir noticias y contenido educativo.",
      },
    },
  ],
  "public-animales": [
    {
      element: ".tour-public-animales-header",
      popover: {
        title: "Conoce a nuestros Amigos",
        description:
          "Encabezado principal con acceso al tour y resumen de la experiencia.",
      },
    },
    {
      element: ".tour-public-animales-grid",
      popover: {
        title: "Catalogo de animales",
        description:
          "Aqui se muestran las fichas con informacion de cada especie y ejemplar disponible.",
      },
    },
    {
      element: ".tour-public-animales-infinite",
      popover: {
        title: "Carga progresiva",
        description:
          "Al desplazarte, se cargan mas animales automaticamente para explorar sin interrupciones.",
      },
    },
    {
      element: ".tour-public-animales-end-message",
      popover: {
        title: "Fin del listado",
        description:
          "Mensaje que confirma que ya conociste todos los animales disponibles por ahora.",
      },
    },
  ],
  "public-quizzes": [
    {
      element: ".tour-public-quizzes-header",
      popover: {
        title: "Centro de Trivias",
        description:
          "Desde este encabezado puedes iniciar el tour y entender como armar tu desafio.",
      },
    },
    {
      element: ".tour-public-quizzes-difficulty",
      popover: {
        title: "Dificultad",
        description:
          "Selecciona el nivel del reto. <br><strong>Ejemplo:</strong> Facil para principiantes.",
      },
    },
    {
      element: ".tour-public-quizzes-questions",
      popover: {
        title: "Preguntas",
        description:
          "Define la cantidad de preguntas del juego. <br><strong>Ejemplo:</strong> 5 preguntas para una ronda rapida.",
      },
    },
    {
      element: ".tour-public-quizzes-generate",
      popover: {
        title: "Generar desafio",
        description:
          "Crea una trivia personalizada segun la configuracion seleccionada.",
      },
    },
  ],
  "public-encuestas": [
    {
      element: ".tour-public-encuestas-header",
      popover: {
        title: "Centro de Encuestas",
        description:
          "Aqui puedes iniciar el tour y descubrir las encuestas activas del refugio.",
      },
    },
    {
      element: ".tour-public-encuestas-grid",
      popover: {
        title: "Listado de encuestas",
        description:
          "Seccion donde se muestran todas las encuestas disponibles para responder.",
      },
    },
    {
      element: ".tour-public-encuestas-card",
      popover: {
        title: "Tarjeta de encuesta",
        description:
          "Cada tarjeta incluye titulo, descripcion, estado y vigencia de la encuesta.",
      },
    },
    {
      element: ".tour-public-encuestas-action",
      popover: {
        title: "Boton de accion",
        description:
          "Permite iniciar o revisar una encuesta segun su disponibilidad actual.",
      },
    },
  ],
  "public-acerca-de": [
    {
      element: ".tour-public-about-legacy-row",
      popover: {
        title: "El Legado de Elias Thorne",
        description:
          "Desde este encabezado puedes iniciar el tour y conocer la historia fundacional.",
      },
    },
    {
      element: ".tour-public-about-refugio",
      popover: {
        title: "Mas que un zoologico, un Refugio",
        description:
          "Bloque principal que resume el proposito etico y de conservacion del proyecto.",
      },
    },
    {
      element: ".tour-public-about-origen",
      popover: {
        title: "Nuestro Origen",
        description:
          "Relata el inicio de la iniciativa y su evolucion como santuario.",
      },
    },
    {
      element: ".tour-public-about-mision",
      popover: {
        title: "Nuestra Mision",
        description:
          "Describe como se combina innovacion y bienestar animal en el trabajo diario.",
      },
    },
    {
      element: ".tour-public-about-vision",
      popover: {
        title: "Nuestra Vision",
        description:
          "Explica el objetivo de conectar sociedad y naturaleza a largo plazo.",
      },
    },
    {
      element: ".tour-public-about-features",
      popover: {
        title: "Features Strip",
        description:
          "Indicadores clave de la filosofia del refugio: bienestar, transparencia, educacion e innovacion.",
      },
    },
    {
      element: ".tour-public-about-story",
      popover: {
        title: "El Hombre que Escuchaba la Selva",
        description:
          "Introduccion narrativa del legado de Elias y el contexto historico.",
      },
    },
    {
      element: ".tour-public-about-timeline",
      popover: {
        title: "Linea de tiempo",
        description:
          "Recorrido cronologico de hitos desde los origenes hasta la era ZooConnect.",
      },
    },
  ],
  "profile": [
    {
      element: ".tour-profile-avatar-card",
      popover: {
        title: "Avatar y Nombre",
        description:
          "Aquí puedes ver tu foto de perfil actual y tu nombre de usuario identificador. <br><strong>Ejemplo:</strong> Maria Perez.",
      },
    },
    {
      element: ".tour-profile-edit-btn",
      popover: {
        title: "Botón Editar",
        description:
          "Accede directamente a los ajustes para modificar tu información o apariencia. <br><strong>Ejemplo:</strong> Pulsa para cambiar tu foto.",
      },
    },
    {
      element: ".tour-profile-share-btn",
      popover: {
        title: "Botón Compartir",
        description:
          "Permite generar un enlace para que otros vean tu progreso y perfil. <br><strong>Ejemplo:</strong> Copia el enlace para enviarlo por redes sociales.",
      },
    },
    {
      element: ".tour-profile-participations",
      popover: {
        title: "Mis Participaciones",
        description:
          "Revisa el historial de todas las encuestas y trivias en las que has colaborado. <br><strong>Ejemplo:</strong> Mira cuántos puntos has ganado en trivias.",
      },
    },
    {
      element: ".tour-profile-logout",
      popover: {
        title: "Cerrar Sesión",
        description:
          "Finaliza tu sesión de forma segura en este dispositivo. <br><strong>Ejemplo:</strong> Pulsa antes de salir de un ordenador público.",
      },
    },
  ],
  "settings-perfil": [
    {
      element: ".tour-settings-perfil-header",
      popover: {
        title: "Perfil y Apariencia",
        description:
          "Sección principal para personalizar tu identidad visual y la estética de la aplicación.",
      },
    },
    {
      element: ".tour-settings-photo-section",
      popover: {
        title: "Foto de Perfil",
        description:
          "Configura la imagen que te representará en toda la plataforma. <br><strong>Ejemplo:</strong> Cambia tu avatar por uno que refleje tu personalidad.",
      },
    },
    {
      element: ".tour-settings-avatar-current",
      popover: {
        title: "Avatar Actual",
        description:
          "Visualiza la imagen que tienes seleccionada actualmente como perfil. <br><strong>Ejemplo:</strong> Tu icono actual de usuario.",
      },
    },
    {
      element: ".tour-settings-avatar-gallery",
      popover: {
        title: "Avatares Disponibles",
        description:
          "Explora y selecciona un nuevo diseño entre nuestra colección de iconos exclusivos. <br><strong>Ejemplo:</strong> Elige un animal diferente para tu perfil.",
      },
    },
    {
      element: ".tour-settings-appearance-section",
      popover: {
        title: "Apariencia",
        description:
          "Personaliza los ajustes visuales para mejorar tu comodidad al navegar.",
      },
    },
    {
      element: ".tour-settings-dark-mode",
      popover: {
        title: "Modo Oscuro",
        description:
          "Activa o desactiva el tema oscuro para reducir la fatiga visual en entornos de poca luz. <br><strong>Ejemplo:</strong> Actívalo por la noche para una mejor experiencia.",
      },
    },
  ],
  "settings-seguridad": [
    {
      element: ".tour-settings-seguridad-header",
      popover: {
        title: "Seguridad de la Cuenta",
        description:
          "Administra las capas de protección y acceso de tu cuenta.",
      },
    },
    {
      element: ".tour-settings-auth-section",
      popover: {
        title: "Autenticación",
        description:
          "Configura los métodos de verificación para iniciar sesión de forma segura. <br><strong>Ejemplo:</strong> Gestión de contraseñas y doble factor.",
      },
    },
    {
      element: ".tour-settings-2fa",
      popover: {
        title: "Autenticación de Dos Factores (2FA)",
        description:
          "Protege tu cuenta exigiendo un código adicional al entrar. <br><strong>Ejemplo:</strong> Escanea el código QR con Google Authenticator.",
      },
    },
  ],
  "settings-notificaciones": [
    {
      element: ".tour-settings-notifications-header",
      popover: {
        title: "Preferencias de Notificación",
        description:
          "Elige cómo y de qué temas deseas recibir alertas del zoológico.",
      },
    },
    {
      element: ".tour-settings-channels-section",
      popover: {
        title: "Canales de Notificación",
        description:
          "Configura las plataformas a través de las cuales te enviaremos mensajes. <br><strong>Ejemplo:</strong> Correo, Push o Mensajería instantánea.",
      },
    },
    {
      element: ".tour-settings-push",
      popover: {
        title: "Notificaciones Push",
        description:
          "Recibe alertas directas en tu navegador o dispositivo móvil al instante. <br><strong>Ejemplo:</strong> Un aviso flotante sobre un nuevo evento.",
      },
    },
    {
      element: ".tour-settings-email",
      popover: {
        title: "Notificaciones por Correo",
        description:
          "Recibe resúmenes y noticias importantes en tu bandeja de entrada. <br><strong>Ejemplo:</strong> Reporte semanal de tus participaciones.",
      },
    },
    {
      element: ".tour-settings-telegram",
      popover: {
        title: "Notificaciones por Telegram",
        description:
          "Conecta tu cuenta para recibir alertas rápidas vía bot de Telegram. <br><strong>Ejemplo:</strong> Un mensaje directo con noticias del Zoo.",
      },
    },
    {
      element: ".tour-settings-whatsapp",
      popover: {
        title: "Notificaciones por WhatsApp",
        description:
          "Alertas críticas y recordatorios directamente a tu WhatsApp personal. <br><strong>Ejemplo:</strong> Recordatorio de una encuesta pendiente.",
      },
    },
    {
      element: ".tour-settings-types-section",
      popover: {
        title: "Tipos de Notificación",
        description:
          "Filtra los contenidos de interés para no perderte lo que más te importa. <br><strong>Ejemplo:</strong> Eventos, noticias o animales.",
      },
    },
    {
      element: ".tour-settings-new-events",
      popover: {
        title: "Nuevos Eventos",
        description:
          "Infórmate sobre las próximas actividades y calendarios del refugio. <br><strong>Ejemplo:</strong> Apertura de nueva zona de hábitat.",
      },
    },
    {
      element: ".tour-settings-animal-updates",
      popover: {
        title: "Actualizaciones de Animales",
        description:
          "Sigue el estado y novedades de tus animales favoritos. <br><strong>Ejemplo:</strong> Nacimiento de un nuevo ejemplar.",
      },
    },
    {
      element: ".tour-settings-quiz-surveys",
      popover: {
        title: "Quizzes y Encuestas",
        description:
          "Entérate cuando haya nuevos desafíos o consultas para participar. <br><strong>Ejemplo:</strong> Trivia mensual sobre fauna silvestre.",
      },
    },
    {
      element: ".tour-settings-zoo-news",
      popover: {
        title: "Noticias del Zoo",
        description:
          "Mantente al día con el blog y las noticias institucionales. <br><strong>Ejemplo:</strong> Avances en proyectos de conservación.",
      },
    },
  ],
};
