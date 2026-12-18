import {

  Component,

  OnInit, OnDestroy

} from '@angular/core';

import {

  CommonModule,

  registerLocaleData

} from '@angular/common';

import {

  FormsModule

} from '@angular/forms';



import {

  Router

} from '@angular/router';





import { forkJoin } from 'rxjs';
import localeEsAr

  from '@angular/common/locales/es-AR';



import {

  HorarioProfesional,

  ProfesionalEspecialidad,

  ProfesionalOrganizacionResumen,

  ProfesionalService,

  ProfesionalSucursal

} from '../../services/profesional.service';



import {

  ContextoService,

  OrganizacionContexto

} from '../../services/contexto.service';



import {

  TurnosService, DisponibilidadSobreturnos, MotivoConsultaInterno, SlotAgendaInterna

} from '../../services/turno-service.service';

import {

  AlertaService

} from '../../services/alerta.service';

import { PacientesService, PacienteReserva } from '../../services/pacientesd.service';

import { ConfiguracionOrganizacionService, ObraSocial } from '../../services/configuracion-organizacion.service';





type PasoTurno =

  | 'paciente'

  | 'profesional'

  | 'especialidad'

  | 'sucursal'

  | 'fecha'

  | 'confirmacion';



registerLocaleData(

  localeEsAr

);

@Component({

  selector: 'app-nuevo-turno',



  standalone: true,



  imports: [

    CommonModule,

    FormsModule

  ],



  templateUrl:

    './nuevo-turno.component.html',



  styleUrl:

    './nuevo-turno.component.css'

})

export class NuevoTurnoComponent

  implements OnInit, OnDestroy {





  // =========================================================

  // PASOS

  // =========================================================



  pasoActual:

    PasoTurno = 'paciente';





  // =========================================================

  // CONTEXTO

  // =========================================================



  contextoActual:

    OrganizacionContexto | null = null;



  esProfesionalSolo = false;



  profesionalActualId:

    string | null = null;





  // =========================================================

  // PACIENTES

  // =========================================================



  pacientes:

    PacienteReserva[] = [];



  pacientesFiltrados:

    PacienteReserva[] = [];



  pacienteSeleccionado:

    PacienteReserva | null = null;



  busquedaPaciente = '';



  cargandoPacientes = false;

modoPaciente:

  'buscar' | 'crear' = 'buscar';



obrasSociales: ObraSocial[] = [];



cargandoObrasSociales = false;

nuevoPaciente = {



  nombre: '',

  apellido: '',

  dni: '',



  email: '',

  telefono: '',



  fecha_nacimiento: '',

  direccion: '',

  sexo: '',



  obra_social_id: null as string | null,

  numero_afiliado: '',



  datos_extra: null



};





guardandoPaciente = false;



  // =========================================================

  // PROFESIONALES

  // =========================================================



  profesionales:

    ProfesionalOrganizacionResumen[] = [];



  profesionalSeleccionado:

    ProfesionalOrganizacionResumen | null = null;



  cargandoProfesionales = false;





  // =========================================================

  // ESPECIALIDADES

  // =========================================================



  especialidades:

    ProfesionalEspecialidad[] = [];



  especialidadSeleccionada:

    ProfesionalEspecialidad | null = null;



  cargandoEspecialidades = false;





  // =========================================================

  // SUCURSALES

  // =========================================================



  sucursales:

    ProfesionalSucursal[] = [];



  sucursalSeleccionada:

    ProfesionalSucursal | null = null;



  cargandoSucursales = false;
  modalidad: 0 | 1 = 0;
  atencionVirtualDisponible = false;
  errorOpciones = false;
  private motivosDisponibles: MotivoConsultaInterno[] = [];
  private peticionOpciones = 0;
  cargandoSlots = false;
  errorSlots = false;
  slotsPorHora: Record<string, SlotAgendaInterna> = {};

  get lugarSeleccionado(): string {
    return this.modalidad === 1 ? 'Atención virtual' : (this.sucursalSeleccionada?.sucursal ?? '');
  }

  sedeConHorarios(id: string): boolean {
    return this.horariosProfesional.some(h =>
      h.profesionalEspecialidadId === this.especialidadSeleccionada?.id && h.sucursalId === id);
  }

  etiquetaCupos(hora: string): string {
    const slot = this.slotsPorHora[hora];
    if (!slot || slot.capacidad <= 1) return '';
    return `${slot.cuposLibres} de ${slot.capacidad} libres`;
  }





 // =========================================================

// FECHA / HORA

// =========================================================



fechaSeleccionada = '';



horaSeleccionada = '';

  // Sobreturnos: el horario manual utiliza la misma selección y el mismo POST.
  esSobreturno = false;
  motivoSobreturno = '';
  cupoSobreturnos: DisponibilidadSobreturnos | null = null;
  cargandoSobreturnos = false;
  errorCupoSobreturnos = false;
  private peticionSobreturnos = 0;
  private peticionAgenda = 0;

  get cupoSobreturnosAgotado(): boolean {
    const cupo = this.cupoSobreturnos;
    return !!cupo && cupo.maxSobreturnosPorDia != null && cupo.utilizados >= cupo.maxSobreturnosPorDia;
  }

  get textoCupoSobreturnos(): string {
    const cupo = this.cupoSobreturnos;
    if (!cupo) return '';
    return cupo.maxSobreturnosPorDia == null
      ? `${cupo.utilizados} utilizados · Sin límite diario`
      : `${cupo.utilizados} de ${cupo.maxSobreturnosPorDia} utilizados`;
  }

  private limpiarSeleccionSobreturno(): void {
    this.esSobreturno = false;
    this.motivoSobreturno = '';
    this.horaSeleccionada = '';
  }

  private limpiarCupoSobreturnos(): void {
    this.peticionSobreturnos++;
    this.peticionAgenda++;
    this.cargandoSlots = false;
    this.errorSlots = false;
    this.slotsPorHora = {};
    this.horasDisponibles = [];
    this.cupoSobreturnos = null;
    this.cargandoSobreturnos = false;
    this.errorCupoSobreturnos = false;
    this.limpiarSeleccionSobreturno();
  }

  get puedeConsultarSobreturnos(): boolean {
    const id = this.obtenerProfesionalId();
    // Los sobreturnos presenciales conservan sus permisos; virtual siempre 1 a 1.
    if (this.modalidad === 1 || !this.contextoActual || !id) return false;
    const rol = String(this.contextoActual.rol).toLowerCase();
    if (rol === '2' || rol === 'profesional') {
      return !!this.profesionalActualId && id.toLowerCase() === this.profesionalActualId.toLowerCase();
    }
    return rol === '1' || rol === '3' || rol === 'admin' || rol === 'secretaria';
  }

  cargarCupoSobreturnos(): void {
    const id = this.obtenerProfesionalId();
    const fecha = this.fechaSeleccionada;
    const peticion = ++this.peticionSobreturnos;
    this.cupoSobreturnos = null;
    this.errorCupoSobreturnos = false;
    this.cargandoSobreturnos = false;
    if (!id || !fecha || !this.puedeConsultarSobreturnos) return;
    this.cargandoSobreturnos = true;
    const vigente = () => peticion === this.peticionSobreturnos &&
      id === this.obtenerProfesionalId() && fecha === this.fechaSeleccionada && this.puedeConsultarSobreturnos;
    this.turnosService.obtenerDisponibilidadSobreturnos(id, fecha).subscribe({
      next: cupo => {
        if (!vigente()) return;
        this.cargandoSobreturnos = false;
        this.cupoSobreturnos = cupo;
        if (!cupo?.permitido && this.esSobreturno) this.limpiarSeleccionSobreturno();
      },
      error: () => {
        if (!vigente()) return;
        this.cargandoSobreturnos = false;
        this.errorCupoSobreturnos = true;
        if (this.esSobreturno) this.limpiarSeleccionSobreturno();
      }
    });
  }

  seleccionarHoraNormal(hora: string): void {
    if (this.cargandoSlots || !this.horasDisponibles.includes(hora)) return;
    this.limpiarSeleccionSobreturno();
    this.horaSeleccionada = hora;
  }

  alternarSobreturno(): void {
    if (this.esSobreturno) {
      this.limpiarSeleccionSobreturno();
      return;
    }
    if (!this.puedeConsultarSobreturnos) return;
    if (!this.cupoSobreturnos?.permitido || this.cupoSobreturnosAgotado || this.cargandoSobreturnos) return;
    this.limpiarSeleccionSobreturno();
    this.esSobreturno = true;
  }

  get errorHorarioSobreturno(): string {
    if (!this.esSobreturno) return '';
    if (!this.puedeConsultarSobreturnos) return 'No tenés permiso para asignar este sobreturno.';
    if (this.cargandoSobreturnos) return 'Consultando disponibilidad de sobreturnos...';
    if (!this.cupoSobreturnos?.permitido) return 'No tenés permiso para asignar este sobreturno.';
    if (this.cupoSobreturnosAgotado) return 'Se alcanzó el límite diario de sobreturnos.';
    if (this.cargandoPrestaciones) return 'Esperá a que se carguen las prestaciones.';
    if (!this.fechaSeleccionada || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(this.horaSeleccionada)) return 'Ingresá un horario válido.';
    if (!this.esHorarioReservable(this.fechaSeleccionada, this.horaSeleccionada)) return 'El horario debe ser al menos 10 minutos posterior a la hora actual.';
    const inicio = this.horaAMinutos(this.horaSeleccionada);
    const duracion = this.duracionActual;
    const fin = inicio + duracion;
    if (!Number.isInteger(duracion) || duracion <= 0 || duracion > 720 || fin >= 1440) return 'El turno debe finalizar dentro del mismo día.';
    const dia = this.convertirDiaSemana(this.parseFechaLocal(this.fechaSeleccionada));
    const horarios = this.horariosFiltrados.filter(h => h.diaSemana === dia);
    if (!horarios.length) return 'El profesional no atiende ese día.';
    if (!this.cupoSobreturnos.permitirFueraHorario && !horarios.some(h =>
      inicio >= this.horaAMinutos(h.horaInicio) && fin <= this.horaAMinutos(h.horaFin))) {
      return 'El sobreturno debe estar dentro del horario habitual de atención.';
    }
    if (this.motivoSobreturno.length > 500) return 'El motivo no puede superar los 500 caracteres.';
    return '';
  }

  get puedeContinuarFecha(): boolean {
    return !!this.fechaSeleccionada && !!this.horaSeleccionada && !this.cargandoHorarios && !this.cargandoSlots && !this.cargandoPrestaciones &&
      (this.esSobreturno ? !this.errorHorarioSobreturno : this.horasDisponibles.includes(this.horaSeleccionada));
  }

  motivoConsulta = '';
  prestaciones: MotivoConsultaInterno[] = [];
  prestacionSeleccionadaId: string | null = null;
  cargandoPrestaciones = false;
  private peticionPrestaciones = 0;

  get prestacionSeleccionada() {
    return this.prestaciones.find(p => p.id === this.prestacionSeleccionadaId) ?? null;
  }

  get duracionActual(): number {
    const p = this.prestacionSeleccionada;
    return (this.modalidad === 1 ? p?.duracionVirtualMinutos ?? p?.duracionMinutos : p?.duracionMinutos)
      ?? (Number(this.especialidadSeleccionada?.duracionTurno) || 30);
  }

  precioPrestacion(p: MotivoConsultaInterno): number | null {
    return this.modalidad === 1 ? p.precioVirtual ?? p.precio : p.precio;
  }

  cambiarPrestacion(): void {
    this.limpiarSeleccionSobreturno();
    if (this.fechaSeleccionada) this.generarHorasDisponibles();
  }

  private limpiarPrestaciones(): void {
    this.peticionPrestaciones++;
    this.prestaciones = [];
    this.prestacionSeleccionadaId = null;
    this.cargandoPrestaciones = false;
  }

  // La configuración ya se consultó para el profesional y especialidad.
  cargarPrestaciones(): void {
    this.limpiarPrestaciones();
    const sucursalId = this.sucursalSeleccionada?.sucursalId;
    this.prestaciones = this.motivosDisponibles.filter(m =>
      this.modalidad === 1 ? m.permiteVirtual === true :
        m.permitePresencial !== false && !!sucursalId && m.sucursalIds.includes(sucursalId));
  }


  observaciones = '';



horariosProfesional: HorarioProfesional[] = [];



horariosFiltrados: HorarioProfesional[] = [];



cargandoHorarios = false;



horasDisponibles: string[] = [];



mesActual = new Date();



diasCalendario: {

  fecha: string;

  numero: number;

  esMesActual: boolean;

  esHoy: boolean;

  disponible: boolean;

  pasado: boolean;

}[] = [];



  // =========================================================

  // GUARDAR

  // =========================================================



  guardando = false;





  constructor(



  private pacientesService:

    PacientesService,



  private profesionalService:

    ProfesionalService,



  private contextoService:

    ContextoService,



  private configuracionOrganizacionService:

    ConfiguracionOrganizacionService,



  private turnosService:

    TurnosService,



  private router:

    Router,



  private alertaService:

    AlertaService



) {}



  // =========================================================

  // INIT

  // =========================================================



  ngOnInit(): void {



    this.fechaSeleccionada =

      this.obtenerFechaHoy();



    this.cargarContexto();



    this.cargarPacientes();



    this.cargarObrasSociales();

  }





  // =========================================================

  // CONTEXTO

  // =========================================================



  private cargarContexto(): void {



    this.contextoService

      .obtenerOrganizaciones()

      .subscribe({



        next: (

          organizaciones:

            OrganizacionContexto[]

        ) => {



          const actual =

            organizaciones.find(

              x => x.esActual

            );



          if (!actual) {



            console.warn(

              'No se encontró organización activa.'

            );



            return;

          }



          this.contextoActual =

            actual;



          this.profesionalActualId =

            actual

              .profesionalOrganizacionId;



          /*

           * Profesional "puro":

           * rol 2.

           *

           * Si es admin y también profesional,

           * NO salteamos profesional todavía.

           */



          this.esProfesionalSolo =

            Number(actual.rol) === 2 || String(actual.rol).toLowerCase() === 'profesional';



        },



        error: (error: any) => {



          console.error(

            'Error obteniendo contexto:',

            error

          );

        }

      });

  }





  // =========================================================

  // PACIENTES

  // =========================================================



  errorBusquedaPaciente = '';
  dniNoEncontrado = false;
  private secuenciaPaciente = 0;
  private temporizadorPaciente: ReturnType<typeof setTimeout> | undefined;

  ngOnDestroy(): void {
    this.secuenciaPaciente++;
    this.peticionOpciones++;
    this.peticionAgenda++;
    this.peticionPrestaciones++;
    this.peticionSobreturnos++;
    clearTimeout(this.temporizadorPaciente);
  }

  cargarPacientes(): void {
    this.buscarPaciente();
  }

abrirCrearPaciente(): void {
  if (!this.dniNoEncontrado || this.cargandoPacientes || this.errorBusquedaPaciente) return;



  this.modoPaciente =

    'crear';





  const busqueda =

    this.busquedaPaciente

      .trim().replace(/[.\- ]/g, '');





  /*

   * Si lo que escribió parece un DNI,

   * lo dejamos precargado.

   */

  if (

    /^\d+$/.test(busqueda)

  ) {



    this.nuevoPaciente.dni =

      busqueda;

  }

}





volverABuscarPaciente(): void {



  this.modoPaciente =

    'buscar';



  this.resetNuevoPaciente();
  this.buscarPaciente();

}





private resetNuevoPaciente(): void {



  this.nuevoPaciente = {



    nombre: '',

    apellido: '',

    dni: '',



    email: '',

    telefono: '',



    fecha_nacimiento: '',

    direccion: '',

    sexo: '',



    obra_social_id: null,

    numero_afiliado: '',



    datos_extra: null



  };

}



crearPacienteYContinuar(): void {



  if (

    !this.nuevoPaciente.nombre.trim()

  ) {



    this.mostrarValidacion(

      'Ingresá el nombre.'

    );



    return;

  }





  if (

    !this.nuevoPaciente.apellido.trim()

  ) {



    this.mostrarValidacion(

      'Ingresá el apellido.'

    );



    return;

  }



if (

  !this.nuevoPaciente

    .obra_social_id

) {



  this.nuevoPaciente

    .numero_afiliado = '';

}



  if (

    !this.nuevoPaciente.dni.trim()

  ) {



    this.mostrarValidacion(

      'Ingresá el DNI.'

    );



    return;

  }





  this.guardandoPaciente =

    true;





  const payload = {



    nombre:

      this.nuevoPaciente.nombre.trim(),



    apellido:

      this.nuevoPaciente.apellido.trim(),



    dni:

      this.nuevoPaciente.dni.trim(),



    email:

      this.normalizarOpcional(

        this.nuevoPaciente.email

      ),



    telefono:

      this.normalizarOpcional(

        this.nuevoPaciente.telefono

      ),



    fecha_nacimiento:

      this.nuevoPaciente

        .fecha_nacimiento ||

      null,



    direccion:

      this.normalizarOpcional(

        this.nuevoPaciente.direccion

      ),



    sexo:

      this.normalizarOpcional(

        this.nuevoPaciente.sexo

      ),



    obra_social_id:

      this.nuevoPaciente

        .obra_social_id,



    numero_afiliado:

      this.normalizarOpcional(

        this.nuevoPaciente

          .numero_afiliado

      ),



    datos_extra:

      null

  };





  this.pacientesService

    .crearPaciente(payload)

    .subscribe({



      next: (

        pacienteCreado

      ) => {



        this.guardandoPaciente =

          false;





        /*

         * Lo usamos directamente

         * para el turno.

         */

        this.pacienteSeleccionado =

          pacienteCreado;





        /*

         * También lo agregamos al listado local.

         */

        this.pacientesFiltrados = [pacienteCreado];
        this.dniNoEncontrado = false;





        this.modoPaciente =

          'buscar';





        this.resetNuevoPaciente();





        this.alertaService.success(

          'Paciente creado'

        );





        /*

         * Avanzamos al siguiente paso

         * exactamente igual que si

         * lo hubiéramos seleccionado.

         */

        this.continuarDesdePaciente();

      },





      error: (

        error: any

      ) => {



        this.guardandoPaciente =

          false;





        console.error(

          'Error creando paciente:',

          error

        );





        const mensaje =

          error?.error?.message ??

          error?.error?.title ??

          'No se pudo crear el paciente.';





        this.alertaService.error(

          'No se pudo crear el paciente',

          typeof mensaje === 'string'

            ? mensaje

            : 'No se pudo crear el paciente.'

        );

      }

    });

}

  buscarPaciente(): void {
    clearTimeout(this.temporizadorPaciente);
    const secuencia = ++this.secuenciaPaciente;
    const texto = this.busquedaPaciente.trim();
    const dni = texto.replace(/[.\- ]/g, '');
    const esDni = /^[0-9]{7,8}$/.test(dni);
    this.pacientesFiltrados = [];
    this.errorBusquedaPaciente = '';
    this.dniNoEncontrado = false;
    this.cargandoPacientes = true;
    this.temporizadorPaciente = setTimeout(() => {
      const vigente = () => secuencia === this.secuenciaPaciente;
      const error = (e: any) => {
        if (!vigente()) return;
        this.cargandoPacientes = false;
        if (esDni && e.status === 404) {
          this.dniNoEncontrado = true;
          return;
        }
        this.errorBusquedaPaciente = e.status === 409
          ? 'Hay pacientes duplicados con ese DNI. Contactá con administración.'
          : e.status === 429 ? 'Demasiadas consultas. Esperá unos segundos.'
          : 'No se pudo completar la búsqueda. Intentá nuevamente.';
      };
      if (esDni) {
        this.pacientesService.buscarParaReserva(dni).subscribe({
          next: paciente => {
            if (!vigente()) return;
            this.pacientesFiltrados = [paciente];
            this.cargandoPacientes = false;
          }, error
        });
      } else {
        this.pacientesService.obtenerPacientes(1, 50, texto).subscribe({
          next: respuesta => {
            if (!vigente()) return;
            this.pacientesFiltrados = respuesta.items ?? [];
            this.cargandoPacientes = false;
          }, error
        });
      }
    }, texto ? 400 : 0);
  }

  seleccionarPaciente(

    paciente: PacienteReserva

  ): void {



    this.pacienteSeleccionado =

      paciente;



    this.continuarDesdePaciente();

  }





  private continuarDesdePaciente():

    void {
    this.pasoActual =

      'profesional';



    this.cargarProfesionales();

  }





  // =========================================================

  // PROFESIONALES

  // =========================================================



  cargarProfesionales(): void {



    if (

      this.profesionales.length

    ) {

      return;

    }



    this.cargandoProfesionales =

      true;



    this.profesionalService

      .obtenerProfesionalesOrganizacion()

      .subscribe({



        next: (

          profesionales:

            ProfesionalOrganizacionResumen[]

        ) => {



          this.profesionales =

            profesionales.filter(

              x => x.activo

            );



          this.cargandoProfesionales =

            false;

        },



        error: (error: any) => {



          console.error(

            'Error cargando profesionales:',

            error

          );



          this.cargandoProfesionales =

            false;



          this.alertaService.error(

            'No se pudieron cargar los profesionales',

            'Intentá nuevamente en unos segundos.'

          );

        }

      });

  }





  seleccionarProfesional(

    profesional:

      ProfesionalOrganizacionResumen

  ): void {



    this.limpiarCupoSobreturnos();
    this.peticionAgenda++;
    this.peticionOpciones++;
    this.modalidad = 0;
    this.atencionVirtualDisponible = false;
    this.motivosDisponibles = [];
    this.horariosProfesional = [];
    this.horariosFiltrados = [];
    this.horasDisponibles = [];
    this.fechaSeleccionada = "";
    this.horaSeleccionada = "";
    this.profesionalSeleccionado = profesional;



    this.especialidadSeleccionada =

      null;



    this.sucursalSeleccionada =

      null;



    this.especialidades = [];

    this.sucursales = [];
    this.limpiarPrestaciones();



    this.pasoActual =

      'especialidad';



    this.cargarEspecialidades(

      profesional.id

    );

  }





  // =========================================================

  // ESPECIALIDADES

  // =========================================================



  cargarEspecialidades(

    profesionalOrganizacionId:

      string

  ): void {



    this.cargandoEspecialidades =

      true;



    this.profesionalService

      .obtenerProfesionalEspecialidades(

        profesionalOrganizacionId

      )

      .subscribe({



        next: (

          especialidades:

            ProfesionalEspecialidad[]

        ) => {



          this.especialidades =

            especialidades.filter(

              x => x.activo

            );



          this.cargandoEspecialidades =

            false;





          /*

           * Si tiene una sola especialidad,

           * podemos seleccionarla

           * automáticamente.

           */



          if (

            this.especialidades.length

            === 1

          ) {



            this.seleccionarEspecialidad(

              this.especialidades[0]

            );

          }

        },



        error: (error: any) => {



          console.error(

            'Error cargando especialidades:',

            error

          );



          this.cargandoEspecialidades =

            false;



          this.alertaService.error(

            'No se pudieron cargar las especialidades',

            'Intentá nuevamente en unos segundos.'

          );

        }

      });

  }





  seleccionarEspecialidad(

    especialidad:

      ProfesionalEspecialidad

  ): void {



    this.especialidadSeleccionada = especialidad;
    this.limpiarPrestaciones();
    this.limpiarCupoSobreturnos();
    this.modalidad = 0;
    this.sucursalSeleccionada = null;
    this.fechaSeleccionada = '';



    const profesionalId =

      this.obtenerProfesionalId();



    if (!profesionalId) {



      this.alertaService.error(

        'No se pudo identificar al profesional'

      );



      return;

    }



    this.pasoActual =

      'sucursal';



    this.cargarSucursales(

      profesionalId

    );

  }





  // =========================================================

  // SUCURSALES

  // =========================================================



  cargarSucursales(profesionalOrganizacionId: string): void {
    const especialidadId = this.especialidadSeleccionada?.id;
    if (!especialidadId) return;
    const peticion = ++this.peticionOpciones;
    this.cargandoSucursales = true;
    this.errorOpciones = false;
    this.sucursales = [];
    this.horariosProfesional = [];
    this.horariosFiltrados = [];
    this.motivosDisponibles = [];
    this.atencionVirtualDisponible = false;
    const vigente = () => peticion === this.peticionOpciones &&
      this.pasoActual === 'sucursal' &&
      this.obtenerProfesionalId() === profesionalOrganizacionId &&
      this.especialidadSeleccionada?.id === especialidadId;

    forkJoin({
      sucursales: this.profesionalService.obtenerProfesionalSucursales(profesionalOrganizacionId),
      horarios: this.profesionalService.obtenerHorariosParaReserva(profesionalOrganizacionId),
      opciones: this.turnosService.obtenerOpcionesTurnoInterno(profesionalOrganizacionId, especialidadId)
    }).subscribe({
      next: ({ sucursales, horarios, opciones }) => {
        if (!vigente()) return;
        this.sucursales = sucursales.filter(s => s.activo);
        this.horariosProfesional = horarios.filter(h =>
          h.profesionalOrganizacionId === profesionalOrganizacionId &&
          h.profesionalEspecialidadId === especialidadId);
        this.motivosDisponibles = opciones.motivos ?? [];
        this.atencionVirtualDisponible = opciones.atencionVirtualHabilitada === true &&
          this.horariosProfesional.length > 0;
        this.cargandoSucursales = false;
        const sedesValidas = this.sucursales.filter(s => this.sedeConHorarios(s.sucursalId));
        // No saltar la elección si existe también atención virtual.
        if (sedesValidas.length === 1 && !this.atencionVirtualDisponible) {
          this.seleccionarSucursal(sedesValidas[0]);
        }
      },
      error: () => {
        if (!vigente()) return;
        this.cargandoSucursales = false;
        this.errorOpciones = true;
        this.alertaService.error('No se pudieron cargar las modalidades', 'Reintentá antes de continuar.');
      }
    });
  }

  reintentarOpciones(): void {
    const id = this.obtenerProfesionalId();
    if (id) this.cargarSucursales(id);
  }


  continuarAConfirmacion(): void {
    this.continuarDesdeFecha();
  }

  // =========================================================

  // CREAR TURNO

  // =========================================================



  confirmarTurno(): void {
    if (this.guardando) return;
    if (!this.puedeContinuarFecha) {
      this.pasoActual = 'fecha';
      this.mostrarValidacion('Seleccioná un horario disponible.');
      return;
    }
    if (this.esSobreturno && this.errorHorarioSobreturno) {
      this.mostrarValidacion(this.errorHorarioSobreturno);
      this.pasoActual = 'fecha';
      this.cargarCupoSobreturnos();
      return;
    }



    if (

      !this.pacienteSeleccionado ||
      !this.especialidadSeleccionada ||
      (this.modalidad === 0 && !this.sucursalSeleccionada) ||
      (this.modalidad === 1 && !this.atencionVirtualDisponible)

    ) {



      this.mostrarValidacion(

        'Faltan datos para crear el turno.'

      );



      return;

    }



    const profesionalId =

      this.obtenerProfesionalId();



    if (!profesionalId) {



      this.mostrarValidacion(

        'No se pudo identificar al profesional.'

      );



      return;

    }

if (
  !this.esHorarioReservable(
    this.fechaSeleccionada,
    this.horaSeleccionada
  )
) {
  this.mostrarValidacion(
    'El horario seleccionado ya pasó o faltan menos de 10 minutos. Elegí otro horario.'
  );

  this.horaSeleccionada = '';
  this.pasoActual = 'fecha';
  this.generarHorasDisponibles();

  return;
}

    this.guardando = true;





    const payload = {



      pacienteId:

        this.pacienteSeleccionado.id,



      profesionalOrganizacionId:

        profesionalId,



      profesionalEspecialidadId:

        this.especialidadSeleccionada.id,



      sucursalId: this.modalidad === 1 ? null : this.sucursalSeleccionada?.sucursalId,
      modalidad: this.modalidad,



      fecha:

        this.fechaSeleccionada,



horaInicio:

  this.normalizarHoraApi(

    this.horaSeleccionada

  ),



      profesionalMotivoConsultaId: this.prestacionSeleccionadaId,
      esSobreturno: this.esSobreturno,
      motivoSobreturno: this.esSobreturno ? this.normalizarOpcional(this.motivoSobreturno) : null,

      motivoConsulta:

        this.normalizarOpcional(

          this.motivoConsulta

        ),



      observaciones:

        this.normalizarOpcional(

          this.observaciones

        ),



      /*

       * OrigenTurno.Recepcion.

       *

       * Si en tu enum Recepcion

       * no es 0 lo ajustamos.

       */

      origen: 0

    };





    this.turnosService

      .crearTurno(payload)

      .subscribe({



        next: () => {



          this.guardando =

            false;



          this.alertaService.success(
            this.esSobreturno ? 'Sobreturno creado' : 'Turno creado',
            'El turno fue registrado correctamente.'

          );



          this.router.navigate([

            '/dashboard/turnos'

          ]);

        },



        error: (error: any) => {
          this.guardando = false;
          this.mostrarError(error);
          this.pasoActual = 'fecha';
          this.cargarCupoSobreturnos();
          this.generarHorasDisponibles();

        }

      });

  }

private normalizarHoraApi(

  hora: string

): string {



  if (!hora) {

    return '';

  }



  // input type="time" normalmente devuelve HH:mm

  if (hora.length === 5) {

    return `${hora}:00`;

  }



  return hora;

}





  // =========================================================

  // VOLVER PASO

  // =========================================================

volverPaso(): void {
  if (this.pasoActual === 'sucursal') {
    this.peticionOpciones++;
    this.cargandoSucursales = false;
  }
  if (this.pasoActual !== 'confirmacion') this.limpiarCupoSobreturnos();
  if (this.pasoActual === 'profesional' ||
      this.pasoActual === 'especialidad' ||
      this.pasoActual === 'sucursal' ||
      this.pasoActual === 'fecha') {
    this.limpiarPrestaciones();
  }



  switch (this.pasoActual) {



    case 'paciente':

      this.cancelar();

      break;





    case 'profesional':



      this.pasoActual =

        'paciente';



      this.profesionalSeleccionado =

        null;



      this.especialidadSeleccionada =

        null;



      this.sucursalSeleccionada =

        null;



      this.fechaSeleccionada =

        '';



      this.horaSeleccionada =

        '';



      break;





    case 'especialidad':



      this.pasoActual = 'profesional';



      this.especialidadSeleccionada =

        null;



      this.sucursalSeleccionada =

        null;



      this.fechaSeleccionada =

        '';



      this.horaSeleccionada =

        '';



      break;





    case 'sucursal':



      this.pasoActual =

        'especialidad';



      this.sucursalSeleccionada =

        null;



      this.fechaSeleccionada =

        '';



      this.horaSeleccionada =

        '';



      break;





    case 'fecha':



      this.modalidad = 0;
      this.sucursalSeleccionada = null;
      this.pasoActual =

        'sucursal';



      this.fechaSeleccionada =

        '';



      this.horaSeleccionada =

        '';



      this.horasDisponibles =

        [];



      break;





    case 'confirmacion':



      this.pasoActual =

        'fecha';



      break;



  }

}







  // =========================================================

  // CANCELAR

  // =========================================================



  cancelar(): void {



    this.router.navigate([

      '/dashboard/turnos'

    ]);

  }





  // =========================================================

  // HELPERS

  // =========================================================



  obtenerProfesionalId():

    string | null {
    return this

      .profesionalSeleccionado

      ?.id ??

      null;

  }





  obtenerNombreProfesional():

    string {



    if (

      this.profesionalSeleccionado

    ) {



      return this

        .profesionalSeleccionado

        .profesional;

    }



    if (

      this.esProfesionalSolo

    ) {



      return 'Mi agenda';

    }



    return '-';

  }





  obtenerNombrePaciente():

    string {



    if (

      !this.pacienteSeleccionado

    ) {



      return '-';

    }



    return `${this.pacienteSeleccionado.nombre} ${this.pacienteSeleccionado.apellido}`;

  }





  obtenerInicialesPaciente(

    paciente: PacienteReserva

  ): string {



    return (

      `${paciente.nombre

        ?.charAt(0) ?? ''}${

        paciente.apellido

          ?.charAt(0) ?? ''

      }`

    ).toUpperCase();

  }





  pasoCompletado(

    paso: PasoTurno

  ): boolean {



    switch (paso) {



      case 'paciente':

        return !!this

          .pacienteSeleccionado;



      case 'profesional':

        return (

          !!this

            .profesionalSeleccionado

        );



      case 'especialidad':

        return !!this

          .especialidadSeleccionada;



      case 'sucursal':
        return this.pasoActual !== 'sucursal' &&
          (this.modalidad === 1 ? this.atencionVirtualDisponible : !!this.sucursalSeleccionada);



      case 'fecha':

        return (

          !!this.fechaSeleccionada &&

          !!this.horaSeleccionada

        );



      default:

        return false;

    }

  }





  private obtenerFechaHoy():

    string {



    const hoy =

      new Date();



    const year =

      hoy.getFullYear();



    const month =

      String(

        hoy.getMonth() + 1

      ).padStart(

        2,

        '0'

      );



    const day =

      String(

        hoy.getDate()

      ).padStart(

        2,

        '0'

      );



    return `${year}-${month}-${day}`;

  }





  private normalizarOpcional(

    valor: string

  ): string | null {



    const texto =

      valor?.trim();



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

    error: any

  ): void {



    console.error(

      'Error creando turno:',

      error

    );



    const mensaje =

      error?.error?.message ??

      error?.error?.mensaje ??

      error?.error?.title ??

      (

        typeof error?.error === 'string'

          ? error.error

          : null

      ) ??

      'No se pudo crear el turno.';





    this.alertaService.error(

      'No se pudo crear el turno',

      mensaje

    );

  }



  cargarObrasSociales(): void {



  this.cargandoObrasSociales =

    true;



  this.configuracionOrganizacionService

    .obtenerObrasSociales()

    .subscribe({



      next: (response) => {



        this.obrasSociales =

          (response.items ?? [])

            .filter(

              obra => obra.activo

            );



        this.cargandoObrasSociales =

          false;

      },



      error: (error: any) => {



        console.error(

          'Error cargando obras sociales:',

          error

        );



        this.obrasSociales = [];



        this.cargandoObrasSociales =

          false;

      }



    });

}



seleccionarSucursal(sucursal: ProfesionalSucursal): void {
  if (this.cargandoSucursales || !this.sedeConHorarios(sucursal.sucursalId)) return;
  this.modalidad = 0;
  this.sucursalSeleccionada = sucursal;
  this.continuarDesdeModalidad();
}

seleccionarVirtual(): void {
  if (this.cargandoSucursales || !this.atencionVirtualDisponible) return;
  this.modalidad = 1;
  this.sucursalSeleccionada = null;
  this.continuarDesdeModalidad();
}

private continuarDesdeModalidad(): void {
  this.limpiarCupoSobreturnos();
  this.fechaSeleccionada = '';
  this.pasoActual = 'fecha';
  this.cargarPrestaciones();
  this.horariosFiltrados = this.horariosProfesional.filter(h =>
    h.profesionalEspecialidadId === this.especialidadSeleccionada?.id &&
    (this.modalidad === 1 || h.sucursalId === this.sucursalSeleccionada?.sucursalId));
  this.cargandoHorarios = false;
  this.mesActual = new Date();
  this.generarCalendario();
}


generarCalendario(): void {



  const year =

    this.mesActual.getFullYear();



  const month =

    this.mesActual.getMonth();





  const primerDiaMes =

    new Date(

      year,

      month,

      1

    );





  const ultimoDiaMes =

    new Date(

      year,

      month + 1,

      0

    );





  /*

   * Queremos calendario de lunes a domingo.

   *

   * JS:

   * domingo = 0

   * lunes = 1

   *

   * Convertimos para comenzar el lunes.

   */



  const diaSemanaInicio =

    primerDiaMes.getDay();



  const diasAntes =

    diaSemanaInicio === 0

      ? 6

      : diaSemanaInicio - 1;





  const inicioCalendario =

    new Date(

      year,

      month,

      1 - diasAntes

    );





  const dias: {

    fecha: string;

    numero: number;

    esMesActual: boolean;

    esHoy: boolean;

    disponible: boolean;

    pasado: boolean;

  }[] = [];





  /*

   * 42 posiciones:

   * 6 semanas x 7 días.

   */



  for (

    let i = 0;

    i < 42;

    i++

  ) {



    const fecha =

      new Date(

        inicioCalendario

      );



    fecha.setDate(

      inicioCalendario.getDate()

      + i

    );





    const fechaApi =

      this.formatearFechaApi(

        fecha

      );





    dias.push({



      fecha:

        fechaApi,



      numero:

        fecha.getDate(),



      esMesActual:

        fecha.getMonth()

        === month,



      esHoy:

        fechaApi

        === this.obtenerFechaHoy(),



      pasado:

        this.esFechaPasada(

          fecha

        ),



      disponible:

        this.esDiaDisponible(

          fecha

        )



    });

  }





  this.diasCalendario =

    dias;

}



private esDiaDisponible(

  fecha: Date

): boolean {



  if (

    this.esFechaPasada(fecha)

  ) {



    return false;

  }





  const diaSemana =

    this.convertirDiaSemana(

      fecha

    );





  return this

    .horariosFiltrados

    .some(

      horario =>

        horario.diaSemana

        === diaSemana

    );

}



private convertirDiaSemana(

  fecha: Date

): number {



  /*

   * Base de datos:

   * 1 lunes

   * 2 martes

   * 3 miércoles

   * 4 jueves

   * 5 viernes

   * 6 sábado

   * 7 domingo

   */



  const jsDay =

    fecha.getDay();



  return jsDay === 0

    ? 7

    : jsDay;

}



seleccionarFechaCalendario(

  dia: {

    fecha: string;

    disponible: boolean;

    pasado: boolean;

  }

): void {



  if (

    !dia.disponible ||

    dia.pasado

  ) {



    return;

  }



  this.limpiarCupoSobreturnos();
  this.fechaSeleccionada = dia.fecha;
  this.cargarCupoSobreturnos();
  this.generarHorasDisponibles();

}

generarHorasDisponibles(): void {
  const peticion = ++this.peticionAgenda;
  this.horasDisponibles = [];
  this.slotsPorHora = {};
  this.errorSlots = false;
  this.cargandoSlots = false;
  if (!this.fechaSeleccionada || !this.especialidadSeleccionada) return;
  const profesionalId = this.obtenerProfesionalId();
  const sucursalId = this.modalidad === 1 ? null : this.sucursalSeleccionada?.sucursalId;
  if (!profesionalId || (this.modalidad === 0 && !sucursalId)) return;
  const filtro = {
    profesionalOrganizacionId: profesionalId,
    especialidadId: this.especialidadSeleccionada.especialidadId,
    sucursalId: sucursalId ?? null,
    modalidad: this.modalidad,
    profesionalMotivoConsultaId: this.prestacionSeleccionadaId,
    fecha: this.fechaSeleccionada
  };
  const vigente = () => peticion === this.peticionAgenda && this.pasoActual === 'fecha' &&
    this.fechaSeleccionada === filtro.fecha &&
    this.obtenerProfesionalId() === filtro.profesionalOrganizacionId &&
    this.especialidadSeleccionada?.especialidadId === filtro.especialidadId &&
    this.modalidad === filtro.modalidad &&
    (this.modalidad === 1 ? null : this.sucursalSeleccionada?.sucursalId) === filtro.sucursalId &&
    this.prestacionSeleccionadaId === filtro.profesionalMotivoConsultaId;
  this.cargandoSlots = true;
  this.turnosService.obtenerDisponibilidadAgenda(filtro).subscribe({
    next: slots => {
      if (!vigente()) return;
      const porHora: Record<string, SlotAgendaInterna> = {};
      for (const slot of slots ?? []) {
        // DateTime local de Argentina, sin conversión a UTC.
        const match = typeof slot.inicio === 'string' &&
          /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(slot.inicio);
        if (!match || match[1] !== filtro.fecha || !slot.disponible ||
            !Number.isInteger(slot.capacidad) || !Number.isInteger(slot.cuposLibres) ||
            slot.cuposLibres <= 0 || slot.cuposLibres > slot.capacidad) continue;
        if (!this.esHorarioReservable(filtro.fecha, match[2])) continue;
        porHora[match[2]] = slot;
      }
      this.slotsPorHora = porHora;
      this.horasDisponibles = Object.keys(porHora).sort();
      if (!this.esSobreturno && !this.horasDisponibles.includes(this.horaSeleccionada)) this.horaSeleccionada = '';
      this.cargandoSlots = false;
    },
    error: () => {
      if (!vigente()) return;
      this.cargandoSlots = false;
      this.errorSlots = true;
      if (!this.esSobreturno) this.horaSeleccionada = '';
    }
  });
}


private normalizarHora(

  hora: string | null | undefined

): string {



  if (!hora) {

    return '';

  }





  return hora

    .toString()

    .substring(

      0,

      5

    );

}



private horaAMinutos(

  hora: string

): number {



  if (!hora) {

    return 0;

  }





  /*

   * Funciona tanto con:

   *

   * 09:00

   * 09:00:00

   */



  const partes =

    hora

      .split(':')

      .map(Number);





  const horas =

    partes[0] ?? 0;



  const minutos =

    partes[1] ?? 0;





  return (

    horas * 60 +

    minutos

  );

}



private minutosAHora(

  minutos: number

): string {



  const hora =

    Math.floor(

      minutos / 60

    );



  const minuto =

    minutos % 60;





  return (

    `${String(hora)

      .padStart(2, '0')}:${

      String(minuto)

        .padStart(2, '0')

    }`

  );

}

private formatearFechaApi(

  fecha: Date

): string {



  const year =

    fecha.getFullYear();



  const month =

    String(

      fecha.getMonth() + 1

    ).padStart(

      2,

      '0'

    );



  const day =

    String(

      fecha.getDate()

    ).padStart(

      2,

      '0'

    );



  return `${year}-${month}-${day}`;

}





private parseFechaLocal(

  fecha: string

): Date {



  const [

    year,

    month,

    day

  ] =

    fecha

      .split('-')

      .map(Number);



  return new Date(

    year,

    month - 1,

    day

  );

}





private esFechaPasada(

  fecha: Date

): boolean {



  const hoy =

    new Date();



  hoy.setHours(

    0,

    0,

    0,

    0

  );





  const comparar =

    new Date(fecha);



  comparar.setHours(

    0,

    0,

    0,

    0

  );





  return comparar < hoy;

}



mesAnterior(): void {



  this.mesActual =

    new Date(

      this.mesActual.getFullYear(),

      this.mesActual.getMonth() - 1,

      1

    );



  this.generarCalendario();

}





mesSiguiente(): void {



  this.mesActual =

    new Date(

      this.mesActual.getFullYear(),

      this.mesActual.getMonth() + 1,

      1

    );



  this.generarCalendario();

}





tituloMes(): string {



  return this.mesActual

    .toLocaleDateString(

      'es-AR',

      {

        month: 'long',

        year: 'numeric'

      }

    );

}



parseFechaLocalPublica(

  fecha: string

): Date {



  return this.parseFechaLocal(

    fecha

  );

}



continuarDesdeFecha(): void {
  if (!this.puedeContinuarFecha) {
    this.mostrarValidacion(this.errorHorarioSobreturno || 'Seleccioná una fecha y un horario disponible.');
    return;
  }
  this.pasoActual = 'confirmacion';
}

private esHorarioReservable(
  fecha: string,
  hora: string
): boolean {

  if (!fecha || !hora) {
    return false;
  }

  const fechaTurno = this.parseFechaLocal(fecha);

  const [horas, minutos] = hora
    .split(':')
    .map(Number);

  fechaTurno.setHours(
    horas,
    minutos,
    0,
    0
  );

  const ahora = new Date();

  // Margen mínimo de 10 minutos.
  const minimoPermitido = new Date(
    ahora.getTime() + 10 * 60 * 1000
  );

  return fechaTurno.getTime() >=
    minimoPermitido.getTime();
}

}