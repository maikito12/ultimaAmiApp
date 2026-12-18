import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ConversacionProfesional,
  MensajeProfesional,
  HistorialChatProfesional,
  LecturaChatProfesional,
  ContadorChatProfesional,
  IniciarConversacionPayload,
  EnviarMensajeProfesionalPayload,
  EnviarMensajeConArchivosPayload,
  MarcarMensajesLeidosPayload
} from '../models/chat-profesional.models';
import { environmentProduccion } from '../../environments/environment';



@Injectable({ providedIn: 'root' })
export class ChatProfesionalService {
  private readonly api = `${environmentProduccion.apiUrl}/chat-profesional`;

  constructor(private readonly http: HttpClient) {}

  obtenerConversaciones(): Observable<ConversacionProfesional[]> {
    return this.http.get<ConversacionProfesional[]>(`${this.api}/conversaciones`);
  }

  iniciarConversacion(profesionalId: string): Observable<ConversacionProfesional> {
    const payload: IniciarConversacionPayload = { profesionalId };
    return this.http.post<ConversacionProfesional>(`${this.api}/conversaciones`, payload);
  }

  obtenerMensajes(conversacionId: string, antesDeMensajeId: string | null = null,
    cantidad = 30): Observable<HistorialChatProfesional> {
    let params = new HttpParams().set('cantidad', cantidad);
    if (antesDeMensajeId) {
      params = params.set('antesDeMensajeId', antesDeMensajeId);
    }
    return this.http.get<HistorialChatProfesional>(
      `${this.api}/conversaciones/${conversacionId}/mensajes`, { params });
  }

  // El componente debe conservar clienteMensajeId al reintentar el mismo envío.
  enviarMensaje(conversacionId: string,
    payload: EnviarMensajeProfesionalPayload): Observable<MensajeProfesional> {
    return this.http.post<MensajeProfesional>(
      `${this.api}/conversaciones/${conversacionId}/mensajes`, payload);
  }

  enviarMensajeConArchivos(conversacionId: string,
    payload: EnviarMensajeConArchivosPayload): Observable<MensajeProfesional> {
    const form = new FormData();
    form.append('ClienteMensajeId', payload.clienteMensajeId);
    form.append('Contenido', payload.contenido ?? '');
    for (const archivo of payload.archivos) {
      form.append('Archivos', archivo, archivo.name);
    }
    return this.http.post<MensajeProfesional>(
      `${this.api}/conversaciones/${conversacionId}/mensajes/archivos`, form);
  }

  descargarArchivo(conversacionId: string, archivoId: string): Observable<Blob> {
    return this.http.get(
      `${this.api}/conversaciones/${conversacionId}/archivos/${archivoId}`,
      { responseType: 'blob' });
  }

  marcarLeidos(conversacionId: string, hastaMensajeId: string): Observable<LecturaChatProfesional> {
    const payload: MarcarMensajesLeidosPayload = { hastaMensajeId };
    return this.http.put<LecturaChatProfesional>(
      `${this.api}/conversaciones/${conversacionId}/leidos`, payload);
  }

  obtenerContador(): Observable<ContadorChatProfesional> {
    return this.http.get<ContadorChatProfesional>(`${this.api}/contador`);
  }
}
