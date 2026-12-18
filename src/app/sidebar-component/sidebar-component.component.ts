import { firstValueFrom, combineLatest, map, Observable } from 'rxjs';
import { RedSecretariaService } from '../services/red-secretaria.service';
import { RedProfesionalNotificacionesService } from '../services/red-profesional-notificaciones.service';
import { ConsultoriosService } from '../services/consultorios.service';

import {
  Component,
  Input,
  OnInit,
  OnDestroy
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  Router,
  RouterModule
} from '@angular/router';

import {
  AuthService
} from '../services/auth-service.service';

import {
  ContextoService,
  OrganizacionContexto
} from '../services/contexto.service';

import {
  AlertaService
} from '../services/alerta.service';

import {
  DialogoService
} from '../services/dialogo.service';

import { NotificacionesCampanitaComponent } from '../components/notificaciones-campanita/notificaciones-campanita.component';


@Component({

  selector: 'app-sidebar',

  standalone: true,

  imports: [
    CommonModule,
    RouterModule,
    NotificacionesCampanitaComponent
  ],

  templateUrl:
    './sidebar-component.component.html',

  styleUrl:
    './sidebar-component.component.css'

})
export class SidebarComponent
  implements OnInit, OnDestroy {


  // =====================================================
  // USUARIO ACTUAL
  // =====================================================

  usuarioActual:
    any =
      null;


  // =====================================================
  // INPUTS
  // =====================================================

  @Input()
  seccion:
    string =
      'inicio';


  @Input()
  menuOpen:
    boolean =
      false;


  // =====================================================
  // CONTEXTO / ORGANIZACIÓN ACTIVA
  // =====================================================

  organizacionesContexto:
    OrganizacionContexto[] =
      [];


  organizacionActual:
    OrganizacionContexto | null =
      null;


  cargandoOrganizaciones =
    false;


  cambiandoOrganizacion =
    false;


  selectorOrganizacionesAbierto =
    false;


  // =====================================================
  // SECCIONES ABIERTAS
  // =====================================================

  seccionesAbiertas = {

    general:
      true,

    agenda:
      true,

    gestion:
      true,

    organizacion:
      false,

    automatizacion:
      false,

    cuenta:
      true

  };


  // =====================================================
  // CONSTRUCTOR
  // =====================================================

  constructor(

    private readonly router:
      Router,

    private readonly authService:
      AuthService,

    private readonly contextoService:
      ContextoService,

    private readonly alertaService:
      AlertaService,

    private readonly dialogoService:
      DialogoService,

    private readonly consultoriosService:
      ConsultoriosService,

    private readonly redProfesionalNotificaciones: RedProfesionalNotificacionesService,
    private readonly redSecretaria: RedSecretariaService
  ) {
    this.totalRedCombinado$ = combineLatest([
      this.redProfesionalNotificaciones.total$,
      this.redSecretaria.total$
    ]).pipe(map(([profesionales, secretarias]) => profesionales + secretarias));
  }

  private readonly totalRedCombinado$: Observable<number>;


  // =====================================================
  // INIT
  // =====================================================

  get totalRedProfesional$() {
    return this.esSecretaria ? this.redSecretaria.total$ : this.totalRedCombinado$;
  }

  ngOnDestroy(): void {
    this.redProfesionalNotificaciones.detener();
    this.redSecretaria.detenerContador();
  }

  ngOnInit():
    void {

    this.usuarioActual =
      this.authService
        .getUsuario();


    this.cargarOrganizaciones();

  }


  // =====================================================
  // ROL ACTUAL
  // =====================================================

  get rol():
    number {

    if (
      this.organizacionActual
    ) {

      return Number(
        this.organizacionActual
          .rol
      );

    }


    return Number(
      this.usuarioActual
        ?.rol
      ??
      0
    );

  }


  // =====================================================
  // ADMIN
  // =====================================================

  get esAdmin():
    boolean {

    return (
      this.rol === 1
    );

  }


  // =====================================================
  // PROFESIONAL COMO ROL PRINCIPAL
  // =====================================================

  get esProfesional():
    boolean {

    return (
      this.rol === 2
    );

  }


  // =====================================================
  // SECRETARÍA
  // =====================================================

  get esSecretaria():
    boolean {

    return (
      this.rol === 3
    );

  }


  // =====================================================
  // CAPACIDAD PROFESIONAL
  // =====================================================

  /*
   *
   * Acá diferenciamos:
   *
   * rol = Profesional
   *
   * de
   *
   * Admin + Profesional
   *
   * Ejemplo:
   *
   * rol = 1
   * esProfesional = true
   *
   */

  get tieneAccesoRedProfesional(): boolean {
    return !!this.usuarioActual && (
      this.esSecretaria ||
      this.organizacionesContexto.some(o =>
        Number(o.rol) === 2 || (Number(o.rol) === 1 && o.esProfesional)
      ) || (!this.esSecretaria && this.tieneCapacidadProfesional)
    );
  }

  get tieneCapacidadProfesional():
    boolean {

    if (
      this.organizacionActual
    ) {

      return (
        this.organizacionActual
          .esProfesional
        ||
        this.esProfesional
      );

    }


    return (
      this.contextoService
        .esProfesionalActual()
      ||
      this.esProfesional
    );

  }


  // =====================================================
  // PERMISOS
  // =====================================================

  tienePermiso(
    nombreSeccion:
      string
  ):
    boolean {

    if (
      !this.usuarioActual
    ) {

      return false;

    }


    const permiso =
      nombreSeccion
        .trim()
        .toLowerCase();


    // ===================================================
    // ADMIN
    // ===================================================

    /*
     * El administrador controla
     * toda la organización.
     */

    if (
      this.esAdmin
    ) {

      return true;

    }


    // ===================================================
    // PROFESIONAL
    // ===================================================

    /*
     * El profesional accede solamente
     * a sus herramientas operativas.
     */

    if (
      this.esProfesional
    ) {

      const permisosProfesional =
        new Set<string>([

          'inicio',

          'turnos',

          'clientes',

          'estadísticas',

          'automatizaciones'

        ]);


      return (
        permisosProfesional
          .has(
            permiso
          )
      );

    }


    // ===================================================
    // SECRETARÍA
    // ===================================================

    /*
     * Permisos base de Secretaría.
     *
     * Después podemos reemplazar esto
     * por permisos individuales que
     * vengan desde backend.
     */

    if (
      this.esSecretaria
    ) {

      const permisosSecretaria =
        new Set<string>([

          'inicio',

          'turnos',

          'clientes'

        ]);


      return (
        permisosSecretaria
          .has(
            permiso
          )
      );

    }


    return false;

  }


  // =====================================================
  // MOSTRAR ORGANIZACIÓN
  // =====================================================

  get puedeAdministrarOrganizacion():
    boolean {

    return this.esAdmin;

  }


  // =====================================================
  // TOGGLE SECCIÓN
  // =====================================================

  toggleSeccion(
    seccion:
      keyof typeof this.seccionesAbiertas
  ):
    void {

    this.seccionesAbiertas[
      seccion
    ] =
      !this.seccionesAbiertas[
        seccion
      ];

  }


  // =====================================================
  // CARGAR ORGANIZACIONES
  // =====================================================

  cargarOrganizaciones():
    void {

    if (
      this.cargandoOrganizaciones
    ) {

      return;

    }


    this.cargandoOrganizaciones =
      true;


    this.contextoService
      .obtenerOrganizaciones()
      .subscribe({

        next:
          (
            organizaciones
          ) => {

            this.organizacionesContexto =
              organizaciones;

this.contextoService.sincronizarOrganizacionActual(
  organizaciones
);
            this.organizacionActual =
              organizaciones.find(
                organizacion =>
                  organizacion.esActual
              )
              ??
              organizaciones[0]
              ??
              null;


            this.cargandoOrganizaciones =
              false;

            if (this.tieneAccesoRedProfesional && !this.esSecretaria) {
              this.redProfesionalNotificaciones.iniciar();
            } else {
              this.redProfesionalNotificaciones.detener();
            }
            if (this.esSecretaria || this.tieneCapacidadProfesional) {
              this.redSecretaria.iniciarContador();
            } else {
              this.redSecretaria.detenerContador();
            }

          },


        error:
          (
            error
          ) => {

            this.cargandoOrganizaciones =
              false;


            console.error(
              'Error cargando organizaciones:',
              error
            );


            this.alertaService.error(

              'No pudimos cargar tus organizaciones',

              error?.error?.message
              ??
              'Intentá nuevamente.'

            );

          }

      });

  }


  // =====================================================
  // ABRIR / CERRAR SELECTOR
  // =====================================================

  toggleSelectorOrganizaciones():
    void {

    if (
      this.organizacionesContexto
        .length <= 1
    ) {

      return;

    }


    this.selectorOrganizacionesAbierto =
      !this.selectorOrganizacionesAbierto;

  }


  // =====================================================
  // CAMBIAR ORGANIZACIÓN
  // =====================================================

  cambiarOrganizacion(
    organizacion:
      OrganizacionContexto
  ):
    void {

    if (
      this.cambiandoOrganizacion
    ) {

      return;

    }


    if (
      organizacion.organizacionId
      ===
      this.organizacionActual
        ?.organizacionId
    ) {

      this.selectorOrganizacionesAbierto =
        false;


      return;

    }


    this.cambiandoOrganizacion =
      true;


    this.contextoService
      .cambiarOrganizacion(
        organizacion
          .organizacionId
      )
      .subscribe({

        next:
          () => {

            this.cambiandoOrganizacion =
              false;


            this.selectorOrganizacionesAbierto =
              false;


            /*
             * ContextoService ya guardó:
             *
             * JWT
             * organización
             * rol
             * capacidad profesional
             */

            window.location.href =
              this.router.url.split(/[?#]/)[0] === '/dashboard/red-profesional'
                ? '/dashboard/red-profesional'
                : '/dashboard/inicio';

          },


        error:
          (
            error
          ) => {

            this.cambiandoOrganizacion =
              false;


            console.error(
              'Error cambiando organización:',
              error
            );


            this.alertaService.error(

              'No pudimos cambiar de organización',

              error?.error?.message
              ??
              'Intentá nuevamente.'

            );

          }

      });

  }


  // =====================================================
  // CERRAR SESIÓN
  // =====================================================

  cerrandoSesion = false;

  async cerrarSesion(): Promise<void> {
    if (this.cerrandoSesion) return;

    const confirmar = await this.dialogoService.confirmar({
      titulo: 'Cerrar sesión',
      mensaje: 'Vas a salir de tu cuenta.',
      textoConfirmar: 'Sí, salir',
      textoCancelar: 'Cancelar',
      variante: 'danger'
    });

    if (!confirmar) return;
    this.cerrandoSesion = true;

    try {
      // El JWT todavía está vigente: primero finalizamos la ocupación.
      // Incluye a administradores que también ejercen como profesionales.
      if (this.tieneCapacidadProfesional) {
        const ocupacion = await firstValueFrom(
          this.consultoriosService.obtenerMiOcupacion()
        );

        if (ocupacion?.activa) {
          await firstValueFrom(
            this.consultoriosService.finalizar()
          );
        }
      }
    } catch (error: any) {
      // No impedimos salir por un error de red o por no tener ocupación activa.
      console.warn('No se pudo finalizar la ocupación al cerrar sesión:', error);
      this.alertaService.error(
        'No se pudo liberar el consultorio',
        'Se cerrará tu sesión, pero el consultorio podría seguir ocupado. Avisá a administración si corresponde.'
      );
    } finally {
      // Logout siempre después del intento de finalizar (nunca antes).
      this.redProfesionalNotificaciones.detener();
      this.redSecretaria.detenerContador();
      this.authService.logout();
      await this.router.navigate(['/login']);
      this.cerrandoSesion = false;
    }
  }

  // =====================================================
  // NOMBRE DEL ROL
  // =====================================================

  nombreRol(
    rol:
      number
  ):
    string {

    switch (
      Number(
        rol
      )
    ) {

      case 1:

        return 'Administrador';


      case 2:

        return 'Profesional';


      case 3:

        return 'Secretaría';


      default:

        return 'Miembro';

    }

  }

}