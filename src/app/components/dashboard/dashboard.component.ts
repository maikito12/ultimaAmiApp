import {
  Component,
  OnInit
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  RouterModule
} from '@angular/router';

import {
  SidebarComponent
} from '../../sidebar-component/sidebar-component.component';

import {
  AuthService
} from '../../services/auth-service.service';

import {
  ContextoService
} from '../../services/contexto.service';

import {
  SuscripcionService
} from '../../services/suscripcion.service';

import {
  Suscripcion
} from '../../interfaces/suscripcion';

import {
  NotificacionesCampanitaComponent
} from '../notificaciones-campanita/notificaciones-campanita.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    SidebarComponent,
    NotificacionesCampanitaComponent
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {

  menuOpen = false;

  profesional: any = null;

  suscripcion: Suscripcion | null = null;

  cargandoSuscripcion = true;

  constructor(
    private authService: AuthService,
    private suscripcionService: SuscripcionService,
    private contextoService: ContextoService
  ) {}

  ngOnInit(): void {

    this.profesional =
      this.authService.getUsuario();

    this.obtenerSuscripcion();
  }

  private obtenerSuscripcion(): void {

    // Limpiar información anterior.
    this.suscripcion = null;

    // Solo los administradores pueden
    // consultar la suscripción.
    if (!this.contextoService.esAdmin()) {

      this.cargandoSuscripcion = false;

      return;
    }

    this.cargandoSuscripcion = true;

    const organizacionId =
      this.contextoService.getOrganizacionId();

    this.suscripcionService
      .obtenerActual()
      .subscribe({

        next: (suscripcion) => {

          // Evitar guardar información de
          // una organización anterior.
          if (
            organizacionId !==
              this.contextoService.getOrganizacionId() ||
            !this.contextoService.esAdmin()
          ) {
            this.cargandoSuscripcion = false;
            return;
          }

          this.suscripcion = suscripcion;

          this.cargandoSuscripcion = false;
        },

        error: (error) => {

          this.cargandoSuscripcion = false;

          this.suscripcion = null;

          if (error.status === 404) {
            return;
          }

          console.error(
            'Error obteniendo suscripción:',
            error
          );
        }

      });
  }

  tieneSuscripcionPendiente(): boolean {

    return (
      this.contextoService.esAdmin() &&
      this.suscripcion?.estado === 'Pendiente'
    );
  }

  tieneSuscripcionActiva(): boolean {

    return (
      this.contextoService.esAdmin() &&
      this.suscripcion?.estado === 'Activa'
    );
  }

  toggleMenu(): void {

    this.menuOpen = !this.menuOpen;
  }
}