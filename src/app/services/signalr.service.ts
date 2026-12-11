import { Injectable, NgZone, inject } from '@angular/core';
import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { AuthService } from './auth-service.service';
import { environmentProduccion } from '../../environments/environment';


@Injectable({ providedIn: 'root' })
export class SignalrService {
  private readonly zone = inject(NgZone);
  private readonly authService = inject(AuthService);
  private conexion: HubConnection | null = null;
  private readonly turnosActualizadosSubject = new Subject<void>();
  readonly turnosActualizados$ = this.turnosActualizadosSubject.asObservable();
  private readonly redProfesionalActualizadaSubject = new Subject<void>();
  readonly redProfesionalActualizada$ = this.redProfesionalActualizadaSubject.asObservable();
  private readonly chatProfesionalActualizadoSubject = new Subject<void>();
  readonly chatProfesionalActualizado$ = this.chatProfesionalActualizadoSubject.asObservable();

  async conectar(): Promise<void> {
    const token = this.authService.getToken();
    if (!token) {
      console.warn('SignalR: no hay una sesión autenticada.');
      return;
    }
    if (this.conexion) {
      if (this.conexion.state === HubConnectionState.Connected ||
          this.conexion.state === HubConnectionState.Connecting ||
          this.conexion.state === HubConnectionState.Reconnecting) return;
      await this.desconectar();
    }
    const apiUrl = environmentProduccion.apiUrl.replace(/\/api\/?$/i, '').replace(/\/$/, '');
    const conexion = new HubConnectionBuilder()
      .withUrl(`${apiUrl}/hubs/notificaciones`, {
        accessTokenFactory: () => this.authService.getToken() ?? ''
      })
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: () => 5000 })
      .configureLogging(LogLevel.Warning)
      .build();
    this.conexion = conexion;
    conexion.on('TurnosActualizados', () => {
      if (this.conexion === conexion) this.zone.run(() => this.turnosActualizadosSubject.next());
    });
    conexion.on('RedProfesionalActualizada', () => {
      if (this.conexion === conexion) this.zone.run(() => this.redProfesionalActualizadaSubject.next());
    });
    conexion.on('ChatProfesionalActualizado', () => {
      if (this.conexion === conexion) this.zone.run(() => this.chatProfesionalActualizadoSubject.next());
    });
    conexion.onreconnecting(error => console.warn('SignalR: conexión perdida. Intentando reconectar...', error));
    conexion.onreconnected(() => {
      if (this.conexion !== conexion) return;
      console.log('SignalR: conexión recuperada correctamente');
      this.zone.run(() => {
        this.turnosActualizadosSubject.next();
        this.redProfesionalActualizadaSubject.next();
        this.chatProfesionalActualizadoSubject.next();
      });
    });
    conexion.onclose(error => console.warn('SignalR: conexión cerrada', error));
    try {
      await conexion.start();
      if (this.conexion !== conexion) return;
      console.log('SignalR conectado correctamente');
      this.zone.run(() => {
        this.redProfesionalActualizadaSubject.next();
        this.chatProfesionalActualizadoSubject.next();
      });
    } catch (error) {
      console.error('Error al conectar SignalR:', error);
      throw error;
    }
    conexion.on('ChatProfesionalEscribiendo', evento => {
  if (this.conexion === conexion) {
    this.zone.run(() =>
      this.escribiendoSubject.next(evento)
    );
  }
});
  }
private readonly escribiendoSubject = new Subject<{
  conversacionId: string;
  profesionalId: string;
  escribiendo: boolean;
}>();

readonly chatProfesionalEscribiendo$ =
  this.escribiendoSubject.asObservable();

async notificarEscritura(
  conversacionId: string,
  escribiendo: boolean
): Promise<void> {
  if (this.conexion?.state !== HubConnectionState.Connected)
    return;

  try {
    await this.conexion.invoke(
      'ChatEscribiendo',
      conversacionId,
      escribiendo
    );
  } catch {
    // No interrumpir el chat si falla el indicador.
  }
}
  async desconectar(): Promise<void> {
    if (!this.conexion) return;
    const conexionActual = this.conexion;
    this.conexion = null;
    await conexionActual.stop();
  }
}
