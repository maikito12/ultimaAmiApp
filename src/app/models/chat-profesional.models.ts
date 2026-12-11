import { ProfesionalRed } from './red-profesional.models';

export interface IniciarConversacionPayload {
  profesionalId: string;
}

export interface EnviarMensajeProfesionalPayload {
  clienteMensajeId: string;
  contenido: string;
}

export interface EnviarMensajeConArchivosPayload {
  clienteMensajeId: string;
  contenido?: string;
  archivos: File[];
}

export interface ArchivoMensajeProfesional {
  id: string;
  nombreOriginal: string;
  contentType: string;
  tamanoBytes: number;
}


export interface MensajeProfesional {
  id: string;
  conversacionId: string;
  remitenteId: string;
  destinatarioId: string;
  clienteMensajeId: string;
  contenido: string;
  createdAt: string;
  leidoAt: string | null;
  enviadoPorMi: boolean;
  archivos?: ArchivoMensajeProfesional[];

  // Historia clínica compartida
  comparticionId?: string | null;
}


export interface ConversacionProfesional {
  id: string;
  profesional: ProfesionalRed;
  createdAt: string;
  ultimoMensajeAt: string | null;
  ultimoMensaje: MensajeProfesional | null;
  mensajesSinLeer: number;
  puedeEnviar: boolean;
}

export interface HistorialChatProfesional {
  mensajes: MensajeProfesional[];
  hayMas: boolean;
  antesDeMensajeId: string | null;
}

export interface MarcarMensajesLeidosPayload {
  hastaMensajeId: string;
}

export interface LecturaChatProfesional {
  conversacionId: string;
  mensajesMarcados: number;
  totalSinLeer: number;
}

export interface ContadorChatProfesional {
  mensajesSinLeer: number;
}
