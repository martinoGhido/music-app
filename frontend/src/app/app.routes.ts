import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guards';
import { AuthPage } from './pages/auth/auth-page';
import { LibraryPage } from './pages/library/library-page';

export const routes: Routes = [
  { path: '', component: LibraryPage, canActivate: [authGuard], title: 'La mia musica' },
  { path: 'login', component: AuthPage, canActivate: [guestGuard], data: { mode: 'login' }, title: 'Accedi' },
  { path: 'register', component: AuthPage, canActivate: [guestGuard], data: { mode: 'register' }, title: 'Registrati' },
  { path: '**', redirectTo: '' },
];
