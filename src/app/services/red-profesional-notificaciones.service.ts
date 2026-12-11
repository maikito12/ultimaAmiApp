import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Subject, EMPTY, merge, of, debounceTime, switchMap, catchError, distinctUntilChanged, Subscription } from 'rxjs';
import { RedProfesionalService } from './red-profesional.service';
import { SignalrService } from './signalr.service';
import { ConexionProfesional } from '../models/red-profesional.models';
import { environmentProduccion } from '../../environments/environment';



@Injectable({ providedIn: 'root' })
export class RedProfesionalNotificacionesService {
  private readonly redProfesionalService = inject(RedProfesionalService);
  private readonly signalrService = inject(SignalrService);
  private readonly http = inject(HttpClient);
  private suscripcion: Subscription | null = null;
  private readonly solicitudesSubject = new BehaviorSubject<ConexionProfesional[]>([]);
  readonly solicitudes$ = this.solicitudesSubject.asObservable();
  private readonly solicitudesPendientesSubject = new BehaviorSubject<number>(0);
  readonly solicitudesPendientes$ = this.solicitudesPendientesSubject.asObservable().pipe(distinctUntilChanged());
  private readonly mensajesSinLeerSubject = new BehaviorSubject<number>(0);
  readonly mensajesSinLeer$ = this.mensajesSinLeerSubject.asObservable().pipe(distinctUntilChanged());
  private readonly totalSubject = new BehaviorSubject<number>(0);
  readonly total$ = this.totalSubject.asObservable().pipe(distinctUntilChanged());
  private readonly actualizarSubject = new Subject<void>();
  private readonly actualizarChatSubject = new Subject<void>();

  iniciar(): void {
    if (this.suscripcion && !this.suscripcion.closed) return;
    const suscripcion = new Subscription();
    this.suscripcion = suscripcion;
    suscripcion.add(merge(of(undefined), this.actualizarSubject, this.signalrService.redProfesionalActualizada$).pipe(
      debounceTime(150),
      switchMap(() => this.redProfesionalService.obtenerSolicitudes().pipe(
        catchError(error => {
          if (error?.status === 401 || error?.status === 403) this.actualizarSolicitudes([]);
          else console.warn('No se pudieron actualizar las solicitudes.', error);
          return EMPTY;
        })
      ))
    ).subscribe(solicitudes => this.actualizarSolicitudes(solicitudes)));

    suscripcion.add(merge(of(undefined), this.actualizarChatSubject,
      this.signalrService.chatProfesionalActualizado$,
      this.signalrService.redProfesionalActualizada$).pipe(
      debounceTime(150),
      switchMap(() => this.http.get<{ mensajesSinLeer: number }>(`${environmentProduccion.apiUrl}/chat-profesional/contador`).pipe(
        catchError(error => {
          if (error?.status === 401 || error?.status === 403) this.actualizarMensajesSinLeer(0);
          else console.warn('No se pudo actualizar el contador del chat.', error);
          return EMPTY;
        })
      ))
    ).subscribe(contador => this.actualizarMensajesSinLeer(contador.mensajesSinLeer)));
  }

  actualizarSolicitudes(solicitudes: ConexionProfesional[]): void {
    const listado = solicitudes ?? [];
    this.solicitudesSubject.next(listado);
    this.solicitudesPendientesSubject.next(listado.filter(s => s.estado === 'Pendiente' && !s.solicitudEnviadaPorMi).length);
    this.actualizarTotal();
  }

  actualizar(): void { this.actualizarSubject.next(); }
  actualizarChat(): void { this.actualizarChatSubject.next(); }

  actualizarMensajesSinLeer(cantidad: number): void {
    const total = Number.isFinite(cantidad) ? Math.max(0, Math.floor(cantidad)) : 0;
    this.mensajesSinLeerSubject.next(total);
    this.actualizarTotal();
  }

  private actualizarTotal(): void {
    this.totalSubject.next(this.solicitudesPendientesSubject.value + this.mensajesSinLeerSubject.value);
  }

  detener(): void {
    this.suscripcion?.unsubscribe();
    this.suscripcion = null;
    this.solicitudesSubject.next([]);
    this.solicitudesPendientesSubject.next(0);
    this.mensajesSinLeerSubject.next(0);
    this.totalSubject.next(0);
  }
}
