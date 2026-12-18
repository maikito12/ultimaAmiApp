import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { catchError, forkJoin, map, Observable, throwError } from 'rxjs';
import { environmentProduccion } from '../../environments/environment';






export interface MotivoConsultaInterno {
  id: string;
  nombre: string;
  precio: number | null;
  duracionMinutos: number | null;
  permitePresencial: boolean;
  permiteVirtual: boolean;
  precioVirtual: number | null;
  duracionVirtualMinutos: number | null;
  sucursalIds: string[];
}

export interface OpcionesTurnoInterno {
  atencionVirtualHabilitada: boolean;
  motivos: MotivoConsultaInterno[];
}

export interface SlotAgendaInterna {
  inicio: string;
  fin: string;
  disponible: boolean;
  capacidad: number;
  cuposLibres: number;
}

export interface DisponibilidadAgendaInterna {
  profesionalOrganizacionId: string;
  especialidadId: string;
  sucursalId: string | null;
  modalidad: 0 | 1;
  profesionalMotivoConsultaId: string | null;
  fecha: string;
}

export interface DisponibilidadSobreturnos {
  permitido: boolean;
  maxSobreturnosPorDia: number | null;
  utilizados: number;
  permitirFueraHorario: boolean;
}

@Injectable({ providedIn: 'root' })
export class TurnosService {
  private readonly URL_BASE = `${environmentProduccion.apiUrl}/Turnos`;

  constructor(private http: HttpClient) {}

  obtenerAgenda(filtro: any): Observable<any[]> {
    return this.http.post<any[]>(`${this.URL_BASE}/agenda`, filtro);
  }

  // El componente arma siete filtros consecutivos con los mismos criterios.
  obtenerAgendaSemanal(filtros: readonly { fecha: string }[]): Observable<any[][]> {
    if (filtros.length !== 7) {
      return throwError(() => new Error('Faltan fechas en la semana.'));
    }

    return this.http.post<any[][]>(`${this.URL_BASE}/agenda-semana`, filtros[0]).pipe(
      catchError(error => {
        // Durante un despliegue puede seguir activa la versión anterior de la API.
        if (error.status === 404 || error.status === 405) {
          return forkJoin(filtros.map(filtro => this.obtenerAgenda(filtro)));
        }
        return throwError(() => error);
      }),
      map(dias => {
        if (!Array.isArray(dias) || dias.length !== 7 || !dias.every(Array.isArray)) {
          throw new Error('Respuesta de agenda semanal incompleta.');
        }
        return dias;
      })
    );
  }

obtenerOcupacionGlobal(
  profesionalOrganizacionId: string,
  fecha: string
): Observable<{ horaInicio: string; horaFin: string }[]> {

  const params = new HttpParams()
    .set('profesionalOrganizacionId', profesionalOrganizacionId)
    .set('fecha', fecha);

  return this.http.get<
    { horaInicio: string; horaFin: string }[]
  >(`${this.URL_BASE}/ocupacion-global`, { params });
}
  obtenerDetalleTurno(turnoId: string): Observable<any> {
    return this.http.get<any>(`${this.URL_BASE}/${turnoId}`);
  }

  crearTurno(turno: any): Observable<any> {
    return this.http.post<any>(this.URL_BASE, turno);
  }

  actualizarTurno(turnoId: string, turno: any): Observable<any> {
    return this.http.put<any>(`${this.URL_BASE}/${turnoId}`, turno);
  }

  confirmarTurno(turnoId: string): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/confirmar`, {});
  }

  cancelarTurno(turnoId: string, motivo: string = ''): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/cancelar`, { motivo });
  }

  hacerCheckIn(turnoId: string): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/check-in`, {});
  }

  iniciarAtencion(turnoId: string): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/iniciar-atencion`, {});
  }

  finalizarAtencion(turnoId: string): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/finalizar`, {});
  }

  registrarNoAsistio(turnoId: string): Observable<any> {
    return this.http.post<any>(`${this.URL_BASE}/${turnoId}/no-asistio`, {});
  }

  eliminarTurno(turnoId: string): Observable<any> {
    return this.http.delete<any>(`${this.URL_BASE}/${turnoId}`);
  }

  obtenerDisponibilidadSobreturnos(profesionalOrganizacionId: string, fecha: string): Observable<DisponibilidadSobreturnos> {
    const params = new HttpParams()
      .set('profesionalOrganizacionId', profesionalOrganizacionId)
      .set('fecha', fecha);
    return this.http.get<DisponibilidadSobreturnos>(`${this.URL_BASE}/sobreturnos/disponibilidad`, { params });
  }

  obtenerOpcionesTurnoInterno(
    profesionalOrganizacionId: string,
    profesionalEspecialidadId: string
  ): Observable<OpcionesTurnoInterno> {
    const params = new HttpParams()
      .set('profesionalOrganizacionId', profesionalOrganizacionId)
      .set('profesionalEspecialidadId', profesionalEspecialidadId);
    return this.http.get<OpcionesTurnoInterno>(
      `${environmentProduccion.apiUrl}/turnos-internos/motivos/opciones`, { params });
  }

  obtenerDisponibilidadAgenda(filtro: DisponibilidadAgendaInterna): Observable<SlotAgendaInterna[]> {
    return this.http.post<SlotAgendaInterna[]>(`${environmentProduccion.apiUrl}/Agenda/disponibilidad`, filtro);
  }

  // Prestaciones: centralizamos la llamada HTTP en el servicio.
  obtenerMotivosInternos(
    profesionalOrganizacionId: string,
    profesionalEspecialidadId: string
  ): Observable<MotivoConsultaInterno[]> {
    const params = new HttpParams()
      .set('profesionalOrganizacionId', profesionalOrganizacionId)
      .set('profesionalEspecialidadId', profesionalEspecialidadId);

    return this.http.get<MotivoConsultaInterno[]>(
      `${environmentProduccion.apiUrl}/turnos-internos/motivos`,
      { params }
    );
  }

  
}
