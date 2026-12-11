import { Component, OnDestroy, OnInit, NgZone, inject } from '@angular/core';
import { Router, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter, Subscription } from 'rxjs';
import { AlertaComponent } from './app/shared/alertas/alerta/alerta.component';
import { DialogoComponent } from './app/shared/dialogos/dialogo/dialogo.component';
import { AuthService } from './services/auth-service.service';
import { SignalrService } from './services/signalr.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, AlertaComponent, DialogoComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'CoriaSalud';
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly signalrService = inject(SignalrService);
  private readonly zone = inject(NgZone);
  private navegacionSubscription?: Subscription;
  private sincronizacion = Promise.resolve();
  private redirigiendo = false;

  private readonly verificarSesion = (): void => {
    this.zone.run(() => {
      if (this.authService.estaAutenticado() || this.redirigiendo) return;
      const url = this.router.url.split('?')[0];
      if (url === '/login') return;
      if (!this.sesionPrevia) return;
      this.sesionPrevia = false;
      this.redirigiendo = true;
      void this.signalrService.desconectar().catch(console.error);
      // Una navegación completa elimina también el estado clínico en memoria.
      window.location.replace('/login');
    });
  };
  private sesionPrevia = false;
  private readonly cambioStorage = (evento: StorageEvent): void => {
    if (evento.storageArea !== localStorage) return;
    if (evento.key !== null && evento.key !== 'token' && evento.key !== 'usuario') return;
    if (this.authService.estaAutenticado()) {
      this.sesionPrevia = true;
      return;
    }
    this.verificarSesion();
  };

  ngOnInit(): void {
    this.sesionPrevia = this.authService.estaAutenticado();
    window.addEventListener('storage', this.cambioStorage);
    window.addEventListener('focus', this.verificarSesion);
    this.navegacionSubscription = this.router.events.pipe(
      filter((evento): evento is NavigationEnd => evento instanceof NavigationEnd)
    ).subscribe(() => {
      this.sesionPrevia = this.authService.estaAutenticado();
      this.sincronizarSignalR();
    });
    this.sincronizarSignalR();
  }

  private sincronizarSignalR(): void {
    this.sincronizacion = this.sincronizacion.catch(() => {}).then(async () => {
      const url = this.router.url.split('?')[0];
      const estaEnDashboard = url === '/dashboard' || url.startsWith('/dashboard/');
      const token = this.authService.getToken();
      let tieneOrganizacion = false;
      if (token) {
        try {
          let payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
          while (payload.length % 4) payload += '=';
          tieneOrganizacion = !!JSON.parse(atob(payload)).organizacionId;
        } catch { tieneOrganizacion = false; }
      }
      if (this.redirigiendo || !estaEnDashboard || !this.authService.estaAutenticado() || this.authService.esSuperAdmin() || !tieneOrganizacion) {
        await this.signalrService.desconectar();
        return;
      }
      await this.signalrService.conectar();
    }).catch(error => console.error('Error al sincronizar SignalR:', error));
  }

  ngOnDestroy(): void {
    window.removeEventListener('storage', this.cambioStorage);
    window.removeEventListener('focus', this.verificarSesion);
    this.navegacionSubscription?.unsubscribe();
    void this.signalrService.desconectar().catch(console.error);
  }
}
