import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { AlertaService } from '../../services/alerta.service';
import { AutorizacionesReservaPublica, CrearReservaPublicaRespuesta, DisponibilidadDiaPublica, ModalidadReserva, ReservaPublicaService } from '../../services/reserva-publica.service';
import { ReservaMotivosPublicosService, MotivoPublico } from '../../services/reserva-motivos-publicos.service';




type ModoBusqueda =
  | 'rapido'
  | 'profesional'
  | 'sucursal';
interface PasoReserva {
  numero: number;
  titulo: string;
  corto: string;
}
interface DiaCalendarioReserva {
  fecha: string;
  diaNumero: number;
  mesNumero: number;
  anio: number;
  perteneceMesActual: boolean;
  disponible: boolean;
  cantidadTurnos: number;
  estado:
    | 'muchos'
    | 'pocos'
    | 'sin-turnos'
    | 'sin-atencion';
}
interface DatosPacienteReserva {
  nombre: string;
  apellido: string;
  dni: string;
  genero: string;
  fechaNacimiento: string;
  telefono: string;
  email: string;
  obraSocialId: string;
  obraSocial: string;
  numeroAfiliado: string;
  motivoConsulta: string;
  observaciones: string;
}
interface EspecialidadReserva {
  id: string;
  nombre: string;
  icono: string;
  color: string | null;
}
interface SucursalReserva {
  organizacionId?: string;
  nombreOrganizacion?: string;
  profesionalOrganizacionId?: string;
  profesionalEspecialidadId?: string;
  esExterna?: boolean;
  configuracionReserva?: ConfiguracionReservaPublicaLocal | null;
  obrasSociales?: ObraSocialDetalleReserva[];
  id: string;
  nombre: string;
  calle: string;
  altura: string;
  pisoDepto: string | null;
  direccion: string;
  ciudad: string;
  fotoUrl: string | null;
  latitud: number | null;
  longitud: number | null;
}
interface ObraSocialDetalleReserva {
  id: string;
  nombre: string;
  siglas: string | null;
}
interface ProfesionalReserva {
  // La relación profesional-organización es el ID que usamos en la UI.
  id: string;
  profesionalId: string;
  profesionalOrganizacionId: string;
  profesionalEspecialidadId: string;
  nombre: string;
  especialidadId: string;
  especialidad: string;
  matricula: string;
  descripcion: string | null;
  fotoUrl: string | null;
  duracionTurno: number;
  permiteVirtual: boolean;
  sucursalIds: string[];
  sucursales: SucursalReserva[];
  obrasSociales: string[];
  obrasSocialesDetalle: ObraSocialDetalleReserva[];
  // Temporal hasta conectar disponibilidad real.
  proximoTurno: string;
}
interface TurnoRapidoReserva {
  id: string;
  profesional: ProfesionalReserva;
  sucursal: SucursalReserva | null;
  proximoTurno: string;
}
interface ConfiguracionReservaPublicaLocal {
  permitirReservaOnline: boolean;
  diasMaximosAnticipacion: number;
  permitirElegirProfesional: boolean;
  permitirElegirSucursal: boolean;
  requiereConfirmacion: boolean;
  solicitarDni: boolean;
  solicitarEmail: boolean;
  solicitarTelefono: boolean;
  solicitarFechaNacimiento: boolean;
  solicitarObraSocial: boolean;
  solicitarMotivoConsulta: boolean;
  solicitarObservaciones: boolean;
  tituloReserva: string | null;
  descripcionReserva: string | null;
}
@Component({
  selector: 'app-formulario',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './formulario.component.html',
  styleUrls: ['./formulario.component.css']
})
export class FormularioComponent implements OnInit {
  @Input() modoTotem = false;
  @Input() slugTotem = '';
  @Input() sucursalTotemId = '';
  @Input() colorTotem = '#8758E9';
  @Output() reservaCompletadaTotem = new EventEmitter<void>();
  // ==========================================
  // ORGANIZACIÓN
  // ==========================================
  slug = '';
 cargandoReservaPublica = true;
  nombreOrganizacion = 'Organización';
  logoUrl: string | null = null;
  bannerUrl: string | null = null;
  colorPrincipal = '#17483d';
  colorSecundario = '#82a89f';
  configuracionPublica: ConfiguracionReservaPublicaLocal = {
    permitirReservaOnline: true,
    diasMaximosAnticipacion: 90,
    permitirElegirProfesional: true,
    permitirElegirSucursal: true,
    requiereConfirmacion: true,
    solicitarDni: true,
    solicitarEmail: true,
    solicitarTelefono: true,
    solicitarFechaNacimiento: false,
    solicitarObraSocial: true,
    solicitarMotivoConsulta: true,
    solicitarObservaciones: false,
    tituloReserva: 'Reservá tu turno',
    descripcionReserva:
      'Seleccioná la especialidad, el profesional, la fecha y el horario que prefieras.'
  };
  // ==========================================
  // PASOS
  // ==========================================
  pasoActual = 1;
  pasos: PasoReserva[] = [
    {
      numero: 1,
      titulo: 'Datos del paciente',
      corto: 'Datos'
    },
    {
      numero: 2,
      titulo: 'Especialidad',
      corto: 'Especialidad'
    },
    {
      numero: 3,
      titulo: '¿Cómo querés buscar?',
      corto: 'Buscar'
    },
    {
      numero: 4,
      titulo: 'Selección',
      corto: 'Selección'
    },
    {
      numero: 5,
      titulo: 'Fecha y hora',
      corto: 'Fecha'
    },
    {
      numero: 6,
      titulo: 'Confirmación',
      corto: 'Confirmar'
    }
  ];
  // ==========================================
  // PACIENTE
  // ==========================================
  paciente: DatosPacienteReserva = {
    nombre: '',
    apellido: '',
    dni: '',
  genero: '',
    fechaNacimiento: '',
    telefono: '',
    email: '',
    obraSocialId: '',
    obraSocial: '',
    numeroAfiliado: '',
    motivoConsulta: '',
    observaciones: ''
  };
  // ==========================================
  // ESPECIALIDADES REALES
  // ==========================================
  busquedaEspecialidad = '';
  especialidadSeleccionada:
    EspecialidadReserva | null = null;
  especialidades:
    EspecialidadReserva[] = [];
  // ==========================================
  // PROFESIONALES / SUCURSALES REALES
  // ==========================================
  cargandoProfesionales = false;
  private peticionProfesionales = 0;
  private peticionDisponibilidad = 0;
  modalidad: ModalidadReserva = 0;
  duracionDisponibilidad: number | null = null;
  get esVirtual(): boolean { return this.modalidad === 1; }
  get hayPresenciales(): boolean { return this.profesionales.some(p => p.sucursales.length > 0); }
  get hayVirtuales(): boolean { return !this.modoTotem && this.profesionales.some(p => p.permiteVirtual); }
  get destinoSeleccionado(): boolean {
    return !!this.profesionalSeleccionado && (this.esVirtual ? this.profesionalSeleccionado.permiteVirtual && !this.modoTotem && !this.sucursalSeleccionada : !!this.sucursalSeleccionada);
  }
  get nombreLugarAtencion(): string { return this.esVirtual ? "Consulta online" : this.sucursalSeleccionada?.nombre ?? ""; }
  get duracionElegida(): number | null { return this.duracionDisponibilidad ?? this.motivoSeleccionado?.duracionMinutos ?? null; }
  cuposHora(hora: string): number | null {
    const cupos = this.disponibilidadPorFecha[this.fechaSeleccionada]?.cuposPorHorario?.[hora];
    return typeof cupos === "number" && cupos > 0 ? cupos : null;
  }
  cambiarModalidad(modalidad: ModalidadReserva): void {
    if (this.cargandoProfesionales || this.confirmandoTurno || modalidad === this.modalidad ||
        (modalidad === 1 && !this.hayVirtuales) || (modalidad === 0 && !this.hayPresenciales)) return;
    this.modalidad = modalidad;
    this.modoBusqueda = null;
    this.profesionalSeleccionado = null;
    this.sucursalSeleccionada = null;
    this.turnoRapidoSeleccionado = null;
    this.continuarComoParticular = false;
    this.limpiarMotivos();
    this.limpiarAutorizaciones();
  }
  profesionales:
    ProfesionalReserva[] = [];
  sucursales:
    SucursalReserva[] = [];
  // ==========================================
  // COBERTURA
  // ==========================================
  continuarComoParticular = false;
  obrasSociales:
    ObraSocialDetalleReserva[] = [];
  consentimientoAceptado = false;
  autorizaciones: AutorizacionesReservaPublica | null = null;
  cargandoAutorizaciones = false;
  errorAutorizaciones = false;
  autorizaIntercambioClinicoInterno = false;
  private peticionAutorizaciones = 0;

  private limpiarAutorizaciones(): void {
    this.peticionAutorizaciones++;
    this.autorizaciones = null;
    this.cargandoAutorizaciones = false;
    this.errorAutorizaciones = false;
    this.consentimientoAceptado = false;
    this.autorizaIntercambioClinicoInterno = false;
  }

  cargarAutorizaciones(): void {
    this.limpiarAutorizaciones();
    const p = this.profesionalSeleccionado;
    const s = this.sucursalSeleccionada;
    if (!p || !this.destinoSeleccionado || !this.slug) return;
    const peticion = this.peticionAutorizaciones;
    this.cargandoAutorizaciones = true;
    this.reservaPublicaService.obtenerAutorizaciones(
      this.slug,
      s?.profesionalOrganizacionId || p.profesionalOrganizacionId,
      s?.profesionalEspecialidadId || p.profesionalEspecialidadId,
      s?.id ?? null,
      this.modalidad
    ).subscribe({
      next: datos => {
        if (peticion !== this.peticionAutorizaciones) return;
        this.autorizaciones = datos;
        this.cargandoAutorizaciones = false;
      },
      error: () => {
        if (peticion !== this.peticionAutorizaciones) return;
        this.cargandoAutorizaciones = false;
        this.errorAutorizaciones = true;
      }
    });
  }

  // ==========================================
  // BÚSQUEDA
  // ==========================================
  modoBusqueda:
    ModoBusqueda | null = null;
  profesionalSeleccionado:
    ProfesionalReserva | null = null;
  // Prestaciones del profesional elegido, nunca comparadas entre profesionales.
  motivosDisponibles: MotivoPublico[] = [];
  motivoSeleccionadoId: string = '';
  cargandoMotivos = false;
  errorMotivos = false;
  private peticionMotivos = 0;
  get motivoSeleccionado(): MotivoPublico | null {
    return this.motivosDisponibles.find(m => m.id === this.motivoSeleccionadoId) ?? null;
  }
  cambiarMotivo(): void {
    this.limpiarDisponibilidad();
    if (this.pasoActual === 5) this.cargarDisponibilidad();
  }
  private limpiarMotivos(): void {
    this.peticionMotivos++;
    this.limpiarDisponibilidad();
    this.motivosDisponibles = [];
    this.motivoSeleccionadoId = '';
    this.cargandoMotivos = false;
    this.errorMotivos = false;
  }
  cargarMotivos(): void {
    this.limpiarMotivos();
    const profesional = this.profesionalSeleccionado;
    const sucursal = this.sucursalSeleccionada;
    if (!profesional || !this.destinoSeleccionado || !this.slug) return;
    const actual = ++this.peticionMotivos;
    this.cargandoMotivos = true;
    this.reservaMotivosService.obtenerMotivos(
      this.slug,
      sucursal?.profesionalOrganizacionId || profesional.profesionalOrganizacionId,
      sucursal?.profesionalEspecialidadId || profesional.profesionalEspecialidadId,
      sucursal?.id ?? null,
      this.modalidad
    ).subscribe({
      next: motivos => {
        if (actual !== this.peticionMotivos) return;
        this.motivosDisponibles = motivos;
        this.cargandoMotivos = false;
        this.guiarTrasSeleccionProfesional();
      },
      error: error => {
        if (actual !== this.peticionMotivos) return;
        this.cargandoMotivos = false;
        this.errorMotivos = true;
        console.error('Error cargando motivos públicos', error);
        this.alertaService.error('No pudimos cargar los motivos',
          'Reintentá antes de continuar con la reserva.');
      }
    });
  }
  sucursalSeleccionada:
    SucursalReserva | null = null;
  turnoRapidoSeleccionado:
    string | null = null;
  // ==========================================
  // FECHA / HORA
  // ==========================================
  fechaSeleccionada = '';
  horaSeleccionada = '';
  mesActual = new Date().getMonth();
  anioActual = new Date().getFullYear();
  diasSemana = [
    'Lun',
    'Mar',
    'Mié',
    'Jue',
    'Vie',
    'Sáb',
    'Dom'
  ];
  meses = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre'
  ];
  diasCalendario:
    DiaCalendarioReserva[] = [];
// ==========================================
// DISPONIBILIDAD REAL
// ==========================================
horariosPorFecha:
  Record<string, string[]> = {};
disponibilidadPorFecha:
  Record<
    string,
    DisponibilidadDiaPublica
  > = {};
cargandoDisponibilidad =
  false;
confirmandoTurno =
  false;
reservaFinalizada =
  false;
reservaCreada:
  CrearReservaPublicaRespuesta | null =
  null;
  constructor(
    private route: ActivatedRoute,
    private reservaPublicaService: ReservaPublicaService,
    private reservaMotivosService: ReservaMotivosPublicosService,
    private alertaService: AlertaService
  ) {}
  // ==========================================
  // INIT
  // ==========================================
  ngOnInit(): void {
    this.route.paramMap
      .subscribe(params => {
        this.slug = this.modoTotem ? this.slugTotem : (params.get('slug') || '');
        if (!this.slug) {
          return;
        }
        this.cargarReservaPublica();
      });
    this.generarCalendario();
  }
  // ==========================================
  // CARGA PÚBLICA
  // ==========================================
  cargarReservaPublica(): void {
    this.cargandoReservaPublica = true;
    this.reservaPublicaService
      .obtenerInicial(this.slug)
      .subscribe({
        next: data => {
          this.nombreOrganizacion =
            data.nombre;
          this.logoUrl =
            data.logoUrl;
          this.bannerUrl =
            data.bannerUrl;
          this.colorPrincipal =
            data.colorPrincipal ||
            '#17483d';
          this.colorSecundario =
            data.colorSecundario ||
            '#82a89f';
          if (data.configuracion) {
            this.configuracionPublica =
              data.configuracion;
          }
          this.obrasSociales =
            (data.obrasSociales || [])
              .map(obra => ({
                id: obra.id,
                nombre: obra.nombre,
                siglas: obra.siglas
              }));
          this.especialidades =
            data.especialidades
              .map(especialidad => ({
                id: especialidad.id,
                nombre: especialidad.nombre,
                color: especialidad.color,
                icono:
                  especialidad.icono ||
                  'fa-stethoscope'
              }));
          this.cargandoReservaPublica = false;
        },
        error: error => {
          console.error(
            'Error cargando reserva pública:',
            error
          );
          this.cargandoReservaPublica = false;
          this.alertaService.error(
            'No pudimos cargar la reserva',
            'La organización no existe o no está disponible.'
          );
        }
      });
  }
  // ==========================================
  // CARGAR PROFESIONALES REALES
  // ==========================================
  cargarProfesionales(): void {
    if (!this.especialidadSeleccionada) {
      this.profesionales = [];
      this.sucursales = [];
      return;
    }
    const peticion = ++this.peticionProfesionales;
    this.cargandoProfesionales = true;
    this.profesionales = [];
    this.sucursales = [];
    this.reservaPublicaService
      .obtenerProfesionales(
        this.slug,
        this.especialidadSeleccionada.id
      )
      .subscribe({
        next: data => {
          if (peticion !== this.peticionProfesionales) return;
          this.profesionales =
            data.map(profesional => {
              const sucursales:
                SucursalReserva[] =
                profesional.sucursales
                  .map(sucursal => ({
                    ...sucursal,
                    id: sucursal.id,
                    nombre: sucursal.nombre,
                    calle: sucursal.calle,
                    altura: sucursal.altura,
                    pisoDepto:
                      sucursal.pisoDepto,
                    direccion:
                      sucursal.direccion,
                    ciudad: sucursal.ciudad,
                    fotoUrl: sucursal.fotoUrl,
                    latitud: sucursal.latitud,
                    longitud: sucursal.longitud
                  }));
              return {
                id:
                  profesional
                    .profesionalOrganizacionId,
                profesionalId:
                  profesional.profesionalId,
                profesionalOrganizacionId:
                  profesional
                    .profesionalOrganizacionId,
                profesionalEspecialidadId:
                  profesional
                    .profesionalEspecialidadId,
                nombre:
                  profesional.nombre,
                especialidadId:
                  profesional.especialidadId,
                especialidad:
                  profesional.especialidad,
                matricula:
                  profesional.matricula || '',
                descripcion:
                  profesional.descripcion,
                fotoUrl:
                  profesional.fotoUrl,
                duracionTurno:
                  profesional.duracionTurno,
                permiteVirtual: !this.modoTotem && profesional.permiteVirtual === true,
                sucursalIds:
                  sucursales.map(
                    sucursal => sucursal.id
                  ),
                sucursales,
                obrasSociales:
                  profesional.obrasSociales
                    .map(obra => obra.nombre),
                obrasSocialesDetalle:
                  profesional.obrasSociales,
                proximoTurno:
                  'Ver disponibilidad'
              };
            });
          // Solo sede física del tótem para evitar elegir otra sede.
            if (this.modoTotem && this.sucursalTotemId) {
              this.profesionales = this.profesionales
                .filter(p => p.sucursales.some(s => s.id === this.sucursalTotemId && !s.esExterna))
                .map(p => ({
                  ...p,
                  sucursalIds: [this.sucursalTotemId],
                  sucursales: p.sucursales.filter(s => s.id === this.sucursalTotemId && !s.esExterna)
                }));
            }
            // ==================================
          // SUCURSALES ÚNICAS
          // ==================================
          const mapaSucursales =
            new Map<string, SucursalReserva>();
          for (
            const profesional
            of this.profesionales
          ) {
            for (
              const sucursal
              of profesional.sucursales
            ) {
              if (
                !mapaSucursales.has(
                  sucursal.id
                )
              ) {
                mapaSucursales.set(
                  sucursal.id,
                  sucursal
                );
              }
            }
          }
          this.sucursales =
            Array.from(
              mapaSucursales.values()
            );
          if (!this.hayPresenciales && this.hayVirtuales) this.modalidad = 1;
          else if (!this.hayVirtuales) this.modalidad = 0;
          this.cargandoProfesionales = false;
        },
        error: error => {
          if (peticion !== this.peticionProfesionales) return;
          console.error(
            'Error cargando profesionales:',
            error
          );
          this.profesionales = [];
          this.sucursales = [];
          this.cargandoProfesionales = false;
          this.alertaService.error(
            'No pudimos cargar los profesionales',
            'Intentá nuevamente en unos segundos.'
          );
        }
      });
  }
  // ==========================================
  // GETTERS
  // ==========================================
  get nombreMesActual(): string {
    return (
      `${this.meses[this.mesActual]} ` +
      `de ${this.anioActual}`
    );
  }
get horariosDisponiblesFechaSeleccionada():
  string[] {
  if (
    !this.fechaSeleccionada
  ) {
    return [];
  }
  return this.obtenerHorariosValidos(
    this.fechaSeleccionada
  );
}
// ==========================================
// HORARIOS VÁLIDOS
// ==========================================
private obtenerHorariosValidos(
  fecha: string
): string[] {
  const info = this.disponibilidadPorFecha[fecha];
  return info && !info.fueraDeRango ? (this.horariosPorFecha[fecha] ?? []) : [];
}
  get tituloPasoActual(): string {
    return (
      this.pasos.find(
        paso =>
          paso.numero ===
          this.pasoActual
      )?.titulo
      ??
      ''
    );
  }
get porcentajeProgreso(): number {
  return (
    this.pasoActual /
    this.pasos.length
  ) * 100;
}
  get especialidadesFiltradas():
    EspecialidadReserva[] {
    const termino =
      this.busquedaEspecialidad
        .trim()
        .toLowerCase();
    if (!termino) {
      return this.especialidades;
    }
    return this.especialidades
      .filter(
        especialidad =>
          especialidad.nombre
            .toLowerCase()
            .includes(termino)
      );
  }
  get profesionalesFiltrados():
    ProfesionalReserva[] {
    if (!this.especialidadSeleccionada) {
      return [];
    }
    return this.profesionales
      .filter(
        profesional =>
          profesional.especialidadId ===
          this.especialidadSeleccionada!.id &&
          (this.esVirtual ? profesional.permiteVirtual : profesional.sucursales.length > 0)
      );
  }
  get sucursalesFiltradas():
    SucursalReserva[] {
    const ids =
      new Set(
        this.profesionalesFiltrados
          .flatMap(
            profesional =>
              profesional.sucursalIds
          )
      );
    return this.sucursales
      .filter(
        sucursal =>
          ids.has(sucursal.id)
      );
  }
  get profesionalesSucursalSeleccionada():
    ProfesionalReserva[] {
    if (!this.sucursalSeleccionada) {
      return [];
    }
    return this.profesionalesFiltrados
      .filter(
        profesional =>
          profesional.sucursalIds
            .includes(
              this.sucursalSeleccionada!.id
            )
      );
  }
  get turnosRapidos(): TurnoRapidoReserva[] {
    if (this.esVirtual) return this.profesionalesFiltrados.map(profesional =>
      ({id: profesional.id + '-virtual', profesional, sucursal: null, proximoTurno: 'Ver disponibilidad'}));
    return this.profesionalesFiltrados.flatMap(profesional =>
      profesional.sucursales.map(sucursal => ({id: `${profesional.id}-${sucursal.id}`, profesional, sucursal, proximoTurno: 'Ver disponibilidad'})));
  }
  get configuracionDestino(): ConfiguracionReservaPublicaLocal {
    return this.sucursalSeleccionada?.configuracionReserva || this.configuracionPublica;
  }
  get coberturaDestino(): ObraSocialDetalleReserva | undefined {
    const obras = this.sucursalSeleccionada?.obrasSociales ?? this.profesionalSeleccionado?.obrasSocialesDetalle ?? [];
    const nombre = this.paciente.obraSocial.trim().toLowerCase();
    return obras.find(o => o.nombre.trim().toLowerCase() === nombre);
  }
  get faltanDatosDestino(): boolean {
    const c = this.configuracionDestino;
    return (c.solicitarDni && !/^\d{7,9}$/.test(this.paciente.dni.replace(/\D/g,''))) ||
      (c.solicitarTelefono && this.paciente.telefono.replace(/\D/g,'').length !== 10) ||
      (c.solicitarEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.paciente.email.trim())) ||
      (c.solicitarFechaNacimiento && !this.paciente.fechaNacimiento);
  }
  get sucursalesProfesionalSeleccionado():
    SucursalReserva[] {
    if (!this.profesionalSeleccionado || this.esVirtual) {
      return [];
    }
    return this.profesionalSeleccionado
      .sucursales;
  }
  get puedeContinuarPaso4(): boolean {
    const seleccionCompleta = this.destinoSeleccionado;
    if (!seleccionCompleta) {
      return false;
    }
    return (!this.sucursalSeleccionada?.esExterna || !this.faltanDatosDestino) && this.coberturaResuelta &&
      !this.cargandoMotivos && !this.errorMotivos &&
      (this.motivosDisponibles.length === 0 || !!this.motivoSeleccionadoId);
  }
  // ==========================================
  // CALENDARIO - GENERAR
  // ==========================================
  generarCalendario(): void {
    this.diasCalendario = [];
    const primerDiaMes =
      new Date(
        this.anioActual,
        this.mesActual,
        1
      );
    const ultimoDiaMes =
      new Date(
        this.anioActual,
        this.mesActual + 1,
        0
      );
    const diaInicio =
      (
        primerDiaMes.getDay() +
        6
      ) % 7;
    const diasMesAnterior =
      new Date(
        this.anioActual,
        this.mesActual,
        0
      ).getDate();
    // MES ANTERIOR
    for (
      let i = diaInicio - 1;
      i >= 0;
      i--
    ) {
      const diaNumero =
        diasMesAnterior - i;
      const fecha =
        new Date(
          this.anioActual,
          this.mesActual - 1,
          diaNumero
        );
      this.diasCalendario.push(
        this.crearDiaCalendario(
          fecha,
          false
        )
      );
    }
    // MES ACTUAL
    for (
      let dia = 1;
      dia <= ultimoDiaMes.getDate();
      dia++
    ) {
      const fecha =
        new Date(
          this.anioActual,
          this.mesActual,
          dia
        );
      this.diasCalendario.push(
        this.crearDiaCalendario(
          fecha,
          true
        )
      );
    }
    // MES SIGUIENTE - COMPLETAR 42
    let siguienteDia = 1;
    while (
      this.diasCalendario.length < 42
    ) {
      const fecha =
        new Date(
          this.anioActual,
          this.mesActual + 1,
          siguienteDia
        );
      this.diasCalendario.push(
        this.crearDiaCalendario(
          fecha,
          false
        )
      );
      siguienteDia++;
    }
  }
private crearDiaCalendario(
  fecha: Date,
  perteneceMesActual: boolean
): DiaCalendarioReserva {
  const fechaKey =
    this.formatearFechaIso(
      fecha
    );
  // ========================================
  // DÍAS QUE APARECEN SOLO PARA COMPLETAR
  // EL CALENDARIO
  // ========================================
  if (
    !perteneceMesActual
  ) {
    return {
      fecha:
        fechaKey,
      diaNumero:
        fecha.getDate(),
      mesNumero:
        fecha.getMonth(),
      anio:
        fecha.getFullYear(),
      perteneceMesActual:
        false,
      disponible:
        false,
      cantidadTurnos:
        0,
      estado:
        'sin-atencion'
    };
  }
  // ========================================
  // DISPONIBILIDAD DEVUELTA POR BACKEND
  // ========================================
  const disponibilidad =
    this.disponibilidadPorFecha[
      fechaKey
    ];
  // Todavía no cargó la API
  // o no existe información.
  if (
    !disponibilidad
  ) {
    return {
      fecha:
        fechaKey,
      diaNumero:
        fecha.getDate(),
      mesNumero:
        fecha.getMonth(),
      anio:
        fecha.getFullYear(),
      perteneceMesActual:
        true,
      disponible:
        false,
      cantidadTurnos:
        0,
      estado:
        'sin-atencion'
    };
  }
  // ========================================
  // FUERA DEL RANGO PERMITIDO
  // ========================================
  if (
    disponibilidad
      .fueraDeRango
  ) {
    return {
      fecha:
        fechaKey,
      diaNumero:
        fecha.getDate(),
      mesNumero:
        fecha.getMonth(),
      anio:
        fecha.getFullYear(),
      perteneceMesActual:
        true,
      disponible:
        false,
      cantidadTurnos:
        0,
      estado:
        'sin-atencion'
    };
  }
  // ========================================
  // RESULTADO REAL
  // ========================================
  return {
    fecha:
      fechaKey,
    diaNumero:
      fecha.getDate(),
    mesNumero:
      fecha.getMonth(),
    anio:
      fecha.getFullYear(),
    perteneceMesActual:
      true,
    disponible:
      disponibilidad
        .cantidadTurnos > 0,
    cantidadTurnos:
      disponibilidad
        .cantidadTurnos,
    estado:
      disponibilidad
        .estado
  };
}
  seleccionarDiaCalendario(
    dia: DiaCalendarioReserva
  ): void {
    if (
      this.cargandoDisponibilidad || !dia.perteneceMesActual ||
      !dia.disponible
    ) {
      return;
    }
    this.fechaSeleccionada =
      dia.fecha;
    this.horaSeleccionada = '';
    this.guiarAlPaciente('reserva-horarios-disponibles', 5);
  }
  elegirHoraConGuia(hora: string): void {
    if (this.cargandoDisponibilidad || !this.horariosDisponiblesFechaSeleccionada.includes(hora)) return;
    this.horaSeleccionada = hora;
    this.guiarAlPaciente('reserva-revisar-turno', 5);
  }
  esDiaSeleccionado(
    dia: DiaCalendarioReserva
  ): boolean {
    return (
      this.fechaSeleccionada ===
      dia.fecha
    );
  }
  cambiarMes(
    delta: number
  ): void {
    if (this.cargandoDisponibilidad || this.confirmandoTurno) return;
    this.mesActual += delta;
    if (this.mesActual < 0) {
      this.mesActual = 11;
      this.anioActual--;
    }
    if (this.mesActual > 11) {
      this.mesActual = 0;
      this.anioActual++;
    }
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.cargarDisponibilidad();
  }
  obtenerTextoFechaSeleccionada(): string {
    if (!this.fechaSeleccionada) {
      return '';
    }
    const fecha =
      new Date(
        `${this.fechaSeleccionada}T00:00:00`
      );
    const texto =
      fecha.toLocaleDateString(
        'es-AR',
        {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }
      );
    return (
      texto.charAt(0).toUpperCase() +
      texto.slice(1)
    );
  }
  private formatearFechaIso(
    fecha: Date
  ): string {
    const anio =
      fecha.getFullYear();
    const mes =
      String(
        fecha.getMonth() + 1
      ).padStart(2, '0');
    const dia =
      String(
        fecha.getDate()
      ).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }
  // ==========================================
  // NAVEGACIÓN
  // ==========================================
continuar(): void {
  // ========================================
  // PASO 1 - DATOS DEL PACIENTE
  // ========================================
  if (
    this.pasoActual === 1 &&
    !this.validarDatosPaciente()
  ) {
    return;
  }
  // ========================================
  // PASO 2 - ESPECIALIDAD
  // ========================================
  if (
    this.pasoActual === 2 &&
    !this.especialidadSeleccionada
  ) {
    this.mostrarError(
      'Elegí una especialidad para continuar.'
    );
    return;
  }
  // ========================================
  // PASO 4 - PROFESIONAL / SUCURSAL
  // ========================================
  if (
    this.pasoActual === 4 &&
    !this.puedeContinuarPaso4
  ) {
    this.mostrarError(
      'Completá la selección para continuar.'
    );
    return;
  }
  // ========================================
  // PASO 5 - FECHA Y HORA
  // ========================================
  if (
    this.pasoActual === 5 &&
    (
      !this.fechaSeleccionada ||
      !this.horaSeleccionada || this.cargandoDisponibilidad ||
      !this.horariosDisponiblesFechaSeleccionada.includes(this.horaSeleccionada)
    )
  ) {
    this.mostrarError(
      'Elegí una fecha y un horario.'
    );
    return;
  }
  // ========================================
  // AVANZAR
  // ========================================
  if (
    this.pasoActual <
    this.pasos.length
  ) {
    this.pasoActual++;
    if (this.pasoActual === 6) this.cargarAutorizaciones();
    // ======================================
    // AL ENTRAR AL PASO 5
    // CARGAMOS DISPONIBILIDAD REAL
    // ======================================
    if (
      this.pasoActual === 5
    ) {
      this.cargarDisponibilidad();
    }
    this.irArriba();
  }
}
  volver(): void {
    if (this.confirmandoTurno) return;
    if (this.pasoActual > 1) {
      this.limpiarAutorizaciones();
      this.pasoActual--;
      if (this.pasoActual < 5) this.limpiarDisponibilidad();
      this.irArriba();
    }
  }
  irAPaso(
    numero: number
  ): void {
    if (this.confirmandoTurno) return;
    if (
      numero >=
      this.pasoActual
    ) {
      return;
    }
    this.limpiarAutorizaciones();
    this.pasoActual = numero;
    if (numero < 5) this.limpiarDisponibilidad();
    this.irArriba();
  }
  // ==========================================
  // ESPECIALIDAD
  // ==========================================
  seleccionarEspecialidad(
    especialidad: EspecialidadReserva
  ): void {
    this.especialidadSeleccionada =
      especialidad;
    this.modalidad = 0;
    this.limpiarAutorizaciones();
    this.modoBusqueda = null;
    this.profesionalSeleccionado = null;
    this.sucursalSeleccionada = null;
    this.turnoRapidoSeleccionado = null;
    this.limpiarMotivos();
    this.continuarComoParticular = false;
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.cargarProfesionales();
  }
  // ==========================================
  // MODO DE BÚSQUEDA
  // ==========================================
  seleccionarModoBusqueda(
    modo: ModoBusqueda
  ): void {
    if (this.cargandoProfesionales || !this.profesionalesFiltrados.length || (this.esVirtual && modo === "sucursal")) return;
    if (
      modo === 'profesional' &&
      !this.configuracionPublica
        .permitirElegirProfesional
    ) {
      return;
    }
    if (
      modo === 'sucursal' &&
      !this.configuracionPublica
        .permitirElegirSucursal
    ) {
      return;
    }
    this.modoBusqueda = modo;
    this.profesionalSeleccionado = null;
    this.sucursalSeleccionada = null;
    this.turnoRapidoSeleccionado = null;
    this.limpiarMotivos();
    this.continuarComoParticular = false;
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.pasoActual = 4;
    this.irArriba();
  }
  // ==========================================
  // PRIMER TURNO
  // ==========================================
  seleccionarTurnoRapido(
    turno: TurnoRapidoReserva
  ): void {
    this.turnoRapidoSeleccionado =
      turno.id;
    this.continuarComoParticular =
      false;
    this.profesionalSeleccionado =
      turno.profesional;
    this.sucursalSeleccionada =
      turno.sucursal;
    this.cargarMotivos();
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.guiarTrasSeleccionProfesional();
  }
  // ==========================================
  // PROFESIONAL
  // ==========================================
  seleccionarProfesional(
    profesional: ProfesionalReserva
  ): void {
    this.profesionalSeleccionado =
      profesional;
    this.continuarComoParticular =
      false;
    this.sucursalSeleccionada = null;
    this.limpiarMotivos();
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    if (this.esVirtual) {
      this.cargarMotivos();
      this.guiarTrasSeleccionProfesional();
      return;
    }
    const sucursales =
      profesional.sucursales;
    if (sucursales.length === 1) {
      this.sucursalSeleccionada =
        sucursales[0];
      this.cargarMotivos();
    }
    this.guiarTrasSeleccionProfesional();
  }
  seleccionarSucursalProfesional(
    sucursal: SucursalReserva
  ): void {
    if (this.esVirtual) return;
    this.continuarComoParticular = false;
    this.sucursalSeleccionada =
      sucursal;
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.horariosPorFecha = {};
    this.disponibilidadPorFecha = {};
    this.cargarMotivos();
  }
  // ==========================================
  // SUCURSAL
  // ==========================================
  seleccionarSucursal(
    sucursal: SucursalReserva
  ): void {
    if (this.esVirtual) return;
    this.sucursalSeleccionada =
      sucursal;
    this.profesionalSeleccionado = null;
    this.limpiarMotivos();
    this.continuarComoParticular = false;
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.horariosPorFecha = {};
    this.disponibilidadPorFecha = {};
  }
  seleccionarProfesionalSucursal(
    profesional: ProfesionalReserva
  ): void {
    this.profesionalSeleccionado =
      profesional;
    this.sucursalSeleccionada = profesional.sucursales.find(s => s.id === this.sucursalSeleccionada?.id) || null;
    this.cargarMotivos();
    this.continuarComoParticular =
      false;
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.guiarTrasSeleccionProfesional();
  }
  nombresSucursalesProfesional(
    profesional: ProfesionalReserva
  ): string {
    if (this.esVirtual) return "Consulta online";
    return profesional.sucursales
      .map(
        sucursal =>
          sucursal.nombre
      )
      .join(' · ');
  }
  // ==========================================
  // COBERTURAS
  // ==========================================
  seleccionarObraSocial(
    valor: string
  ): void {
    this.continuarComoParticular = false;
    if (valor === 'particular') {
      this.paciente.obraSocialId = '';
      this.paciente.obraSocial = 'Particular';
      this.paciente.numeroAfiliado = '';
      return;
    }
    const obra =
      this.obrasSociales.find(
        item =>
          item.id === valor
      );
    this.paciente.obraSocialId =
      obra?.id || '';
    this.paciente.obraSocial =
      obra?.nombre || '';
    if (!obra) {
      this.paciente.numeroAfiliado = '';
    }
  }
  profesionalAceptaCobertura(
    profesional: ProfesionalReserva
  ): boolean {
    const cobertura =
      this.paciente.obraSocial
        ?.trim();
    if (
      !cobertura ||
      cobertura === 'Particular'
    ) {
      return true;
    }
    if (this.esVirtual) return profesional.obrasSocialesDetalle.some(o => o.nombre.trim().toLowerCase() === cobertura.toLowerCase());
    return (this.profesionalSeleccionado?.id === profesional.id && this.sucursalSeleccionada ? !!this.coberturaDestino : profesional.sucursales.some(s => (s.obrasSociales ?? profesional.obrasSocialesDetalle).some(o => o.nombre.trim().toLowerCase() === cobertura.toLowerCase())));
  }
  get tieneCoberturaPaciente(): boolean {
    return !!(
      this.configuracionPublica
        .solicitarObraSocial &&
      this.paciente.obraSocial &&
      this.paciente.obraSocial !==
        'Particular'
    );
  }
  get coberturaResuelta(): boolean {
    if (!this.profesionalSeleccionado) {
      return false;
    }
    if (
      !this.configuracionPublica
        .solicitarObraSocial
    ) {
      return true;
    }
    if (
      this.profesionalAceptaCobertura(
        this.profesionalSeleccionado
      )
    ) {
      return true;
    }
    return this.continuarComoParticular;
  }
  aceptarAtencionParticular(): void {
    this.continuarComoParticular = true;
  }
  elegirOtroProfesional(): void {
    this.continuarComoParticular = false;
    this.profesionalSeleccionado = null;
    this.limpiarMotivos();
    this.turnoRapidoSeleccionado = null;
    if (
      this.modoBusqueda === 'profesional' ||
      this.modoBusqueda === 'rapido'
    ) {
      this.sucursalSeleccionada = null;
    }
  }
confirmarTurno(): void {
  if (this.cargandoAutorizaciones || this.cargandoDisponibilidad) return;
  const autorizaciones = this.autorizaciones;
  const autorizaCumpleanos = false;
  // Solo registra la solicitud pendiente; no concede acceso clínico.
  const autorizaIntercambioClinicoInterno = !!(this.autorizaIntercambioClinicoInterno && autorizaciones?.organizacionId && autorizaciones.versionAutorizacionIntercambioClinicoInterno);
  if ((this.sucursalSeleccionada?.esExterna && this.faltanDatosDestino) || !this.coberturaResuelta) { this.mostrarError("Revisá los datos y la cobertura del destino."); return; }
  if (this.cargandoMotivos || this.errorMotivos ||
      (this.motivosDisponibles.length > 0 && !this.motivoSeleccionadoId)) {
    this.mostrarError('Seleccioná un tipo de consulta antes de confirmar.');
    return;
  }
  if (this.modoTotem && (this.esVirtual || (this.sucursalTotemId &&
      this.sucursalSeleccionada?.id !== this.sucursalTotemId))) {
    this.mostrarError('Este tótem solo permite reservar en su sucursal.');
    return;
  }
  if (
    this.confirmandoTurno
  ) {
    return;
  }
  if (!this.consentimientoAceptado) {
    this.mostrarError(
      'Tenés que aceptar el uso de tus datos para gestionar la reserva.'
    );
    return;
  }
  if (
    !this.profesionalSeleccionado
    ||
    !this.destinoSeleccionado
    ||
    !this.fechaSeleccionada
    ||
    !this.horaSeleccionada || !this.horariosDisponiblesFechaSeleccionada.includes(this.horaSeleccionada)
  ) {
    this.mostrarError(
      'Faltan datos para confirmar el turno.'
    );
    return;
  }
  const profesionalOrganizacionId = this.sucursalSeleccionada?.profesionalOrganizacionId || this.profesionalSeleccionado.profesionalOrganizacionId;
  const profesionalEspecialidadId = this.sucursalSeleccionada?.profesionalEspecialidadId || this.profesionalSeleccionado.profesionalEspecialidadId;
  if (
    !profesionalOrganizacionId
    ||
    !profesionalEspecialidadId
  ) {
    this.mostrarError(
      'No se pudo identificar la agenda del profesional.'
    );
    return;
  }
  this.confirmandoTurno =
    true;
  this.reservaPublicaService
    .crearTurno(
      this.slug,
      {
        profesionalOrganizacionId,
        profesionalEspecialidadId,
        modalidad: this.modalidad,
        sucursalId: this.esVirtual ? null : this.sucursalSeleccionada?.id ?? null,
        fecha:
          this.fechaSeleccionada,
        hora:
          this.horaSeleccionada,
        nombre:
          this.paciente.nombre.trim(),
        apellido:
          this.paciente.apellido.trim(),
        dni:
          this.paciente.dni.trim(),
genero:
  this.paciente.genero || null,
        email:
          this.paciente.email?.trim()
          ||
          null,
        telefono:
          this.paciente.telefono?.trim()
          ||
          null,
        fechaNacimiento:
          this.paciente.fechaNacimiento
          ||
          null,
        obraSocialId:
          (
            this.configuracionPublica.solicitarObraSocial
            &&
            !this.continuarComoParticular
            &&
            this.paciente.obraSocial !== 'Particular'
          )
            ? this.coberturaDestino?.id || null
            : null,
        obraSocialNombre:
          (
            this.configuracionPublica.solicitarObraSocial
            &&
            !this.continuarComoParticular
          )
            ? this.paciente.obraSocial || null
            : null,
        numeroAfiliado:
          (
            this.configuracionPublica.solicitarObraSocial
            &&
            !this.continuarComoParticular
            &&
            this.paciente.obraSocial !== 'Particular'
          )
            ? this.paciente.numeroAfiliado?.trim() || null
            : null,
        atencionParticular:
          this.continuarComoParticular
          ||
          this.paciente.obraSocial ===
            'Particular',
...{ profesionalMotivoConsultaId: this.motivoSeleccionadoId || null },
motivoConsulta:
  this.paciente.motivoConsulta?.trim()
  ||
  null,
observaciones:
  this.paciente.observaciones?.trim()
  ||
  null,
aceptaCondicionesReservaYPrivacidad:
  this.consentimientoAceptado,
        autorizaCumpleanos,
        autorizaIntercambioClinicoInterno,
        organizacionEmisoraCumpleanosId: autorizaCumpleanos ? autorizaciones?.organizacionEmisoraCumpleanosId ?? null : null,
        versionConsentimientoCumpleanos: autorizaCumpleanos ? autorizaciones?.versionConsentimientoCumpleanos ?? null : null,
        versionAutorizacionIntercambioClinicoInterno: autorizaIntercambioClinicoInterno ? autorizaciones?.versionAutorizacionIntercambioClinicoInterno ?? null : null
      }
    )
    .subscribe({
      next: respuesta => {
        this.reservaCreada =
          respuesta;
        this.reservaFinalizada =
          true;
          if (this.modoTotem) this.reservaCompletadaTotem.emit();
        this.irArriba();
      },
      error: error => {
        this.confirmandoTurno =
          false;
        console.error(
          'ERROR RESERVA:',
          error
        );
        const mensaje =
          error?.error?.message
          ??
          error?.error?.title
          ??
          'No pudimos reservar el turno. Intentá nuevamente.';
        this.alertaService.error(
          'No se pudo reservar',
          mensaje
        );
        if (error?.status === 409) {
          this.pasoActual = 5;
          this.limpiarAutorizaciones();
          this.cargarDisponibilidad();
        }
      },
      complete: () => {
        this.confirmandoTurno =
          false;
      }
    });
}
// ==========================================
// DISPONIBILIDAD REAL
// ==========================================
private limpiarDisponibilidad(): void {
  this.peticionDisponibilidad++;
  this.fechaSeleccionada = "";
  this.horaSeleccionada = "";
  this.horariosPorFecha = {};
  this.disponibilidadPorFecha = {};
  this.duracionDisponibilidad = null;
  this.cargandoDisponibilidad = false;
}
private cargarDisponibilidad():
  void {
  const peticion = ++this.peticionDisponibilidad;
  this.cargandoDisponibilidad = false;
  this.duracionDisponibilidad = null;
  // ========================================
  // VALIDAMOS LA SELECCIÓN
  // ========================================
  if (
    !this.slug
    ||
    !this.profesionalSeleccionado
    ||
    !this.destinoSeleccionado
  ) {
    this.horariosPorFecha =
      {};
    this.disponibilidadPorFecha =
      {};
    this.generarCalendario();
    return;
  }
  const profesionalOrganizacionId = this.sucursalSeleccionada?.profesionalOrganizacionId || this.profesionalSeleccionado.profesionalOrganizacionId;
  const profesionalEspecialidadId = this.sucursalSeleccionada?.profesionalEspecialidadId || this.profesionalSeleccionado.profesionalEspecialidadId;
  const sucursalId = this.esVirtual ? null : this.sucursalSeleccionada?.id ?? null;
  if (
    !profesionalOrganizacionId
    ||
    !profesionalEspecialidadId
    ||
    (!this.esVirtual && !sucursalId)
  ) {
    this.mostrarError(
      'No se pudo identificar correctamente la agenda seleccionada.'
    );
    return;
  }
  // ========================================
  // LIMPIAMOS SELECCIÓN ANTERIOR
  // ========================================
  this.fechaSeleccionada =
    '';
  this.horaSeleccionada =
    '';
  this.horariosPorFecha =
    {};
  this.disponibilidadPorFecha =
    {};
  this.cargandoDisponibilidad =
    true;
  // Mientras carga mostramos
  // el calendario vacío.
  this.generarCalendario();
  // Backend usa mes 1-12.
  // JavaScript usa 0-11.
  const mesBackend =
    this.mesActual + 1;
  this.reservaMotivosService.obtenerDisponibilidad(
      this.slug,
      profesionalOrganizacionId,
      profesionalEspecialidadId,
      sucursalId,
      this.anioActual,
      mesBackend,
      this.motivoSeleccionadoId || null,
      this.modalidad
    )
    .subscribe({
      // ======================================
      // RESPUESTA CORRECTA
      // ======================================
      next: respuesta => {
        if (peticion !== this.peticionDisponibilidad) return;
        this.duracionDisponibilidad = respuesta.duracionTurno;
        const horarios:
          Record<string, string[]> =
          {};
        const disponibilidad:
          Record<
            string,
            DisponibilidadDiaPublica
          > =
          {};
        for (
          const dia
          of respuesta.dias
        ) {
          disponibilidad[
            dia.fecha
          ] =
            dia;
          horarios[
            dia.fecha
          ] =
            dia.horarios;
        }
        this.horariosPorFecha =
          horarios;
        this.disponibilidadPorFecha =
          disponibilidad;
        this.generarCalendario();
      },
      // ======================================
      // ERROR
      // ======================================
      error: error => {
        if (peticion !== this.peticionDisponibilidad) return;
        // MUY IMPORTANTE:
        // complete NO se ejecuta
        // cuando entra por error.
        this.cargandoDisponibilidad =
          false;
        console.error(
          'ERROR DISPONIBILIDAD COMPLETO:',
          error
        );
        console.error(
          'STATUS:',
          error?.status
        );
        console.error(
          'BODY:',
          error?.error
        );
        console.error(
          'URL:',
          error?.url
        );
        this.horariosPorFecha =
          {};
        this.disponibilidadPorFecha =
          {};
        this.generarCalendario();
        const mensaje =
          error?.error?.message
          ??
          error?.error?.title
          ??
          (
            typeof error?.error ===
            'string'
              ? error.error
              : null
          )
          ??
          `No se pudo cargar la disponibilidad. Código: ${
            error?.status
            ??
            'desconocido'
          }`;
        this.alertaService.error(
          'No pudimos cargar los horarios',
          mensaje
        );
      },
      // ======================================
      // TERMINÓ CORRECTAMENTE
      // ======================================
      complete: () => {
        if (peticion !== this.peticionDisponibilidad) return;
        this.cargandoDisponibilidad =
          false;
      }
    });
}
  // ==========================================
  // VALIDAR DATOS PACIENTE
  // ==========================================
  private validarDatosPaciente(): boolean {
    if (!this.paciente.nombre.trim()) {
      this.mostrarError(
        'Ingresá tu nombre.'
      );
      return false;
    }
    if (!this.paciente.apellido.trim()) {
      this.mostrarError(
        'Ingresá tu apellido.'
      );
      return false;
    }
    if (
      this.configuracionPublica.solicitarDni
    ) {
      const dni =
        this.paciente.dni
          .replace(/\D/g, '');
      if (
        dni.length < 7 ||
        dni.length > 9
      ) {
        this.mostrarError(
          'Ingresá un DNI válido.'
        );
        return false;
      }
    }
    if (
      this.configuracionPublica
        .solicitarTelefono
    ) {
      const telefono =
        this.paciente.telefono
          .replace(/\D/g, '');
      if (telefono.length !== 10) {
        this.mostrarError(
          'Ingresá código de área y número. Ejemplo: 223 5551234.'
        );
        return false;
      }
    }

if (
  this.configuracionPublica.solicitarEmail &&
  this.paciente.email &&
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.paciente.email.trim())
)
 {
  this.mostrarError(
    'Ingresá un correo electrónico válido.'
  );
  return false;
}
    return true;
  }
  // ==========================================
  // FORMATEAR DNI
  // ==========================================
  formatearDni(): void {
    const numeros =
      this.paciente.dni
        .replace(/\D/g, '')
        .substring(0, 9);
    this.paciente.dni =
      numeros.replace(
        /\B(?=(\d{3})+(?!\d))/g,
        '.'
      );
  }
  // ==========================================
  // HELPERS
  // ==========================================
// Guía de desplazamiento: solamente en celulares, nunca en tótem.
// Se comprueba el paso actual y el destino antes de desplazar.
private guiarAlPaciente(destinoId: string, pasoEsperado: number): void {
  if (this.modoTotem || typeof window === 'undefined' ||
      !window.matchMedia('(max-width: 650px)').matches) return;
  window.setTimeout(() => {
    if (this.pasoActual !== pasoEsperado) return;
    const destino = document.getElementById(destinoId);
    if (!destino) return;
    const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    destino.scrollIntoView({
      behavior: reducirMovimiento ? 'auto' : 'smooth',
      block: 'start'
    });
  }, 120);
}
// Cuando se selecciona un profesional, primero se elige sucursal
// si corresponde. Si no, se dirige al motivo o al botón Continuar.
private guiarTrasSeleccionProfesional(): void {
  if (this.pasoActual !== 4 || !this.profesionalSeleccionado) return;
  if (!this.destinoSeleccionado) {
    this.guiarAlPaciente('reserva-elegir-sucursal', 4);
    return;
  }
  if (this.cargandoMotivos) return;
  this.guiarAlPaciente(
    this.motivosDisponibles.length > 0 ? 'reserva-elegir-motivo' : 'reserva-continuar-paso4',
    4
  );
}
private irArriba(): void {
  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
}
  private mostrarError(
    mensaje: string
  ): void {
    this.alertaService.warning(
      'Revisá los datos',
      mensaje
    );
  }
}
