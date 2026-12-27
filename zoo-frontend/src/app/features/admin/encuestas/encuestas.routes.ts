import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-encuestas'),
    children: [
      { path: '', redirectTo: 'lista', pathMatch: 'full' },
      {
        path: 'crear',
        title: 'Crear Encuesta',
        data: { requiredPermissions: ['surveys_create'] },
        loadComponent: () => import('./components/crear-encuesta/crear-encuesta'),
      },
      {
        path: 'editar/:id',
        title: 'Editar Encuesta',
        loadComponent: () => import('./components/crear-encuesta/crear-encuesta'),
      },
      {
        path: 'lista',
        title: 'Lista de Encuestas',
        data: { requiredPermissions: ['surveys_list'] },
        loadComponent: () => import('./components/lista-encuestas/lista-encuestas'),
      },
      {
        path: 'stats/:id',
        title: 'Estadísticas de Encuesta',
        loadComponent: () => import('./components/encuesta-stats/encuesta-stats'),
      },
    ],
  },
] as Routes;
