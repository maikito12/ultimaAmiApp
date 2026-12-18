import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  OrganizacionDestinoPaciente,
  IncorporarPacientePayload,
  IncorporacionPacienteResultado,
  ConfirmarCoincidenciaPacientePayload,
  ConfirmarCoincidenciasPacientePayload,
  CoincidenciaPaciente,
  IncorporacionMasivaPacientesPayload,
  IncorporacionMasivaResultadoItem,
  RevocarPacienteVinculacionPayload
} from '../models/paciente-vinculacion.models';
import { environmentProduccion } from '../../environments/environment';


@Injectable({ providedIn: 'root' })
export class PacienteVinculacionService {
  private readonly baseUrl = `${environmentProduccion.apiUrl.replace(/\/$/, '')}/pacientes`;

  constructor(private readonly http: HttpClient) {}

  obtenerDestinos(pacienteId: string): Observable<OrganizacionDestinoPaciente[]> {
    return this.http.get<OrganizacionDestinoPaciente[]>(`${this.baseUrl}/${encodeURIComponent(pacienteId)}/vinculaciones/destinos`);
  }

  incorporar(pacienteId: string, datos: IncorporarPacientePayload): Observable<IncorporacionPacienteResultado> {
    return this.http.post<IncorporacionPacienteResultado>(`${this.baseUrl}/${encodeURIComponent(pacienteId)}/vinculaciones`, datos);
  }

  incorporarMasivo(datos: IncorporacionMasivaPacientesPayload): Observable<IncorporacionMasivaResultadoItem[]> {
    return this.http.post<IncorporacionMasivaResultadoItem[]>(`${this.baseUrl}/vinculaciones/masiva`, datos);
  }

  obtenerCoincidencia(turnoId: string): Observable<CoincidenciaPaciente> {
    return this.http.get<CoincidenciaPaciente>(`${this.baseUrl}/vinculaciones/turnos/${encodeURIComponent(turnoId)}/coincidencia`);
  }

  obtenerCoincidencias(turnoId: string, pacienteId: string): Observable<OrganizacionDestinoPaciente[]> {
    return this.http.get<OrganizacionDestinoPaciente[]>(`${this.baseUrl}/vinculaciones/turnos/${encodeURIComponent(turnoId)}/coincidencias`, { params: { pacienteId } });
  }

  confirmarCoincidencia(turnoId: string, datos: ConfirmarCoincidenciaPacientePayload): Observable<IncorporacionPacienteResultado> {
    return this.http.post<IncorporacionPacienteResultado>(`${this.baseUrl}/vinculaciones/turnos/${encodeURIComponent(turnoId)}/confirmar`, datos);
  }

  confirmarCoincidencias(turnoId: string, datos: ConfirmarCoincidenciasPacientePayload): Observable<IncorporacionPacienteResultado[]> {
    return this.http.post<IncorporacionPacienteResultado[]>(`${this.baseUrl}/vinculaciones/turnos/${encodeURIComponent(turnoId)}/confirmar-multiple`, datos);
  }

  revocar(vinculacionId: string, datos: RevocarPacienteVinculacionPayload): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/vinculaciones/${encodeURIComponent(vinculacionId)}/revocar`, datos);
  }
}
