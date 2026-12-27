import { Routes } from '@angular/router';

export default [
  {
    path: '',
    loadComponent: () => import('./gestion-animales'),
    children: [
      {
        path: 'crear',
        title: 'Crear Animal',
        data: { requiredPermissions: ['animals_create_animals'] },
        loadComponent: () => import('./animales/crear-animal/crear-animal'),
      },
      {
        path: 'editar/:id',
        title: 'Editar Animal',
        loadComponent: () => import('./animales/crear-animal/crear-animal'),
      },
      {
        path: 'lista',
        title: 'Lista de Animales',
        data: { requiredPermissions: ['animals_list_animals'] },
        loadComponent: () => import('./animales/lista-animales/lista-animales'),
      },
      {
        path: 'especies',
        children: [
          {
            path: 'crear',
            title: 'Crear Especie',
            data: { requiredPermissions: ['animals_create_species'] },
            loadComponent: () => import('./especies/crear-especie/crear-especie'),
          },
          {
            path: 'editar/:id',
            title: 'Editar Especie',
            loadComponent: () => import('./especies/crear-especie/crear-especie'),
          },
          {
            path: 'lista',
            title: 'Lista de Especies',
            data: { requiredPermissions: ['animals_list_species'] },
            loadComponent: () => import('./especies/lista-especies/lista-especies'),
          },
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: 'habitat',
        children: [
          {
            path: 'crear',
            title: 'Crear Habitat',
            data: { requiredPermissions: ['animals_create_habitats'] },
            loadComponent: () => import('./habitat/crear-habitat/crear-habitat'),
          },
          {
            path: 'editar/:id',
            title: 'Editar Habitat',
            loadComponent: () => import('./habitat/crear-habitat/crear-habitat'),
          },
          {
            path: 'lista',
            title: 'Lista de Habitats',
            data: { requiredPermissions: ['animals_list_habitats'] },
            loadComponent: () => import('./habitat/lista-habitats/lista-habitats'),
          },
          {
            path: '',
            redirectTo: 'lista',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: '',
        redirectTo: 'lista',
        pathMatch: 'full',
      },
    ],
  },
] as Routes;
