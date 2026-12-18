
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';



import {
  AutorizacionIncorporacionExterna,
  EstadoIncorporacionExternaResponse,
  IncorporarPacienteExternoPayload,
  IncorporacionExternaResultado,
  RevocarIncorporacionExternaPayload
} from '../models/paciente-incorporacion-externa.models';
import { environmentProduccion } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class PacienteIncorporacionExternaService {

  private readonly URL_BASE =
    `${environmentProduccion.apiUrl.replace(/\/$/, '')}/historias-clinicas-compartidas`;

  constructor(private http: HttpClient) {}

  obtenerAutorizacion():
    Observable<AutorizacionIncorporacionExterna> {

    return this.http.get<AutorizacionIncorporacionExterna>(
      `${this.URL_BASE}/incorporaciones/autorizacion`
    );
  }

  obtenerEstado(
    comparticionId: string
  ): Observable<EstadoIncorporacionExternaResponse> {

    return this.http.get<EstadoIncorporacionExternaResponse>(
      `${this.URL_BASE}/${comparticionId}/incorporacion`
    );
  }

  incorporar(
    datos: IncorporarPacienteExternoPayload
  ): Observable<IncorporacionExternaResultado> {

    return this.http.post<IncorporacionExternaResultado>(
      `${this.URL_BASE}/incorporaciones`,
      datos
    );
  }

  revocar(
    incorporacionId: string,
    datos: RevocarIncorporacionExternaPayload
  ): Observable<{ success: boolean; message: string }> {

    return this.http.put<{ success: boolean; message: string }>(
      `${this.URL_BASE}/incorporaciones/${incorporacionId}/revocar`,
      datos
    );
  }
}
