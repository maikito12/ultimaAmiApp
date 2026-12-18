import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { BehaviorSubject, Subject, Subscription, merge, of, timer, switchMap, catchError, map, distinctUntilChanged } from 'rxjs';
import { environmentProduccion } from '../../environments/environment';

export interface PerfilRedSecretaria {
  esSecretaria: boolean;
  identidadId: string;
  nombre: string;
  organizacion: string | null;
  visibleEnRed: boolean;
  fotoUrl: string | null;
  tieneFoto: boolean;
  nickname: string | null;
}
export interface PersonaRedSecretaria {
  id: string;
  nombre: string;
  organizacion: string | null;
  nickname: string | null;
  fotoUrl: string | null;
  rol: 'Secretaria' | 'Profesional';
}
export interface ConexionRedSecretaria {
  id: string;
  persona: PersonaRedSecretaria;
  estado: 'Pendiente' | 'Aceptada' | 'Rechazada' | 'Cancelada' | 'Eliminada';
  solicitudEnviadaPorMi: boolean;
  bloqueadaPorMi: boolean;
  puedeEnviar: boolean;
  mensajesSinLeer: number;
  ultimoMensaje: string | null;
  ultimoMensajeAt: string | null;
}
export interface MensajeRedSecretaria {
  id: string; conexionId: string; clienteMensajeId: string;
  contenido: string; enviadoPorMi: boolean; createdAt: string; leidoAt: string | null;
}
export interface HistorialRedSecretaria {
  mensajes: MensajeRedSecretaria[]; hayMas: boolean; antesDeMensajeId: string | null;
}
export type AccionRedSecretaria = 'Aceptar' | 'Rechazar' | 'Cancelar' | 'Eliminar' | 'Bloquear' | 'Desbloquear';
export interface ResumenRedSecretaria { mensajesSinLeer: number; solicitudesPendientes: number; }

@Injectable({providedIn: 'root'})
export class RedSecretariaService {
  private readonly api = `${environmentProduccion.apiUrl}/red-secretaria`;
  private readonly totalSubject = new BehaviorSubject(0);
  readonly total$ = this.totalSubject.asObservable().pipe(distinctUntilChanged());
  private readonly actualizar$ = new Subject<void>();
  private suscripcion?: Subscription;
  constructor(private readonly http: HttpClient) {}
  perfil() { return this.http.get<PerfilRedSecretaria>(`${this.api}/perfil`); }
  nicknameDisponible(nickname: string) {
    return this.http.get<{disponible: boolean}>(`${this.api}/nickname/disponibilidad`, {
      params: new HttpParams().set('nickname', nickname)
    });
  }
  actualizarNickname(nickname: string) {
    return this.http.put<PerfilRedSecretaria>(`${this.api}/perfil/nickname`, {nickname});
  }
  visibilidad(visibleEnRed: boolean) {
    return this.http.put<PerfilRedSecretaria>(`${this.api}/perfil/visibilidad`, {visibleEnRed});
  }
  subirFoto(archivo: File) {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return this.http.put<PerfilRedSecretaria>(`${this.api}/perfil/foto`, datos);
  }
  quitarFoto() { return this.http.delete<PerfilRedSecretaria>(`${this.api}/perfil/foto`); }
  buscar(busqueda: string, pagina = 1) {
    return this.http.get<PersonaRedSecretaria[]>(`${this.api}/buscar`, {
      params: new HttpParams().set('busqueda', busqueda).set('pagina', pagina)
    });
  }
  contactos(pagina = 1) {
    return this.http.get<ConexionRedSecretaria[]>(`${this.api}/contactos`, { params: new HttpParams().set('pagina', pagina) });
  }
  solicitar(destinoId: string) { return this.http.post<{id: string}>(`${this.api}/solicitudes`, {destinoId}); }
  estado(id: string, accion: AccionRedSecretaria) {
    return this.http.put<{success: boolean}>(`${this.api}/conexiones/${id}/estado`, {accion});
  }
  mensajes(id: string, antes?: string | null) {
    let params = new HttpParams().set('cantidad', 30);
    if (antes) params = params.set('antesDeMensajeId', antes);
    return this.http.get<HistorialRedSecretaria>(`${this.api}/conexiones/${id}/mensajes`, {params});
  }
  enviar(id: string, clienteMensajeId: string, contenido: string) {
    return this.http.post<MensajeRedSecretaria>(`${this.api}/conexiones/${id}/mensajes`, {clienteMensajeId, contenido});
  }
  leidos(id: string, mensajeIds: string[]) {
    return this.http.put<{mensajesMarcados: number}>(`${this.api}/conexiones/${id}/leidos`, {mensajeIds});
  }
  resumen() { return this.http.get<ResumenRedSecretaria>(`${this.api}/resumen`); }
  iniciarContador(): void {
    if (this.suscripcion && !this.suscripcion.closed) return;
    this.suscripcion = merge(timer(0, 25000), this.actualizar$).pipe(
      switchMap(() => this.resumen().pipe(
        map(r => r.mensajesSinLeer + r.solicitudesPendientes),
        catchError(() => of(0))
      ))
    ).subscribe(n => this.totalSubject.next(n));
  }
  actualizarContador(): void { this.actualizar$.next(); }
  detenerContador(): void { this.suscripcion?.unsubscribe(); this.suscripcion = undefined; this.totalSubject.next(0); }
}
