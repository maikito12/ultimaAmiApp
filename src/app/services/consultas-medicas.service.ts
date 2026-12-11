
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environmentProduccion } from '../../environments/environment';


// ==========================================
// INTERFACES
// ==========================================

export interface ConsultaMedicaArchivo {
  id: string;
  consultaMedicaId: string;
  nombreArchivo: string;
  tipoArchivo?: string | null;
  url: string;
  createdAt: string;

  compartirConEquipo?: boolean;
}

export interface ConsultaMedicaAdenda {
  id: string;
  contenido: string;
  createdAt: string;
  profesionalOrganizacionId: string;
  profesionalNombre: string;

  compartirConEquipo?: boolean;
}

export interface ConsultaMedica {
  id: string;
  turnoId: string | null;
  pacienteId: string;
  profesionalOrganizacionId: string;
  profesionalEspecialidadId: string;

  fecha: string;
  estado: number;
  cerradaAt?: string | null;

  adendas: ConsultaMedicaAdenda[];

  profesionalNombre: string;
  especialidadNombre: string;

  motivoConsulta?: string | null;
  diagnostico?: string | null;
  tratamiento?: string | null;
  indicaciones?: string | null;
  proximoControl?: string | null;

  datosConsulta?: Record<string, any> | null;

  // ==========================================
  // HISTORIA CLÍNICA INTERDISCIPLINARIA
  // ==========================================

  notasPrivadas?: string | null;
  resumenCompartido?: string | null;
  recomendacionesCompartidas?: string | null;

  compartirConEquipo?: boolean;
  compartirContenidoClinico?: boolean;

  esConsultaPropia?: boolean;
  puedeEditar?: boolean;
// Continuidad clínica entre organizaciones
organizacionOrigenId?: string;
organizacionOrigenNombre?: string;
esDeOtraOrganizacion?: boolean;
  archivos: ConsultaMedicaArchivo[];
}

export interface GuardarConsultaMedica {
  turnoId?: string | null;

  motivoConsulta?: string | null;
  diagnostico?: string | null;
  tratamiento?: string | null;
  indicaciones?: string | null;
  proximoControl?: string | null;

  datosConsulta?: Record<string, any> | null;

  // Privacidad y contenido compartido

  notasPrivadas?: string | null;
  resumenCompartido?: string | null;
  recomendacionesCompartidas?: string | null;

  compartirConEquipo?: boolean;
  compartirContenidoClinico?: boolean;
}

export interface CrearConsultaManual {
  pacienteId: string;
  profesionalEspecialidadId: string;

  motivoConsulta?: string | null;
  diagnostico?: string | null;
  tratamiento?: string | null;
  indicaciones?: string | null;
  proximoControl?: string | null;

  datosConsulta?: Record<string, any> | null;

  // Privacidad y contenido compartido

  notasPrivadas?: string | null;
  resumenCompartido?: string | null;
  recomendacionesCompartidas?: string | null;

  compartirConEquipo?: boolean;
  compartirContenidoClinico?: boolean;
}

export interface ConsultaManualEspecialidad {
  profesionalEspecialidadId: string;
  especialidadId: string;
  nombre: string;
}

export interface ConsultaManualContexto {
  profesionalOrganizacionId: string;
  profesionalNombre: string;
  especialidades: ConsultaManualEspecialidad[];
}

export interface RespuestaOperacionClinica {
  success: boolean;
  message: string;
}

// ==========================================
// SERVICIO
// ==========================================

@Injectable({
  providedIn: 'root'
})
export class ConsultasMedicasService {

  private readonly URL_BASE =
    `${environmentProduccion.apiUrl}/ConsultasMedicas`;

  private readonly URL_ARCHIVOS =
    `${this.URL_BASE}/archivos`;

  constructor(
    private readonly http: HttpClient
  ) {}

  // ==========================================
  // HISTORIA DEL PACIENTE
  // ==========================================

  obtenerPorPaciente(
    pacienteId: string
  ): Observable<ConsultaMedica[]> {

    return this.http.get<ConsultaMedica[]>(
      `${this.URL_BASE}/paciente/${pacienteId}`
    );
  }

  // ==========================================
  // CONTEXTO PARA EVOLUCIÓN MANUAL
  // ==========================================

  obtenerContextoManual():
    Observable<ConsultaManualContexto> {

    return this.http.get<ConsultaManualContexto>(
      `${this.URL_BASE}/manual/contexto`
    );
  }

  // ==========================================
  // DETALLE
  // ==========================================

  obtenerPorId(
    consultaId: string
  ): Observable<ConsultaMedica> {

    return this.http.get<ConsultaMedica>(
      `${this.URL_BASE}/${consultaId}`
    );
  }

  // ==========================================
  // CREAR DESDE TURNO
  // ==========================================

  crear(
    consulta: GuardarConsultaMedica
  ): Observable<ConsultaMedica> {

    return this.http.post<ConsultaMedica>(
      this.URL_BASE,
      consulta
    );
  }

  // ==========================================
  // CREAR MANUAL DESDE PACIENTE
  // ==========================================

  crearManual(
    consulta: CrearConsultaManual
  ): Observable<ConsultaMedica> {

    return this.http.post<ConsultaMedica>(
      `${this.URL_BASE}/manual`,
      consulta
    );
  }

  // ==========================================
  // ACTUALIZAR CONSULTA
  // ==========================================

  actualizar(
    consultaId: string,
    consulta: GuardarConsultaMedica
  ): Observable<ConsultaMedica> {

    return this.http.put<ConsultaMedica>(
      `${this.URL_BASE}/${consultaId}`,
      consulta
    );
  }

  // ==========================================
  // FINALIZAR / CERRAR CONSULTA
  // ==========================================

  cerrar(
    consultaId: string
  ): Observable<ConsultaMedica> {

    return this.http.post<ConsultaMedica>(
      `${this.URL_BASE}/${consultaId}/cerrar`,
      {}
    );
  }

  // ==========================================
  // ADENDAS
  // ==========================================

  crearAdenda(
    consultaId: string,
    contenido: string,
    compartirConEquipo: boolean = false
  ): Observable<RespuestaOperacionClinica> {

    return this.http.post<RespuestaOperacionClinica>(
      `${this.URL_BASE}/${consultaId}/adendas`,
      {
        contenido,
        compartirConEquipo
      }
    );
  }

  // ==========================================
  // ELIMINAR / BAJA LÓGICA
  // ==========================================

  eliminar(
    consultaId: string
  ): Observable<void> {

    return this.http.delete<void>(
      `${this.URL_BASE}/${consultaId}`
    );
  }

  // ==========================================
  // SUBIR ARCHIVOS
  // ==========================================

  subirArchivo(
    consultaMedicaId: string,
    archivo: File
  ): Observable<ConsultaMedicaArchivo> {

    const formData = new FormData();

    formData.append(
      'ConsultaMedicaId',
      consultaMedicaId
    );

    formData.append(
      'Archivo',
      archivo,
      archivo.name
    );

    return this.http.post<ConsultaMedicaArchivo>(
      this.URL_ARCHIVOS,
      formData
    );
  }

  // ==========================================
  // OBTENER ARCHIVOS
  // ==========================================

  obtenerArchivos(
    consultaMedicaId: string
  ): Observable<ConsultaMedicaArchivo[]> {

    return this.http.get<ConsultaMedicaArchivo[]>(
      `${this.URL_ARCHIVOS}/${consultaMedicaId}`
    );
  }

  // ==========================================
  // RENOMBRAR ARCHIVO
  // ==========================================

  renombrarArchivo(
    archivoId: string,
    nombreArchivo: string
  ): Observable<ConsultaMedicaArchivo> {

    return this.http.put<ConsultaMedicaArchivo>(
      `${this.URL_ARCHIVOS}/${archivoId}/nombre`,
      {
        nombreArchivo
      }
    );
  }

  // ==========================================
  // ELIMINAR ARCHIVO
  // ==========================================

  eliminarArchivo(
    archivoId: string
  ): Observable<void> {

    return this.http.delete<void>(
      `${this.URL_ARCHIVOS}/${archivoId}`
    );
  }

  // ==========================================
  // VISIBILIDAD INTERDISCIPLINARIA
  // CONSULTA COMPLETA
  // ==========================================

  actualizarVisibilidad(
    consultaId: string,
    compartir: boolean
  ): Observable<RespuestaOperacionClinica> {

    return this.http.patch<RespuestaOperacionClinica>(
      `${this.URL_BASE}/${consultaId}/visibilidad`,
      {
        compartirConEquipo: compartir,
        compartirContenidoClinico: compartir
      }
    );
  }

  // ==========================================
  // VISIBILIDAD DE ARCHIVOS
  // ==========================================

  actualizarVisibilidadArchivo(
    consultaId: string,
    archivoId: string,
    compartir: boolean
  ): Observable<RespuestaOperacionClinica> {

    return this.http.patch<RespuestaOperacionClinica>(
      `${this.URL_BASE}/${consultaId}/archivos/${archivoId}/visibilidad`,
      {
        compartirConEquipo: compartir
      }
    );
  }

  // ==========================================
  // VISIBILIDAD DE ADENDAS
  // ==========================================

  actualizarVisibilidadAdenda(
    consultaId: string,
    adendaId: string,
    compartir: boolean
  ): Observable<RespuestaOperacionClinica> {

    return this.http.patch<RespuestaOperacionClinica>(
      `${this.URL_BASE}/${consultaId}/adendas/${adendaId}/visibilidad`,
      {
        compartirConEquipo: compartir
      }
    );
  }
}
