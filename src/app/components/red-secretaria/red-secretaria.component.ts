import { CommonModule } from '@angular/common';
import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BehaviorSubject, EMPTY, Observable, Subject, catchError, finalize, map, merge, of, switchMap, takeUntil, timer } from 'rxjs';
import { AccionRedSecretaria, ConexionRedSecretaria, HistorialRedSecretaria, MensajeRedSecretaria, PerfilRedSecretaria, PersonaRedSecretaria, RedSecretariaService } from '../../services/red-secretaria.service';
import { RedSecretariaIntegracionService } from '../../services/red-secretaria-integracion.service';
import { DialogoService } from '../../services/dialogo.service';

type Pestana = 'mensajes' | 'contactos' | 'solicitudes' | 'explorar' | 'perfil';
type EstadoNickname = 'vacio' | 'invalido' | 'consultando' | 'disponible' | 'ocupado' | 'error';

@Component({
  selector: 'app-red-secretaria',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './red-secretaria.component.html',
  styleUrl: './red-secretaria.component.css'
})
export class RedSecretariaComponent implements OnInit, OnDestroy {
  @Input({required: true}) perfilInicial!: PerfilRedSecretaria;
  @ViewChild('historial') historial?: ElementRef<HTMLDivElement>;
  perfil!: PerfilRedSecretaria;
  pestana: Pestana = 'mensajes';
  conexiones: ConexionRedSecretaria[] = [];
  resultados: PersonaRedSecretaria[] = [];
  mensajes: MensajeRedSecretaria[] = [];
  activa: ConexionRedSecretaria | null = null;
  busqueda = ''; filtroContactos = ''; filtroChat = ''; borrador = ''; error = ''; aviso = ''; errorChat = '';
  paginaBusqueda = 1; hayMasBusqueda = false;
  busquedaRealizada = false; cargandoContactos = true; buscando = false;
  operando = false; guardandoPerfil = false; enviando = false; cargandoAnteriores = false;
  hayMasMensajes = false;
  nicknameBorrador = '';
  estadoNickname: EstadoNickname = 'vacio';
  private readonly nickname$ = new Subject<string>();
  private revisionPerfil = 0;
  private cursor: string | null = null;
  private historialIniciado = false;
  private marcando = false;
  private busquedaConfirmada = '';
  private pendiente: {conexionId: string; texto: string; id: string} | null = null;
  private readonly destruir$ = new Subject<void>();
  private readonly recargar$ = new Subject<void>();
  private readonly recargarChat$ = new Subject<void>();
  private readonly chat$ = new BehaviorSubject<string | null>(null);

  constructor(readonly red: RedSecretariaService, private readonly dialogo: DialogoService, private readonly integracion: RedSecretariaIntegracionService) {}

  ngOnInit(): void {
    this.perfil = this.perfilInicial;
    this.nicknameBorrador = this.perfil.nickname || '';
    this.estadoNickname = this.perfil.nickname ? 'disponible' : 'vacio';
    // Invitar a completar la identidad al entrar, sin impedir el acceso a chats.
    if (!this.perfil.nickname) this.pestana = 'perfil';
    this.nickname$.pipe(switchMap(n => {
      if (!n) return of<EstadoNickname>('vacio');
      if (!/^[a-z0-9][a-z0-9_.]{2,29}$/.test(n)) return of<EstadoNickname>('invalido');
      if (n === this.perfil.nickname) return of<EstadoNickname>('disponible');
      return timer(400).pipe(switchMap(() => this.red.nicknameDisponible(n)),
        map(r => r.disponible ? 'disponible' as const : 'ocupado' as const),
        catchError(() => of<EstadoNickname>('error')));
    }), takeUntil(this.destruir$)).subscribe(estado => this.estadoNickname = estado);
    merge(timer(0, 15000), this.recargar$).pipe(
      switchMap(() => this.integracion.listar().pipe(catchError(e => {
        this.cargandoContactos = false;
        this.error = this.mensajeError(e, 'No se pudieron cargar los contactos.');
        if (e?.status === 401 || e?.status === 403) { this.conexiones = []; this.cerrarChat(); }
        return EMPTY;
      }))),
      takeUntil(this.destruir$)
    ).subscribe(listado => {
      this.cargandoContactos = false;
      const anterior = this.sinLeerPagina + this.pendientesPagina;
      this.conexiones = listado;
      if (anterior !== this.sinLeerPagina + this.pendientesPagina) this.red.actualizarContador();
      const actual = listado.find(c => c.id === this.activa?.id);
      if (this.activa) {
        if (!actual?.puedeEnviar) this.cerrarChat();
        else this.activa = actual;
      }
    });

    this.chat$.pipe(switchMap(id => id ? merge(timer(0, 5000), this.recargarChat$).pipe(
      switchMap(() => document.hidden ? EMPTY : this.red.mensajes(id).pipe(catchError(e => {
        if (this.activa?.id === id) {
          this.errorChat = this.mensajeError(e, 'No se pudo actualizar el chat.');
          if (e?.status === 403 || e?.status === 404) {
            this.mensajes = []; this.activa = null; this.recargar$.next();
            this.chat$.next(null);
          }
        }
        return EMPTY;
      })))
    ) : EMPTY), takeUntil(this.destruir$)).subscribe(r => this.recibirHistorial(r));

    // Las fotos de secretaría usan enlaces temporales. Renovar la propia
    // periódicamente; contactos se renuevan con la lista.
    timer(240000, 240000).pipe(
      switchMap(() => {
        if (!this.perfil.esSecretaria || this.guardandoPerfil) return EMPTY;
        const revision = this.revisionPerfil;
        return this.red.perfil().pipe(map(perfil => ({perfil, revision})), catchError(() => EMPTY));
      }),
      takeUntil(this.destruir$)
    ).subscribe(r => {
      if (!this.guardandoPerfil && r.revision === this.revisionPerfil) this.perfil = r.perfil;
    });
  }

  get contactos(): ConexionRedSecretaria[] { return this.conexiones.filter(c => c.estado === 'Aceptada'); }
  private coincide(p: PersonaRedSecretaria, texto: string): boolean {
    const q = texto.trim().toLowerCase().replace(/^@/, '');
    return !q || [p.nombre, p.nickname, p.organizacion].filter(Boolean).join(' ').toLowerCase().includes(q);
  }
  get contactosFiltrados(): ConexionRedSecretaria[] { return this.contactos.filter(c => this.coincide(c.persona, this.filtroContactos)); }
  get chatsFiltrados(): ConexionRedSecretaria[] { return this.contactos.filter(c => this.coincide(c.persona, this.filtroChat)); }
  get solicitudes(): ConexionRedSecretaria[] { return this.conexiones.filter(c => c.estado === 'Pendiente'); }
  get bloqueados(): ConexionRedSecretaria[] { return this.conexiones.filter(c => c.bloqueadaPorMi); }
  get sinLeerPagina(): number { return this.contactos.reduce((n,c) => n+c.mensajesSinLeer,0); }
  get pendientesPagina(): number { return this.solicitudes.filter(c => !c.solicitudEnviadaPorMi).length; }

  seleccionar(pestana: Pestana): void {
    this.pestana = pestana; this.error = ''; this.aviso = '';
    if (pestana !== 'mensajes') this.cerrarChat();
    if (pestana === 'mensajes' || pestana === 'contactos' || pestana === 'solicitudes') {
      this.recargar$.next();
    }
  }
  reintentarContactos(): void { this.error = ''; this.recargar$.next(); }

  buscar(pagina = 1): void {
    if (this.buscando) return;
    const texto = pagina === 1 ? this.busqueda.trim() : this.busquedaConfirmada;
    if (texto.length < 2) { this.error = 'Escribí al menos dos caracteres.'; return; }
    this.error = ''; this.aviso = ''; this.buscando = true;
    this.red.buscar(texto, pagina).pipe(takeUntil(this.destruir$), finalize(() => this.buscando = false)).subscribe({
      next: r => {
        this.busquedaRealizada = true; this.busquedaConfirmada = texto; this.paginaBusqueda = pagina;
        const propios = pagina === 1 ? this.contactos.filter(c => this.coincide(c.persona, texto)).map(c => c.persona) : [];
        this.resultados = Array.from(new Map([...propios, ...r].map(p => [p.id, p])).values());
        this.hayMasBusqueda = r.length === 20;
      },
      error: e => this.error = this.mensajeError(e, 'No pudimos buscar contactos.')
    });
  }
  conexionDe(p: PersonaRedSecretaria): ConexionRedSecretaria | undefined {
    return this.conexiones.find(c => c.persona.id === p.id && (c.estado === 'Pendiente' || c.estado === 'Aceptada'));
  }
  solicitar(p: PersonaRedSecretaria): void {
    this.operacion(this.red.solicitar(p.id), 'Solicitud enviada.');
  }
  async cambiarEstado(c: ConexionRedSecretaria, accion: AccionRedSecretaria): Promise<void> {
    if (this.operando) return;
    if (accion === 'Bloquear' || accion === 'Eliminar' || accion === 'Rechazar') {
      const ok = await this.dialogo.confirmar({
        titulo: accion + ' contacto',
        mensaje: accion === 'Bloquear' ? 'Ya no podrá enviarte mensajes ni solicitudes.' : '¿Querés continuar?',
        textoConfirmar: accion, variante: 'danger'
      });
      if (!ok) return;
    }
    this.operacion(this.red.estado(c.id, accion), 'Conexión actualizada.', () => {
      if (this.activa?.id === c.id && accion !== 'Aceptar') this.cerrarChat();
    });
  }
  private operacion(req: Observable<unknown>, texto: string, despues?: () => void): void {
    if (this.operando) return;
    this.operando = true; this.error = ''; this.aviso = '';
    req.pipe(takeUntil(this.destruir$), finalize(() => this.operando = false)).subscribe({
      next: () => { this.aviso = texto; despues?.(); this.recargar$.next(); this.red.actualizarContador(); },
      error: e => this.error = this.mensajeError(e,'No se pudo completar la operación.')
    });
  }

  cambiarNickname(valor: string): void {
    this.nicknameBorrador = valor.trim().toLowerCase().replace(/^@/, '');
    this.estadoNickname = 'consultando';
    this.nickname$.next(this.nicknameBorrador);
  }

  get puedeGuardarNickname(): boolean {
    return !this.guardandoPerfil && this.estadoNickname === 'disponible'
      && !!this.nicknameBorrador && this.nicknameBorrador !== this.perfil.nickname;
  }

  guardarNickname(): void {
    if (!this.puedeGuardarNickname || !this.perfil.esSecretaria) return;
    this.actualizarPerfil(this.red.actualizarNickname(this.nicknameBorrador), 'Nickname actualizado.', p => {
      this.nicknameBorrador = p.nickname || '';
      this.estadoNickname = p.nickname ? 'disponible' : 'vacio';
    }, e => {
      if (e?.status === 409) this.estadoNickname = 'ocupado';
      else this.cambiarNickname(this.nicknameBorrador);
    });
  }

  cambiarVisibilidad(event: Event): void {
    const input = event.target as HTMLInputElement;
    const valor = input.checked;
    input.checked = this.perfil.visibleEnRed;
    if (valor && !this.perfil.nickname) {
      this.error = 'Guardá tu nickname antes de activar la visibilidad.';
      return;
    }
    this.actualizarPerfil(this.red.visibilidad(valor), 'Visibilidad actualizada.');
  }
  elegirFoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files?.[0]; input.value = '';
    if (!archivo || this.guardandoPerfil || !this.perfil.esSecretaria) return;
    if (archivo.size > 5 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(archivo.type)) {
      this.error = 'Elegí una imagen JPG, PNG o WEBP de hasta 5 MB.'; return;
    }
    this.actualizarPerfil(this.red.subirFoto(archivo), 'Foto actualizada.');
  }
  quitarFoto(): void {
    this.actualizarPerfil(this.red.quitarFoto(), 'Foto eliminada.');
  }
  private actualizarPerfil(req: Observable<PerfilRedSecretaria>, texto: string,
    alGuardar?: (p: PerfilRedSecretaria) => void, alFallar?: (e: any) => void): void {
    if (!this.perfil.esSecretaria || this.guardandoPerfil) return;
    ++this.revisionPerfil;
    this.guardandoPerfil = true; this.error = ''; this.aviso = '';
    req.pipe(takeUntil(this.destruir$), finalize(() => this.guardandoPerfil = false)).subscribe({
      next: p => { this.perfil = p; this.aviso = texto; alGuardar?.(p); },
      error: e => { this.error = this.mensajeError(e, 'No se pudo guardar tu perfil. Intentá nuevamente.'); alFallar?.(e); }
    });
  }

  abrirChat(c: ConexionRedSecretaria): void {
    if (!c.puedeEnviar) return;
    this.pestana = 'mensajes';
    if (this.activa?.id === c.id) return;
    this.cerrarChat();
    this.activa = c;
    this.chat$.next(c.id);
  }
  cerrarChat(): void {
    this.chat$.next(null); this.activa = null; this.mensajes = []; this.borrador = '';
    this.cursor = null; this.hayMasMensajes = false; this.historialIniciado = false; this.errorChat = '';
  }
  private recibirHistorial(r: HistorialRedSecretaria): void {
    if (!this.activa) return;
    if (!this.historialIniciado) {
      this.cursor = r.antesDeMensajeId; this.hayMasMensajes = r.hayMas;
    }
    this.historialIniciado = true; this.errorChat = '';
    const el = this.historial?.nativeElement;
    const seguir = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    this.combinarMensajes(r.mensajes);
    if (seguir) this.bajar();
    this.marcarRecibidos(r.mensajes);
  }
  private combinarMensajes(filas: MensajeRedSecretaria[]): void {
    const mapa = new Map(this.mensajes.map(m => [m.id, m]));
    filas.forEach(m => mapa.set(m.id, m));
    this.mensajes = [...mapa.values()].sort((a,b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
  }
  marcarVisibles(): void { this.marcarRecibidos(this.mensajes); }
  private marcarRecibidos(filas: MensajeRedSecretaria[]): void {
    const id = this.activa?.id;
    if (!id || this.pestana !== 'mensajes' || document.visibilityState !== 'visible' || !document.hasFocus() || this.marcando) return;
    const el = this.historial?.nativeElement;
    if (!el || el.scrollHeight - el.scrollTop - el.clientHeight > 40) return;
    const ids = filas.filter(m => !m.enviadoPorMi && !m.leidoAt).map(m => m.id).slice(0,50);
    if (!ids.length) return;
    this.marcando = true;
    this.red.leidos(id, ids).pipe(takeUntil(this.destruir$), finalize(() => this.marcando = false)).subscribe({
      next: () => {
        if (this.activa?.id === id) {
          const marcados = new Set(ids);
          this.mensajes = this.mensajes.map(m => marcados.has(m.id) ? {...m, leidoAt: new Date().toISOString()} : m);
        }
        this.red.actualizarContador(); this.recargar$.next();
      },
      error: () => { /* El siguiente refresco puede volver a intentarlo. */ }
    });
  }
  cargarAnteriores(): void {
    const id = this.activa?.id;
    if (!id || !this.cursor || this.cargandoAnteriores) return;
    this.cargandoAnteriores = true;
    const el = this.historial?.nativeElement;
    const alto = el?.scrollHeight || 0; const arriba = el?.scrollTop || 0;
    this.red.mensajes(id, this.cursor).pipe(takeUntil(this.destruir$), finalize(() => this.cargandoAnteriores = false)).subscribe({
      next: r => {
        if (this.activa?.id !== id) return;
        this.combinarMensajes(r.mensajes);
        this.cursor = r.antesDeMensajeId; this.hayMasMensajes = r.hayMas;
        requestAnimationFrame(() => { if (el && this.activa?.id === id) el.scrollTop = el.scrollHeight - alto + arriba; });
        this.marcarRecibidos(r.mensajes);
      },
      error: e => this.errorChat = this.mensajeError(e,'No se pudieron cargar los mensajes anteriores.')
    });
  }
  enviar(): void {
    const id = this.activa?.id; const texto = this.borrador.trim();
    if (!id || !this.activa?.puedeEnviar || !texto || texto.length > 4000 || this.enviando) return;
    if (!this.pendiente || this.pendiente.conexionId !== id || this.pendiente.texto !== texto)
      this.pendiente = {conexionId: id, texto, id: crypto.randomUUID()};
    const intento = this.pendiente; this.enviando = true; this.errorChat = '';
    this.red.enviar(id, intento.id, texto).pipe(takeUntil(this.destruir$), finalize(() => this.enviando = false)).subscribe({
      next: m => {
        if (this.pendiente?.id === intento.id) this.pendiente = null;
        if (this.activa?.id === id) { this.borrador = ''; this.combinarMensajes([m]); this.bajar(); }
        this.recargar$.next();
      },
      error: e => { if (this.activa?.id === id) this.errorChat = this.mensajeError(e,'No pudimos enviar el mensaje. Podés reintentar.'); }
    });
  }
  private bajar(): void {
    const id = this.activa?.id;
    requestAnimationFrame(() => {
      const el = this.historial?.nativeElement;
      if (el && this.activa?.id === id) { el.scrollTop = el.scrollHeight; this.marcarVisibles(); }
    });
  }
  iniciales(nombre: string): string { return nombre.trim().split(/\s+/).filter(Boolean).slice(0,2).map(p => p[0].toUpperCase()).join('') || 'CS'; }
  mostrarImagen(event: Event): void { (event.target as HTMLImageElement).style.display = ""; }
  ocultarImagen(event: Event): void { (event.target as HTMLImageElement).style.display = 'none'; }
  trackId(_: number, item: {id:string}): string { return item.id; }
  private mensajeError(e: any, fallback: string): string {
    return typeof e?.error?.message === 'string' ? e.error.message : fallback;
  }
  ngOnDestroy(): void { this.destruir$.next(); this.destruir$.complete(); this.chat$.complete(); }
}
