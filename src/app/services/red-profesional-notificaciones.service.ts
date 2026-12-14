import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Subject, EMPTY, merge, of, debounceTime, switchMap, catchError, distinctUntilChanged, Subscription, forkJoin, map, tap, Observable } from 'rxjs';
import { RedProfesionalService } from './red-profesional.service';
import { SignalrService } from './signalr.service';
import { ConexionProfesional } from '../models/red-profesional.models';
import { environmentProduccion } from '../../environments/environment';



interface ContadoresRed {
  mensajesSinLeer: number;
  solicitudesPendientes?: number;
}

@Injectable({ providedIn: 'root' })
export class RedProfesionalNotificacionesService {
  private readonly redProfesionalService = inject(RedProfesionalService);
  private readonly signalrService = inject(SignalrService);
  private readonly http = inject(HttpClient);
  private suscripcion: Subscription | null = null;
  private readonly solicitudesSubject = new BehaviorSubject<ConexionProfesional[]>([]);
  readonly solicitudes$ = new Observable<ConexionProfesional[]>(destino => {
    const sub = this.solicitudesSubject.subscribe(lista => destino.next(lista));
    return () => {
      sub.unsubscribe();
      if (!this.solicitudesSubject.observed) this.solicitudesSubject.next([]);
    };
  });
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
    // Solo Red profesional consume los datos de cada solicitud.
    suscripcion.add(merge(of(undefined), this.actualizarSubject, this.signalrService.redProfesionalActualizada$).pipe(
      debounceTime(150),
      switchMap(() => this.solicitudesSubject.observed
        ? this.redProfesionalService.obtenerSolicitudes().pipe(
            catchError(error => {
              if (error?.status === 401 || error?.status === 403) this.actualizarSolicitudes([]);
              else console.warn('No se pudieron actualizar las solicitudes.', error);
              return EMPTY;
            })
          )
        : EMPTY)
    ).subscribe(lista => this.actualizarSolicitudes(lista)));

    // Una reconexión puede emitir ambos eventos. Si llega un mensaje durante
    // la consulta, el siguiente intento sigue incluyendo los avisos pendientes.
    let versionRed = 0;
    let versionRecibida = -1;
    suscripcion.add(merge(
      of(undefined),
      this.actualizarChatSubject,
      this.signalrService.chatProfesionalActualizado$,
      this.signalrService.redProfesionalActualizada$.pipe(tap(() => versionRed++))
    ).pipe(
      debounceTime(150),
      switchMap(() => {
        const version = versionRed;
        const incluirRed = version !== versionRecibida && !this.solicitudesSubject.observed;
        const consulta = incluirRed ? this.resumen() : this.contadorChat();
        return consulta.pipe(
          tap(() => versionRecibida = version),
          catchError(error => {
            if (error?.status === 401 || error?.status === 403) {
              this.actualizarMensajesSinLeer(0);
              if (incluirRed) this.actualizarSolicitudes([]);
            } else console.warn('No se pudieron actualizar los contadores.', error);
            return EMPTY;
          })
        );
      })
    ).subscribe(r => {
      if (r.solicitudesPendientes !== undefined && !this.solicitudesSubject.observed) {
        this.solicitudesPendientesSubject.next(r.solicitudesPendientes);
      }
      this.actualizarMensajesSinLeer(r.mensajesSinLeer);
    }));
  }

  private contadorChat(): Observable<ContadoresRed> {
    return this.http.get<ContadoresRed>(`${environmentProduccion.apiUrl}/chat-profesional/contador`);
  }

  private resumen(): Observable<ContadoresRed> {
    return this.http.get<ContadoresRed>(`${environmentProduccion.apiUrl}/red-profesional/resumen`).pipe(
      catchError(error => {
        if (error?.status !== 404 && error?.status !== 405) throw error;
        // Compatibilidad durante un despliegue escalonado.
        return forkJoin({
          contador: this.contadorChat(),
          lista: this.redProfesionalService.obtenerSolicitudes()
        }).pipe(map(({ contador, lista }) => ({
          mensajesSinLeer: contador.mensajesSinLeer,
          solicitudesPendientes: this.contarRecibidas(lista)
        })));
      })
    );
  }

  private contarRecibidas(lista: ConexionProfesional[]): number {
    return lista.filter(s => s.estado === 'Pendiente' && !s.solicitudEnviadaPorMi).length;
  }

  actualizarSolicitudes(solicitudes: ConexionProfesional[]): void {
    const listado = solicitudes ?? [];
    if (this.solicitudesSubject.observed) this.solicitudesSubject.next(listado);
    this.solicitudesPendientesSubject.next(this.contarRecibidas(listado));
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
