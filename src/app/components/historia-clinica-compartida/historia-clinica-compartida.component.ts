import { Component, Input, Output, EventEmitter, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { PacienteIncorporacionExternaService } from '../../services/paciente-incorporacion-externa.service';
import { EstadoIncorporacionExternaResponse, AutorizacionIncorporacionExterna } from '../../models/paciente-incorporacion-externa.models';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil, finalize } from 'rxjs';
import { HistoriaClinicaComparticionService } from '../../services/historia-clinica-comparticion.service';
import { HistoriaClinicaCompartidaDetalle, ArchivoClinicoCompartido } from '../../models/historia-clinica-comparticion.models';

@Component({ selector: 'app-historia-clinica-compartida', standalone: true, imports: [CommonModule], templateUrl: './historia-clinica-compartida.component.html', styleUrl: './historia-clinica-compartida.component.css' })
export class HistoriaClinicaCompartidaComponent implements OnInit, OnDestroy {
  @Input({ required: true }) comparticionId!: string;
  @Output() cerrar = new EventEmitter<void>();
  detalle: HistoriaClinicaCompartidaDetalle | null = null;
  cargando = false;
  error = '';
  archivoError = '';
  abriendo = false;
  vista: { url: string; nombre: string } | null = null;
  private readonly destruir$ = new Subject<void>();
  private readonly cancelarArchivo$ = new Subject<void>();
  estado: EstadoIncorporacionExternaResponse | null = null;
  autorizacion: AutorizacionIncorporacionExterna | null = null;
  consultandoEstado = false;
  guardando = false;
  formulario = false;
  errorIncorporacion = '';
  constructor(private readonly servicio: HistoriaClinicaComparticionService,
    private readonly incorporaciones: PacienteIncorporacionExternaService,
    private readonly router: Router) {}

  consultarEstado(): void {
    if (!this.detalle || this.consultandoEstado || this.guardando) return;
    this.estado = null; this.errorIncorporacion = ''; this.consultandoEstado = true;
    this.incorporaciones.obtenerEstado(this.comparticionId).pipe(takeUntil(this.destruir$), finalize(() => this.consultandoEstado = false)).subscribe({
      next: e => this.estado = e,
      error: e => { this.errorIncorporacion = [403,404].includes(e.status) ? 'La incorporación no está disponible para esta historia y organización.' : 'No pudimos verificar la incorporación.'; }
    });
  }
  iniciarIncorporacion(): void {
    if (!this.detalle || !this.estado?.puedeIncorporar || this.guardando || this.formulario) return;
    this.formulario = true; this.autorizacion = null; this.errorIncorporacion = '';
    this.cerrarArchivo();
    this.incorporaciones.obtenerAutorizacion().pipe(takeUntil(this.destruir$)).subscribe({
      next: a => { if (this.formulario) this.autorizacion = a; },
      error: () => { this.formulario = false; this.errorIncorporacion = 'No pudimos obtener el texto de autorización. Volvé a intentar.'; }
    });
  }
  get puedeConfirmar(): boolean {
    return !!(this.detalle && this.estado?.puedeIncorporar && this.autorizacion && this.formulario && !this.guardando);
  }
  confirmarIncorporacion(): void {
    if (!this.puedeConfirmar || !this.autorizacion) return;
    this.guardando = true; this.errorIncorporacion = '';
    this.incorporaciones.incorporar({ comparticionId: this.comparticionId,
      confirmacion: true,
      textoAutorizacion: this.autorizacion.textoAutorizacion,
      versionAutorizacion: this.autorizacion.versionAutorizacion
    }).pipe(takeUntil(this.destruir$), finalize(() => this.guardando = false)).subscribe({
      next: r => { this.formulario = false; this.autorizacion = null; this.estado = { comparticionId: r.comparticionId, estado: 'YaIncorporado', pacienteNombre: this.detalle?.comparticion.pacienteNombre || '', yaIncorporado: true, puedeIncorporar: false, requiereVerificacion: false, pacienteLocalId: r.pacienteLocalId, incorporacionId: r.incorporacionId, mensaje: r.mensaje }; },
      error: e => { this.formulario = false; this.estado = null; this.errorIncorporacion = [403,404,409].includes(e.status) ? 'El acceso o la identidad cambió. Actualizá el acceso antes de continuar.' : 'No pudimos confirmar la incorporación. Verificá su estado antes de reintentar.'; }
    });
  }
  async verFicha(): Promise<void> {
    const id = this.estado?.yaIncorporado ? this.estado.pacienteLocalId : null;
    if (!id || this.guardando) return;
    try { if (await this.router.navigate(['/dashboard/clientes', id])) this.cerrar.emit(); }
    catch { this.errorIncorporacion = 'No pudimos abrir la ficha.'; }
  }
  cerrarModal(): void { if (!this.guardando) this.cerrar.emit(); }

  ngOnInit(): void { this.cargar(); }
  ngOnDestroy(): void { this.destruir$.next(); this.destruir$.complete(); this.cerrarArchivo(); this.cancelarArchivo$.complete(); this.detalle = null; }
  cargar(): void {
    if (this.cargando || this.guardando || this.consultandoEstado || this.formulario) return;
    this.estado = null; this.errorIncorporacion = '';
    this.cerrarArchivo(); this.detalle = null; this.error = ''; this.cargando = true;
    this.servicio.obtenerDetalle(this.comparticionId).pipe(takeUntil(this.destruir$), finalize(() => this.cargando = false)).subscribe({
      next: d => { if (d.comparticion.accesoVigente) { this.detalle = d; this.consultarEstado(); } else this.error = 'El acceso ya no está vigente.'; },
      error: e => this.error = [403,404,409].includes(e.status) ? 'La historia no está disponible. El acceso puede haber vencido o sido revocado.' : 'No pudimos consultar la historia clínica.'
    });
  }
  cerrarArchivo(): void { this.cancelarArchivo$.next(); if (this.vista) URL.revokeObjectURL(this.vista.url); this.vista = null; this.archivoError = ''; }
  @HostListener('document:keydown.escape') escape(): void { if (this.vista) this.cerrarArchivo(); else if (this.formulario && !this.guardando) this.formulario = false; else this.cerrarModal(); }
  abrirArchivo(a: ArchivoClinicoCompartido): void {
    if (!this.detalle || this.abriendo || this.formulario || this.guardando) return;
    this.cerrarArchivo(); this.abriendo = true;
    this.servicio.obtenerArchivo(this.comparticionId, a.id).pipe(takeUntil(this.destruir$), takeUntil(this.cancelarArchivo$), finalize(() => this.abriendo = false)).subscribe({
      next: blob => {
        const tipo = (a.tipoArchivo || '').toLowerCase();
        if (['image/jpeg','image/png','image/webp','image/gif'].includes(tipo)) {
          this.vista = { url: URL.createObjectURL(new Blob([blob], {type: tipo})), nombre: a.nombreArchivo };
        } else {
          // No insertar HTML, SVG ni documentos activos en el DOM.
          const url = URL.createObjectURL(new Blob([blob], {type: 'application/octet-stream'}));
          const link = document.createElement('a'); link.href = url; link.download = a.nombreArchivo; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        }
      }, error: e => { if ([403,404,409].includes(e.status)) { this.detalle = null; this.estado = null; this.formulario = false; this.error = 'El recurso ya no está disponible. Volvé a verificar el acceso.'; } else this.archivoError = 'No pudimos abrir el archivo.'; }
    });
  }
}
