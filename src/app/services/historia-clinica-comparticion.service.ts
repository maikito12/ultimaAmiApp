
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';



import {
  AutorizacionComparticion,
  CompartirHistoriaClinicaPayload,
  ComparticionCreada,
  HistoriaClinicaCompartida,
  HistoriaClinicaCompartidaDetalle,
  RevocarHistoriaClinicaPayload,
  RespuestaRevocacionClinica
} from '../models/historia-clinica-comparticion.models';
import { environmentProduccion } from '../../environments/environment';


@Injectable({
  providedIn: 'root'
})
export class HistoriaClinicaComparticionService {

  private readonly URL_BASE =
    `${environmentProduccion.apiUrl.replace(/\/$/, '')}/historias-clinicas-compartidas`;

  constructor(private http: HttpClient) {}

  // ==========================================
  // AUTORIZACIÓN DEL PACIENTE
  // ==========================================

  obtenerAutorizacion():
    Observable<AutorizacionComparticion> {

    return this.http.get<AutorizacionComparticion>(
      `${this.URL_BASE}/autorizacion`
    );
  }

  // ==========================================
  // COMPARTIR HISTORIA CLÍNICA
  // ==========================================

  compartir(
    datos: CompartirHistoriaClinicaPayload
  ): Observable<ComparticionCreada[]> {

    return this.http.post<ComparticionCreada[]>(
      this.URL_BASE,
      datos
    );
  }

  // ==========================================
  // HISTORIAS RECIBIDAS
  // ==========================================

  obtenerRecibidas():
    Observable<HistoriaClinicaCompartida[]> {

    return this.http.get<HistoriaClinicaCompartida[]>(
      `${this.URL_BASE}/recibidas`
    );
  }

  // ==========================================
  // HISTORIAS ENVIADAS
  // ==========================================

  obtenerEnviadas(
    pacienteId: string
  ): Observable<HistoriaClinicaCompartida[]> {

    return this.http.get<HistoriaClinicaCompartida[]>(
      `${this.URL_BASE}/enviadas/${pacienteId}`
    );
  }

  // ==========================================
  // DETALLE DE HISTORIA COMPARTIDA
  // ==========================================

  obtenerDetalle(
    comparticionId: string
  ): Observable<HistoriaClinicaCompartidaDetalle> {

    return this.http.get<HistoriaClinicaCompartidaDetalle>(
      `${this.URL_BASE}/${comparticionId}`
    );
  }

  // ==========================================
  // ARCHIVOS CLÍNICOS PRIVADOS
  // ==========================================

  obtenerArchivo(
    comparticionId: string,
    archivoId: string
  ): Observable<Blob> {

    return this.http.get(
      `${this.URL_BASE}/${comparticionId}/archivos/${archivoId}`,
      {
        responseType: 'blob'
      }
    );
  }

  // ==========================================
  // REVOCAR ACCESO
  // ==========================================

  revocar(
    comparticionId: string,
    datos: RevocarHistoriaClinicaPayload
  ): Observable<RespuestaRevocacionClinica> {

    return this.http.put<RespuestaRevocacionClinica>(
      `${this.URL_BASE}/${comparticionId}/revocar`,
      datos
    );
  }

  // ==========================================
  // HISTORIAS RECIBIDAS POR PACIENTE
  // ==========================================

  obtenerRecibidasPorPaciente(
    pacienteId: string
  ): Observable<HistoriaClinicaCompartida[]> {

    return this.http.get<HistoriaClinicaCompartida[]>(
      `${this.URL_BASE}/pacientes/${pacienteId}/recibidas`
    );
  }

  // ==========================================
  // CANTIDAD DE HISTORIAS RECIBIDAS POR PACIENTE
  // ==========================================

  obtenerCantidadRecibidasPorPaciente(
    pacienteId: string
  ): Observable<{ cantidad: number }> {

    return this.http.get<{ cantidad: number }>(
      `${this.URL_BASE}/pacientes/${pacienteId}/recibidas/cantidad`
    );
  }
}
