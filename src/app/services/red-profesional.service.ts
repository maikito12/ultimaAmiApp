import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { PerfilRedProfesional, ActualizarPerfilRedPayload, ProfesionalRed, ConexionProfesional, BloqueoProfesional, DisponibilidadNickname } from '../models/red-profesional.models';
import { environmentProduccion } from '../../environments/environment';



@Injectable({ providedIn: 'root' })
export class RedProfesionalService {
  private readonly api = `${environmentProduccion.apiUrl}/red-profesional`;
  constructor(private readonly http: HttpClient) {}
  obtenerMiPerfil(): Observable<PerfilRedProfesional> {
    return this.http.get<PerfilRedProfesional>(`${this.api}/perfil`);
  }
  actualizarPerfil(payload: ActualizarPerfilRedPayload): Observable<PerfilRedProfesional> {
    return this.http.put<PerfilRedProfesional>(`${this.api}/perfil`, payload);
  }
  nicknameDisponible(nickname: string): Observable<DisponibilidadNickname> {
    return this.http.get<DisponibilidadNickname>(`${this.api}/nickname/disponibilidad`, { params: new HttpParams().set('nickname', nickname) });
  }
  buscarProfesionales(busqueda: string, pagina = 1, cantidad = 20): Observable<ProfesionalRed[]> {
    const params = new HttpParams().set('busqueda', busqueda).set('pagina', pagina).set('cantidad', cantidad);
    return this.http.get<ProfesionalRed[]>(`${this.api}/buscar`, { params });
  }
  obtenerSolicitudes(): Observable<ConexionProfesional[]> {
    return this.http.get<ConexionProfesional[]>(`${this.api}/solicitudes`);
  }
  enviarSolicitud(profesionalId: string): Observable<ConexionProfesional> {
    return this.http.post<ConexionProfesional>(`${this.api}/solicitudes`, { profesionalId });
  }
  aceptarSolicitud(id: string): Observable<ConexionProfesional> {
    return this.http.put<ConexionProfesional>(`${this.api}/solicitudes/${id}/aceptar`, {});
  }
  rechazarSolicitud(id: string): Observable<void> {
    return this.http.put<void>(`${this.api}/solicitudes/${id}/rechazar`, {});
  }
  cancelarSolicitud(id: string): Observable<void> {
    return this.http.put<void>(`${this.api}/solicitudes/${id}/cancelar`, {});
  }
  obtenerContactos(): Observable<ConexionProfesional[]> {
    return this.http.get<ConexionProfesional[]>(`${this.api}/contactos`);
  }
  eliminarConexion(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/contactos/${id}`);
  }
  obtenerBloqueados(): Observable<BloqueoProfesional[]> {
    return this.http.get<BloqueoProfesional[]>(`${this.api}/bloqueos`);
  }
  bloquearProfesional(id: string): Observable<void> {
    return this.http.post<void>(`${this.api}/bloqueos/${id}`, {});
  }
  desbloquearProfesional(id: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/bloqueos/${id}`);
  }
}
