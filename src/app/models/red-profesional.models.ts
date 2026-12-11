export interface PerfilRedProfesional {
  profesionalId: string;
  nickname: string | null;
  nombrePublico: string | null;
  matricula: string | null;
  fotoUrl: string | null;
  visibleEnRed: boolean;
}
export interface ActualizarPerfilRedPayload {
  nickname: string | null;
  visibleEnRed: boolean;
}
export type EstadoConexion = 'Pendiente' | 'Aceptada' | 'Rechazada' | 'Cancelada' | 'Eliminada';
export interface ProfesionalRed extends Omit<PerfilRedProfesional, 'visibleEnRed'> {
  conexionId: string | null;
  estadoConexion: EstadoConexion | null;
  solicitudEnviadaPorMi: boolean;
}
export interface ConexionProfesional {
  id: string;
  profesional: ProfesionalRed;
  estado: EstadoConexion;
  solicitudEnviadaPorMi: boolean;
  createdAt: string;
  respondidaAt: string | null;
}
export interface BloqueoProfesional {
  profesionalId: string;
  nickname: string | null;
  nombrePublico: string | null;
  createdAt: string;
}
export interface DisponibilidadNickname { disponible: boolean; }
