export type EstadoIncorporacionExterna = 'Disponible' | 'YaIncorporado' | 'CoincidenciaEncontrada' | 'IdentidadIncompleta' | 'ConflictoIdentidad' | 'AccesoNoVigente';
export interface AutorizacionIncorporacionExterna { textoAutorizacion: string; versionAutorizacion: string; }
export interface EstadoIncorporacionExternaResponse {
  comparticionId: string; estado: EstadoIncorporacionExterna; pacienteNombre: string;
  yaIncorporado: boolean; puedeIncorporar: boolean; requiereVerificacion: boolean;
  pacienteLocalId: string | null; incorporacionId: string | null; mensaje: string | null;
}
export interface IncorporarPacienteExternoPayload {
  comparticionId: string; confirmacion: boolean; textoAutorizacion: string; versionAutorizacion: string;
}
export interface IncorporacionExternaResultado {
  incorporacionId: string; pacienteLocalId: string; comparticionId: string;
  pacienteCreado: boolean; pacienteReutilizado: boolean; yaIncorporado: boolean; mensaje: string;
}
export interface RevocarIncorporacionExternaPayload { motivo: string; }
