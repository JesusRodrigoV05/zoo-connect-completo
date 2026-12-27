import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-noticias'),
    children: [
      {
        path: '',
        redirectTo: 'lista',
        pathMatch: 'full',
      },
      {
        path: 'lista',
        loadComponent: () => import('./components/lista-noticias/lista-noticias'),
      },
      {
        path: 'crear',
        loadComponent: () => import('./components/crear-noticia/crear-noticia'),
      },
      {
        path: 'editar/:id',
        loadComponent: () => import('./components/crear-noticia/crear-noticia'),
      },
    ],
  },
] as Routes;
