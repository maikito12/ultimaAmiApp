
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';

import {
  Router,
  ActivatedRoute
} from '@angular/router';

import {
  catchError,
  throwError,
  switchMap,
  map,
  of
} from 'rxjs';

import { AuthService } from '../../services/auth-service.service';
import { AlertaService } from '../../services/alerta.service';
import { ContextoService } from '../../services/contexto.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    HttpClientModule
  ],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css']
})
export class LoginComponent {

  email = '';
  password = '';
  mostrarPassword = false;
  cargando = false;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private alertaService: AlertaService,
    private contextoService: ContextoService
  ) {}

  // ==========================================
  // INICIAR SESIÓN
  // ==========================================

  login(event: Event): void {

    event.preventDefault();

    if (this.cargando) {
      return;
    }

    if (!this.email.trim() || !this.password) {
      this.alertaService.warning(
        'Campos incompletos',
        'Ingresá tu correo electrónico y contraseña.'
      );
      return;
    }

    this.cargando = true;

    this.auth.login({
      email: this.email.trim(),
      password: this.password
    }).pipe(

      switchMap(respuesta => {

        // ==========================================
        // SUPER ADMIN
        // ==========================================

        if (this.auth.esSuperAdmin()) {
          return of('super-admin');
        }

        // ==========================================
        // OBTENER ORGANIZACIONES
        // ==========================================

        const inicial = this.auth.getOrganizacionInicial(respuesta);
        if (!inicial) return this.resolverDesdeListado();

        // El servidor vuelve a validar el acceso. El menú obtiene la lista
        // actualizada al abrirse, también para cuentas con varias organizaciones.
        return this.contextoService.cambiarOrganizacion(inicial).pipe(
          map(() => 'dashboard'),
          catchError(error => {
            if ((error.status !== 400 && error.status !== 403) ||
                respuesta.token !== this.auth.getToken()) {
              return throwError(() => error);
            }

            // Si la organización dejó de estar disponible, consultar las
            // vigentes. Nunca repetir el POST para la organización rechazada.
            return this.resolverDesdeListado({
              id: inicial,
              error,
              token: respuesta.token,
              varias: respuesta.organizaciones.length > 1
            });
          })
        );
      })

    ).subscribe({

      // ==========================================
      // LOGIN CORRECTO
      // ==========================================

      next: destino => {

        // Obtener la redirección del QR.
        const redireccion =
          this.route.snapshot.queryParamMap.get('redirect');

        // Únicamente permitimos esta ruta.
        const vieneDeQR =
          redireccion === '/activar-notificaciones';

        // ==========================================
        // SUPER ADMIN
        // ==========================================

        if (destino === 'super-admin') {

          this.navegarTrasLogin('/super-admin');
          return;
        }

        if (destino === 'dashboard') {
          this.navegarTrasLogin(vieneDeQR ? '/activar-notificaciones' : '/dashboard');
          return;
        }

        this.cargando = false;
        this.alertaService.info(
          'Seleccionar organización',
          'Necesitás seleccionar una organización para continuar.'
        );

      },

      // ==========================================
      // ERROR DE LOGIN
      // ==========================================

      error: error => {

        this.cargando = false;

        console.error(
          'Error al iniciar sesión:',
          error
        );

        this.alertaService.error(
          'No se pudo iniciar sesión',
          this.obtenerMensajeError(
            error,
            'No pudimos cargar tu organización.'
          )
        );

      }

    });

  }

  private resolverDesdeListado(rechazo?: {
    id: string;
    error: unknown;
    token: string;
    varias: boolean;
  }) {
    const token = rechazo?.token ?? this.auth.getToken();
    return this.contextoService.obtenerOrganizaciones().pipe(
      switchMap(lista => {
        if (token !== this.auth.getToken()) {
          return throwError(() => new Error('La sesión cambió. Volvé a ingresar.'));
        }
        if (lista.length === 0) return of('sin-organizacion');

        const elegida = lista.find(o => o.esActual) ??
          (lista.length === 1 ? lista[0] : null);
        if (!elegida) return of('seleccionar-organizacion');
        if (rechazo && (!rechazo.varias || elegida.organizacionId === rechazo.id)) {
          return throwError(() => rechazo.error);
        }

        return this.contextoService.cambiarOrganizacion(elegida.organizacionId)
          .pipe(map(() => 'dashboard'));
      })
    );
  }

  // Evitar otro envío mientras se descarga la pantalla de destino.
  private navegarTrasLogin(ruta: string): void {
    this.router.navigate([ruta])
      .catch(() => this.alertaService.error('No se pudo abrir la página', 'Verificá tu conexión e intentá nuevamente.'))
      .finally(() => this.cargando = false);
  }

  // ==========================================
  // MOSTRAR / OCULTAR CONTRASEÑA
  // ==========================================

  togglePassword(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  // ==========================================
  // REGISTRO
  // ==========================================

  irARegistro(): void {
    this.router.navigate(['/registro']);
  }

  // ==========================================
  // RECUPERAR CONTRASEÑA
  // ==========================================

  recuperarPassword(): void {
    this.router.navigate(['/olvide-contrasena']);
  }

  // ==========================================
  // REGISTRO CON INVITACIÓN
  // ==========================================

  irAInvitacion(): void {

    this.router.navigate(
      ['/registro'],
      {
        queryParams: {
          modo: 'invitacion'
        }
      }
    );

  }

  // ==========================================
  // MENSAJES DE ERROR
  // ==========================================

  private obtenerMensajeError(
    error: any,
    mensajeDefault: string
  ): string {

    if (error?.error?.message) {
      return error.error.message;
    }

    if (error?.error?.Message) {
      return error.error.Message;
    }

    if (typeof error?.error === 'string') {
      return error.error;
    }

    return mensajeDefault;

  }

}
