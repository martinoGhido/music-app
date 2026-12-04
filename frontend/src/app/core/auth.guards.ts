import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

// inject() va chiamato prima di qualsiasi await: dopo non c'è più il contesto di iniezione.

/** Pagine riservate: senza login si torna al login. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.ensureLoaded();
  return user ? true : router.parseUrl('/login');
};

/** Login e registrazione: chi è già loggato va alla libreria. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.ensureLoaded();
  return user ? router.parseUrl('/') : true;
};
