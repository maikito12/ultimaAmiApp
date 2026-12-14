import { HistoriaClinicaCompartidaComponent } from '../historia-clinica-compartida/historia-clinica-compartida.component';
import { ChatProfesionalService } from '../../services/chat-profesional.service';
import { ConversacionProfesional, MensajeProfesional, ArchivoMensajeProfesional } from '../../models/chat-profesional.models';
import { CommonModule } from '@angular/common';
import { Component, OnInit, OnDestroy, ViewChild, ElementRef, HostListener } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, of, forkJoin, timer, Observable, merge } from 'rxjs';
import { catchError, switchMap, takeUntil, finalize, map, debounceTime } from 'rxjs/operators';
import { RedProfesionalService } from '../../services/red-profesional.service';
import { PerfilRedProfesional, ProfesionalRed, ConexionProfesional, BloqueoProfesional } from '../../models/red-profesional.models';

import { AlertaService } from '../../services/alerta.service';
import { SignalrService } from '../../services/signalr.service';
import { RedProfesionalNotificacionesService } from '../../services/red-profesional-notificaciones.service';
import { DialogoService } from '../../services/dialogo.service';

type Pestaña = 'mensajes' | 'contactos' | 'solicitudes' | 'explorar' | 'perfil';
type EstadoNickname = 'vacio' | 'invalido' | 'consultando' | 'disponible' | 'ocupado' | 'error';

@Component({
  selector: 'app-red-profesional', standalone: true,
  imports: [CommonModule, FormsModule, HistoriaClinicaCompartidaComponent],
  templateUrl: './red-profesional.component.html',
  styleUrl: './red-profesional.component.css'
})
export class RedProfesionalComponent implements OnInit, OnDestroy {
  perfil: PerfilRedProfesional | null = null;
  contactos: ConexionProfesional[] = [];
  recibidas: ConexionProfesional[] = [];
  enviadas: ConexionProfesional[] = [];
  bloqueados: BloqueoProfesional[] = [];
  resultados: ProfesionalRed[] = [];
  pestana: Pestaña = 'mensajes';
  nickname = '';
  visibleEnRed = false;
  estadoNickname: EstadoNickname = 'vacio';
  busqueda = '';
  pagina = 1;
  hayMas = false;
  cargando = true;
  buscando = false;
  guardando = false;
  operando = false;
  error = '';
  errorBusqueda = '';
  private readonly destruir$ = new Subject<void>();
  private readonly nickname$ = new Subject<string>();
  private readonly buscar$ = new Subject<{ texto: string; pagina: number }>();
  private readonly actualizarChat$ = new Subject<void>();
  private readonly recargar$ = new Subject<void>();
  constructor(private readonly chat: ChatProfesionalService, private readonly signalr: SignalrService, private readonly notificaciones: RedProfesionalNotificacionesService, private readonly red: RedProfesionalService, private readonly alerta: AlertaService, private readonly dialogo: DialogoService) {}

  private escrituraLocal: string | null = null;
  private ultimoAvisoEscritura = 0;
  private pausaEscritura?: ReturnType<typeof setTimeout>;
  private escritores = new Map<string, ReturnType<typeof setTimeout>>();

  estaEscribiendo(id: string): boolean {
    return this.escritores.has(id) && this.chatsPorId.get(id)?.puedeEnviar === true;
  }
  cambiarBorrador(valor: string): void {
    this.borrador = valor;
    if (!valor.trim() || !this.activa?.puedeEnviar || this.enviandoChat) {
      this.detenerEscritura(); return;
    }
    const id = this.activa.id;
    if (this.escrituraLocal !== id) this.detenerEscritura();
    const ahora = Date.now();
    if (!this.escrituraLocal || ahora - this.ultimoAvisoEscritura >= 2000) {
      this.escrituraLocal = id;
      this.ultimoAvisoEscritura = ahora;
      void this.signalr.notificarEscritura(id, true);
    }
    clearTimeout(this.pausaEscritura);
    this.pausaEscritura = setTimeout(() => this.detenerEscritura(), 3000);
  }
  detenerEscritura(): void {
    clearTimeout(this.pausaEscritura);
    const id = this.escrituraLocal;
    this.escrituraLocal = null;
    if (id) void this.signalr.notificarEscritura(id, false);
  }
  private recibirEscritura(e: { conversacionId: string; profesionalId: string; escribiendo: boolean }): void {
    const c = this.chatsPorId.get(e.conversacionId);
    if (!c?.puedeEnviar || c.profesional.profesionalId !== e.profesionalId) return;
    clearTimeout(this.escritores.get(c.id));
    this.escritores.delete(c.id);
    if (!e.escribiendo) return;
    const el = this.historialChat?.nativeElement;
    const abajo = el && el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    this.escritores.set(c.id, setTimeout(() => this.escritores.delete(c.id), 5000));
    if (abajo && this.activa?.id === c.id) requestAnimationFrame(() => {
      if (this.activa?.id === c.id && this.historialChat?.nativeElement === el) el.scrollTop = el.scrollHeight;
    });
  }
  @HostListener('window:blur') alPerderFoco(): void { this.detenerEscritura(); }

  ngOnInit(): void {
    this.signalr.chatProfesionalEscribiendo$.pipe(takeUntil(this.destruir$)).subscribe(e => this.recibirEscritura(e));
    this.nickname$.pipe(switchMap(n => {
      if (!n) return of<EstadoNickname>('vacio');
      if (!/^[a-z0-9][a-z0-9_.]{2,29}$/.test(n)) return of<EstadoNickname>('invalido');
      return timer(400).pipe(switchMap(() => this.red.nicknameDisponible(n)),
        map(r => r.disponible ? 'disponible' as const : 'ocupado' as const),
        catchError(() => of<EstadoNickname>('error')));
    }), takeUntil(this.destruir$)).subscribe(e => this.estadoNickname = e);
    this.buscar$.pipe(switchMap(q => {
      if (q.texto.length < 2) return of({ datos: [] as ProfesionalRed[], pagina: 1, error: '' });
      return timer(300).pipe(switchMap(() => this.red.buscarProfesionales(q.texto, q.pagina, 20)),
        map(datos => ({ datos, pagina: q.pagina, error: '' })),
        catchError(() => of({ datos: [] as ProfesionalRed[], pagina: q.pagina, error: 'No pudimos buscar profesionales.' })));
    }), takeUntil(this.destruir$)).subscribe(r => {
      this.resultados = r.datos; this.pagina = r.pagina; this.hayMas = r.datos.length === 20;
      this.errorBusqueda = r.error; this.buscando = false;
    });
    this.recargar$.pipe(switchMap(() =>
      forkJoin({ contactos: this.red.obtenerContactos(), bloqueados: this.red.obtenerBloqueados() }).pipe(
        catchError(e => { this.alerta.error('No pudimos actualizar la red profesional', this.mensajeError(e)); return of(null); })
      )), takeUntil(this.destruir$)).subscribe(r => {
        if (r) { this.contactos = r.contactos; this.bloqueados = r.bloqueados; }
      });
    this.notificaciones.solicitudes$.pipe(takeUntil(this.destruir$)).subscribe(lista => {
      this.recibidas = lista.filter(s => s.estado === 'Pendiente' && !s.solicitudEnviadaPorMi);
      this.enviadas = lista.filter(s => s.estado === 'Pendiente' && s.solicitudEnviadaPorMi);
    });
    this.notificaciones.iniciar();
    this.signalr.redProfesionalActualizada$.pipe(debounceTime(150), takeUntil(this.destruir$)).subscribe(() => {
      if (!this.perfil) return;
      this.recargar$.next();
      if (this.pestana === 'explorar' && this.busqueda.trim().length >= 2) this.buscar(this.pagina);
    });
    this.notificaciones.mensajesSinLeer$.pipe(takeUntil(this.destruir$)).subscribe(n => this.sinLeer = n);
    // Una reconexión emite ambos eventos. El eco de un envío local también
    // puede llegar junto a la respuesta HTTP. Agrupar la ráfaga en una lectura.
    merge(this.signalr.chatProfesionalActualizado$, this.signalr.redProfesionalActualizada$, this.actualizarChat$)
      .pipe(debounceTime(150), takeUntil(this.destruir$))
      .subscribe(() => this.refrescarChat());
    this.cargar();
  }
  ngOnDestroy(): void { ++this.versionHistorial; this.detenerEscritura(); this.escritores.forEach(t => clearTimeout(t)); this.escritores.clear(); this.destruir$.next(); this.destruir$.complete(); this.limpiarAdjuntos(); this.cerrarVista(); }
  cargar(): void {
    this.cargando = true; this.error = '';
    this.red.obtenerMiPerfil().pipe(takeUntil(this.destruir$), finalize(() => this.cargando = false)).subscribe({
      next: p => { this.perfil = p; this.nickname = p.nickname || ''; this.visibleEnRed = p.visibleEnRed;
        this.estadoNickname = p.nickname ? 'disponible' : 'vacio';
        if (!p.nickname) this.pestana = 'perfil'; this.recargarListas(); this.refrescarChat(); },
      error: e => this.error = this.mensajeError(e)
    });
  }
  recargarListas(): void {
    this.recargar$.next();
    this.notificaciones.actualizar();
  }
  cambiarNickname(valor: string): void {
    this.nickname = valor.toLowerCase().trim(); this.estadoNickname = 'consultando'; this.nickname$.next(this.nickname);
  }
  get puedeGuardar(): boolean { return !!this.perfil && !this.guardando && this.estadoNickname === 'disponible'; }
  guardarPerfil(): void {
    if (!this.puedeGuardar) return;
    this.guardando = true; this.error = '';
    this.red.actualizarPerfil({ nickname: this.nickname, visibleEnRed: this.visibleEnRed }).pipe(takeUntil(this.destruir$), finalize(() => this.guardando = false)).subscribe({
      next: p => { this.perfil = p; this.nickname = p.nickname || ''; this.visibleEnRed = p.visibleEnRed; this.alerta.success('Perfil actualizado.'); },
      error: e => { this.alerta.error('No pudimos guardar el perfil', this.mensajeError(e)); this.cambiarNickname(this.nickname); }
    });
  }
  buscar(pagina = 1): void { this.buscando = this.busqueda.trim().length >= 2; this.resultados = []; this.hayMas = false; this.errorBusqueda = ''; this.buscar$.next({ texto: this.busqueda.trim(), pagina }); }
  ejecutar(accion: Observable<unknown>, mensaje: string): void {
    if (this.operando) return;
    this.operando = true; this.error = '';
    accion.pipe(takeUntil(this.destruir$), finalize(() => this.operando = false)).subscribe({ next: () => { this.alerta.success(mensaje); this.recargarListas(); this.actualizarChat$.next(); if (this.pestana === 'explorar') this.buscar(this.pagina); }, error: e => this.alerta.error('No pudimos completar la operación', this.mensajeError(e)) });
  }
  enviar(p: ProfesionalRed): void { this.ejecutar(this.red.enviarSolicitud(p.profesionalId), 'Solicitud procesada.'); }
  aceptar(id: string): void { this.ejecutar(this.red.aceptarSolicitud(id), 'Conexión aceptada.'); }
  async rechazar(id: string): Promise<void> {
    if (this.operando) return;
    if (await this.dialogo.confirmar({ titulo: 'Rechazar solicitud', mensaje: '¿Querés rechazar esta solicitud de conexión?', textoConfirmar: 'Rechazar', variante: 'danger' })) this.ejecutar(this.red.rechazarSolicitud(id), 'Solicitud rechazada.');
  }
  cancelar(id: string): void { this.ejecutar(this.red.cancelarSolicitud(id), 'Solicitud cancelada.'); }
  async eliminar(id: string): Promise<void> {
    if (this.operando) return;
    if (await this.dialogo.confirmar({ titulo: 'Eliminar contacto', mensaje: 'Se eliminará la conexión con este profesional.', textoConfirmar: 'Eliminar', variante: 'danger' })) this.ejecutar(this.red.eliminarConexion(id), 'Contacto eliminado.');
  }
  async bloquear(id: string): Promise<void> {
    if (this.operando) return;
    if (await this.dialogo.confirmar({ titulo: 'Bloquear profesional', mensaje: 'Se eliminará la conexión y no podrá enviarte solicitudes.', textoConfirmar: 'Bloquear', variante: 'danger' })) this.ejecutar(this.red.bloquearProfesional(id), 'Profesional bloqueado.');
  }
  desbloquear(id: string): void { this.ejecutar(this.red.desbloquearProfesional(id), 'Profesional desbloqueado.'); }
  comparticionAbierta: string | null = null;
  abrirHistoria(m: MensajeProfesional): void { if (m.comparticionId) { this.cerrarVista(); this.comparticionAbierta = m.comparticionId; } }
  private listaChats: ConversacionProfesional[] = [];
  private chatsPorId = new Map<string, ConversacionProfesional>();
  private busquedaChat = '';
  chatsFiltrados: ConversacionProfesional[] = [];

  get conversaciones(): ConversacionProfesional[] { return this.listaChats; }
  set conversaciones(lista: ConversacionProfesional[]) {
    this.listaChats = lista;
    this.chatsPorId = new Map(lista.map(c => [c.id, c]));
    this.filtrarChats();
  }

  get filtroChat(): string { return this.busquedaChat; }
  set filtroChat(valor: string) {
    if (valor === this.busquedaChat) return;
    this.busquedaChat = valor;
    this.filtrarChats();
  }
  activa: ConversacionProfesional | null = null;
  mensajes: MensajeProfesional[] = [];
  borrador = '';
  sinLeer = 0;
  cargandoChat = false;
  cargandoHistorial = false;
  enviandoChat = false;
  abriendoChat = false;
  errorChat = '';
  cursorChat: string | null = null;
  hayMasChat = false;
  private versionLista = 0;
  private versionHistorial = 0;
  private paginaAnteriorEnCurso = false;
  private actualizandoRecientes = false;
  private actualizarAlTerminar = false;
  private anterioresCargados = false;
  private intento: { conversacionId: string; contenido: string; clienteMensajeId: string; archivos: File[] } | null = null;
  private leyendo = false;
  @ViewChild('historialChat') historialChat?: ElementRef<HTMLDivElement>;
  porId(_indice: number, item: { id: string }): string { return item.id; }

  private filtrarChats(): void {
    const q = this.filtroChat.trim().toLowerCase();
    this.chatsFiltrados = !q ? this.conversaciones : this.conversaciones.filter(c => `${c.profesional.nombrePublico || ''} ${c.profesional.nickname || ''}`.toLowerCase().includes(q));
  }
  seleccionarPestana(p: Pestaña): void {
    if (p !== 'mensajes') this.detenerEscritura();
    this.pestana = p;
    if (p !== 'mensajes') this.cerrarVista();
    if (p === 'mensajes') this.refrescarChat();
  }
  refrescarChat(): void {
    if (!this.perfil?.nickname || this.pestana !== 'mensajes') return;
    const v = ++this.versionLista;
    this.cargandoChat = true;
    this.chat.obtenerConversaciones().pipe(takeUntil(this.destruir$)).subscribe({
      next: lista => {
        if (v !== this.versionLista) return;
        this.conversaciones = lista;
        for (const [id, timeout] of this.escritores) { if (!this.chatsPorId.get(id)?.puedeEnviar) { clearTimeout(timeout); this.escritores.delete(id); } }
        if (this.escrituraLocal && !this.chatsPorId.get(this.escrituraLocal)?.puedeEnviar) this.detenerEscritura();
        this.cargandoChat = false; this.errorChat = '';
        if (this.activa) {
          this.activa = this.chatsPorId.get(this.activa.id) ?? null;
          if (!this.activa) { this.limpiarAdjuntos(); this.cerrarVista(); this.intento = null; }
          if (this.activa && this.pestana === 'mensajes') this.cargarHistorial(false);
        }
      }, error: e => { if (v === this.versionLista) { this.cargandoChat = false; this.errorChat = this.mensajeError(e); } }
    });
  }
  iniciarChat(p: ProfesionalRed): void {
    if (this.abriendoChat || this.enviandoChat) return;
    this.abriendoChat = true;
    this.chat.iniciarConversacion(p.profesionalId).pipe(takeUntil(this.destruir$), finalize(() => this.abriendoChat = false)).subscribe({
      next: c => { this.conversaciones = [c, ...this.conversaciones.filter(x => x.id !== c.id)]; this.abrirChat(c); },
      error: e => this.alerta.error('No pudimos abrir el chat', this.mensajeError(e))
    });
  }
  abrirChat(c: ConversacionProfesional): void {
    if (this.enviandoChat) return;
    this.detenerEscritura();
    this.pestana = 'mensajes'; this.limpiarAdjuntos(); this.cerrarVista(); this.intento = null; this.activa = c; this.mensajes = []; this.borrador = ''; this.cursorChat = null; this.hayMasChat = false;
    this.cargarHistorial(false, true);
  }
  cerrarChat(): void { if (this.enviandoChat) return; this.detenerEscritura(); ++this.versionHistorial; this.limpiarAdjuntos(); this.cerrarVista(); this.intento = null; this.activa = null; this.mensajes = []; this.cargandoHistorial = false; }
  cargarHistorial(anteriores = false, inicial = false): void {
    if (!this.activa || (anteriores && (this.cargandoHistorial || !this.cursorChat))) return;
    // Una notificación no debe invalidar una página anterior solicitada por el usuario.
    if (inicial) {
      this.actualizarAlTerminar = false;
      this.anterioresCargados = false;
    } else if (this.paginaAnteriorEnCurso) {
      if (!anteriores) this.actualizarAlTerminar = true;
      return;
    }
    // Si el aviso llegó primero, la acción del usuario tiene prioridad.
    // La lectura de recientes se repetirá después de integrar la página.
    if (anteriores && this.actualizandoRecientes) this.actualizarAlTerminar = true;
    this.paginaAnteriorEnCurso = anteriores;
    this.actualizandoRecientes = !inicial && !anteriores && this.mensajes.length > 0;
    const id = this.activa.id, v = ++this.versionHistorial;
    const el = this.historialChat?.nativeElement;
    const altura = el?.scrollHeight || 0, posicion = el?.scrollTop || 0;
    const abajo = !el || altura - posicion - el.clientHeight < 100;
    this.cargandoHistorial = !this.actualizandoRecientes;
    this.chat.obtenerMensajes(id, anteriores ? this.cursorChat : null).pipe(
      finalize(() => {
        if (v !== this.versionHistorial || this.activa?.id !== id) return;
        this.paginaAnteriorEnCurso = false;
        this.actualizandoRecientes = false;
        if (this.actualizarAlTerminar && this.pestana === 'mensajes') {
          this.actualizarAlTerminar = false;
          this.cargarHistorial();
        }
      }),
      takeUntil(this.destruir$)
    ).subscribe({
      next: r => {
        if (v !== this.versionHistorial || this.activa?.id !== id) return;
        const mapa = new Map(this.mensajes.map(m => [m.id, m]));
        r.mensajes.forEach(m => mapa.set(m.id, m));
        this.mensajes = Array.from(mapa.values()).sort((a,b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
        if (anteriores) this.anterioresCargados = true;
        if (anteriores || inicial || (!this.anterioresCargados && !this.cursorChat)) { this.cursorChat = r.antesDeMensajeId; this.hayMasChat = r.hayMas; }
        this.cargandoHistorial = false;
        requestAnimationFrame(() => {
          if (this.activa?.id !== id || this.pestana !== 'mensajes') return;
          const nodo = this.historialChat?.nativeElement;
          if (nodo) { if (anteriores) nodo.scrollTop = posicion + nodo.scrollHeight - altura; else if (abajo || inicial) nodo.scrollTop = nodo.scrollHeight; }
          this.marcarVisibles();
        });
      }, error: e => { if (v === this.versionHistorial) { this.cargandoHistorial = false; this.errorChat = this.mensajeError(e); } }
    });
  }
  @HostListener('window:focus') alEnfocar(): void { this.marcarVisibles(); }
  @HostListener('document:visibilitychange') alCambiarVisibilidad(): void { if (document.hidden) this.detenerEscritura(); this.marcarVisibles(); }
  marcarVisibles(): void {
    const el = this.historialChat?.nativeElement;
    if (!el || !this.activa || this.pestana !== 'mensajes' || document.hidden || !document.hasFocus() || this.leyendo || el.scrollHeight - el.scrollTop - el.clientHeight > 30) return;
    // El scroll puede dispararse muchas veces. No copiar todo el historial.
    let ultimo: MensajeProfesional | undefined;
    for (let i = this.mensajes.length - 1; i >= 0; i--) {
      const mensaje = this.mensajes[i];
      if (!mensaje.enviadoPorMi && !mensaje.leidoAt) { ultimo = mensaje; break; }
    }
    if (!ultimo) return;
    const ultimoId = ultimo.id;
    const id = this.activa.id; this.leyendo = true;
    this.chat.marcarLeidos(id, ultimoId).pipe(takeUntil(this.destruir$), finalize(() => this.leyendo = false)).subscribe({
      next: () => { if (this.activa?.id === id) { const indice = this.mensajes.findIndex(m => m.id === ultimoId); this.mensajes = this.mensajes.map((m,i) => i <= indice && !m.enviadoPorMi && !m.leidoAt ? {...m, leidoAt: new Date().toISOString()} : m); } this.notificaciones.actualizarChat(); },
      error: () => {}
    });
  }
  adjuntos: { archivo: File; vista: string | null }[] = [];
  descargando = new Set<string>();
  vistaImagen: { url: string; nombre: string } | null = null;
  private versionVista = 0;
  get puedeEnviarChat(): boolean {
    return !!this.activa?.puedeEnviar && !this.enviandoChat && !!(this.borrador.trim() || this.adjuntos.length);
  }
  seleccionarArchivos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivos = Array.from(input.files || []); input.value = '';
    if (!this.activa?.puedeEnviar || this.enviandoChat) return;
    const rechazados: string[] = [];
    for (const archivo of archivos) {
      if (this.adjuntos.length >= 5 || archivo.size <= 0 || archivo.size > 15 * 1024 * 1024 || !/\.(pdf|docx|xlsx|jpg|jpeg|png|webp)$/i.test(archivo.name)) {
        rechazados.push(archivo.name); continue;
      }
      if (this.adjuntos.some(a => a.archivo.name === archivo.name && a.archivo.size === archivo.size && a.archivo.lastModified === archivo.lastModified)) continue;
      const vista = /^(image\/jpeg|image\/png|image\/webp)$/.test(archivo.type) ? URL.createObjectURL(archivo) : null;
      this.adjuntos.push({ archivo, vista });
    }
    if (rechazados.length) this.alerta.warning('Algunos archivos no se adjuntaron', 'Máximo 5 archivos de 15 MB. Formatos: PDF, DOCX, XLSX, JPG, PNG y WEBP.');
  }
  quitarAdjunto(i: number): void {
    if (this.enviandoChat) return;
    const a = this.adjuntos[i]; if (!a) return;
    if (a.vista) URL.revokeObjectURL(a.vista);
    this.adjuntos.splice(i, 1);
  }
  private limpiarAdjuntos(): void {
    this.adjuntos.forEach(a => { if (a.vista) URL.revokeObjectURL(a.vista); });
    this.adjuntos = [];
  }
  tamanoArchivo(n: number): string {
    return n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.ceil(n / 1024))} KB`;
  }
  resumenMensaje(m: MensajeProfesional | null): string {
    return m?.comparticionId ? 'Historia clínica compartida' : m?.contenido || (m?.archivos?.length ? `📎 ${m.archivos.length === 1 ? m.archivos[0].nombreOriginal : m.archivos.length + ' archivos'}` : 'Iniciá una conversación');
  }
  esImagen(a: ArchivoMensajeProfesional): boolean { return /^(image\/jpeg|image\/png|image\/webp)$/.test(a.contentType); }
  cerrarVista(): void {
    this.comparticionAbierta = null;
    ++this.versionVista;
    if (this.vistaImagen) URL.revokeObjectURL(this.vistaImagen.url);
    this.vistaImagen = null;
  }
  @HostListener('document:keydown.escape') escapeVista(): void { if (!this.comparticionAbierta) this.cerrarVista(); }
  abrirArchivo(a: ArchivoMensajeProfesional, vista = false): void {
    const id = this.activa?.id;
    if (!id || this.descargando.has(a.id)) return;
    if (vista) this.cerrarVista();
    const version = this.versionVista;
    this.descargando.add(a.id);
    this.chat.descargarArchivo(id, a.id).pipe(takeUntil(this.destruir$), finalize(() => this.descargando.delete(a.id))).subscribe({
      next: blob => {
        if (this.activa?.id !== id || this.pestana !== 'mensajes') return;
        if (vista && this.esImagen(a)) {
          if (version !== this.versionVista) return;
          this.vistaImagen = { url: URL.createObjectURL(new Blob([blob], { type: a.contentType })), nombre: a.nombreOriginal }; return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a'); link.href = url; link.download = a.nombreOriginal;
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }, error: e => this.alerta.error('No pudimos descargar el archivo', this.mensajeError(e))
    });
  }
  enviarChat(): void {
    this.detenerEscritura();
    const contenido = this.borrador.trim(), id = this.activa?.id;
    if (!id || !this.puedeEnviarChat || contenido.length > 4000) return;
    const archivos = this.adjuntos.map(a => a.archivo);
    if (!this.intento || this.intento.conversacionId !== id || this.intento.contenido !== contenido || this.intento.archivos.length !== archivos.length || archivos.some((a,i) => a !== this.intento?.archivos[i])) {
      this.intento = { conversacionId: id, contenido, archivos, clienteMensajeId: crypto.randomUUID() };
    }
    const { clienteMensajeId } = this.intento;
    this.enviandoChat = true;
    const envio = archivos.length ? this.chat.enviarMensajeConArchivos(id, { contenido, clienteMensajeId, archivos }) : this.chat.enviarMensaje(id, { contenido, clienteMensajeId });
    envio.pipe(takeUntil(this.destruir$), finalize(() => this.enviandoChat = false)).subscribe({
      next: m => { this.intento = null; if (this.activa?.id === id) { if (!this.mensajes.some(x => x.id === m.id)) this.mensajes = [...this.mensajes, m]; this.borrador = ''; this.limpiarAdjuntos(); requestAnimationFrame(() => { const el = this.historialChat?.nativeElement; if (el) el.scrollTop = el.scrollHeight; }); } this.actualizarChat$.next(); },
      error: e => this.alerta.error('No pudimos enviar el mensaje', this.mensajeError(e))
    });
  }
  teclaChat(e: KeyboardEvent): void { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); this.enviarChat(); } }
  iniciales(p: { nombrePublico: string | null; nickname: string | null }): string { return (p.nombrePublico || p.nickname || '?').trim().split(/\s+/).slice(0,2).map(x => x.charAt(0)).join('').toUpperCase(); }
  fotoError(e: Event): void { (e.target as HTMLImageElement).style.display = 'none'; }
  private mensajeError(e: any): string { return typeof e?.error?.message === 'string' ? e.error.message : 'No pudimos completar la operación. Intentá nuevamente.'; }
}
