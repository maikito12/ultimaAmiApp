import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth-service.service';

export const superAdminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.validarSesionParaNavegar().pipe(
    map(valida => {
      if (!valida) return router.createUrlTree(['/login']);
      return auth.esSuperAdmin() ? true : router.createUrlTree(['/dashboard']);
    })
  );
};
