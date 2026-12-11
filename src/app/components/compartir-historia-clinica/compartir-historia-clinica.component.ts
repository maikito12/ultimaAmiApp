import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize, Subject, takeUntil } from 'rxjs';
import { HistoriaClinicaComparticionService } from '../../services/historia-clinica-comparticion.service';
import { AutorizacionComparticion, ComparticionCreada, CompartirHistoriaClinicaPayload, DuracionComparticion } from '../../models/historia-clinica-comparticion.models';

export interface ContactoComparticion { id: string; nombre: string; especialidad?: string; fotoUrl?: string; }
export interface ArchivoSeleccionable { id: string; nombreArchivo: string; }
export interface EvolucionSeleccionable { id: string; fecha: string; motivoConsulta?: string | null; archivos: ArchivoSeleccionable[]; }

@Component({ selector: 'app-compartir-historia-clinica', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './compartir-historia-clinica.component.html', styleUrl: './compartir-historia-clinica.component.css' })
export class CompartirHistoriaClinicaComponent implements OnInit, OnDestroy {
  @Input({ required: true }) pacienteId!: string;
  @Input() pacienteNombre = '';
  @Input() contactos: ContactoComparticion[] = [];
  @Input() evoluciones: EvolucionSeleccionable[] = [];
  @Output() cerrar = new EventEmitter<void>();
  @Output() compartido = new EventEmitter<ComparticionCreada[]>();
  paso = 1;
  busqueda = '';
  destinatarios = new Set<string>();
  consultas = new Set<string>();
  archivos = new Set<string>();
  duracion: DuracionComparticion = 30;
  readonly duraciones: DuracionComparticion[] = [7, 30, 90, null];
  autorizacion: AutorizacionComparticion | null = null;
  autorizacionPaciente = false;
  cargandoAutorizacion = false;
  enviando = false;
  error = '';
  private readonly solicitudId = crypto.randomUUID();
  private ultimoPayload: CompartirHistoriaClinicaPayload | null = null;
  private readonly destruir$ = new Subject<void>();
  constructor(private comparticionService: HistoriaClinicaComparticionService) {}
  ngOnInit(): void { this.cargarAutorizacion(); }
  ngOnDestroy(): void { this.destruir$.next(); this.destruir$.complete(); }
  cargarAutorizacion(): void {
    if (this.cargandoAutorizacion || this.enviando || this.ultimoPayload) return;
    this.cargandoAutorizacion = true; this.error = ''; this.autorizacion = null; this.autorizacionPaciente = false;
    this.comparticionService.obtenerAutorizacion().pipe(takeUntil(this.destruir$), finalize(() => this.cargandoAutorizacion = false)).subscribe({
      next: a => this.autorizacion = a,
      error: () => this.error = 'No pudimos cargar la autorización vigente.'
    });
  }
  get contactosFiltrados(): ContactoComparticion[] {
    const texto = this.busqueda.trim().toLowerCase();
    return this.contactos.filter(c => `${c.nombre} ${c.especialidad ?? ''}`.toLowerCase().includes(texto));
  }
  get destinatariosSeleccionados(): ContactoComparticion[] { return this.contactos.filter(c => this.destinatarios.has(c.id)); }
  cambiarDestinatario(id: string): void {
    if (this.enviando || this.ultimoPayload) return;
    if (this.destinatarios.has(id)) this.destinatarios.delete(id);
    else { if (this.destinatarios.size >= 10) { this.error = 'Podés seleccionar hasta 10 profesionales.'; return; } this.destinatarios.add(id); }
    this.invalidarAutorizacion();
  }
  cambiarConsulta(e: EvolucionSeleccionable): void {
    if (this.enviando || this.ultimoPayload) return;
    if (this.consultas.has(e.id)) { this.consultas.delete(e.id); e.archivos.forEach(a => this.archivos.delete(a.id)); }
    else { if (this.consultas.size >= 100) { this.error = 'Podés seleccionar hasta 100 evoluciones.'; return; } this.consultas.add(e.id); }
    this.invalidarAutorizacion();
  }
  cambiarArchivo(evolucionId: string, archivoId: string): void {
    if (this.enviando || this.ultimoPayload || !this.consultas.has(evolucionId)) return;
    if (this.archivos.has(archivoId)) this.archivos.delete(archivoId);
    else { if (this.archivos.size >= 100) { this.error = 'Podés seleccionar hasta 100 archivos.'; return; } this.archivos.add(archivoId); }
    this.invalidarAutorizacion();
  }
  cambiarDuracion(valor: DuracionComparticion): void {
    if (this.enviando || this.ultimoPayload) return;
    this.duracion = valor; this.invalidarAutorizacion();
  }
  private invalidarAutorizacion(): void { this.autorizacionPaciente = false; this.error = ''; }
  get autorizacionValida(): boolean { return !!this.autorizacion && this.autorizacionPaciente && !this.cargandoAutorizacion; }
  get puedeContinuar(): boolean {
    switch (this.paso) { case 1: return this.destinatarios.size > 0; case 2: return this.consultas.size > 0; case 3: return this.autorizacionValida; default: return false; }
  }
  siguiente(): void { if (!this.puedeContinuar || this.enviando) return; this.error = ''; this.paso = Math.min(this.paso + 1, 4); }
  get intentoRealizado(): boolean { return this.ultimoPayload !== null; }
  anterior(): void { if (this.enviando || this.ultimoPayload) return; this.error = ''; this.paso = Math.max(this.paso - 1, 1); }
  get duracionTexto(): string { return this.duracion === null ? 'Hasta revocar el acceso' : `${this.duracion} días`; }
  get puedeEnviar(): boolean { return !this.enviando && this.paso === 4 && !!this.pacienteId && this.destinatarios.size > 0 && this.consultas.size > 0 && this.autorizacionValida; }
  enviar(): void {
    if (!this.puedeEnviar || !this.autorizacion) return;
    const payload: CompartirHistoriaClinicaPayload = {
      pacienteId: this.pacienteId, solicitudId: this.solicitudId,
      destinatariosIds: [...this.destinatarios].sort(), consultasIds: [...this.consultas].sort(), archivosIds: [...this.archivos].sort(),
      duracionDias: this.duracion, autorizacionPaciente: true,
      textoAutorizacion: this.autorizacion.textoAutorizacion, versionAutorizacion: this.autorizacion.versionAutorizacion
    };
    if (this.ultimoPayload && JSON.stringify(this.ultimoPayload) !== JSON.stringify(payload)) { this.error = 'Ya existe un intento de envío. Verificá las historias enviadas antes de iniciar otra solicitud.'; return; }
    this.ultimoPayload = payload; this.enviando = true; this.error = '';
    this.comparticionService.compartir(payload).pipe(takeUntil(this.destruir$), finalize(() => this.enviando = false)).subscribe({
      next: resultado => this.compartido.emit(resultado),
      error: () => this.error = 'No pudimos confirmar el envío. Podés reintentar la misma solicitud sin modificar los datos. Antes de iniciar otra solicitud, verificá las historias enviadas.'
    });
  }
  solicitarCierre(): void { if (!this.enviando) this.cerrar.emit(); }
}
