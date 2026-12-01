import { Routes } from '@angular/router'
import { adminGuard } from './guards/admin.guard'
import { authGuard } from './guards/auth.guard'

// Every route is lazy-loaded so the initial bundle stays small; heavy
// pages like the World Cup dashboard (Chart.js) only download when visited.
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  { path: 'home', redirectTo: '', pathMatch: 'full' },
  {
    path: 'about',
    data: { preload: true },
    loadComponent: () => import('./pages/about/about.component').then((m) => m.AboutComponent),
  },
  {
    path: 'resume',
    data: { preload: true },
    loadComponent: () => import('./pages/resume/resume.component').then((m) => m.ResumeComponent),
  },
  {
    path: 'login',
    loadComponent: () => import('./pages/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'register',
    loadComponent: () => import('./pages/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'reset',
    loadComponent: () => import('./pages/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: 'project',
    data: { preload: true },
    loadComponent: () =>
      import('./pages/project/project.component').then((m) => m.ProjectComponent),
  },
  {
    path: 'project/:id',
    data: { preload: true },
    loadComponent: () =>
      import('./pages/project-detail/project-detail.component').then(
        (m) => m.ProjectDetailComponent
      ),
  },
  {
    path: 'blog',
    data: { preload: true },
    loadComponent: () => import('./pages/blog/blog.component').then((m) => m.BlogComponent),
  },
  {
    path: 'blog/:slug',
    data: { preload: true },
    loadComponent: () =>
      import('./pages/blog-post/blog-post.component').then((m) => m.BlogPostComponent),
  },
  {
    path: 'apps/privacy',
    loadComponent: () =>
      import('./pages/app-privacy/app-privacy.component').then((m) => m.AppPrivacyComponent),
  },
  {
    path: 'world-cup',
    loadComponent: () =>
      import('./pages/world-cup/world-cup.component').then((m) => m.WorldCupComponent),
  },
  {
    path: 'stocks',
    loadComponent: () => import('./pages/stocks/stocks.component').then((m) => m.StocksComponent),
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin/admin.component').then((m) => m.AdminComponent),
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/page-not-found/page-not-found.component').then(
        (m) => m.PageNotFoundComponent
      ),
  },
]
