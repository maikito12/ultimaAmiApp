
import { Routes } from '@angular/router';

import { LoginComponent } from './components/login/login.component';

import { authGuard } from './guards/auth.guard';
import { superAdminGuard } from './guards/super-admin.guard';

export const routes: Routes = [

  // ==========================================
  // LANDING PÚBLICA
  // ==========================================

  {
    path: '',
    loadComponent: () =>
      import('./components/landing/landing.component').then(m => m.LandingComponent),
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
    loadComponent: () =>
      import('./components/legal/terminos-condiciones/terminos-condiciones.component').then(m => m.TerminosCondicionesComponent)
  },

  {
    path: 'condiciones-reserva',
    loadComponent: () =>
      import('./components/legal/condiciones-reserva/condiciones-reserva.component').then(m => m.CondicionesReservaComponent)
  },

  {
    path: 'privacidad',
    loadComponent: () =>
      import('./components/legal/politica-privacidad/politica-privacidad.component').then(m => m.PoliticaPrivacidadComponent)
  },

  // ==========================================
  // PANEL ADMINISTRATIVO
  // ==========================================

  {
    path: 'dashboard',
    loadComponent: () =>
      import('./components/dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard],
    // También ejecutar al cambiar entre pantallas hijas del panel.
    runGuardsAndResolvers: 'always',

    children: [

      {
        path: '',
        redirectTo: 'inicio',
        pathMatch: 'full'
      },

      {
        path: 'inicio',
        loadComponent: () =>
          import('./components/inicio/inicio.component').then(m => m.InicioComponent)
      },

      {
        path: 'turnos/nuevo',
        loadComponent: () =>
          import('./components/nuevo-turno/nuevo-turno.component').then(m => m.NuevoTurnoComponent)
      },

      {
        path: 'turnos',
        loadComponent: () =>
          import('./components/turnos-tabla/turnos-tabla.component').then(m => m.TurnosComponent)
      },

      {
        path: 'bloqueos-agenda',
        loadComponent: () =>
          import('./components/bloqueos-agenda/bloqueos-agenda.component').then(m => m.BloqueosAgendaComponent)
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
        loadComponent: () =>
          import('./components/clientes-tabla/clientes-tabla.component').then(m => m.PacientesListaComponent)
      },

      {
        path: 'clientes/:id',
        loadComponent: () =>
          import('./components/paciente-detalle/paciente-detalle.component').then(m => m.PacienteDetalleComponent)
      },

      {
        path: 'estadisticas',
        loadComponent: () =>
          import('./components/estadisticas/estadisticas.component').then(m => m.EstadisticasComponent)
      },

      {
        path: 'gestion-equipo',
        loadComponent: () =>
          import('./components/gestion-equipo/gestion-equipo.component').then(m => m.GestionEquipoComponent)
      },

      {
        path: 'inactividad',
        loadComponent: () =>
          import('./inactividad/inactividad.component').then(m => m.InactividadComponent)
      },

      {
        path: 'mi-perfil',
        loadComponent: () =>
          import('./components/perfil-profesional/perfil-profesional.component').then(m => m.MiPerfilComponent)
      },

      {
        path: 'suscripcion',
        loadComponent: () =>
          import('./components/suscripcion/suscripcion.component').then(m => m.SuscripcionComponent)
      },

      {
        path: 'reserva-online',
        loadComponent: () =>
          import('./components/reserva-online/reserva-online.component').then(m => m.ReservaOnlineComponent)
      },

      {
        path: 'automatizaciones',
        loadComponent: () =>
          import('./components/automatizaciones/automatizaciones.component').then(m => m.AutomatizacionesComponent)
      },
      {
  path: 'red-profesional',
  loadComponent: () =>
    import(
      './components/red-secretaria/red-profesional-acceso.component'
    ).then(
      m => m.RedProfesionalAccesoComponent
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
    loadComponent: () =>
      import('./components/registro/registro.component').then(m => m.RegistroComponent)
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
    canActivate: [superAdminGuard],
    runGuardsAndResolvers: 'always'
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
    loadComponent: () =>
      import('./components/super-admin/super-admin.component').then(m => m.SuperAdminComponent),
    canActivate: [superAdminGuard],
    runGuardsAndResolvers: 'always'
  },

  // ==========================================
  // RESERVA PÚBLICA POR ORGANIZACIÓN
  // ==========================================

  {
    path: 'reservar/:slug',
    loadComponent: () =>
      import('./components/formulario/formulario.component').then(m => m.FormularioComponent)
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
