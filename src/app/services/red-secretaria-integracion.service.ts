import { Injectable } from '@angular/core';
import { EMPTY, Observable, expand, reduce, map } from 'rxjs';
import { BloqueoProfesional, ConexionProfesional, ProfesionalRed } from '../models/red-profesional.models';
import { ConversacionProfesional, MensajeProfesional, HistorialChatProfesional } from '../models/chat-profesional.models';
import { AccionRedSecretaria, ConexionRedSecretaria, MensajeRedSecretaria, PersonaRedSecretaria, RedSecretariaService } from './red-secretaria.service';

// Identificadores exclusivos de la interfaz. Nunca enviar el prefijo a una API.
const PREFIJO = 'secretaria:';
export type PersonaIntegrada = ProfesionalRed & { organizacionSecretaria?: string | null };
export type BloqueoIntegrado = BloqueoProfesional & { organizacionSecretaria?: string | null };

@Injectable({providedIn: 'root'})
export class RedSecretariaIntegracionService {
  constructor(private readonly red: RedSecretariaService) {}
  esSecretariaId(id: string | null | undefined): boolean { return !!id?.startsWith(PREFIJO); }
  private idOriginal(id: string): string {
    if (!this.esSecretariaId(id)) throw new Error('Identidad de secretaría inválida.');
    return id.slice(PREFIJO.length);
  }

  listar(): Observable<ConexionRedSecretaria[]> {
    // Recuperar todas las páginas. El servidor conserva sus filtros de identidad.
    return this.red.contactos(1).pipe(
      map(filas => ({filas, pagina: 1})),
      expand(({filas, pagina}) => filas.length === 50 && pagina < 1000
        ? this.red.contactos(pagina + 1).pipe(map(siguientes => ({filas: siguientes, pagina: pagina + 1})))
        : EMPTY),
      reduce((todas, actual) => [...todas, ...actual.filas], [] as ConexionRedSecretaria[]),
      map(filas => Array.from(new Map(filas.map(c => [c.id, c])).values()))
    );
  }

  persona(p: PersonaRedSecretaria, conexion?: ConexionRedSecretaria): PersonaIntegrada {
    return {
      profesionalId: PREFIJO + p.id,
      nombrePublico: p.nombre,
      nickname: p.nickname,
      matricula: null,
      fotoUrl: p.fotoUrl,
      conexionId: conexion ? PREFIJO + conexion.id : null,
      estadoConexion: conexion?.estado ?? null,
      solicitudEnviadaPorMi: conexion?.solicitudEnviadaPorMi ?? false,
      organizacionSecretaria: p.organizacion
    };
  }
  conexion(c: ConexionRedSecretaria): ConexionProfesional {
    return { id: PREFIJO + c.id, profesional: this.persona(c.persona, c),
      estado: c.estado, solicitudEnviadaPorMi: c.solicitudEnviadaPorMi,
      createdAt: c.ultimoMensajeAt ?? '1970-01-01T00:00:00Z', respondidaAt: null };
  }
  bloqueo(c: ConexionRedSecretaria): BloqueoIntegrado {
    return { profesionalId: PREFIJO + c.persona.id, nombrePublico: c.persona.nombre,
      nickname: c.persona.nickname, createdAt: c.ultimoMensajeAt ?? '1970-01-01T00:00:00Z',
      organizacionSecretaria: c.persona.organizacion };
  }
  mensaje(m: MensajeRedSecretaria): MensajeProfesional {
    return { id: m.id, conversacionId: PREFIJO + m.conexionId,
      // El componente usa enviadoPorMi. No inventamos identidades clínicas.
      remitenteId: '', destinatarioId: '', clienteMensajeId: m.clienteMensajeId,
      contenido: m.contenido, createdAt: m.createdAt, leidoAt: m.leidoAt,
      enviadoPorMi: m.enviadoPorMi, archivos: [], comparticionId: null };
  }
  conversacion(c: ConexionRedSecretaria): ConversacionProfesional {
    const id = PREFIJO + c.id;
    const ultimo = c.ultimoMensaje !== null && c.ultimoMensajeAt ? {
      id: 'vista-previa:' + id, conversacionId: id, remitenteId: '',
      destinatarioId: '', clienteMensajeId: '', contenido: c.ultimoMensaje,
      createdAt: c.ultimoMensajeAt, leidoAt: null, enviadoPorMi: false,
      archivos: [], comparticionId: null
    } : null;
    return { id, profesional: this.persona(c.persona, c), createdAt: c.ultimoMensajeAt ?? '1970-01-01T00:00:00Z',
      ultimoMensajeAt: c.ultimoMensajeAt, ultimoMensaje: ultimo, mensajesSinLeer: c.mensajesSinLeer, puedeEnviar: c.puedeEnviar };
  }
  buscar(texto: string, pagina: number) { return this.red.buscar(texto, pagina); }
  solicitar(personaId: string) { return this.red.solicitar(this.idOriginal(personaId)); }
  estado(conexionId: string, accion: AccionRedSecretaria) { return this.red.estado(this.idOriginal(conexionId), accion).pipe(map(r => {
    if (!r.success) throw new Error('No se actualizó la conexión.');
    return r;
  })); }
  historial(id: string, antes: string | null): Observable<HistorialChatProfesional> {
    return this.red.mensajes(this.idOriginal(id), antes).pipe(map(r => ({
      mensajes: r.mensajes.map(m => this.mensaje(m)), hayMas: r.hayMas, antesDeMensajeId: r.antesDeMensajeId
    })));
  }
  enviar(id: string, clienteMensajeId: string, contenido: string): Observable<MensajeProfesional> {
    return this.red.enviar(this.idOriginal(id), clienteMensajeId, contenido).pipe(map(m => this.mensaje(m)));
  }
  leidos(id: string, mensajeIds: string[]) { return this.red.leidos(this.idOriginal(id), mensajeIds); }
  actualizarContador(): void { this.red.actualizarContador(); }
}
