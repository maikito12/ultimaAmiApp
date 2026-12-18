import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ProfesionalService, ProfesionalEspecialidad, ProfesionalSucursal } from '../../services/profesional.service';
import {
  ProfesionalMotivosConsultaService,
  MotivoConsulta,
  CrearMotivoConsulta,
  ActualizarMotivoConsulta,
  HorarioDisponibleMotivo,
  FranjaMotivo,
  GuardarFranjaMotivo,
  ModalidadFranja
} from '../../services/profesional-motivos-consulta.service';
import { AlertaService } from '../../services/alerta.service';
import { DialogoService } from '../../services/dialogo.service';

interface FranjaEditable {
  clave: number;
  horarioAtencionId: string;
  modalidad: ModalidadFranja;
  horaInicio: string;
  horaFin: string;
  exclusivo: boolean;
}

interface GrupoSucursal {
  id: string;
  nombre: string;
  horarios: HorarioDisponibleMotivo[];
}

@Component({
  selector: 'app-profesional-motivos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './profesional-motivos.component.html',
  styleUrl: './profesional-motivos.component.css'
})
export class ProfesionalMotivosComponent implements OnChanges {
  @Input() profesionalOrganizacionId: string | null = null;

  motivos: MotivoConsulta[] = [];
  especialidades: ProfesionalEspecialidad[] = [];
  sucursales: ProfesionalSucursal[] = [];
  cargando = false;
  erroresCarga: string[] = [];
  guardando = false;
  editando = false;
  idEditando: string | null = null;
  mostrandoInactivos = false;

  formulario = this.formularioVacio();

  // Configuración de disponibilidad por motivo (separada del CRUD existente).
  motivoConfigurando: MotivoConsulta | null = null;
  cargandoDisponibilidad = false;
  guardandoDisponibilidad = false;
  horariosDisponibles: HorarioDisponibleMotivo[] = [];
  franjasEditables: FranjaEditable[] = [];
  private siguienteClave = 1;
  private solicitudDisponibilidad = 0;
  private solicitudCarga = 0;

  readonly diasSemana: Record<number, string> = {
    1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves',
    5: 'Viernes', 6: 'Sábado', 7: 'Domingo'
  };

  constructor(
    private motivosService: ProfesionalMotivosConsultaService,
    private profesionalService: ProfesionalService,
    private alertaService: AlertaService,
    private dialogoService: DialogoService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['profesionalOrganizacionId']) {
      this.solicitudCarga++;
      this.erroresCarga = [];
      this.cargando = false;
      this.cancelar();
      this.cerrarDisponibilidad();
      this.motivos = [];
      this.especialidades = [];
      this.sucursales = [];
      if (this.profesionalOrganizacionId) void this.cargar();
    }
  }

  private formularioVacio() {
    return {
      profesionalEspecialidadId: '',
      nombre: '',
      duracionMinutos: null as number | null,
      precio: null as number | null,
      permitePresencial: true,
      permiteVirtual: false,
      duracionVirtualMinutos: null as number | null,
      precioVirtual: null as number | null,
      capacidadesPorSucursal: {} as Record<string, number>,
      orden: 0,
      sucursalIds: [] as string[]
    };
  }

  get motivosVisibles(): MotivoConsulta[] {
    return this.motivos.filter(x => this.mostrandoInactivos || x.activo);
  }

  // Mantener referencias estables: no reconstruir los grupos en cada detección de cambios.
  sucursalesConHorarios: GrupoSucursal[] = [];
  modalidadDisponibilidad: 'presencial' | 'virtual' = 'presencial';
  get gruposVisibles(): GrupoSucursal[] {
    return this.sucursalesConHorarios.filter(g => (g.id === 'virtual') === (this.modalidadDisponibilidad === 'virtual'));
  }
  usarHabituales(): void {
    const modalidad = this.modalidadDisponibilidad === 'virtual' ? 1 : 0;
    this.franjasEditables = this.franjasEditables.filter(f => f.modalidad !== modalidad);
  }

  private agruparHorariosPorSucursal(): void {
    const grupos = new Map<string, GrupoSucursal>();
    for (const horario of this.horariosDisponibles) {
      const id = horario.sucursalId ?? "virtual";
      let grupo = grupos.get(id);
      if (!grupo) {
        grupo = { id, nombre: horario.sucursalNombre, horarios: [] };
        grupos.set(id, grupo);
      }
      grupo.horarios.push(horario);
    }
    this.sucursalesConHorarios = Array.from(grupos.values()).map(grupo => ({
      ...grupo,
      horarios: [...grupo.horarios].sort((a, b) =>
        a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio))
    }));
  }

  trackSucursal(_index: number, sucursal: GrupoSucursal): string {
    return sucursal.id;
  }

  trackHorario = (_index: number, horario: HorarioDisponibleMotivo): string => {
    return this.claveHorario(horario);
  };

  private normalizarModalidad(valor: unknown): ModalidadFranja {
    const texto = String(valor).toLowerCase();
    if (texto === '0' || texto === 'presencial') return 0;
    if (texto === '1' || texto === 'virtual') return 1;
    throw new Error('La respuesta no incluye una modalidad válida.');
  }

  private claveHorario(h: { horarioAtencionId: string; modalidad: ModalidadFranja | string }): string {
    return `${this.normalizarModalidad(h.modalidad)}:${h.horarioAtencionId}`;
  }

  private mapearFranja(f: FranjaMotivo): FranjaEditable {
    return {
      clave: this.siguienteClave++, horarioAtencionId: f.horarioAtencionId,
      modalidad: this.normalizarModalidad(f.modalidad),
      horaInicio: this.aHoraCorta(f.horaInicio), horaFin: this.aHoraCorta(f.horaFin), exclusivo: f.exclusivo
    };
  }

  private convertirFranjas(franjas: FranjaEditable[]): GuardarFranjaMotivo[] {
    return franjas.map(f => ({
      horarioAtencionId: f.horarioAtencionId,
      modalidad: f.modalidad,
      horaInicio: `${f.horaInicio}:00`,
      horaFin: `${f.horaFin}:00`,
      exclusivo: f.exclusivo
    }));
  }

  private mismaVentana(a: HorarioDisponibleMotivo, b: HorarioDisponibleMotivo): boolean {
    return a.diaSemana === b.diaSemana &&
      this.aHoraCorta(a.horaInicio) === this.aHoraCorta(b.horaInicio) &&
      this.aHoraCorta(a.horaFin) === this.aHoraCorta(b.horaFin);
  }

  // No se inventan identificadores: el mismo horario padre puede usarse
  // para una franja presencial y otra virtual, diferenciadas por modalidad.
  private proyectarVirtual(h: HorarioDisponibleMotivo): HorarioDisponibleMotivo {
    return { ...h, modalidad: 1, sucursalId: null, sucursalNombre: 'Atención virtual' };
  }

  trackFranja(_index: number, franja: FranjaEditable): number {
    return franja.clave;
  }

  nombreEspecialidad(id: string): string {
    return this.especialidades.find(x => x.id === id)?.especialidad ?? 'Especialidad';
  }

  // Mostrar en cada motivo las sedes habilitadas, no solo los horarios específicos.
  nombresSucursales(motivo: MotivoConsulta): string {
    const ids = motivo.sucursalIds ?? [];
    if (!ids.length) return 'Sin sucursales asignadas';
    return ids.map(id => this.sucursales.find(s => s.sucursalId === id)?.sucursal ?? 'Sucursal no disponible').join(' · ');
  }

  estaSucursalSeleccionada(sucursalId: string): boolean {
    return this.formulario.sucursalIds.includes(sucursalId);
  }

  alternarSucursal(sucursalId: string, seleccionada: boolean): void {
    const ids = new Set(this.formulario.sucursalIds);
    if (seleccionada) { ids.add(sucursalId); this.formulario.capacidadesPorSucursal[sucursalId] ??= 1; }
    else { ids.delete(sucursalId); delete this.formulario.capacidadesPorSucursal[sucursalId]; }
    this.formulario.sucursalIds = [...ids];
  }

  async cargar(): Promise<void> {
    const id = this.profesionalOrganizacionId;
    if (!id) return;
    const solicitud = ++this.solicitudCarga;
    this.cargando = true;
    this.erroresCarga = [];
    try {
      const [motivos, especialidades, sucursales] = await Promise.allSettled([
        firstValueFrom(this.motivosService.listar(id)),
        firstValueFrom(this.profesionalService.obtenerProfesionalEspecialidades(id)),
        firstValueFrom(this.profesionalService.obtenerProfesionalSucursales(id))
      ] as const);
      if (solicitud !== this.solicitudCarga || id !== this.profesionalOrganizacionId) return;

      this.motivos = motivos.status === 'fulfilled' ? motivos.value : [];
      this.especialidades = especialidades.status === 'fulfilled'
        ? especialidades.value.filter(x => x.activo) : [];
      this.sucursales = sucursales.status === 'fulfilled'
        ? sucursales.value.filter(x => x.activo) : [];

      const errores: string[] = [];
      const registrarError = (nombre: string, resultado: PromiseSettledResult<unknown>) => {
        if (resultado.status !== 'rejected') return;
        const error = resultado.reason;
        console.error(`[Motivos] Error al cargar ${nombre}`, error);
        const estado = error?.status ? ` (HTTP ${error.status})` : '';
        errores.push(`${nombre}${estado}: ${error?.error?.message ?? 'Intentá nuevamente.'}`);
      };
      registrarError('Motivos', motivos);
      registrarError('Especialidades', especialidades);
      registrarError('Sucursales', sucursales);
      this.erroresCarga = errores;
      if (errores.length) {
        this.alertaService.error('No pudimos completar la carga', errores.join(' · '));
      }
    } catch (error: any) {
      if (solicitud === this.solicitudCarga && id === this.profesionalOrganizacionId) {
        this.motivos = [];
        this.especialidades = [];
        this.sucursales = [];
        this.erroresCarga = ['No pudimos completar la carga. Intentá nuevamente.'];
        this.alertaService.error('No pudimos cargar los motivos',
          error?.error?.message ?? 'Intentá nuevamente.');
      }
    } finally {
      if (solicitud === this.solicitudCarga && id === this.profesionalOrganizacionId) {
        this.cargando = false;
      }
    }
  }

  horariosFormulario: (HorarioDisponibleMotivo & { profesionalEspecialidadId: string })[] = [];
  franjasFormulario: FranjaEditable[] = [];
  cargandoFranjasFormulario = false;
  errorFranjasFormulario = '';
  private solicitudFormulario = 0;
  private franjasModificadas = false;

  async cargarFranjasFormulario(): Promise<void> {
    const contexto = this.profesionalOrganizacionId;
    if (!contexto) return;
    const solicitud = ++this.solicitudFormulario;
    this.cargandoFranjasFormulario = true;
    this.errorFranjasFormulario = '';
    try {
      const [horarios, franjas] = await Promise.all([
        firstValueFrom(this.profesionalService.obtenerHorariosParaReserva(contexto)),
        this.idEditando ? firstValueFrom(this.motivosService.obtenerFranjas(this.idEditando)) : Promise.resolve([] as FranjaMotivo[])
      ]);
      if (solicitud !== this.solicitudFormulario) return;
      this.horariosFormulario = horarios
        .filter(h => h.sucursalId == null || this.sucursales.some(s => s.sucursalId === h.sucursalId))
        .map(h => ({ horarioAtencionId: h.id,
          modalidad: h.sucursalId == null ? 1 : 0,
          sucursalId: h.sucursalId ?? null,
          sucursalNombre: this.sucursales.find(s => s.sucursalId === h.sucursalId)?.sucursal ?? 'Atención virtual',
          diaSemana: h.diaSemana, horaInicio: h.horaInicio, horaFin: h.horaFin,
          profesionalEspecialidadId: h.profesionalEspecialidadId }));
      this.franjasFormulario = franjas.map(f => this.mapearFranja(f));
      const disponibles = [
        ...this.horariosFormulario.filter(h => h.sucursalId !== null),
        ...this.horariosFormulario.map(h => this.proyectarVirtual(h))
      ];
      const claves = new Set(disponibles.map(h => this.claveHorario(h)));
      if (this.franjasFormulario.some(f => !claves.has(this.claveHorario(f)))) {
        this.errorFranjasFormulario = 'Hay franjas anteriores que no pudimos vincular. Revisá los horarios habituales.';
      }
    } catch { if (solicitud === this.solicitudFormulario) this.errorFranjasFormulario = 'No pudimos cargar los horarios. Reintentá antes de guardar.'; }
    finally { if (solicitud === this.solicitudFormulario) this.cargandoFranjasFormulario = false; }
  }

  horariosDeSede(id: string | null): HorarioDisponibleMotivo[] {
    const horarios = this.horariosFormulario.filter(h => h.profesionalEspecialidadId === this.formulario.profesionalEspecialidadId);
    if (id !== null) return horarios.filter(h => h.sucursalId === id);

    // Mostrar primero horarios virtuales explícitos. Para intervalos iguales
    // preferir el padre que ya tiene franjas (evita ocultar datos existentes).
    // Si no hay franjas previas, elegir el mismo orden estable que el backend.
    const virtuales = horarios.filter(h => h.sucursalId === null);
    const habituales = horarios.filter(h => h.sucursalId !== null)
      .sort((a, b) => a.horarioAtencionId.localeCompare(b.horarioAtencionId))
      .map(h => this.proyectarVirtual(h));
    const candidatos = [...virtuales, ...habituales];
    const resultado: HorarioDisponibleMotivo[] = [];
    const usados = new Set(this.franjasFormulario.filter(f => f.modalidad === 1).map(f => f.horarioAtencionId));

    for (const h of candidatos) {
      const iguales = candidatos.filter(x => this.mismaVentana(x, h));
      const conFranjas = iguales.filter(x => usados.has(x.horarioAtencionId));
      // Mantener visibles todos los padres con franjas ya guardadas.
      const elegidos = conFranjas.length ? conFranjas : [iguales[0]];
      if (elegidos.some(x => x.horarioAtencionId === h.horarioAtencionId) &&
          !resultado.some(x => this.claveHorario(x) === this.claveHorario(h))) resultado.push(h);
    }
    return resultado.sort((a, b) => a.diaSemana - b.diaSemana || a.horaInicio.localeCompare(b.horaInicio));
  }

  franjasDeHorarioFormulario(h: HorarioDisponibleMotivo): FranjaEditable[] {
    const clave = this.claveHorario(h);
    return this.franjasFormulario.filter(f => this.claveHorario(f) === clave);
  }
  especificoSede(id: string | null): boolean {
    return this.horariosDeSede(id).some(h => this.franjasDeHorarioFormulario(h).length > 0);
  }
  agregarFranjaFormulario(h: HorarioDisponibleMotivo): void {
    this.franjasModificadas = true;
    this.franjasFormulario.push({ clave: this.siguienteClave++, horarioAtencionId: h.horarioAtencionId,
      modalidad: this.normalizarModalidad(h.modalidad),
      horaInicio: this.aHoraCorta(h.horaInicio), horaFin: this.aHoraCorta(h.horaFin), exclusivo: false });
  }
  quitarFranjaFormulario(clave: number): void {
    this.franjasModificadas = true;
    this.franjasFormulario = this.franjasFormulario.filter(f => f.clave !== clave);
  }
  habitualesFormulario(id: string | null): void {
    const claves = new Set(this.horariosDeSede(id).map(h => this.claveHorario(h)));
    this.franjasModificadas = true;
    this.franjasFormulario = this.franjasFormulario.filter(f => !claves.has(this.claveHorario(f)));
  }
  marcarFranjasFormulario(): void { this.franjasModificadas = true; }

  nuevo(): void {
    this.cerrarDisponibilidad();
    this.idEditando = null;
    this.formulario = this.formularioVacio();
    this.formulario.profesionalEspecialidadId = this.especialidades[0]?.id ?? '';
    this.formulario.orden = this.motivos.length;
    this.editando = true;
    this.franjasModificadas = false;
    this.franjasFormulario = [];
    void this.cargarFranjasFormulario();
  }

  editar(motivo: MotivoConsulta): void {
    this.cerrarDisponibilidad();
    this.idEditando = motivo.id;
    this.formulario = {
      profesionalEspecialidadId: motivo.profesionalEspecialidadId,
      nombre: motivo.nombre,
      duracionMinutos: motivo.duracionMinutos,
      precio: motivo.precio,
      permitePresencial: motivo.permitePresencial ?? true,
      permiteVirtual: motivo.permiteVirtual ?? false,
      duracionVirtualMinutos: motivo.duracionVirtualMinutos ?? null,
      precioVirtual: motivo.precioVirtual ?? null,
      capacidadesPorSucursal: Object.fromEntries((motivo.sucursalIds ?? []).map(id => [id, motivo.capacidadesPorSucursal?.[id] ?? 1])),
      orden: motivo.orden,
      sucursalIds: [...(motivo.sucursalIds ?? [])]
    };
    this.editando = true;
    this.franjasModificadas = false;
    this.franjasFormulario = [];
    void this.cargarFranjasFormulario();
  }

  cancelar(): void {
    this.solicitudFormulario++;
    this.cargandoFranjasFormulario = false;
    this.errorFranjasFormulario = "";
    this.franjasFormulario = [];
    this.franjasModificadas = false;
    this.editando = false;
    this.idEditando = null;
    this.formulario = this.formularioVacio();
  }

  async guardar(): Promise<void> {
    if (this.guardando || !this.profesionalOrganizacionId) return;
    const nombre = this.formulario.nombre.trim();
    const duracion = this.formulario.duracionMinutos;
    const precio = this.formulario.precio;
    if (!nombre || nombre.length > 150 || !this.formulario.profesionalEspecialidadId) {
      this.alertaService.error('Datos incompletos', 'Ingresá un nombre y elegí una especialidad.');
      return;
    }
    if (!this.formulario.permitePresencial && !this.formulario.permiteVirtual) {
      this.alertaService.error("Modalidad requerida", "Elegí al menos una modalidad."); return;
    }
    if (this.formulario.permitePresencial && this.formulario.sucursalIds.length === 0) {
      this.alertaService.error('Seleccioná una sucursal', 'Elegí al menos una sucursal donde ofrecés esta prestación.');
      return;
    }
    const disponibles = new Set(this.sucursales.map(x => x.sucursalId));
    if (this.formulario.permitePresencial && this.formulario.sucursalIds.some(id => !disponibles.has(id))) {
      this.alertaService.error('Sucursales no disponibles', 'Hay sucursales que ya no están habilitadas. Actualizá la selección.');
      return;
    }
    if ((duracion !== null && (!Number.isInteger(duracion) || duracion <= 0)) ||
        (precio !== null && (!Number.isFinite(precio) || precio < 0))) {
      this.alertaService.error('Valores inválidos', 'Revisá la duración y el precio.');
      return;
    }

    const dv = this.formulario.duracionVirtualMinutos;
    const pv = this.formulario.precioVirtual;
    if (this.formulario.permiteVirtual && ((dv !== null && (!Number.isInteger(dv) || dv <= 0)) || (pv !== null && (!Number.isFinite(pv) || pv < 0)))) {
      this.alertaService.error('Valores inválidos', 'Revisá la duración y el precio virtual.'); return;
    }
    const capacidades: Record<string, number> = {};
    if (this.formulario.permitePresencial) for (const id of this.formulario.sucursalIds) {
      const valor = this.formulario.capacidadesPorSucursal[id];
      if (!Number.isInteger(valor) || valor < 1) { this.alertaService.error('Cupos inválidos', 'Ingresá al menos un cupo por sucursal.'); return; }
      capacidades[id] = valor;
    }
    const datos: ActualizarMotivoConsulta = {
      profesionalEspecialidadId: this.formulario.profesionalEspecialidadId,
      nombre,
      duracionMinutos: duracion,
      precio,
      orden: this.formulario.orden,
      permitePresencial: this.formulario.permitePresencial,
      permiteVirtual: this.formulario.permiteVirtual,
      duracionVirtualMinutos: dv,
      precioVirtual: pv,
      capacidadesPorSucursal: capacidades,
      sucursalIds: this.formulario.permitePresencial ? [...this.formulario.sucursalIds] : []
    };

    if (this.cargandoFranjasFormulario || this.errorFranjasFormulario) return;
    const permitidos = [...(this.formulario.permitePresencial ? this.formulario.sucursalIds.flatMap(id => this.horariosDeSede(id)) : []), ...(this.formulario.permiteVirtual ? this.horariosDeSede(null) : [])];
    const clavesPermitidas = new Set(permitidos.map(h => this.claveHorario(h)));
    const franjas = this.franjasFormulario.filter(f => clavesPermitidas.has(this.claveHorario(f)));
    const anteriores = this.franjasEditables;
    const horariosAnteriores = this.horariosDisponibles;
    this.franjasEditables = franjas;
    this.horariosDisponibles = permitidos;
    const error = this.validarFranjas();
    this.franjasEditables = anteriores;
    this.horariosDisponibles = horariosAnteriores;
    if (error) { this.alertaService.error('Horarios inválidos', error); return; }
    // El backend guarda el motivo y la configuración completa en una
    // transacción. No hacer un POST/PUT separado que deje cambios parciales.
    if (!this.idEditando || this.franjasModificadas || franjas.length !== this.franjasFormulario.length) {
      datos.franjas = this.convertirFranjas(franjas);
    }
    this.guardando = true;
    try {
      if (this.idEditando) {
        await firstValueFrom(this.motivosService.actualizar(this.idEditando, datos));
      } else {
        const crear: CrearMotivoConsulta = {
          ...datos,
          profesionalOrganizacionId: this.profesionalOrganizacionId
        };
        await firstValueFrom(this.motivosService.crear(crear));
      }
      this.alertaService.success('Motivo guardado', 'Los cambios se guardaron correctamente.');
      this.cancelar();
      await this.cargar();
    } catch (error: any) {
      this.alertaService.error('No pudimos guardar el motivo',
        error?.error?.message ?? 'Intentá nuevamente.');
    } finally {
      this.guardando = false;
    }
  }

  async cambiarEstado(motivo: MotivoConsulta): Promise<void> {
    if (this.guardando) return;
    this.guardando = true;
    try {
      await firstValueFrom(this.motivosService.cambiarEstado(motivo.id, !motivo.activo));
      await this.cargar();
      this.alertaService.success(motivo.activo ? 'Motivo desactivado' : 'Motivo activado');
    } catch (error: any) {
      this.alertaService.error('No pudimos actualizar el estado',
        error?.error?.message ?? 'Intentá nuevamente.');
    } finally {
      this.guardando = false;
    }
  }

  async eliminar(motivo: MotivoConsulta): Promise<void> {
    if (this.guardando) return;
    const confirmar = await this.dialogoService.confirmar({
      titulo: 'Eliminar motivo de consulta',
      mensaje: `¿Querés eliminar «${motivo.nombre}»? Se desactivará para nuevas reservas, sin borrar el historial.`,
      textoConfirmar: 'Eliminar motivo',
      textoCancelar: 'Cancelar',
      variante: 'danger'
    });
    if (!confirmar) return;
    this.guardando = true;
    try {
      await firstValueFrom(this.motivosService.eliminar(motivo.id));
      await this.cargar();
      this.alertaService.success('Motivo eliminado', 'Ya no se mostrará entre los motivos activos.');
    } catch (error: any) {
      this.alertaService.error('No pudimos eliminar el motivo',
        error?.error?.message ?? 'Intentá nuevamente.');
    } finally {
      this.guardando = false;
    }
  }

  // =====================================================
  // DISPONIBILIDAD POR MOTIVO Y SUCURSAL
  // =====================================================

  async abrirDisponibilidad(motivo: MotivoConsulta): Promise<void> {
    if (!motivo.activo || this.guardandoDisponibilidad || this.guardando) return;
    this.cancelar();
    const solicitud = ++this.solicitudDisponibilidad;
    const contextoId = this.profesionalOrganizacionId;
    this.motivoConfigurando = motivo;
    this.modalidadDisponibilidad = motivo.permitePresencial === false ? "virtual" : "presencial";
    this.cargandoDisponibilidad = true;
    this.horariosDisponibles = [];
    this.sucursalesConHorarios = [];
    this.franjasEditables = [];

    try {
      if (!contextoId) throw new Error('Falta identificar al profesional.');
      const [horarios, franjas, habituales] = await Promise.all([
        firstValueFrom(this.motivosService.obtenerHorariosDisponibles(motivo.id)),
        firstValueFrom(this.motivosService.obtenerFranjas(motivo.id)),
        firstValueFrom(this.profesionalService.obtenerHorariosParaReserva(contextoId))
      ]);
      if (solicitud !== this.solicitudDisponibilidad ||
          contextoId !== this.profesionalOrganizacionId) return;

      this.horariosDisponibles = horarios.map(h => ({ ...h, modalidad: this.normalizarModalidad(h.modalidad) }));
      this.franjasEditables = franjas.map(f => this.mapearFranja(f));
      // El endpoint puede deduplicar ventanas virtuales idénticas. Recuperar
      // un padre usado por una franja únicamente si hay una ventana equivalente
      // autorizada por el backend; no crear horarios nuevos.
      for (const f of this.franjasEditables.filter(f => f.modalidad === 1)) {
        if (this.horariosDisponibles.some(h => this.claveHorario(h) === this.claveHorario(f))) continue;
        const padre = habituales.find(h => h.id === f.horarioAtencionId && h.profesionalEspecialidadId === motivo.profesionalEspecialidadId &&
          (h.sucursalId == null || this.sucursales.some(s => s.sucursalId === h.sucursalId)));
        if (!padre) continue;
        const derivado: HorarioDisponibleMotivo = {
          horarioAtencionId: padre.id, modalidad: 1, sucursalId: null, sucursalNombre: 'Atención virtual',
          diaSemana: padre.diaSemana, horaInicio: padre.horaInicio, horaFin: padre.horaFin
        };
        if (this.horariosDisponibles.some(h => this.normalizarModalidad(h.modalidad) === 1 && this.mismaVentana(h, derivado))) {
          this.horariosDisponibles.push(derivado);
        }
      }
      // Si hay un padre con franjas, evitar mostrar otros padres sin franjas
      // para la misma ventana virtual.
      this.horariosDisponibles = this.horariosDisponibles.filter(h =>
        this.normalizarModalidad(h.modalidad) !== 1 ||
        this.franjasEditables.some(f => this.claveHorario(f) === this.claveHorario(h)) ||
        !this.horariosDisponibles.some(x => this.normalizarModalidad(x.modalidad) === 1 &&
          this.mismaVentana(x, h) && this.franjasEditables.some(f => this.claveHorario(f) === this.claveHorario(x))));
      this.agruparHorariosPorSucursal();
      if (this.franjasEditables.some(f => !this.horariosDisponibles.some(h => this.claveHorario(h) === this.claveHorario(f)))) {
        this.alertaService.error('Hay franjas desactualizadas',
          'Cambió algún horario habitual. Revisá la configuración antes de guardarla.');
        this.cerrarDisponibilidad();
      }
    } catch (error: any) {
      if (solicitud === this.solicitudDisponibilidad) {
        this.alertaService.error('No pudimos cargar la disponibilidad',
          error?.error?.message ?? 'Revisá que los nuevos endpoints estén disponibles.');
        this.cerrarDisponibilidad();
      }
    } finally {
      if (solicitud === this.solicitudDisponibilidad) this.cargandoDisponibilidad = false;
    }
  }

  cerrarDisponibilidad(): void {
    this.solicitudDisponibilidad++;
    this.motivoConfigurando = null;
    this.cargandoDisponibilidad = false;
    this.horariosDisponibles = [];
    this.sucursalesConHorarios = [];
    this.franjasEditables = [];
  }

  franjasDelHorario(horario: HorarioDisponibleMotivo): FranjaEditable[] {
    return this.franjasEditables.filter(x => this.claveHorario(x) === this.claveHorario(horario));
  }

  agregarFranja(horario: HorarioDisponibleMotivo): void {
    const actuales = this.franjasDelHorario(horario);
    // Por defecto propone toda la jornada o el tramo posterior a la última franja.
    const ultimaHoraFin = actuales.reduce((max, f) =>
      f.horaFin > max ? f.horaFin : max, this.aHoraCorta(horario.horaInicio));
    const inicio = ultimaHoraFin < this.aHoraCorta(horario.horaFin)
      ? ultimaHoraFin : this.aHoraCorta(horario.horaInicio);
    this.franjasEditables.push({
      clave: this.siguienteClave++,
      horarioAtencionId: horario.horarioAtencionId,
      modalidad: this.normalizarModalidad(horario.modalidad),
      horaInicio: inicio,
      horaFin: this.aHoraCorta(horario.horaFin),
      exclusivo: false
    });
  }

  quitarFranja(clave: number): void {
    this.franjasEditables = this.franjasEditables.filter(x => x.clave !== clave);
  }

  usarHorarioCompleto(horario: HorarioDisponibleMotivo): void {
    this.franjasEditables = this.franjasEditables.filter(
      x => this.claveHorario(x) !== this.claveHorario(horario));
    this.agregarFranja(horario);
  }

  private aHoraCorta(valor: string): string {
    return valor?.substring(0, 5) ?? '';
  }

  private minutos(valor: string): number {
    if (!/^\d{2}:\d{2}$/.test(valor)) return -1;
    const [h, m] = valor.split(':').map(Number);
    if (h > 23 || m > 59) return -1;
    return h * 60 + m;
  }

  private validarFranjas(): string | null {
    const horarios = new Map(this.horariosDisponibles.map(h => [this.claveHorario(h), h]));
    for (const franja of this.franjasEditables) {
      const horario = horarios.get(this.claveHorario(franja));
      if (!horario) return 'Hay franjas vinculadas a horarios que ya no están disponibles.';
      const inicio = this.minutos(franja.horaInicio);
      const fin = this.minutos(franja.horaFin);
      if (inicio < 0 || fin < 0 || inicio >= fin)
        return 'Revisá las horas de inicio y fin de las franjas.';
      if (inicio < this.minutos(this.aHoraCorta(horario.horaInicio)) ||
          fin > this.minutos(this.aHoraCorta(horario.horaFin)))
        return `Una franja de ${horario.sucursalNombre} está fuera del horario habitual.`;
    }
    for (let i = 0; i < this.franjasEditables.length; i++) {
      for (let j = i + 1; j < this.franjasEditables.length; j++) {
        const a = this.franjasEditables[i];
        const b = this.franjasEditables[j];
        const ha = horarios.get(this.claveHorario(a))!;
        const hb = horarios.get(this.claveHorario(b))!;
        if (a.modalidad === b.modalidad && ha.sucursalId === hb.sucursalId &&
            ha.diaSemana === hb.diaSemana &&
            this.minutos(a.horaInicio) < this.minutos(b.horaFin) &&
            this.minutos(a.horaFin) > this.minutos(b.horaInicio)) {
          return 'Hay franjas superpuestas para el mismo día, modalidad y lugar de atención.';
        }
      }
    }
    return null;
  }

  async guardarDisponibilidad(): Promise<void> {
    const motivo = this.motivoConfigurando;
    if (!motivo || this.guardandoDisponibilidad || this.cargandoDisponibilidad) return;

    const error = this.validarFranjas();
    if (error) {
      this.alertaService.error('Horarios inválidos', error);
      return;
    }

    const dto: { franjas: GuardarFranjaMotivo[] } = {
      franjas: this.convertirFranjas(this.franjasEditables)
    };

    this.guardandoDisponibilidad = true;
    try {
      await firstValueFrom(this.motivosService.guardarFranjas(motivo.id, dto));
      this.alertaService.success('Disponibilidad guardada',
        dto.franjas.length
          ? 'Las franjas se guardaron correctamente.'
          : 'Se eliminaron las restricciones. El motivo usará los horarios habituales.');
      this.cerrarDisponibilidad();
    } catch (error: any) {
      this.alertaService.error('No pudimos guardar la disponibilidad',
        error?.error?.message ?? 'Verificá los horarios y volvé a intentar.');
    } finally {
      this.guardandoDisponibilidad = false;
    }
  }
}
