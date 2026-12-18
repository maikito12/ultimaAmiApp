
import { Injectable } from '@angular/core';

import {
  HttpClient,
  HttpErrorResponse,
  HttpContext,
  HttpContextToken
} from '@angular/common/http';

import {
  Observable,
  catchError,
  throwError,
  tap,
  defer,
  from,
  firstValueFrom,
  map,
  of,
  timeout
} from 'rxjs';

import {
  LoginRequest,
  LoginResponse
} from '../interfaces/auth';
import { environmentProduccion } from '../../environments/environment';




export const OMITIR_RENOVACION =
  new HttpContextToken<boolean>(() => false);

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly apiUrl =
    `${environmentProduccion.apiUrl}/Auth`;

  private readonly invitacionesUrl =
    `${environmentProduccion.apiUrl}/Invitaciones`;

  private readonly marca =
    'coria_ultima_renovacion';

  private cola: Promise<unknown> =
    Promise.resolve();

  constructor(
    private http: HttpClient
  ) {}

  // =====================================================
  // OPCIONES HTTP
  // =====================================================

  private opciones() {
    return {
      withCredentials: true,
      context: new HttpContext()
        .set(OMITIR_RENOVACION, true)
    };
  }

  // =====================================================
  // LOGIN
  // =====================================================

  login(
    credentials: LoginRequest
  ): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.apiUrl}/login`,
        credentials,
        this.opciones()
      )
      .pipe(
        tap(r => this.guardarSesion(r))
      );
  }

  // =====================================================
  // REGISTRO
  // =====================================================

  register(data: {
    nombreOrganizacion: string;
    nombre: string;
    apellido: string;
    email: string;
    password: string;
    aceptaTerminosYPrivacidad: boolean;
  }): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.apiUrl}/register`,
        data,
        this.opciones()
      )
      .pipe(
        tap(r => this.guardarSesion(r))
      );
  }

  registerUsuario(data: {
    nombre: string;
    apellido: string;
    email: string;
    password: string;
    aceptaTerminosYPrivacidad: boolean;
  }): Observable<any> {

    return this.http.post<any>(
      `${this.apiUrl}/register-user`,
      data,
      this.opciones()
    );
  }

  // =====================================================
  // INVITACIONES
  // =====================================================

  registerConInvitacion(data: {
    codigo: string;
    nombre: string;
    apellido: string;
    email: string;
    password: string;
    aceptaTerminosYPrivacidad: boolean;
  }): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.invitacionesUrl}/registrarse`,
        data,
        this.opciones()
      )
      .pipe(
        tap(r => this.guardarSesion(r))
      );
  }

  unirseConInvitacion(
    codigo: string
  ): Observable<LoginResponse> {

    return this.http
      .post<LoginResponse>(
        `${this.invitacionesUrl}/unirse`,
        { codigo },
        { withCredentials: true }
      )
      .pipe(
        tap(r => this.guardarSesion(r))
      );
  }

  // =====================================================
  // SESIÓN ACTUAL
  // =====================================================

  getToken(): string | null {

    return localStorage.getItem('token')
      || this.getUsuario()?.token
      || null;
  }

  getUsuario(): LoginResponse | null {

    try {

      return JSON.parse(
        localStorage.getItem('usuario') || 'null'
      );

    } catch {

      return null;
    }
  }

  estaAutenticado(): boolean {
    const token = this.getToken();
    const payload = this.leerPayloadToken(token);
    if (!payload || typeof payload.usuarioId !== 'string' || !payload.usuarioId ||
        typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
      return false;
    }

    // Un access token vencido puede renovarse solo si tiene una sesión.
    // Esta comprobación local NO confirma que el servidor acepte el JWT.
    return payload.exp * 1000 > Date.now() || !!this.getSesionId(token);
  }

  // El guard espera esta respuesta ANTES de activar una ruta privada.
  // Se usa el interceptor existente para mantener la renovación de sesión.
  validarSesionParaNavegar(): Observable<boolean> {
    return defer(() => {
      const original = this.getToken();

      if (!original) return of(false);

      if (!this.estaAutenticado()) {
        if (this.getToken() === original) this.limpiarSesion();
        return of(false);
      }

      return this.http.get<{
        usuarioId: string;
        organizacionId: string | null;
      }>(`${this.apiUrl}/me`, {
        params: { 'ngsw-bypass': 'true' }
      }).pipe(
        timeout(12000),
        map(respuesta => {
          const actual = this.getToken();
          if (!actual || !this.mismoContexto(original, actual) ||
              !this.estaAutenticado()) return false;

          const payload = this.leerPayloadToken(actual);
          return typeof respuesta?.usuarioId === 'string' &&
            respuesta.usuarioId.toLowerCase() === payload.usuarioId.toLowerCase() &&
            (respuesta.organizacionId ?? null) === (payload.organizacionId ?? null);
        }),
        catchError((error: unknown) => {
          const actual = this.getToken();
          if (error instanceof HttpErrorResponse &&
              (error.status === 401 || error.status === 403) &&
              actual && this.mismoContexto(original, actual)) {
            this.limpiarSesion();
          }
          // Si hay una caída de red o del servidor, no abrir el panel.
          // Conservar las credenciales locales para no cerrar una sesión válida.
          return of(false);
        })
      );
    });
  }

  // =====================================================
  // LECTURA DEL JWT
  // =====================================================

  private leerPayloadToken(
    token = this.getToken()
  ): any | null {

    try {

      if (!token) return null;

      const partes = token.split('.');

      if (partes.length !== 3) {
        return null;
      }

      let payload = partes[1]
        .replace(/-/g, '+')
        .replace(/_/g, '/');

      while (payload.length % 4) {
        payload += '=';
      }

      return JSON.parse(atob(payload));

    } catch {

      return null;
    }
  }

  // Solo propone el contexto inicial. El servidor valida la membresía
  // y la sesión en cambiar-organizacion antes de abrir el panel.
  getOrganizacionInicial(respuesta: LoginResponse): string | null {
    if (!respuesta.token || respuesta.token !== this.getToken()) return null;

    const lista = respuesta.organizaciones;
    if (!Array.isArray(lista) || lista.length === 0) return null;
    if (lista.length === 1) return lista[0]?.id || null;

    const id = this.leerPayloadToken(respuesta.token)?.organizacionId;
    if (typeof id !== 'string' || !id) return null;
    return lista.some(item => item?.id === id) ? id : null;
  }

  getSesionId(
    token = this.getToken()
  ): string | null {

    const payload =
      this.leerPayloadToken(token);

    return payload?.sid
      ?? payload?.[
        'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/sid'
      ]
      ?? null;
  }

  getExpiracionToken(): number | null {

    const payload =
      this.leerPayloadToken();

    return typeof payload?.exp === 'number'
      ? payload.exp * 1000
      : null;
  }

  // =====================================================
  // VENCIMIENTO DEL TOKEN
  // =====================================================

  tokenProximoAVencer(): boolean {

    const payload =
      this.leerPayloadToken();

    const expiracion =
      this.getExpiracionToken();

    if (!expiracion) {
      return true;
    }

    const emitido =
      payload?.iat ?? payload?.nbf;

    let margen =
      5 * 60 * 1000;

    // Adaptar el margen a tokens cortos de prueba.
    if (
      typeof emitido === 'number' &&
      Number.isFinite(emitido)
    ) {

      const duracion =
        expiracion - emitido * 1000;

      if (duracion > 0) {

        margen = Math.min(
          margen,
          duracion * 0.20
        );
      }
    }

    return (
      expiracion - Date.now() <= margen
    );
  }

  necesitaRenovar(): boolean {

    if (!this.getSesionId()) {
      return false;
    }

    const ultima = Number(
      localStorage.getItem(this.marca) || 0
    );

    return (
      this.tokenProximoAVencer() ||
      !Number.isFinite(ultima) ||
      Date.now() - ultima >= 60 * 60 * 1000
    );
  }

  // =====================================================
  // VALIDACIÓN DEL CONTEXTO
  // =====================================================

  mismoContexto(
    a: string,
    b: string
  ): boolean {

    const x =
      this.leerPayloadToken(a);

    const y =
      this.leerPayloadToken(b);

    return (
      !!x &&
      !!y &&
      !!x.usuarioId &&
      x.usuarioId === y.usuarioId &&
      this.getSesionId(a) === this.getSesionId(b) &&
      (x.organizacionId ?? null) ===
        (y.organizacionId ?? null)
    );
  }

  // =====================================================
  // COORDINACIÓN DE RENOVACIONES
  // =====================================================

  private exclusivo<T>(
    accion: () => Promise<T>
  ): Promise<T> {

    if (navigator.locks) {

      return navigator.locks.request(
        'coria-auth-session',
        accion
      );
    }

    const tarea =
      this.cola.then(accion, accion);

    this.cola =
      tarea.catch(() => undefined);

    return tarea;
  }

  // =====================================================
  // RENOVAR TOKEN
  // =====================================================

  renovarToken(
    original: string,
    forzar = false
  ): Observable<string> {

    return defer(() =>
      from(
        this.exclusivo(async () => {

          const actual =
            this.getToken();

          if (
            !actual ||
            !this.mismoContexto(original, actual)
          ) {

            throw new Error(
              'El contexto de sesión cambió.'
            );
          }

          // Otra petición o pestaña ya renovó.
          if (
            actual !== original &&
            !this.necesitaRenovar()
          ) {

            return actual;
          }

          if (
            !forzar &&
            !this.necesitaRenovar()
          ) {

            return actual;
          }

          const sesionId =
            this.getSesionId(actual);

          if (!sesionId) {

            throw new Error(
              'La sesión no admite renovación.'
            );
          }

          const organizacionId =
            this.leerPayloadToken(actual)
              ?.organizacionId ?? null;

          const respuesta =
            await firstValueFrom(
              this.http.post<{ token: string }>(
                `${this.apiUrl}/refresh`,
                {
                  sesionId,
                  organizacionId
                },
                this.opciones()
              ).pipe(
                catchError((error: unknown) => {
                  // Solo el rechazo de esta renovación invalida la sesión local.
                  // Limpiar dentro del bloqueo evita otro refresh de las peticiones en espera.
                  if (error instanceof HttpErrorResponse && error.status === 401 &&
                      this.getToken() === actual) {
                    this.limpiarSesion();
                    if (window.location.pathname !== '/login') {
                      window.location.replace('/login');
                    }
                  }
                  return throwError(() => error);
                })
              )
            );

          if (
            this.getToken() !== actual ||
            !respuesta.token ||
            !this.mismoContexto(
              actual,
              respuesta.token
            )
          ) {

            throw new Error(
              'La sesión cambió durante la renovación.'
            );
          }

          const anterior =
            this.leerPayloadToken(actual);

          const nuevo =
            this.leerPayloadToken(respuesta.token);

          const rol = (payload: any) =>
            payload?.role ??
            payload?.[
              'http://schemas.microsoft.com/ws/2008/06/identity/claims/role'
            ];

          if (
            JSON.stringify(rol(anterior)) !==
              JSON.stringify(rol(nuevo)) ||

            anterior.es_profesional !==
              nuevo.es_profesional ||

            anterior.es_super_admin !==
              nuevo.es_super_admin
          ) {

            throw new Error(
              'Tus permisos cambiaron. Volvé a iniciar sesión.'
            );
          }

          const usuario =
            this.getUsuario();

          if (usuario) {

            localStorage.setItem(
              'usuario',
              JSON.stringify({
                ...usuario,
                token: respuesta.token
              })
            );
          }

          localStorage.setItem(
            'token',
            respuesta.token
          );

          localStorage.setItem(
            this.marca,
            String(Date.now())
          );

          return respuesta.token;

        })
      )
    );
  }

  // =====================================================
  // CERRAR SESIÓN
  // =====================================================

  logout(): void {

    const sesionId =
      this.getSesionId();

    this.limpiarSesion();

    if (!sesionId) {
      return;
    }

    void this.exclusivo(async () => {

      await firstValueFrom(
        this.http.post<void>(
          `${this.apiUrl}/logout`,
          { sesionId },
          this.opciones()
        )
      );

    }).catch(() => {

      console.warn(
        'No se pudo confirmar la revocación de la sesión en el servidor.'
      );
    });
  }

  // =====================================================
  // LIMPIAR SESIÓN
  // =====================================================

  private limpiarSesion(): void {

    const claves = [
      'usuario',
      'token',
      'organizacionId',
      'organizacionNombre',
      'rolOrganizacion',
      'esProfesional',
      'profesionalOrganizacionId',
      this.marca
    ];

    for (const clave of claves) {

      localStorage.removeItem(clave);
    }
  }

  // =====================================================
  // GUARDAR SESIÓN
  // =====================================================

  private guardarSesion(
    respuesta: LoginResponse
  ): void {

    this.limpiarSesion();

    localStorage.setItem(
      'usuario',
      JSON.stringify(respuesta)
    );

    localStorage.setItem(
      'token',
      respuesta.token
    );

    localStorage.setItem(
      this.marca,
      String(Date.now())
    );
  }

  // =====================================================
  // PERMISOS
  // =====================================================

  esSuperAdmin(): boolean {

    return String(
      this.leerPayloadToken()?.es_super_admin
    ).toLowerCase() === 'true';
  }

  esProfesional(): boolean {

    return String(
      this.leerPayloadToken()?.es_profesional
    ).toLowerCase() === 'true';
  }

  // =====================================================
  // RECUPERACIÓN DE CONTRASEÑA
  // =====================================================

  forgotPassword(
    email: string
  ): Observable<any> {

    return this.http.post(
      `${this.apiUrl}/forgot-password`,
      { email },
      this.opciones()
    );
  }

  resetPassword(
    token: string,
    newPassword: string
  ): Observable<any> {

    return this.http.post(
      `${this.apiUrl}/reset-password`,
      {
        token,
        newPassword
      },
      this.opciones()
    );
  }
}
