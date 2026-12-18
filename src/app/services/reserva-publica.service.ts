import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environmentProduccion } from '../../environments/environment';



export type ModalidadReserva = 0 | 1; // Presencial = 0, Virtual = 1

export type EstadoDisponibilidadPublica = 'muchos' | 'pocos' | 'sin-turnos' | 'sin-atencion';

export interface DisponibilidadDiaPublica {
  fecha: string;
  estado: EstadoDisponibilidadPublica;
  cantidadTurnos: number;
  fueraDeRango: boolean;
  horarios: string[];
  cuposPorHorario?: Record<string, number>;
}

export interface AutorizacionesReservaPublica {
  organizacionId: string;
  nombreOrganizacion: string;
  cumpleanosDisponible: boolean;
  organizacionEmisoraCumpleanosId: string | null;
  nombreEmisorCumpleanos: string | null;
  versionConsentimientoCumpleanos: string;
  intercambioClinicoInternoDisponible: boolean;
  versionAutorizacionIntercambioClinicoInterno: string;
}

export interface CrearReservaPublicaPayload {
  profesionalOrganizacionId: string;
  profesionalEspecialidadId: string;
  sucursalId: string | null;
  modalidad?: ModalidadReserva;
  fecha: string;
  hora: string;
  nombre: string;
  apellido: string;
  dni: string;
  genero: string | null;
  email: string | null;
  telefono: string | null;
  fechaNacimiento: string | null;
  obraSocialId: string | null;
  obraSocialNombre: string | null;
  numeroAfiliado: string | null;
  atencionParticular: boolean;
  motivoConsulta: string | null;
  observaciones: string | null;
  aceptaCondicionesReservaYPrivacidad: boolean;
  profesionalMotivoConsultaId?: string | null;
  autorizaCumpleanos?: boolean;
  autorizaIntercambioClinicoInterno?: boolean;
  organizacionEmisoraCumpleanosId?: string | null;
  versionConsentimientoCumpleanos?: string | null;
  versionAutorizacionIntercambioClinicoInterno?: string | null;
}

export interface CrearReservaPublicaRespuesta {
  ok: boolean;
  turnoId: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado: string;
  requiereConfirmacion: boolean;
  message: string;
}

export interface DisponibilidadMesPublica {
  anio: number;
  mes: number;
  duracionTurno: number;
  diasMaximosAnticipacion: number;
  dias: DisponibilidadDiaPublica[];
}

export interface ConfiguracionReservaPublica {
  permitirReservaOnline: boolean;
  diasMaximosAnticipacion: number;
  permitirElegirProfesional: boolean;
  permitirElegirSucursal: boolean;
  requiereConfirmacion: boolean;
  solicitarDni: boolean;
  solicitarEmail: boolean;
  solicitarTelefono: boolean;
  solicitarFechaNacimiento: boolean;
  solicitarObraSocial: boolean;
  solicitarMotivoConsulta: boolean;
  solicitarObservaciones: boolean;
  tituloReserva: string | null;
  descripcionReserva: string | null;
}

export interface EspecialidadPublica {
  id: string;
  nombre: string;
  color: string | null;
  icono: string | null;
}

export interface ObraSocialReservaPublica {
  id: string;
  nombre: string;
  siglas: string | null;
}

export interface SucursalReservaPublica {
  id: string;
  organizacionId?: string;
  nombreOrganizacion?: string;
  organizacionSlug?: string;
  profesionalSucursalId?: string;
  profesionalOrganizacionId?: string;
  profesionalEspecialidadId?: string;
  esExterna?: boolean;
  duracionTurno?: number;
  nombre: string;
  calle: string;
  altura: string;
  pisoDepto: string | null;
  ciudad: string;
  fotoUrl: string | null;
  latitud: number | null;
  longitud: number | null;
  direccion: string;
  configuracionReserva?: ConfiguracionReservaPublica | null;
  obrasSociales?: ObraSocialReservaPublica[];
}

export interface ProfesionalReservaPublica {
  profesionalId: string;
  profesionalOrganizacionId: string;
  profesionalEspecialidadId: string;
  organizacionOrigenId?: string;
  nombre: string;
  matricula: string | null;
  slug: string | null;
  fotoUrl: string | null;
  descripcion: string | null;
  especialidadId: string;
  especialidad: string;
  duracionTurno: number;
  sucursales: SucursalReservaPublica[];
  obrasSociales: ObraSocialReservaPublica[];
  tieneSucursalesExternas?: boolean;
  permitePresencial?: boolean;
  permiteVirtual?: boolean;
}

export interface ReservaPublicaInicial {
  organizacionId: string;
  nombre: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  colorPrincipal: string;
  colorSecundario: string;
  configuracion: ConfiguracionReservaPublica;
  especialidades: EspecialidadPublica[];
  obrasSociales: ObraSocialReservaPublica[];
}

@Injectable({ providedIn: 'root' })
export class ReservaPublicaService {
  private readonly baseUrl = `${environmentProduccion.apiUrl}/publico/reserva`;
  constructor(private http: HttpClient) {}

  obtenerInicial(slug: string): Observable<ReservaPublicaInicial> {
    return this.http.get<ReservaPublicaInicial>(`${this.baseUrl}/${encodeURIComponent(slug)}`);
  }

  obtenerProfesionales(slug: string, especialidadId: string): Observable<ProfesionalReservaPublica[]> {
    const params = new HttpParams().set('especialidadId', especialidadId);
    return this.http.get<ProfesionalReservaPublica[]>(`${this.baseUrl}/${encodeURIComponent(slug)}/profesionales`, { params });
  }

  obtenerDisponibilidad(
    slug: string,
    profesionalOrganizacionId: string,
    profesionalEspecialidadId: string,
    sucursalId: string | null,
    anio: number,
    mes: number,
    profesionalMotivoConsultaId?: string | null,
    modalidad: ModalidadReserva = 0
  ): Observable<DisponibilidadMesPublica> {
    let params = new HttpParams()
      .set('profesionalOrganizacionId', profesionalOrganizacionId)
      .set('profesionalEspecialidadId', profesionalEspecialidadId)
      .set('modalidad', String(modalidad))
      .set('anio', String(anio))
      .set('mes', String(mes));
    if (sucursalId && modalidad === 0) params = params.set('sucursalId', sucursalId);
    if (profesionalMotivoConsultaId) {
      params = params.set('motivoConsultaId', profesionalMotivoConsultaId);
    }
    return this.http.get<DisponibilidadMesPublica>(`${this.baseUrl}/${encodeURIComponent(slug)}/disponibilidad`, { params });
  }

  // Usar las relaciones de la sucursal seleccionada, incluso si es externa.
  obtenerAutorizaciones(
    slug: string,
    profesionalOrganizacionId: string,
    profesionalEspecialidadId: string,
    sucursalId: string | null,
    modalidad: ModalidadReserva = 0
  ): Observable<AutorizacionesReservaPublica> {
    let params = new HttpParams()
      .set('profesionalOrganizacionId', profesionalOrganizacionId)
      .set('profesionalEspecialidadId', profesionalEspecialidadId)
      .set('modalidad', String(modalidad));
    if (sucursalId && modalidad === 0) params = params.set('sucursalId', sucursalId);
    return this.http.get<AutorizacionesReservaPublica>(`${this.baseUrl}/${encodeURIComponent(slug)}/autorizaciones`, { params });
  }

  crearTurno(slug: string, payload: CrearReservaPublicaPayload): Observable<CrearReservaPublicaRespuesta> {
    return this.http.post<CrearReservaPublicaRespuesta>(`${this.baseUrl}/${encodeURIComponent(slug)}/turno`, payload);
  }
}
