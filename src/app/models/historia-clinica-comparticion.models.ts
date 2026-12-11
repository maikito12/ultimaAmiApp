export type DuracionComparticion = 7 | 30 | 90 | null;
export interface AutorizacionComparticion {
  textoAutorizacion: string;
  versionAutorizacion: string;
}
export interface CompartirHistoriaClinicaPayload {
  pacienteId: string;
  solicitudId: string;
  destinatariosIds: string[];
  consultasIds: string[];
  archivosIds: string[];
  duracionDias: DuracionComparticion;
  autorizacionPaciente: boolean;
  evidenciaReferencia?: string;
  autorizadaAt?: string;
  textoAutorizacion: string;
  versionAutorizacion: string;
}
export interface ComparticionCreada {
  comparticionId: string;
  destinatarioId: string;
  conversacionId: string;
  mensajeId: string;
  venceAt: string | null;
}
export interface HistoriaClinicaCompartida {
  id: string;
  mensajeId: string;
  pacienteId: string;
  pacienteNombre: string;
  remitenteId: string;
  remitenteNombre: string;
  destinatarioId: string;
  destinatarioNombre: string;
  organizacionNombre: string;
  cantidadEvoluciones: number;
  cantidadArchivos: number;
  createdAt: string;
  venceAt: string | null;
  revocadaAt: string | null;
  accesoVigente: boolean;
  puedeRevocar: boolean;
}
export interface HistoriaClinicaCompartidaDetalle {
  comparticion: HistoriaClinicaCompartida;
  evoluciones: EvolucionCompartida[];
}
export interface EvolucionCompartida {
  id: string;
  fecha: string;
  profesionalNombre: string;
  especialidadNombre: string;
  motivoConsulta?: string | null;
  diagnostico?: string | null;
  tratamiento?: string | null;
  indicaciones?: string | null;
  proximoControl?: string | null;
  resumenCompartido?: string | null;
  recomendacionesCompartidas?: string | null;
  archivos: ArchivoClinicoCompartido[];
}
export interface ArchivoClinicoCompartido {
  id: string;
  nombreArchivo: string;
  tipoArchivo?: string | null;
  createdAt: string;
}
export interface RevocarHistoriaClinicaPayload { motivo: string; }
export interface RespuestaRevocacionClinica { success: boolean; message: string; }
