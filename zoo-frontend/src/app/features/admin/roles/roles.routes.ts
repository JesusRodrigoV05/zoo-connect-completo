import { Routes } from '@angular/router';

export default [
  {
    path: 'crear',
    title: 'Crear Rol',
    loadComponent: () => import('./components/crear-rol/crear-rol'),
  },
  {
    path: 'editar/:id',
    title: 'Editar Rol',
    loadComponent: () => import('./components/crear-rol/crear-rol'),
  },
  {
    path: 'permisos/:id',
    title: 'Permisos del Rol',
    loadComponent: () => import('./components/editar-permisos/editar-permisos'),
  },
  {
    path: '',
    title: 'Roles',
    loadComponent: () => import('./gestion-roles'),
  },
] as Routes;
