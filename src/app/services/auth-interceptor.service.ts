import { Injectable } from '@angular/core';
import { HttpInterceptor, HttpRequest, HttpHandler, HttpEvent, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, switchMap, throwError } from 'rxjs';
import { AuthService, OMITIR_RENOVACION } from './auth-service.service';
import { environmentProduccion } from '../../environments/environment';






@Injectable({ providedIn: 'root' })
export class AuthInterceptorService implements HttpInterceptor {
  constructor(private authService: AuthService) {}
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const base = new URL(environmentProduccion.apiUrl, location.origin);
    const url = new URL(req.url, location.origin);
    const prefijo = base.pathname.replace(/\/$/, '') + '/';
    if (url.origin !== base.origin || !url.pathname.startsWith(prefijo) || req.context.get(OMITIR_RENOVACION)) return next.handle(req);
    const ruta = url.pathname.slice(prefijo.length).toLowerCase();
    if (ruta.startsWith('publico/') || (ruta.startsWith('auth/') && ruta !== 'auth/me')) return next.handle(req);
    const token = this.authService.getToken();
    if (!token) return next.handle(req);
    const enviar = (jwt: string) => next.handle(req.clone({ setHeaders: { Authorization: `Bearer ${jwt}` } }));
    const ejecutar = (jwt: string) => enviar(jwt).pipe(catchError(error => {
      // No repetir escrituras automáticamente: podrían haber producido efectos.
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || !['GET', 'HEAD'].includes(req.method) || !this.authService.getSesionId(jwt)) return throwError(() => error);
      return this.authService.renovarToken(jwt, true).pipe(switchMap(nuevo => enviar(nuevo)));
    }));
    return this.authService.necesitaRenovar()
      ? this.authService.renovarToken(token).pipe(switchMap(ejecutar))
      : ejecutar(token);
  }
}
