
import { Routes } from '@angular/router';

import { FormularioComponent } from './components/formulario/formulario.component';
import { DashboardComponent } from './components/dashboard/dashboard.component';
import { LoginComponent } from './components/login/login.component';
import { InicioComponent } from './components/inicio/inicio.component';
import { TurnosComponent } from './components/turnos-tabla/turnos-tabla.component';
import { PacientesListaComponent } from './components/clientes-tabla/clientes-tabla.component';
import { EstadisticasComponent } from './components/estadisticas/estadisticas.component';
import { InactividadComponent } from './inactividad/inactividad.component';
import { GestionEquipoComponent } from './components/gestion-equipo/gestion-equipo.component';

import { authGuard } from './guards/auth.guard';
import { superAdminGuard } from './guards/super-admin.guard';

import { RegistroComponent } from './components/registro/registro.component';
import { SuscripcionComponent } from './components/suscripcion/suscripcion.component';
import { MiPerfilComponent } from './components/perfil-profesional/perfil-profesional.component';
import { PacienteDetalleComponent } from './components/paciente-detalle/paciente-detalle.component';
import { NuevoTurnoComponent } from './components/nuevo-turno/nuevo-turno.component';
import { ReservaOnlineComponent } from './components/reserva-online/reserva-online.component';
import { BloqueosAgendaComponent } from './components/bloqueos-agenda/bloqueos-agenda.component';
import { AutomatizacionesComponent } from './components/automatizaciones/automatizaciones.component';
import { SuperAdminComponent } from './components/super-admin/super-admin.component';

// ==========================================
// DOCUMENTOS LEGALES
// ==========================================

import { TerminosCondicionesComponent } from './components/legal/terminos-condiciones/terminos-condiciones.component';
import { CondicionesReservaComponent } from './components/legal/condiciones-reserva/condiciones-reserva.component';
import { PoliticaPrivacidadComponent } from './components/legal/politica-privacidad/politica-privacidad.component';

// ==========================================
// LANDING PÚBLICA
// ==========================================

import { LandingComponent } from './components/landing/landing.component';

export const routes: Routes = [

  // ==========================================
  // LANDING PÚBLICA
  // ==========================================

  {
    path: '',
    component: LandingComponent,
    pathMatch: 'full'
  },

  // ==========================================
  // LOGIN
  // ==========================================

  {
    path: 'login',
    component: LoginComponent
  },

  // ==========================================
  // ACTIVAR NOTIFICACIONES - CELULAR Y PC
  // ==========================================

  {
    path: 'activar-notificaciones',
    canActivate: [authGuard],
    loadComponent: () =>
      import(
        './components/activar-notificaciones/activar-notificaciones.component'
      ).then(
        m => m.ActivarNotificacionesComponent
      )
  },

  // ==========================================
  // RECUPERACIÓN DE CONTRASEÑA
  // ==========================================

  {
    path: 'olvide-contrasena',
    loadComponent: () =>
      import(
        './components/olvide-contrasena/olvide-contrasena.component'
      ).then(
        m => m.OlvideContrasenaComponent
      )
  },

  {
    path: 'restablecer-contrasena',
    loadComponent: () =>
      import(
        './components/restablecer-contrasena/restablecer-contrasena.component'
      ).then(
        m => m.RestablecerContrasenaComponent
      )
  },

  // ==========================================
  // DOCUMENTOS LEGALES
  // ==========================================

  {
    path: 'terminos',
    component: TerminosCondicionesComponent
  },

  {
    path: 'condiciones-reserva',
    component: CondicionesReservaComponent
  },

  {
    path: 'privacidad',
    component: PoliticaPrivacidadComponent
  },

  // ==========================================
  // PANEL ADMINISTRATIVO
  // ==========================================

  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard],

    children: [

      {
        path: '',
        redirectTo: 'inicio',
        pathMatch: 'full'
      },

      {
        path: 'inicio',
        component: InicioComponent
      },

      {
        path: 'turnos/nuevo',
        component: NuevoTurnoComponent
      },

      {
        path: 'turnos',
        component: TurnosComponent
      },

      {
        path: 'bloqueos-agenda',
        component: BloqueosAgendaComponent
      },

      {
        path: 'turnos/:id',
        loadComponent: () =>
          import(
            './components/turno-detalle/turno-detalle.component'
          ).then(
            m => m.TurnoDetalleComponent
          )
      },

      {
        path: 'clientes',
        component: PacientesListaComponent
      },

      {
        path: 'clientes/:id',
        component: PacienteDetalleComponent
      },

      {
        path: 'estadisticas',
        component: EstadisticasComponent
      },

      {
        path: 'gestion-equipo',
        component: GestionEquipoComponent
      },

      {
        path: 'inactividad',
        component: InactividadComponent
      },

      {
        path: 'mi-perfil',
        component: MiPerfilComponent
      },

      {
        path: 'suscripcion',
        component: SuscripcionComponent
      },

      {
        path: 'reserva-online',
        component: ReservaOnlineComponent
      },

      {
        path: 'automatizaciones',
        component: AutomatizacionesComponent
      },
      {
  path: 'red-profesional',
  loadComponent: () =>
    import(
      './components/red-profesional/red-profesional.component'
    ).then(
      m => m.RedProfesionalComponent
    )
},

      {
        path: 'totems',
        loadComponent: () =>
          import(
            './components/totems-admin/totems-admin.component'
          ).then(
            m => m.TotemsAdminComponent
          )
      }

    ]
  },

  // ==========================================
  // REGISTRO
  // ==========================================

  {
    path: 'registro',
    component: RegistroComponent
  },

  // ==========================================
  // SUPER ADMIN - DETALLE ORGANIZACIÓN
  // ==========================================

  {
    path: 'super-admin/organizaciones/:id',
    loadComponent: () =>
      import(
        './components/super-admin-suscripcion-detalle/super-admin-suscripcion-detalle.component'
      ).then(
        m => m.SuperAdminSuscripcionDetalleComponent
      ),
    canActivate: [superAdminGuard]
  },

  // ==========================================
  // ELIMINACIÓN DE DATOS
  // ==========================================

  {
    path: 'eliminacion-de-datos',
    loadComponent: () =>
      import(
        './components/eliminacion-datos/eliminacion-datos.component'
      ).then(
        m => m.EliminacionDatosComponent
      )
  },

  // ==========================================
  // SUPER ADMIN - PANEL PRINCIPAL
  // ==========================================

  {
    path: 'super-admin',
    component: SuperAdminComponent,
    canActivate: [superAdminGuard]
  },

  // ==========================================
  // RESERVA PÚBLICA POR ORGANIZACIÓN
  // ==========================================

  {
    path: 'reservar/:slug',
    component: FormularioComponent
  },

  // ==========================================
  // TÓTEM
  // ==========================================

  {
    path: 'totem',
    loadComponent: () =>
      import(
        './components/totems/totems.component'
      ).then(
        m => m.TotemsComponent
      )
  },

  // ==========================================
  // REAGENDAMIENTO
  // ==========================================

  {
    path: 'reagendar',
    loadComponent: () =>
      import(
        './components/reagendar/reagendar.component'
      ).then(
        m => m.ReagendarComponent
      )
  },

  // ==========================================
  // RUTAS DESCONOCIDAS
  // ==========================================

  {
    path: '**',
    redirectTo: ''
  }

];
