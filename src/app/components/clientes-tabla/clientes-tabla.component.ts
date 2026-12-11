import {

  Component,

  OnInit, OnDestroy

} from '@angular/core';

import {

  CommonModule

} from '@angular/common';

import {

  FormsModule

} from '@angular/forms';

import { Paciente, PacientesService } from '../../services/pacientesd.service';

import { Router } from '@angular/router';

import {
  AlertaService
} from '../../services/alerta.service';

import {
  DialogoService
} from '../../services/dialogo.service';

import { Subject, of, timer, switchMap, catchError, takeUntil, map, Subscription } from 'rxjs';
import { PacienteListadoUnificado, TipoListadoPaciente } from '../../models/paciente-listado-unificado.models';
import { HistoriaClinicaCompartida } from '../../models/historia-clinica-comparticion.models';
import { HistoriaClinicaComparticionService } from '../../services/historia-clinica-comparticion.service';
import { HistoriaClinicaCompartidaComponent } from '../historia-clinica-compartida/historia-clinica-compartida.component';

@Component({

  selector: 'app-pacientes-lista',

  standalone: true,

  imports: [

    CommonModule,

    FormsModule, HistoriaClinicaCompartidaComponent

  ],

  templateUrl: './clientes-tabla.component.html',

  styleUrls: ['./clientes-tabla.component.css']

})

export class PacientesListaComponent

  implements OnInit, OnDestroy {

  // ==========================================

  // LISTADO

  // ==========================================

  pagina = 1;
  pageSize = 20;
  totalItems = 0;
  totalPages = 0;
  totalPropios = 0;
  totalCompartidos = 0;
  totalRecibidos = 0;
  totalEnviados = 0;
  pacienteEnviado: PacienteListadoUnificado | null = null;
  envios: HistoriaClinicaCompartida[] = [];
  cargandoEnvios = false;
  errorEnvios = false;
  revocando = false;
  envioSeleccionado: HistoriaClinicaCompartida | null = null;
  motivoRevocacion = '';
  private enviosSub?: Subscription;
  tipo: TipoListadoPaciente = 'todos';
  errorListado = false;
  private readonly destruir$ = new Subject<void>();
  private readonly consultas$ = new Subject<number>();
  private historiasSub?: Subscription;
  pacienteExterno: PacienteListadoUnificado | null = null;
  historias: HistoriaClinicaCompartida[] = [];
  cargandoHistorias = false;
  errorHistorias = false;
  comparticionId: string | null = null;

  pacientesFiltrados: PacienteListadoUnificado[] = [];

  cargando = false;

  filtroTexto = '';

  // ==========================================

  // MODAL DETALLE

  // ==========================================

  mostrarDetalle = false;

  pacienteSeleccionado:

    Paciente | null = null;

  // ==========================================

  // FORMULARIO

  // ==========================================

  mostrarFormulario = false;

  editando = false;

  guardando = false;

  formulario: any =

    this.crearFormularioVacio();

constructor(
    private readonly pacientesService:
      PacientesService,

    private readonly router:
      Router,

    private readonly alertaService:
      AlertaService,

    private readonly dialogoService:
      DialogoService,
    private readonly historiaService: HistoriaClinicaComparticionService
  ) {}

  ngOnInit(): void {
    this.consultas$.pipe(
      switchMap(espera => {
        const filtro = { page: this.pagina, pageSize: this.pageSize, search: this.filtroTexto.trim(), tipo: this.tipo };
        return timer(espera).pipe(switchMap(() => this.pacientesService.obtenerPacientesUnificados(filtro)),
          map(resultado => ({ resultado, error: false })),
          catchError(() => of({ resultado: null, error: true })));
      }), takeUntil(this.destruir$)
    ).subscribe(({resultado, error}) => {
      this.cargando = false;
      this.errorListado = error || !resultado;
      if (!resultado) return;
      this.pacientesFiltrados = resultado.items;
      this.pagina = resultado.page;
      this.pageSize = resultado.pageSize;
      this.totalItems = resultado.totalItems;
      this.totalPages = resultado.totalPages;
      this.totalPropios = resultado.totalPropios;
      this.totalCompartidos = resultado.totalCompartidos;
      this.totalRecibidos = resultado.totalRecibidos;
      this.totalEnviados = resultado.totalEnviados;
    });
    this.cargarPacientes();
  }

  ngOnDestroy(): void {
    this.destruir$.next(); this.destruir$.complete(); this.consultas$.complete();
    this.cerrarHistorias(false);
    this.enviosSub?.unsubscribe();
  }

  cargarPacientes(espera = 0): void {
    this.cargando = true; this.errorListado = false;
    this.pacientesFiltrados = [];
    this.consultas$.next(espera);
  }
  aplicarFiltros(): void {
    this.tipo = 'todos'; this.pagina = 1; this.cargarPacientes(350);
  }
  limpiarFiltros(): void {
    this.filtroTexto = ''; this.tipo = 'todos'; this.pagina = 1; this.cargarPacientes();
  }
  cambiarTipo(tipo: TipoListadoPaciente): void {
    this.filtroTexto = ''; this.tipo = tipo; this.pagina = 1; this.cargarPacientes();
  }
  cambiarPagina(pagina: number): void {
    if (this.cargando || pagina < 1 || pagina > this.totalPages || pagina === this.pagina) return;
    this.pagina = pagina; this.cargarPacientes();
  }
  get paginas(): number[] {
    const inicio = Math.max(1, Math.min(this.pagina - 2, this.totalPages - 4));
    return Array.from({length: Math.max(0, Math.min(5, this.totalPages - inicio + 1))}, (_, i) => inicio + i);
  }
  get desde(): number { return this.totalItems ? (this.pagina - 1) * this.pageSize + 1 : 0; }
  get hasta(): number { return Math.min(this.pagina * this.pageSize, this.totalItems); }
  abrirFicha(paciente: PacienteListadoUnificado): void {
    if (paciente.pacienteLocalId) {
      this.router.navigate(['/dashboard/clientes', paciente.pacienteLocalId]);
      return;
    }
    this.cerrarHistorias(false);
    this.pacienteExterno = paciente;
    this.cargandoHistorias = true;
    this.historiasSub = this.historiaService.obtenerRecibidas().pipe(takeUntil(this.destruir$)).subscribe({
      next: historias => {
        this.historias = historias.filter(h => h.accesoVigente && h.pacienteId === paciente.id);
        this.cargandoHistorias = false;
      }, error: () => { this.errorHistorias = true; this.cargandoHistorias = false; }
    });
  }
  gestionarAccesos(paciente: PacienteListadoUnificado): void {
    if (!paciente.pacienteLocalId || this.revocando) return;
    this.pacienteEnviado = paciente;
    this.cargarEnvios();
  }

  cargarEnvios(): void {
    const id = this.pacienteEnviado?.pacienteLocalId;
    if (!id || this.revocando) return;
    this.enviosSub?.unsubscribe();
    this.envios = [];
    this.errorEnvios = false;
    this.cargandoEnvios = true;
    this.enviosSub = this.historiaService.obtenerEnviadas(id).pipe(takeUntil(this.destruir$)).subscribe({
      next: envios => { this.envios = envios; this.cargandoEnvios = false; },
      error: () => { this.errorEnvios = true; this.cargandoEnvios = false; }
    });
  }

  estadoEnvio(h: HistoriaClinicaCompartida): string {
    if (h.revocadaAt) return 'Revocado';
    if (h.venceAt && new Date(h.venceAt).getTime() <= Date.now()) return 'Vencido';
    return h.accesoVigente ? 'Vigente' : 'No disponible';
  }

  cerrarEnvios(): void {
    if (this.revocando) return;
    this.enviosSub?.unsubscribe();
    this.pacienteEnviado = null;
    this.envios = [];
    this.envioSeleccionado = null;
    this.motivoRevocacion = '';
  }

  prepararRevocacion(h: HistoriaClinicaCompartida): void {
    if (this.revocando || !h.puedeRevocar || h.revocadaAt) return;
    this.envioSeleccionado = h;
    this.motivoRevocacion = '';
  }

  confirmarRevocacion(): void {
    const h = this.envioSeleccionado;
    const motivo = this.motivoRevocacion.trim();
    if (!h || !h.puedeRevocar || this.revocando || !motivo || motivo.length > 500) return;
    this.revocando = true;
    this.historiaService.revocar(h.id, { motivo }).pipe(takeUntil(this.destruir$)).subscribe({
      next: () => {
        this.revocando = false;
        this.envioSeleccionado = null;
        this.motivoRevocacion = '';
        this.alertaService.success('Acceso revocado');
        this.cargarEnvios();
        this.cargarPacientes();
      },
      error: () => {
        this.revocando = false;
        this.alertaService.error('No pudimos confirmar la revocación', 'Actualizá los accesos antes de volver a intentar.');
        this.envioSeleccionado = null;
        this.motivoRevocacion = '';
        this.cargarEnvios();
      }
    });
  }

  cerrarHistorias(recargar = true): void {
    this.historiasSub?.unsubscribe(); this.pacienteExterno = null;
    this.historias = []; this.comparticionId = null; this.errorHistorias = false; this.cargandoHistorias = false;
    if (recargar) this.cargarPacientes();
  }
  cerrarVisualizador(): void { this.cerrarHistorias(); }

  cerrarFicha(): void {

    this.mostrarDetalle = false;

    this.pacienteSeleccionado =

      null;

  }

  // ==========================================

  // NUEVO

  // ==========================================

  crearNuevo(): void {

    this.editando = false;

    this.formulario =

      this.crearFormularioVacio();

    this.mostrarFormulario = true;

  }

  // ==========================================

  // EDITAR

  // ==========================================

  editarPaciente(

    paciente: Paciente

  ): void {

    this.editando = true;

    this.formulario = {

      id:

        paciente.id,

      nombre:

        paciente.nombre ?? '',

      apellido:

        paciente.apellido ?? '',

      dni:

        paciente.dni ?? '',

      email:

        paciente.email ?? '',

      telefono:

        paciente.telefono ?? '',

      fecha_nacimiento:

        paciente.fecha_nacimiento ?? '',

      direccion:

        paciente.direccion ?? '',

      sexo:

        paciente.sexo ?? '',

      obra_social_id:

        paciente.obra_social_id ?? null,

      obra_social:

        paciente.obra_social ?? null,

      numero_afiliado:

        paciente.numero_afiliado ?? '',

      activo:

        paciente.activo

    };

    this.mostrarDetalle = false;

    this.mostrarFormulario = true;

  }

  cerrarFormulario(): void {
    if (this.guardando) return;

    this.mostrarFormulario = false;

    this.guardando = false;

    this.formulario =

      this.crearFormularioVacio();

  }

  // ==========================================

  // GUARDAR

  // ==========================================

  guardarPaciente(): void {
    if (this.guardando) return;

    if (
      !this.formulario.nombre
        ?.trim()
    ) {

      this.mostrarValidacion(
        'Ingresá el nombre.'
      );

      return;
    }

    if (
      !this.formulario.apellido
        ?.trim()
    ) {

      this.mostrarValidacion(
        'Ingresá el apellido.'
      );

      return;
    }

    if (
      !this.formulario.dni
        ?.trim()
    ) {

      this.mostrarValidacion(
        'Ingresá el DNI.'
      );

      return;
    }

    this.guardando = true;

    const payload: any = {

      nombre:
        this.formulario.nombre.trim(),

      apellido:
        this.formulario.apellido.trim(),

      dni:
        this.formulario.dni.trim(),

      email:
        this.normalizarOpcional(
          this.formulario.email
        ),

      telefono:
        this.normalizarOpcional(
          this.formulario.telefono
        ),

      fecha_nacimiento:
        this.formulario
          .fecha_nacimiento
        ||
        null,

      direccion:
        this.normalizarOpcional(
          this.formulario.direccion
        ),

      sexo:
        this.normalizarOpcional(
          this.formulario.sexo
        ),

      obra_social_id:
        this.formulario
          .obra_social_id
        ||
        null,

      numero_afiliado:
        this.normalizarOpcional(
          this.formulario
            .numero_afiliado
        ),

      datos_extra:
        null

    };

    if (
      this.editando
      &&
      this.formulario.id
    ) {

      const updatePayload = {
        ...payload,
        activo:
          this.formulario.activo
          !== false
      };

      this.pacientesService
        .actualizarPaciente(
          this.formulario.id,
          updatePayload
        )
        .subscribe({

          next: (
            pacienteActualizado: any
          ) => {

            this.guardando = false;

            this.cerrarFormulario();

            this.actualizarEnListado(
              pacienteActualizado
            );

            this.alertaService.success(
              'Paciente actualizado'
            );
          },

          error: (error: any) => {

            this.guardando = false;

            this.mostrarError(
              error,
              'No se pudo actualizar el paciente.'
            );
          }

        });

      return;
    }

    this.pacientesService
      .crearPaciente(
        payload
      )
      .subscribe({

        next: (
          nuevoPaciente: any
        ) => {

          this.guardando = false;

          this.cerrarFormulario();

          this.limpiarFiltros();

          this.alertaService.success(
            'Paciente creado'
          );
        },

        error: (error: any) => {

          this.guardando = false;

          this.mostrarError(
            error,
            'No se pudo crear el paciente.'
          );
        }

      });
  }

  // ==========================================

  // ELIMINAR

  // ==========================================

  async borrarPaciente(
    paciente: Paciente
  ): Promise<void> {

    const confirmado =
      await this.dialogoService.confirmar({
        titulo:
          '¿Eliminar paciente?',
        mensaje:
          `Se dará de baja a ${this.obtenerNombreCompleto(paciente)}.`,
        textoConfirmar:
          'Eliminar',
        textoCancelar:
          'Volver',
        variante:
          'danger'
      });

    if (!confirmado) {
      return;
    }

    this.pacientesService
      .eliminarPaciente(
        paciente.id
      )
      .subscribe({

        next: () => {

          this.cargarPacientes();

          this.cerrarFicha();

          this.alertaService.success(
            'Paciente eliminado'
          );
        },

        error: (error: any) => {

          this.mostrarError(
            error,
            'No se pudo eliminar el paciente.'
          );
        }

      });
  }

  // ==========================================

  // HELPERS

  // ==========================================

  obtenerNombreCompleto(

    paciente: Pick<Paciente, 'nombre' | 'apellido'>

  ): string {

    return `${paciente.nombre} ${paciente.apellido}`

      .trim();

  }

  obtenerIniciales(

    paciente: Pick<Paciente, 'nombre' | 'apellido'>

  ): string {

    const nombre =

      paciente.nombre

        ?.charAt(0) ?? '';

    const apellido =

      paciente.apellido

        ?.charAt(0) ?? '';

    return `${nombre}${apellido}`

      .toUpperCase();

  }

  obtenerEdad(

    paciente: Paciente

  ): number | null {

    if (

      !paciente.fecha_nacimiento

    ) {

      return null;

    }

    const partes =

      paciente.fecha_nacimiento

        .split('-')

        .map(Number);

    if (

      partes.length !== 3

    ) {

      return null;

    }

    const nacimiento =

      new Date(

        partes[0],

        partes[1] - 1,

        partes[2]

      );

    const hoy =

      new Date();

    let edad =

      hoy.getFullYear() -

      nacimiento.getFullYear();

    const diferenciaMes =

      hoy.getMonth() -

      nacimiento.getMonth();

    if (

      diferenciaMes < 0 ||

      (

        diferenciaMes === 0 &&

        hoy.getDate() <

        nacimiento.getDate()

      )

    ) {

      edad--;

    }

    return edad;

  }

  formatearFecha(

    fecha?: string | null

  ): string {

    if (!fecha) {

      return '-';

    }

    const [

      year,

      month,

      day

    ] = fecha

      .split('-')

      .map(Number);

    if (

      !year ||

      !month ||

      !day

    ) {

      return fecha;

    }

    return new Date(

      year,

      month - 1,

      day

    ).toLocaleDateString(

      'es-AR'

    );

  }

  private crearFormularioVacio() {

    return {

      id: null,

      nombre: '',

      apellido: '',

      dni: '',

      email: '',

      telefono: '',

      fecha_nacimiento: '',

      direccion: '',

      sexo: '',

      obra_social_id: null,

      obra_social: null,

      numero_afiliado: '',

      activo: true

    };

  }

  private actualizarEnListado(_paciente: Paciente): void { this.cargarPacientes(); }

  private normalizarOpcional(

    valor: any

  ): string | null {

    if (

      valor === null ||

      valor === undefined

    ) {

      return null;

    }

    const texto =

      valor

        .toString()

        .trim();

    return texto

      ? texto

      : null;

  }

  private mostrarValidacion(
    mensaje: string
  ): void {

    this.alertaService.warning(
      'Revisá los datos',
      mensaje
    );
  }

  private mostrarError(
    error: any,
    mensajeDefault: string
  ): void {

    this.alertaService.error(
      'Ocurrió un problema',
      this.obtenerMensajeError(
        error,
        mensajeDefault
      )
    );
  }

  private obtenerMensajeError(

    error: any,

    defaultMessage =

      'Ocurrió un error al comunicarse con la API.'

  ): string {

    const mensaje =

      error?.error?.message ??

      error?.error?.mensaje ??

      error?.error?.title ??

      error?.message;

    return (

      typeof mensaje === 'string'

        ? mensaje

        : defaultMessage

    );

  }

}
