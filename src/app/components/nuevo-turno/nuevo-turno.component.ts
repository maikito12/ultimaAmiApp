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

  TurnosService, DisponibilidadSobreturnos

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
    this.cupoSobreturnos = null;
    this.cargandoSobreturnos = false;
    this.errorCupoSobreturnos = false;
    this.limpiarSeleccionSobreturno();
  }

  get puedeConsultarSobreturnos(): boolean {
    const id = this.obtenerProfesionalId();
    if (!this.contextoActual || !id) return false;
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
    return !!this.fechaSeleccionada && !!this.horaSeleccionada && !this.cargandoHorarios &&
      (this.esSobreturno ? !this.errorHorarioSobreturno : this.horasDisponibles.includes(this.horaSeleccionada));
  }

  motivoConsulta = '';
  prestaciones: { id: string; nombre: string; precio: number | null; duracionMinutos: number | null }[] = [];
  prestacionSeleccionadaId: string | null = null;
  cargandoPrestaciones = false;
  private peticionPrestaciones = 0;

  get prestacionSeleccionada() {
    return this.prestaciones.find(p => p.id === this.prestacionSeleccionadaId) ?? null;
  }

  get duracionActual(): number {
    return this.prestacionSeleccionada?.duracionMinutos || Number(this.especialidadSeleccionada?.duracionTurno) || 30;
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

  // La lista depende del profesional, de la especialidad Y de la sucursal elegida.
  // Consultamos cuando ya está definida la sucursal (no antes).
  cargarPrestaciones(): void {
    this.limpiarPrestaciones();

    const profesionalId = this.obtenerProfesionalId();
    const especialidadId = this.especialidadSeleccionada?.id;
    const sucursalId = this.sucursalSeleccionada?.sucursalId;
    if (!profesionalId || !especialidadId || !sucursalId) return;

    const peticion = ++this.peticionPrestaciones;
    this.cargandoPrestaciones = true;

    this.turnosService.obtenerMotivosInternos(profesionalId, especialidadId).subscribe({
      next: motivos => {
        if (peticion !== this.peticionPrestaciones ||
            this.obtenerProfesionalId() !== profesionalId ||
            this.especialidadSeleccionada?.id !== especialidadId ||
            this.sucursalSeleccionada?.sucursalId !== sucursalId) return;

        // El GET interno debe devolver sucursalIds desde la relación
        // profesional_motivo_sucursales. No mostramos motivos sin asignación.
        const conSucursales = (motivos ?? []) as Array<{
          id: string;
          nombre: string;
          precio: number | null;
          duracionMinutos: number | null;
          sucursalIds?: string[];
        }>;
        this.prestaciones = conSucursales.filter(m =>
          Array.isArray(m.sucursalIds) && m.sucursalIds.includes(sucursalId)
        );
        this.cargandoPrestaciones = false;
        if (this.fechaSeleccionada) this.generarHorasDisponibles();
      },
      error: () => {
        if (peticion !== this.peticionPrestaciones) return;
        this.cargandoPrestaciones = false;
        this.alertaService.warning('No se cargaron las prestaciones',
          'El turno puede continuar como consulta general.');
      }
    });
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



    this.especialidadSeleccionada =

      especialidad;

    this.limpiarPrestaciones();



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



  cargarSucursales(

    profesionalOrganizacionId:

      string

  ): void {



    this.cargandoSucursales =

      true;



    this.profesionalService

      .obtenerProfesionalSucursales(

        profesionalOrganizacionId

      )

      .subscribe({



        next: (

          sucursales:

            ProfesionalSucursal[]

        ) => {



          this.sucursales =

            sucursales.filter(

              x => x.activo

            );



          this.cargandoSucursales =

            false;





          if (

            this.sucursales.length

            === 1

          ) {



            this.seleccionarSucursal(

              this.sucursales[0]

            );

          }

        },



        error: (error: any) => {



          console.error(

            'Error cargando sucursales:',

            error

          );



          this.cargandoSucursales =

            false;



          this.alertaService.error(

            'No se pudieron cargar las sucursales',

            'Intentá nuevamente en unos segundos.'

          );

        }

      });

  }









  // =========================================================

  // FECHA / HORA

  // =========================================================



  continuarAConfirmacion(): void {
    this.continuarDesdeFecha();
  }

  // =========================================================

  // CREAR TURNO

  // =========================================================



  confirmarTurno(): void {
    if (this.guardando) return;
    if (this.esSobreturno && this.errorHorarioSobreturno) {
      this.mostrarValidacion(this.errorHorarioSobreturno);
      this.pasoActual = 'fecha';
      this.cargarCupoSobreturnos();
      return;
    }



    if (

      !this.pacienteSeleccionado ||

      !this.especialidadSeleccionada ||

      !this.sucursalSeleccionada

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



      sucursalId:

        this.sucursalSeleccionada

          .sucursalId,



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
          if (this.esSobreturno) {
            this.pasoActual = 'fecha';
            this.cargarCupoSobreturnos();
            this.generarHorasDisponibles();
          }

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

        return !!this

          .sucursalSeleccionada;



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



seleccionarSucursal(
  sucursal: ProfesionalSucursal
): void {
  this.limpiarCupoSobreturnos();



  this.sucursalSeleccionada =

    sucursal;



  this.fechaSeleccionada = '';



  this.horaSeleccionada = '';



  this.horasDisponibles = [];



  this.pasoActual =

    'fecha';



  this.cargarPrestaciones();
  this.cargarHorariosParaTurno();

}



cargarHorariosParaTurno(): void {



  const profesionalId =

    this.obtenerProfesionalId();



  if (

    !profesionalId ||

    !this.especialidadSeleccionada ||

    !this.sucursalSeleccionada

  ) {



    return;

  }



const especialidadId = this.especialidadSeleccionada.id;
const sucursalId = this.sucursalSeleccionada.sucursalId;
const vigente = () => this.obtenerProfesionalId() === profesionalId && this.especialidadSeleccionada?.id === especialidadId && this.sucursalSeleccionada?.sucursalId === sucursalId;
this.horasDisponibles = [];
this.cargandoHorarios = true;



  this.profesionalService

    .obtenerHorariosParaReserva(profesionalId)

    .subscribe({



      next: (

        horarios: HorarioProfesional[]

      ) => {
        if (!vigente()) return;



        this.horariosProfesional =

          horarios ?? [];



        /*

         * Nos quedamos solamente con los

         * horarios que corresponden al turno

         * que estamos armando.

         */

        this.horariosFiltrados =

          this.horariosProfesional.filter(

            horario =>



              horario.profesionalOrganizacionId

                === profesionalId



              &&



              horario.profesionalEspecialidadId

                === this.especialidadSeleccionada!.id



              &&



              horario.sucursalId

                === this.sucursalSeleccionada!.sucursalId

          );



        this.cargandoHorarios =

          false;



        this.mesActual =

          new Date();



        this.generarCalendario();



        if (

          this.horariosFiltrados.length === 0

        ) {



          this.alertaService.warning(

            'Sin horarios configurados',

            'El profesional no tiene horarios configurados para esta especialidad y sucursal.'

          );

        }

      },



      error: (error: any) => {



        this.cargandoHorarios =

          false;



        console.error(

          'Error cargando horarios:',

          error

        );



        this.alertaService.error(

          'No se pudieron cargar los horarios',

          'No pudimos obtener la agenda configurada del profesional.'

        );

      }

    });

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
  const profesionalId = this.obtenerProfesionalId();
  if (!this.fechaSeleccionada || !this.especialidadSeleccionada || !profesionalId) {
    this.horasDisponibles = [];
    return;
  }
  const fechaConsultada = this.fechaSeleccionada;
  const prestacionConsultada = this.prestacionSeleccionadaId;
  const duracion = this.duracionActual;
  if (!Number.isInteger(duracion) || duracion <= 0) {
    this.horasDisponibles = [];
    this.cargandoHorarios = false;
    return;
  }
  const diaSemana = this.convertirDiaSemana(this.parseFechaLocal(fechaConsultada));
  const horariosDia = this.horariosFiltrados.filter(h => h.diaSemana === diaSemana);
  this.cargandoHorarios = true;
 this.turnosService.obtenerOcupacionGlobal(
  profesionalId,
  fechaConsultada
).subscribe({
    next: (response: any) => {
      if (peticion !== this.peticionAgenda || this.fechaSeleccionada !== fechaConsultada ||
          this.prestacionSeleccionadaId !== prestacionConsultada ||
          this.obtenerProfesionalId() !== profesionalId) return;
   const turnos: {
  horaInicio: string;
  horaFin: string;
}[] = response;

const ocupados = turnos
  .map(t => ({
    inicio: this.horaAMinutos(this.normalizarHora(t.horaInicio)),
    fin: this.horaAMinutos(this.normalizarHora(t.horaFin))
  }))
  .filter(x => x.fin > x.inicio)
  .sort((a, b) => a.inicio - b.inicio);
      const slots = new Set<string>();
      for (const horario of horariosDia) {
        const desde = this.horaAMinutos(horario.horaInicio);
        const hasta = this.horaAMinutos(horario.horaFin);
        let cursor = desde;
        const bloques: Array<{ inicio: number; fin: number }> = [];
        for (const turno of ocupados) {
          if (turno.fin <= desde || turno.inicio >= hasta) continue;
          const ocupadoDesde = Math.max(turno.inicio, desde);
          const ocupadoHasta = Math.min(turno.fin, hasta);
          if (ocupadoDesde > cursor) bloques.push({ inicio: cursor, fin: ocupadoDesde });
          cursor = Math.max(cursor, ocupadoHasta);
          if (cursor >= hasta) break;
        }
        if (cursor < hasta) bloques.push({ inicio: cursor, fin: hasta });
        for (const bloque of bloques) {
          for (let minuto = bloque.inicio; minuto + duracion <= bloque.fin; minuto += duracion) {
            const hora = this.minutosAHora(minuto);
            if (this.esHorarioReservable(fechaConsultada, hora)) slots.add(hora);
          }
        }
      }
      this.horasDisponibles = [...slots].sort();
      if (!this.esSobreturno && !this.horasDisponibles.includes(this.horaSeleccionada)) this.horaSeleccionada = '';
      this.cargandoHorarios = false;
    },
    error: (error: any) => {
      if (peticion !== this.peticionAgenda) return;
      console.error('Error calculando agenda interna:', error);
      this.horasDisponibles = [];
      this.cargandoHorarios = false;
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