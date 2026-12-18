import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth-service.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  // Mantener únicamente el destino de activación de notificaciones.
  // No aceptar redirecciones arbitrarias desde la URL.
  const login = state.url.split(/[?#]/)[0] === '/activar-notificaciones'
    ? router.createUrlTree(['/login'], {
        queryParams: { redirect: '/activar-notificaciones' }
      })
    : router.createUrlTree(['/login']);

  return auth.validarSesionParaNavegar().pipe(
    map(valida => valida ? true : login)
  );
};
