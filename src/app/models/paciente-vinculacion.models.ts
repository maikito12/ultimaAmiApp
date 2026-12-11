export interface OrganizacionDestinoPaciente {
  organizacionId: string;
  nombre: string;
}

export interface IncorporarPacientePayload {
  organizacionDestinoId: string;
  pacienteDestinoId?: string | null;
  identidadVerificada: boolean;
  incorporacionAutorizada: boolean;
  evidenciaReferencia: string;
  incluirContacto: boolean;
  incluirDireccion: boolean;
  incluirSexo: boolean;
}

export interface IncorporacionPacienteResultado {
  vinculacionId: string;
  organizacionDestinoId: string;
  pacienteDestinoId: string;
  pacienteCreado: boolean;
}

export interface ConfirmarCoincidenciaPacientePayload {
  pacienteId: string;
  organizacionAnteriorId: string;
  autorizacionConfirmada: boolean;
}

export interface ConfirmarCoincidenciasPacientePayload {
  pacienteId: string;
  organizacionesAnterioresIds: string[];
  autorizacionConfirmada: boolean;
}

export interface CoincidenciaPaciente {
  tieneCoincidencia: boolean;
}

export interface IncorporacionMasivaPacienteItem {
  pacienteOrigenId: string;
  datos: IncorporarPacientePayload;
}

export interface IncorporacionMasivaPacientesPayload {
  organizacionDestinoId: string;
  pacientes: IncorporacionMasivaPacienteItem[];
}

export type EstadoIncorporacionMasiva = 'INCORPORADO' | 'NO_DISPONIBLE' | 'DATOS_INCOMPLETOS' | 'REQUIERE_REVISION';

export interface IncorporacionMasivaResultadoItem {
  pacienteOrigenId: string;
  estado: EstadoIncorporacionMasiva;
  resultado?: IncorporacionPacienteResultado | null;
}

export interface RevocarPacienteVinculacionPayload {
  motivo: string;
}
