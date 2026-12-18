import { Observable, shareReplay, firstValueFrom } from 'rxjs';
import { Component, OnInit } from '@angular/core';
import { ProfesionalMotivosComponent } from '../profesional-motivos/profesional-motivos.component';



import { CommonModule } from '@angular/common';



import { FormsModule } from '@angular/forms';



import {



  ProfesionalService,



  MiPerfilProfesional,



  EstadoConfiguracionProfesional,



  ProfesionalEspecialidad,



  ProfesionalSucursal,



  HorarioProfesional,



  ProfesionalObraSocial,



  MiReservaOnline,
  MiConfiguracionSobreturnos



} from '../../services/profesional.service';



import {



  ConfiguracionOrganizacionService,



  Especialidad,



  HorarioSucursal,



  ObraSocial,



  Sucursal



} from '../../services/configuracion-organizacion.service';



import {

  ContextoService,

  OrganizacionContexto

} from '../../services/contexto.service';



import { AuthService } from '../../services/auth-service.service';



import { DialogoService } from '../../services/dialogo.service';



import { AlertaService } from '../../services/alerta.service';



@Component({



  selector: 'app-mi-perfil',



  standalone: true,



  imports: [



    CommonModule,



    FormsModule,
    ProfesionalMotivosComponent



  ],



  templateUrl: './perfil-profesional.component.html',



  styleUrl: './perfil-profesional.component.css'



})



export class MiPerfilComponent implements OnInit {
  resumenAbierto: Record<string, boolean> = {
    especialidades: false, sucursales: false, horarios: false,
    sobreturnos: false, reserva: false, obras: false, motivos: false
  };

  alternarResumen(seccion: string): void {
    this.resumenAbierto[seccion] = !this.resumenAbierto[seccion];
  }




  // =====================================================



  // WIZARD



  // =====================================================



  pasoActual = 1;



  totalPasos = 5;



  progreso = 0;



  // =====================================================



  // ESTADOS GENERALES



  // =====================================================



  cargando = true;



  guardando = false;



  convirtiendo = false;



  uniendoseOrganizacion = false;



  esProfesional = false;

esAdmin = false;



esSecretaria = false;



usuarioActual: any = null;



organizacionActual:

  OrganizacionContexto | null =

    null;

guardandoHorario = false;



// =====================================================



// OBRAS SOCIALES



// =====================================================



listaObrasSociales: ObraSocial[] = [];



obrasSocialesSeleccionadas =



  new Set<string>();



cargandoObrasSociales = false;



guardandoObrasSociales = false;



// =====================================================



// RESERVA ONLINE DEL PROFESIONAL



// =====================================================



reservaOnline: MiReservaOnline = {

  aceptaTurnosOnline: false,

  mostrarEnReservaOnline: false,

  anticipacionMinimaReservaMinutos: null

};



cargandoReservaOnline = false;



guardandoReservaOnline = false;

// =====================================================
// CONFIGURACIÓN DE SOBRETURNOS
// =====================================================

sobreturnos: MiConfiguracionSobreturnos | null = null;
cargandoSobreturnos = false;
guardandoSobreturnos = false;
errorSobreturnos = '';
editandoSobreturnos = false;
private configuracionSobreturnosGuardada: MiConfiguracionSobreturnos | null = null;
limiteSobreturnos: '5' | '10' | 'personalizado' | 'sin-limite' = '5';
limiteSobreturnosPersonalizado: number | null = 5;
private sobreturnosProfesionalId: string | null = null;
private limiteSobreturnosGuardado: number | null = 5;




// =====================================================



// MODO DE VISUALIZACIÓN



// =====================================================



// false = muestra el resumen del perfil completo



// true  = muestra nuevamente el wizard para editar



modoEdicion = false;



seccionEditando:



  | 'perfil'



  | 'especialidades'



  | 'sucursales'



  | 'horarios'



  | 'obras-sociales'



  | null = null;



get configuracionCompleta(): boolean {

  return !!(

    this.estado?.perfilCompleto &&

    this.estado?.tieneEspecialidades &&

    this.estado?.tieneSucursales &&

    this.estado?.tieneAnticipacionReserva &&

    this.estado?.tieneHorarios

  );

}
get puedeConfigurarMotivos(): boolean {
  return !!(
    this.estado?.tieneEspecialidades &&
    this.estado?.tieneSucursales
  );
}


  estado: EstadoConfiguracionProfesional | null = null;



  // =====================================================



  // RELACIÓN PROFESIONAL - ORGANIZACIÓN



  // =====================================================



  profesionalOrganizacionId: string | null = null;



  // =====================================================



  // PASO 1 - PERFIL



  // =====================================================



  perfil: MiPerfilProfesional = {



    id: '',



    nombrePublico: '',



    matricula: '',



    fotoUrl: '',



    descripcion: '',



    duracionTurnoDefault: 30,



    perfilCompleto: false



  };



  // =====================================================



  // PASO 2 - ESPECIALIDADES



  // =====================================================



  listaEspecialidades: Especialidad[] = [];



  especialidadesSeleccionadas =



    new Set<string>();



  duracionPorEspecialidad:



    Record<string, number> = {};



  cargandoEspecialidades = false;



// =====================================================



// PASO 3 - SUCURSALES



// =====================================================



listaSucursales: Sucursal[] = [];



sucursalesSeleccionadas =



  new Set<string>();



cargandoSucursales = false;



// =====================================================



// PASO 4 - HORARIOS



// =====================================================



listaHorariosProfesional: HorarioProfesional[] = [];



listaHorariosSucursal: HorarioSucursal[] = [];



especialidadesProfesional: ProfesionalEspecialidad[] = [];



cargandoHorarios = false;



diasSemana = [



  { id: 1, nombre: 'Lunes', corto: 'L', seleccionado: false },



  { id: 2, nombre: 'Martes', corto: 'M', seleccionado: false },



  { id: 3, nombre: 'Miércoles', corto: 'X', seleccionado: false },



  { id: 4, nombre: 'Jueves', corto: 'J', seleccionado: false },



  { id: 5, nombre: 'Viernes', corto: 'V', seleccionado: false },



  { id: 6, nombre: 'Sábado', corto: 'S', seleccionado: false },



  { id: 7, nombre: 'Domingo', corto: 'D', seleccionado: false }



];



nuevoHorarioProfesional = {
  profesionalEspecialidadIds: [] as string[],
  sucursalId: '',
  horaInicio: '',
  horaFin: ''
};

toggleEspecialidadHorario(id: string): void {
  if (this.guardandoHorario) return;
  const actuales = this.nuevoHorarioProfesional.profesionalEspecialidadIds;
  this.nuevoHorarioProfesional.profesionalEspecialidadIds = actuales.includes(id)
    ? actuales.filter(x => x !== id) : [...actuales, id];
}

get todasEspecialidadesHorarioSeleccionadas(): boolean {
  const ids = this.nuevoHorarioProfesional.profesionalEspecialidadIds;
  return this.especialidadesProfesional.length > 0 &&
    this.especialidadesProfesional.every(e => ids.includes(e.id));
}

toggleTodasEspecialidadesHorario(): void {
  if (this.guardandoHorario) return;
  this.nuevoHorarioProfesional.profesionalEspecialidadIds =
    this.todasEspecialidadesHorarioSeleccionadas
      ? [] : this.especialidadesProfesional.map(e => e.id);
}




subiendoFotoProfesional = false;



previewFotoProfesional: string | null = null;



  // =====================================================



  // CONSTRUCTOR



  // =====================================================



constructor(



  private profesionalService: ProfesionalService,



  private configuracionService: ConfiguracionOrganizacionService,



  private contextoService: ContextoService,



  private authService: AuthService,



  private alertaService: AlertaService,



  private dialogoService: DialogoService



) {}



  // =====================================================



  // UNIRME A OTRA ORGANIZACIÓN



  // =====================================================



  async ingresarCodigoInvitacion(): Promise<void> {



    if (this.uniendoseOrganizacion) {



      return;



    }



    const codigo =



      await this.dialogoService



        .entrada({



          titulo:



            'Unirme a una organización',



          mensaje:



            'Ingresá el código que te compartieron desde la clínica, consultorio u organización.',



          label:



            'Código de invitación',



          placeholder:



            'ABCD1234',



          textoConfirmar:



            'Unirme',



          textoCancelar:



            'Cancelar',



          requerido:



            true,



          minLength:



            8,



          inputMode:



            'text'



        });



    if (!codigo) {



      return;



    }



    const codigoNormalizado =



      codigo



        .trim()



        .toUpperCase();



    this.uniendoseOrganizacion =



      true;



    this.authService



      .unirseConInvitacion(



        codigoNormalizado



      )



      .subscribe({



        next: () => {



          this.uniendoseOrganizacion =



            false;



          this.alertaService.success(



            'Te uniste a la organización',



            'La invitación se aplicó correctamente. Estamos actualizando tu contexto.'



          );



          setTimeout(



            () => {



              window.location.reload();



            },



            900



          );



        },



        error: (error: any) => {



          this.uniendoseOrganizacion =



            false;



          console.error(



            'Error al usar código de invitación:',



            error



          );



          this.alertaService.error(



            'No pudimos usar el código',



            error?.error?.message



            ??



            error?.error?.Message



            ??



            'Revisá que el código sea correcto, esté activo y no haya vencido.'



          );



        }



      });



  }



  // =====================================================



  // INIT



  // =====================================================



ngOnInit(): void {

  this.usuarioActual =
    this.authService
      .getUsuario();

  this.cargarContextoPerfil();

}


// =====================================================
// CARGAR CONTEXTO REAL DEL PERFIL
// =====================================================

private cargarContextoPerfil(): void {

  this.cargando = true;

  this.contextoService
    .obtenerOrganizaciones()
    .subscribe({

      next: (
        organizaciones:
          OrganizacionContexto[]
      ) => {

        const organizacionActual =
          organizaciones.find(
            x => x.esActual
          )
          ??
          organizaciones[0]
          ??
          null;

        this.organizacionActual =
          organizacionActual;

        if (!organizacionActual) {

          this.esAdmin = false;
          this.esSecretaria = false;
          this.esProfesional = false;
          this.profesionalOrganizacionId = null;
          this.cargando = false;

          return;
        }

        const rol =
          Number(
            organizacionActual.rol
          );

        this.esAdmin =
          rol === 1;

        this.esSecretaria =
          rol === 3;

        this.esProfesional =
          !!(
            organizacionActual.esProfesional
            &&
            organizacionActual.profesionalOrganizacionId
          );

        this.profesionalOrganizacionId =
          organizacionActual.profesionalOrganizacionId
          ??
          null;

        // Secretaría: muestra solamente su cuenta.
        if (this.esSecretaria) {

          this.cargando = false;
          return;
        }

        // Admin sin perfil profesional.
        if (!this.esProfesional) {

          this.cargando = false;
          return;
        }

        // Profesional o Admin + Profesional.
        this.inicializarPerfil(!!organizacionActual.esActual);

      },

      error: (error: any) => {

        console.error(
          'Error cargando contexto de Mi Perfil:',
          error
        );

        this.organizacionActual = null;
        this.esAdmin = false;
        this.esSecretaria = false;
        this.esProfesional = false;
        this.profesionalOrganizacionId = null;
        this.cargando = false;

      }

    });

}


// =====================================================
// CARGAR RELACIÓN PROFESIONAL - ORGANIZACIÓN ACTIVA
// =====================================================

private cargarProfesionalOrganizacion(): void {



  this.contextoService



    .obtenerOrganizaciones()



    .subscribe({



      next: (

        organizaciones: OrganizacionContexto[]

      ) => {



        // ==========================================



        // BUSCAR ORGANIZACIÓN ACTUAL DEL JWT



        // ==========================================



        const organizacionActual =



          organizaciones.find(



            x => x.esActual



          );



        if (!organizacionActual) {



          console.warn(



            'No se encontró la organización activa.'



          );



          this.profesionalOrganizacionId =



            null;



          return;



        }



        console.log(



          'Organización activa en Mi Perfil:',



          organizacionActual



        );



        // ==========================================



        // VER SI ES PROFESIONAL EN ESTA ORGANIZACIÓN



        // ==========================================



        if (



          !organizacionActual.esProfesional ||



          !organizacionActual.profesionalOrganizacionId



        ) {



          console.warn(



            'El usuario no tiene perfil profesional en esta organización.'



          );



          this.profesionalOrganizacionId =



            null;



          return;



        }



        // ==========================================



        // USAR LA RELACIÓN CORRECTA



        // ==========================================



        this.profesionalOrganizacionId =



          organizacionActual.profesionalOrganizacionId;



        console.log(



          'ProfesionalOrganizacionId ACTIVO:',



          this.profesionalOrganizacionId



        );



        // ==========================================



        // CARGAR DATOS NECESARIOS



        // ==========================================



        if (



          this.configuracionCompleta &&



          !this.modoEdicion



        ) {



          this.cargarDatosResumen();



          return;



        }



        if (this.pasoActual === 2) {



          this.cargarEspecialidades();



        }



        if (this.pasoActual === 3) {



          this.cargarSucursales();



        }



        if (this.pasoActual === 4) {



          this.cargarReservaOnline();



        }



        if (this.pasoActual === 5) {



          this.cargarHorarios();



        }



      },



      error: (error: any) => {



        console.error(



          'Error obteniendo el contexto de organización:',



          error



        );



        this.profesionalOrganizacionId =



          null;



      }



    });



}



  // =====================================================



  // INICIALIZAR PERFIL



  // =====================================================



  private inicializarPerfil(contextoConfirmado = false): void {



    this.cargando = true;



    this.profesionalService



      .obtenerMiPerfil()



      .subscribe({



      next: (perfil: any) => {



  this.esProfesional = true;



  this.perfil = perfil;



  // En la entrada normal ya tenemos la relación activa. Tras una
  // conversión o si falta la marca de organización actual, volver a leerla.
  if (!contextoConfirmado) this.cargarProfesionalOrganizacion();

  this.cargarEstadoConfiguracion();



},



        error: (error: any) => {



          console.log(



            'El usuario todavía no tiene perfil profesional.',



            error



          );



          this.esProfesional = false;



          this.cargando = false;



        }



      });



  }



  // =====================================================



  // CONVERTIRME EN PROFESIONAL



  // =====================================================



  convertirmeEnProfesional(): void {



    if (this.convirtiendo) {



      return;



    }



    this.convirtiendo = true;



    this.profesionalService



      .convertirme()



      .subscribe({



        next: () => {



          this.convirtiendo = false;



          this.esProfesional = true;



          this.pasoActual = 1;



          this.progreso = 0;



          this.alertaService.success(



            'Perfil profesional creado',



            'Ahora completá tus datos profesionales para continuar.'



          );



          this.inicializarPerfil();



        },



        error: (error: any) => {



          this.convirtiendo = false;



          console.error(



            'Error al convertir usuario en profesional:',



            error



          );



          this.alertaService.error(



            'No pudimos crear el perfil',



            error?.error?.message



            ??



            'Ocurrió un error al crear tu perfil profesional.'



          );



        }



      });



  }



  // =====================================================



  // CARGAR ESTADO CONFIGURACIÓN



  // =====================================================



cargarEstadoConfiguracion(): void {



  this.profesionalService



    .obtenerEstadoConfiguracion()



    .subscribe({



      next: (estado: any) => {



        this.estado = estado;



        this.progreso =



          estado.porcentaje;



        // ==========================================



        // CONFIGURACIÓN COMPLETA



        // ==========================================



        if (this.configuracionCompleta) {



          // Al entrar normalmente mostramos resumen.



          this.modoEdicion = false;



          // Cargamos toda la información que necesita



          // la ficha/resumen.



          this.cargarDatosResumen();



          this.cargando = false;



          return;



        }



        // ==========================================



        // CONFIGURACIÓN INCOMPLETA



        // ==========================================



        this.modoEdicion = true;



        this.pasoActual =



          this.obtenerPasoActual(estado);



        this.cargando = false;



        // ==========================================



        // CARGAR INFORMACIÓN DEL PASO



        // ==========================================



        if (this.pasoActual === 2) {



          this.cargarEspecialidades();



        }



        if (this.pasoActual === 3) {



          this.cargarSucursales();



        }



        if (this.pasoActual === 4) {



          this.cargarReservaOnline();



        }



        if (this.pasoActual === 5) {



          this.cargarHorarios();



        }



      },



      error: (error: any) => {



        console.error(



          'Error al obtener estado de configuración:',



          error



        );



        this.cargando = false;



      }



    });



}



// =====================================================



// CARGAR DATOS PARA EL RESUMEN



// =====================================================



cargarDatosResumen(): void {



  if (!this.profesionalOrganizacionId) {



    console.warn(



      'Todavía no tenemos profesionalOrganizacionId para cargar el resumen.'



    );



    return;



  }



  // Compartir solo dentro de esta carga. Una edición posterior vuelve
  // a consultar los datos, sin conservar información entre organizaciones.
  const id = this.profesionalOrganizacionId;
  const sedes = this.configuracionService.obtenerSucursales()
    .pipe(shareReplay({ bufferSize: 1, refCount: true }));
  const seleccion = this.profesionalService.obtenerProfesionalEspecialidades(id)
    .pipe(shareReplay({ bufferSize: 1, refCount: true }));

  this.cargarEspecialidades(seleccion);
  this.cargarSucursales(sedes);
  this.cargarHorarios(sedes, seleccion);

 // Obras sociales



  this.cargarObrasSociales();



  // Reserva online del profesional



  this.cargarReservaOnline();
  this.cargarConfiguracionSobreturnos();



}



// =====================================================



// RESERVA ONLINE DEL PROFESIONAL



// =====================================================



// =====================================================
// CARGAR Y GUARDAR CONFIGURACIÓN DE SOBRETURNOS
// =====================================================

cargarConfiguracionSobreturnos(): void {
  const id = this.profesionalOrganizacionId;
  if (!id || this.esSecretaria) return;
  if (this.sobreturnosProfesionalId === id &&
      (this.cargandoSobreturnos || this.guardandoSobreturnos)) return;

  this.sobreturnosProfesionalId = id;
  this.editandoSobreturnos = false;
  this.configuracionSobreturnosGuardada = null;
  this.sobreturnos = null;
  this.cargandoSobreturnos = true;
  this.guardandoSobreturnos = false;
  this.errorSobreturnos = '';

  this.profesionalService.obtenerMiConfiguracionSobreturnos(id).subscribe({
    next: configuracion => {
      if (!this.esConfiguracionSobreturnosActual(id)) return;
      this.aplicarConfiguracionSobreturnos(configuracion);
      this.cargandoSobreturnos = false;
    },
    error: error => {
      if (!this.esConfiguracionSobreturnosActual(id)) return;
      this.cargandoSobreturnos = false;
      this.errorSobreturnos = 'No pudimos cargar la configuración de sobreturnos.';
      console.error('Error cargando sobreturnos:', error);
    }
  });
}

private esConfiguracionSobreturnosActual(id: string): boolean {
  return this.profesionalOrganizacionId === id &&
    this.sobreturnosProfesionalId === id && !this.esSecretaria;
}

private aplicarConfiguracionSobreturnos(configuracion: MiConfiguracionSobreturnos): void {
  this.configuracionSobreturnosGuardada = { ...configuracion };
  this.sobreturnos = { ...configuracion };
  const limite = configuracion.maxSobreturnosPorDia;
  this.limiteSobreturnosGuardado = limite;
  this.limiteSobreturnos = limite === null ? 'sin-limite' :
    limite === 5 ? '5' : limite === 10 ? '10' : 'personalizado';
  this.limiteSobreturnosPersonalizado = limite ?? 5;
}

alternarEdicionSobreturnos(): void {
  if (!this.sobreturnos || this.cargandoSobreturnos || this.guardandoSobreturnos) return;
  if (this.editandoSobreturnos && this.configuracionSobreturnosGuardada) {
    // Cancelar descarta los cambios locales, sin llamar a la API.
    this.aplicarConfiguracionSobreturnos(this.configuracionSobreturnosGuardada);
    this.errorSobreturnos = '';
  }
  this.editandoSobreturnos = !this.editandoSobreturnos;
}

get limiteSobreturnosValido(): boolean {
  if (this.limiteSobreturnos !== 'personalizado') return true;
  const limite = this.limiteSobreturnosPersonalizado;
  return typeof limite === 'number' && Number.isInteger(limite) &&
    limite >= 1 && limite <= 2147483647;
}

private obtenerLimiteSobreturnos(): number | null {
  if (this.limiteSobreturnos === 'sin-limite') return null;
  if (this.limiteSobreturnos === '5') return 5;
  if (this.limiteSobreturnos === '10') return 10;
  return this.limiteSobreturnosPersonalizado;
}

guardarConfiguracionSobreturnos(): void {
  const id = this.profesionalOrganizacionId;
  const config = this.sobreturnos;
  if (!id || !config || !this.esConfiguracionSobreturnosActual(id) ||
      this.cargandoSobreturnos || this.guardandoSobreturnos) return;
  if (config.permitirSobreturnos && !this.limiteSobreturnosValido) return;

  const data: MiConfiguracionSobreturnos = {
    ...config,
    // Si se deshabilita con un valor personalizado incompleto, conservar el
    // último límite válido. Nunca convertir un campo vacío en "sin límite".
    maxSobreturnosPorDia: this.limiteSobreturnosValido
      ? this.obtenerLimiteSobreturnos() : this.limiteSobreturnosGuardado
  };
  this.guardandoSobreturnos = true;
  this.errorSobreturnos = '';
  this.profesionalService.actualizarMiConfiguracionSobreturnos(id, data).subscribe({
    next: configuracion => {
      if (!this.esConfiguracionSobreturnosActual(id)) return;
      this.aplicarConfiguracionSobreturnos(configuracion);
      this.guardandoSobreturnos = false;
      this.editandoSobreturnos = false;
      this.alertaService.success('Configuración de sobreturnos guardada');
    },
    error: error => {
      if (!this.esConfiguracionSobreturnosActual(id)) return;
      this.guardandoSobreturnos = false;
      this.errorSobreturnos = error?.error?.message ??
        'No pudimos guardar la configuración. Intentá nuevamente.';
      this.alertaService.error('No pudimos guardar el cambio', this.errorSobreturnos);
    }
  });
}

cargarReservaOnline(): void {



  if (this.cargandoReservaOnline) {



    return;



  }



  this.cargandoReservaOnline = true;



  this.profesionalService



    .obtenerMiReservaOnline()



    .subscribe({



      next: (configuracion: any) => {



        this.reservaOnline =



          configuracion;



        this.cargandoReservaOnline =



          false;



      },



      error: (error: any) => {



        this.cargandoReservaOnline =



          false;



        console.error(



          'Error cargando configuración de reserva online:',



          error



        );



      }



    });



}



actualizarReservaOnline(): void {



  if (



    this.guardandoReservaOnline ||



    this.cargandoReservaOnline



  ) {



    return;



  }



  this.guardandoReservaOnline = true;



  const configuracionAnterior = {



    ...this.reservaOnline



  };



  this.profesionalService



    .actualizarMiReservaOnline({

      aceptaTurnosOnline:

        this.reservaOnline.aceptaTurnosOnline,

      mostrarEnReservaOnline:

        this.reservaOnline.mostrarEnReservaOnline,

      anticipacionMinimaReservaMinutos:

        this.reservaOnline.anticipacionMinimaReservaMinutos

    })



    .subscribe({



      next: (configuracion: any) => {



        this.reservaOnline =



          configuracion;



        this.guardandoReservaOnline =



          false;



        this.alertaService.success(



          'Reserva online actualizada'



        );



      },



      error: (error: any) => {



        this.guardandoReservaOnline =



          false;



        this.reservaOnline =



          configuracionAnterior;



        console.error(



          'Error actualizando reserva online:',



          error



        );



        this.alertaService.error(



          'No pudimos guardar el cambio',



          error?.error?.message



          ??



          'Intentá nuevamente.'



        );



        // Volvemos a consultar el backend para dejar



        // la pantalla sincronizada con el valor real.



        this.cargarReservaOnline();



      }



    });



}



  // =====================================================



  // DETERMINAR PASO ACTUAL



  // =====================================================



  private obtenerPasoActual(

    estado: EstadoConfiguracionProfesional

  ): number {

    if (!estado.perfilCompleto) {

      return 1;

    }

    if (!estado.tieneEspecialidades) {

      return 2;

    }

    if (!estado.tieneSucursales) {

      return 3;

    }

    if (!estado.tieneAnticipacionReserva) {

      return 4;

    }

    if (!estado.tieneHorarios) {

      return 5;

    }

    return 5;

  }



  // =====================================================

  // PASO MÁXIMO DESBLOQUEADO

  // =====================================================

  get pasoMaximoDesbloqueado(): number {

    if (!this.estado) {

      return 1;

    }

    if (!this.estado.perfilCompleto) {

      return 1;

    }

    if (!this.estado.tieneEspecialidades) {

      return 2;

    }

    if (!this.estado.tieneSucursales) {

      return 3;

    }

    if (!this.estado.tieneAnticipacionReserva) {

      return 4;

    }

    return 5;

  }



  // =====================================================

  // SABER SI PASO ESTÁ BLOQUEADO

  // =====================================================

  pasoBloqueado(

    paso: number

  ): boolean {

    return paso >

      this.pasoMaximoDesbloqueado;

  }



  // =====================================================

  // SABER SI PASO ESTÁ COMPLETADO

  // =====================================================

  pasoCompletado(

    paso: number

  ): boolean {

    if (!this.estado) {

      return false;

    }

    switch (paso) {

      case 1:

        return this.estado.perfilCompleto;

      case 2:

        return this.estado.tieneEspecialidades;

      case 3:

        return this.estado.tieneSucursales;

      case 4:

        return this.estado.tieneAnticipacionReserva;

      case 5:

        return this.estado.tieneHorarios;

      default:

        return false;

    }

  }



  // =====================================================

  // IR A PASO

  // =====================================================

  irAPaso(

    paso: number

  ): void {

    if (this.pasoBloqueado(paso)) {

      return;

    }

    this.pasoActual = paso;

    if (paso === 2) {

      this.cargarEspecialidades();

    }

    if (paso === 3) {

      this.cargarSucursales();

    }

    if (paso === 4) {

      this.cargarReservaOnline();

    }

    if (paso === 5) {

      this.cargarHorarios();

    }

  }



  // =====================================================

  // PASO ANTERIOR

  // =====================================================

  pasoAnterior(): void {

    if (this.pasoActual <= 1) {

      return;

    }

    this.pasoActual--;

    if (this.pasoActual === 4) {

      this.cargarReservaOnline();

    }

    if (this.pasoActual === 5) {

      this.cargarHorarios();

    }

  }



  // =====================================================

  // SIGUIENTE PASO

  // =====================================================

  siguientePaso(): void {

    switch (this.pasoActual) {

      case 1:

        this.guardarPasoPerfil();

        break;

      case 2:

        this.guardarPasoEspecialidades();

        break;

      case 3:

        this.guardarPasoSucursales();

        break;

      case 4:

        this.guardarPasoAnticipacion();

        break;

      case 5:

        this.guardarHorarioProfesional();

        break;

    }

  }



  // =====================================================



  // PASO 1



  // GUARDAR PERFIL



  // =====================================================



  readonly opcionesDescanso = [0, 5, 10, 15];
  editandoDescanso = false;
  guardandoDescanso = false;
  descansoEdicion = 0;

  abrirDescanso(): void {
    if (this.guardandoDescanso) return;
    this.descansoEdicion = this.perfil.descansoEntreTurnosMinutos ?? 0;
    this.editandoDescanso = true;
  }

  cancelarDescanso(): void {
    if (!this.guardandoDescanso) this.editandoDescanso = false;
  }

  guardarDescanso(): void {
    if (this.guardandoDescanso || this.guardandoAtencionVirtual || !this.editandoDescanso ||
        !this.opcionesDescanso.includes(this.descansoEdicion)) return;
    this.guardandoDescanso = true;
    this.profesionalService.actualizarMiPerfil({
      nombrePublico: this.perfil.nombrePublico,
      matricula: this.perfil.matricula,
      fotoUrl: this.perfil.fotoUrl,
      descripcion: this.perfil.descripcion,
      duracionTurnoDefault: this.perfil.duracionTurnoDefault,
      descansoEntreTurnosMinutos: this.descansoEdicion
    }).subscribe({
      next: perfil => {
        this.perfil = perfil;
        this.guardandoDescanso = false;
        this.editandoDescanso = false;
        this.alertaService.success('Descanso entre turnos', 'Configuración guardada correctamente.');
      },
      error: error => {
        this.guardandoDescanso = false;
        this.alertaService.error('No pudimos guardar', error?.error?.message ?? 'Intentá nuevamente.');
      }
    });
  }

  editandoAtencionVirtual = false;
  guardandoAtencionVirtual = false;
  atencionVirtualEdicion = { habilitada: false, enlace: '' };

  abrirAtencionVirtual(): void {
    if (this.guardandoAtencionVirtual) return;
    this.atencionVirtualEdicion = {
      habilitada: this.perfil.atencionVirtualHabilitada ?? false,
      enlace: this.perfil.enlaceVideollamada ?? ''
    };
    this.editandoAtencionVirtual = true;
  }

  cancelarAtencionVirtual(): void {
    if (!this.guardandoAtencionVirtual) this.editandoAtencionVirtual = false;
  }

  guardarAtencionVirtual(): void {
    if (this.guardandoAtencionVirtual || this.guardandoDescanso || !this.editandoAtencionVirtual) return;
    const enlace = this.atencionVirtualEdicion.enlace.trim();
    if (this.atencionVirtualEdicion.habilitada && !enlace) {
      this.alertaService.warning('Falta el enlace', 'Configurá un enlace de videollamada HTTPS.');
      return;
    }
    if (enlace) {
      try {
        const url = new URL(enlace);
        if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || enlace.length > 2000) throw new Error();
      } catch {
        this.alertaService.warning('Enlace inválido', 'Ingresá una URL HTTPS válida de hasta 2000 caracteres.');
        return;
      }
    }
    this.guardandoAtencionVirtual = true;
    this.profesionalService.actualizarMiPerfil({
      nombrePublico: this.perfil.nombrePublico,
      matricula: this.perfil.matricula,
      fotoUrl: this.perfil.fotoUrl,
      descripcion: this.perfil.descripcion,
      duracionTurnoDefault: this.perfil.duracionTurnoDefault,
      atencionVirtualHabilitada: this.atencionVirtualEdicion.habilitada,
      enlaceVideollamada: enlace
    }).subscribe({
      next: perfil => {
        this.perfil = perfil;
        this.guardandoAtencionVirtual = false;
        this.editandoAtencionVirtual = false;
        this.alertaService.success('Atención virtual', 'Configuración guardada correctamente.');
      },
      error: error => {
        this.guardandoAtencionVirtual = false;
        this.alertaService.error('No pudimos guardar', error?.error?.message ?? 'Intentá nuevamente.');
      }
    });
  }

  guardarPasoPerfil(): void {



    if (this.guardando) {



      return;



    }



    // ==========================================



    // NOMBRE



    // ==========================================



    if (



      !this.perfil.nombrePublico ||



      !this.perfil.nombrePublico.trim()



    ) {



      this.alertaService.warning(



        'Falta el nombre profesional',



        'Ingresá el nombre que querés mostrar a tus pacientes.'



      );



      return;



    }



    // ==========================================



    // MATRÍCULA



    // ==========================================



    if (



      !this.perfil.matricula ||



      !this.perfil.matricula.trim()



    ) {



      this.alertaService.warning(



        'Falta la matrícula',



        'Ingresá tu matrícula profesional para continuar.'



      );



      return;



    }



    // ==========================================



    // DESCRIPCIÓN



    // ==========================================



    if (



      !this.perfil.descripcion ||



      !this.perfil.descripcion.trim()



    ) {



      this.alertaService.warning(



        'Falta la descripción',



        'Escribí una breve descripción de tu perfil profesional.'



      );



      return;



    }



    // ==========================================



    // DURACIÓN



    // ==========================================



    if (



      this.perfil.duracionTurnoDefault < 5 ||



      this.perfil.duracionTurnoDefault > 120



    ) {



      this.alertaService.warning(



        'Duración inválida',



        'La duración del turno debe estar entre 5 y 120 minutos.'



      );



      return;



    }



    const enlaceVirtual = (this.perfil.enlaceVideollamada ?? '').trim();
    if (this.perfil.atencionVirtualHabilitada && !enlaceVirtual) {
      this.alertaService.warning('Falta el enlace', 'Configurá un enlace de videollamada HTTPS.');
      return;
    }
    if (enlaceVirtual) {
      try {
        const url = new URL(enlaceVirtual);
        if (url.protocol !== 'https:' || !url.hostname || url.username || url.password || enlaceVirtual.length > 2000) {
          throw new Error('URL inválida');
        }
      } catch {
        this.alertaService.warning('Enlace inválido', 'Ingresá una URL HTTPS válida de hasta 2000 caracteres.');
        return;
      }
    }

    this.guardando = true;



    // ==========================================



    // ACTUALIZAR



    // ==========================================



    this.profesionalService



      .actualizarMiPerfil({
        atencionVirtualHabilitada: this.perfil.atencionVirtualHabilitada ?? false,
        enlaceVideollamada: enlaceVirtual,




        nombrePublico:



          this.perfil.nombrePublico.trim(),



        matricula:



          this.perfil.matricula.trim(),



        fotoUrl:



          this.perfil.fotoUrl || null,



        descripcion:



          this.perfil.descripcion.trim(),



        duracionTurnoDefault:



          this.perfil.duracionTurnoDefault



      })



      .subscribe({



        next: (perfilActualizado: any) => {



          this.perfil =



            perfilActualizado;



          // ======================================



          // REFRESCAR ESTADO



          // ======================================



          this.profesionalService



            .obtenerEstadoConfiguracion()



            .subscribe({



              next: (estado: any) => {



                this.estado = estado;



                this.progreso =



                  estado.porcentaje;



                this.guardando = false;



             if (estado.perfilCompleto) {



  // ==========================================



  // EDICIÓN DE PERFIL YA CONFIGURADO



  // ==========================================



  if (this.seccionEditando === 'perfil') {



    this.finalizarEdicionSeccion(



      'Perfil actualizado'



    );



    return;



  }



  // ==========================================



  // ONBOARDING INICIAL



  // ==========================================



  this.pasoActual = 2;



  this.cargarEspecialidades();



  this.alertaService.success(



    'Datos guardados',



    'Tu perfil básico está completo. Ahora elegí tu especialidad.'



  );



}



              },



              error: (error: any) => {



                this.guardando = false;



                console.error(



                  'Error actualizando estado:',



                  error



                );



              }



            });



        },



        error: (error: any) => {



          this.guardando = false;



          console.error(



            'Error guardando perfil:',



            error



          );



          this.mostrarErrorBackend(



            error,



            'Ocurrió un error al guardar tu perfil.'



          );



        }



      });



  }



  // =====================================================



  // PASO 2



  // CARGAR ESPECIALIDADES DE LA ORGANIZACIÓN



  // =====================================================



  cargarEspecialidades(seleccion?: Observable<ProfesionalEspecialidad[]>): void {
    const id = this.profesionalOrganizacionId;



    if (this.cargandoEspecialidades) {



      return;



    }



    // Para cargar lo seleccionado necesitamos



    // conocer la relación profesional-organización.



    if (!this.profesionalOrganizacionId) {



      console.warn(



        'No se encontró profesionalOrganizacionId.'



      );



      return;



    }



    this.cargandoEspecialidades = true;



    // Primero obtenemos las especialidades



    // habilitadas por la organización.



    this.configuracionService



      .obtenerEspecialidades()



      .subscribe({



        next: (respuesta: any) => {



          this.listaEspecialidades =



            respuesta.data?.items ?? [];



          // Después buscamos cuáles de ellas



          // ya tiene seleccionadas el profesional.



          if (id !== this.profesionalOrganizacionId) { this.cargandoEspecialidades = false; return; }
          this.cargarEspecialidadesProfesional(seleccion);



        },



        error: (error: any) => {



          this.cargandoEspecialidades = false;



          console.error(



            'Error cargando especialidades:',



            error



          );



          this.mostrarErrorBackend(



            error,



            'No pudimos cargar las especialidades disponibles.'



          );



        }



      });



  }



  // =====================================================



  // PASO 2



  // CARGAR ESPECIALIDADES YA SELECCIONADAS



  // =====================================================



  private cargarEspecialidadesProfesional(seleccion?: Observable<ProfesionalEspecialidad[]>): void {



    if (!this.profesionalOrganizacionId) {



      this.cargandoEspecialidades = false;



      return;



    }



    (seleccion ?? this.profesionalService.obtenerProfesionalEspecialidades(this.profesionalOrganizacionId))



      .subscribe({



        next: (especialidades: any) => {



          this.especialidadesSeleccionadas.clear();



          this.duracionPorEspecialidad = {};



          // ======================================



          // CARGAR SELECCIONADAS



          // ======================================



          especialidades.forEach(



            (item: ProfesionalEspecialidad) => {



              this.especialidadesSeleccionadas



                .add(



                  item.especialidadId



                );



              this.duracionPorEspecialidad[



                item.especialidadId



              ] =



                item.duracionTurno;



            }



          );



          // ======================================



          // DURACIÓN DEFAULT



          // ======================================



          this.listaEspecialidades.forEach(



            (especialidad: any) => {



              if (



                !this.duracionPorEspecialidad[



                  especialidad.id



                ]



              ) {



                this.duracionPorEspecialidad[



                  especialidad.id



                ] =



                  this.perfil



                    .duracionTurnoDefault || 30;



              }



            }



          );



          this.cargandoEspecialidades = false;



        },



        error: (error: any) => {



          this.cargandoEspecialidades = false;



          console.error(



            'Error cargando especialidades del profesional:',



            error



          );



          this.mostrarErrorBackend(



            error,



            'No pudimos cargar tus especialidades.'



          );



        }



      });



  }



  // =====================================================



  // PASO 2



  // SABER SI ESTÁ SELECCIONADA



  // =====================================================



  especialidadSeleccionada(



    especialidadId: string



  ): boolean {



    return this.especialidadesSeleccionadas



      .has(especialidadId);



  }



  // =====================================================



  // PASO 2



  // SELECCIONAR / DESELECCIONAR



  // =====================================================



  toggleEspecialidad(



    especialidadId: string



  ): void {



    if (



      this.especialidadesSeleccionadas



        .has(especialidadId)



    ) {



      this.especialidadesSeleccionadas



        .delete(especialidadId);



      return;



    }



    this.especialidadesSeleccionadas



      .add(especialidadId);



    // Si todavía no tiene duración,



    // usamos la duración general del perfil.



    if (



      !this.duracionPorEspecialidad[



        especialidadId



      ]



    ) {



      this.duracionPorEspecialidad[



        especialidadId



      ] =



        this.perfil.duracionTurnoDefault || 30;



    }



  }



  // =====================================================



  // PASO 2



  // GUARDAR ESPECIALIDADES



  // =====================================================



  guardarPasoEspecialidades(): void {



    if (this.guardando) {



      return;



    }



    if (!this.profesionalOrganizacionId) {



      this.alertaService.error(



        'No encontramos la organización',



        'No pudimos determinar en qué organización estás configurando tu perfil.'



      );



      return;



    }



    // ==========================================



    // VALIDAR SELECCIÓN



    // ==========================================



    if (



      this.especialidadesSeleccionadas.size === 0



    ) {



      this.alertaService.warning(



        'Elegí una especialidad',



        'Seleccioná al menos una especialidad para continuar.'



      );



      return;



    }



    // ==========================================



    // ARMAR DTO



    // ==========================================



    const especialidades =



      Array.from(



        this.especialidadesSeleccionadas



      )



      .map((especialidadId: any) => ({



        especialidadId,



        duracionTurno:



          this.duracionPorEspecialidad[



            especialidadId



          ] ||



          this.perfil.duracionTurnoDefault ||



          30



      }));



    this.guardando = true;



    // ==========================================



    // GUARDAR



    // ==========================================



    this.profesionalService



      .guardarProfesionalEspecialidades({



        profesionalOrganizacionId:



          this.profesionalOrganizacionId,



        especialidades



      })



      .subscribe({



        next: () => {



          // ======================================



          // REFRESCAR ESTADO



          // ======================================



          this.profesionalService



            .obtenerEstadoConfiguracion()



            .subscribe({



              next: (estado: any) => {



                this.estado = estado;



                this.progreso =



                  estado.porcentaje;



                this.guardando = false;



           if (



  estado.tieneEspecialidades



) {



  // ==========================================



  // EDICIÓN



  // ==========================================



  if (



    this.seccionEditando ===



      'especialidades'



  ) {



    this.finalizarEdicionSeccion(



      'Especialidades actualizadas'



    );



    return;



  }



  // ==========================================



  // ONBOARDING



  // ==========================================



  this.pasoActual = 3;



  this.cargarSucursales();



  this.alertaService.success(



    'Especialidades guardadas',



    'Ahora elegí las sucursales donde vas a atender.'



  );



}



              },



              error: (error: any) => {



                this.guardando = false;



                console.error(



                  'Error refrescando estado:',



                  error



                );



              }



            });



        },



        error: (error: any) => {



          this.guardando = false;



          console.error(



            'Error guardando especialidades:',



            error



          );



          this.mostrarErrorBackend(



            error,



            'No pudimos guardar las especialidades.'



          );



        }



      });



  }



  // =====================================================



  // ERROR BACKEND



  // =====================================================



  private mostrarErrorBackend(



    error: any,



    mensajeDefault: string



  ): void {



    const mensaje =



      error?.error?.message ||



      error?.error?.Message ||



      (



        typeof error?.error === 'string'



          ? error.error



          : null



      ) ||



      mensajeDefault;



    this.alertaService.error(



      'Ocurrió un problema',



      mensaje



    );



  }



  // =====================================================



  // FINALIZAR PERFIL



  // =====================================================



 finalizarPerfil(): void {



  if (!this.estado) {



    return;



  }



  if (!this.configuracionCompleta) {



    this.alertaService.warning(



      'Configuración incompleta',



      'Completá todos los pasos antes de finalizar.'



    );



    return;



  }



  this.modoEdicion = false;



  this.cargarDatosResumen();



  this.alertaService.success(



    '¡Perfil completo!',



    'Tu perfil profesional ya está configurado.'



  );



}



duracionPersonalizada: {



  [especialidadId: string]: boolean



} = {};



private readonly duracionesPredefinidas =



  [15, 20, 30, 45, 60, 90, 120];



esDuracionPredefinida(



  especialidadId: string



): boolean {



  return this.duracionesPredefinidas.includes(



    Number(



      this.duracionPorEspecialidad[



        especialidadId



      ]



    )



  );



}



cambiarDuracion(



  especialidadId: string,



  valor: number | string



): void {



  if (valor === 'personalizado') {



    this.duracionPersonalizada[



      especialidadId



    ] = true;



    this.duracionPorEspecialidad[



      especialidadId



    ] = 30;



    return;



  }



  this.duracionPersonalizada[



    especialidadId



  ] = false;



  this.duracionPorEspecialidad[



    especialidadId



  ] = Number(valor);



}



// =====================================================



// PASO 3



// CARGAR SUCURSALES DISPONIBLES



// =====================================================



cargarSucursales(sedes?: Observable<Sucursal[]>): void {



  if (this.cargandoSucursales) {



    return;



  }



  if (!this.profesionalOrganizacionId) {



    console.warn(



      'No se encontró profesionalOrganizacionId.'



    );



    return;



  }



  this.cargandoSucursales = true;



  (sedes ?? this.configuracionService.obtenerSucursales())



    .subscribe({



      next: (sucursales: any) => {



        this.listaSucursales =



          sucursales;



        this.cargarSucursalesProfesional();



      },



      error: (error: any) => {



        this.cargandoSucursales =



          false;



        this.mostrarErrorBackend(



          error,



          'No pudimos cargar las sucursales disponibles.'



        );



      }



    });



}



// =====================================================



// PASO 3



// CARGAR SUCURSALES YA SELECCIONADAS



// =====================================================



private cargarSucursalesProfesional(): void {



  if (!this.profesionalOrganizacionId) {



    this.cargandoSucursales = false;



    return;



  }



  this.profesionalService



    .obtenerProfesionalSucursales(



      this.profesionalOrganizacionId



    )



    .subscribe({



      next: (sucursales: any) => {



        this.sucursalesSeleccionadas.clear();



        sucursales.forEach(



          (item: ProfesionalSucursal) => {



            this.sucursalesSeleccionadas.add(



              item.sucursalId



            );



          }



        );



        this.cargandoSucursales =



          false;



      },



      error: (error: any) => {



        this.cargandoSucursales =



          false;



        this.mostrarErrorBackend(



          error,



          'No pudimos cargar tus sucursales.'



        );



      }



    });



}



// =====================================================



// PASO 3



// SABER SI ESTÁ SELECCIONADA



// =====================================================



sucursalSeleccionada(



  sucursalId: string



): boolean {



  return this.sucursalesSeleccionadas



    .has(sucursalId);



}



// =====================================================



// PASO 3



// SELECCIONAR / DESELECCIONAR



// =====================================================



toggleSucursal(



  sucursalId: string



): void {



  if (



    this.sucursalesSeleccionadas



      .has(sucursalId)



  ) {



    this.sucursalesSeleccionadas



      .delete(sucursalId);



    return;



  }



  this.sucursalesSeleccionadas



    .add(sucursalId);



}



// =====================================================



// PASO 3



// GUARDAR SUCURSALES



// =====================================================



guardarPasoSucursales(): void {



  if (this.guardando) {



    return;



  }



 if (!this.profesionalOrganizacionId) {



  this.alertaService.error(



    'No pudimos continuar',



    'No pudimos identificar la organización.'



  );



  return;



}



  if (



    this.sucursalesSeleccionadas.size === 0



  ) {



    this.alertaService.warning(



      'Elegí una sucursal',



      'Seleccioná al menos un lugar de atención para continuar.'



    );



    return;



  }



  const sucursales =



    Array.from(



      this.sucursalesSeleccionadas



    ).map((sucursalId: any) => ({



      sucursalId



    }));



  this.guardando = true;



  this.profesionalService



    .guardarProfesionalSucursales({



      profesionalOrganizacionId:



        this.profesionalOrganizacionId,



      sucursales



    })



    .subscribe({



      next: () => {



        this.profesionalService



          .obtenerEstadoConfiguracion()



          .subscribe({



            next: (estado: any) => {



              this.estado = estado;



              this.progreso =



                estado.porcentaje;



              this.guardando = false;



          if (estado.tieneSucursales) {



  // ==========================================



  // EDICIÓN



  // ==========================================



  if (



    this.seccionEditando ===



      'sucursales'



  ) {



    this.finalizarEdicionSeccion(



      'Lugares de atención actualizados'



    );



    return;



  }



  // ==========================================



  // ONBOARDING



  // ==========================================



  this.pasoActual = 4;

  this.cargarReservaOnline();

  this.alertaService.success(

    'Sucursales guardadas',

    'Ahora definí con cuánto tiempo de anticipación pueden reservarte.'

  );



}



            },



            error: (error: any) => {



              this.guardando = false;



              console.error(



                'Error refrescando estado:',



                error



              );



            }



          });



      },



      error: (error: any) => {



        this.guardando = false;



        this.mostrarErrorBackend(



          error,



          'No pudimos guardar las sucursales.'



        );



      }



    });



}



// =====================================================



// =====================================================

// PASO 4

// ANTICIPACIÓN MÍNIMA DE RESERVA

// =====================================================

guardarPasoAnticipacion(): void {

  if (this.guardando) {

    return;

  }

  if (
    this.reservaOnline.anticipacionMinimaReservaMinutos === null ||
    this.reservaOnline.anticipacionMinimaReservaMinutos === undefined
  ) {

    this.alertaService.warning(

      'Elegí una anticipación',

      'Definí con cuánto tiempo de anticipación pueden reservarte o seleccioná “Sin límite”.'

    );

    return;

  }

  this.guardando = true;

  this.profesionalService

    .actualizarMiReservaOnline({

      aceptaTurnosOnline:
        this.reservaOnline.aceptaTurnosOnline,

      mostrarEnReservaOnline:
        this.reservaOnline.mostrarEnReservaOnline,

      anticipacionMinimaReservaMinutos:
        this.reservaOnline.anticipacionMinimaReservaMinutos

    })

    .subscribe({

      next: (configuracion: MiReservaOnline) => {

        this.reservaOnline = configuracion;

        this.profesionalService
          .obtenerEstadoConfiguracion()
          .subscribe({

            next: (
              estado: EstadoConfiguracionProfesional
            ) => {

              this.estado = estado;

              this.progreso =
                estado.porcentaje;

              this.guardando = false;

              if (
                estado.tieneAnticipacionReserva
              ) {

                this.pasoActual = 5;

                this.cargarHorarios();

                this.alertaService.success(

                  'Anticipación guardada',

                  'Ahora configurá tus horarios de atención.'

                );

              }

            },

            error: (error: any) => {

              this.guardando = false;

              console.error(
                'Error refrescando estado de configuración:',
                error
              );

            }

          });

      },

      error: (error: any) => {

        this.guardando = false;

        this.mostrarErrorBackend(

          error,

          'No pudimos guardar la anticipación mínima de reserva.'

        );

      }

    });

}



// =====================================================

// PASO 5

// CARGAR TODO LO NECESARIO

// =====================================================

cargarHorarios(sedes?: Observable<Sucursal[]>, seleccion?: Observable<ProfesionalEspecialidad[]>): void {



  if (this.cargandoHorarios) {



    return;



  }



  if (!this.profesionalOrganizacionId) {



    this.mostrarError(



      'No pudimos identificar la organización.'



    );



    return;



  }



  this.cargandoHorarios = true;



// ==========================================



// SUCURSALES DE LA ORGANIZACIÓN



// ==========================================



(sedes ?? this.configuracionService.obtenerSucursales())



  .subscribe({



    next: (sucursales: any) => {



      this.listaSucursales = sucursales;



      console.log(



        'Sucursales cargadas para horarios:',



        this.listaSucursales



      );



    },



    error: (error: any) => {



      console.error(



        'Error cargando sucursales:',



        error



      );



      this.listaSucursales = [];



    }



  });



  // ==========================================



  // 1. ESPECIALIDADES DEL PROFESIONAL



  // ==========================================



  (seleccion ?? this.profesionalService.obtenerProfesionalEspecialidades(this.profesionalOrganizacionId))



    .subscribe({



      next: (especialidades: any) => {



        this.especialidadesProfesional =



        especialidades.filter(

  (x: Especialidad) => x.activo

);



      },



      error: (error: any) => {



        console.error(



          'Error cargando especialidades del profesional:',



          error



        );



        this.especialidadesProfesional = [];



      }



    });



  // ==========================================



  // 2. HORARIOS DE APERTURA DE LA ORGANIZACIÓN



  // ==========================================



  this.configuracionService



    .obtenerHorariosSucursal()



    .subscribe({



      next: (horariosSucursal: any) => {



        this.listaHorariosSucursal =



          horariosSucursal;



        // ======================================



        // 3. HORARIOS DEL PROFESIONAL



        // ======================================



        this.profesionalService



          .obtenerHorariosProfesional()



          .subscribe({



            next: (horariosProfesional: any) => {



              this.listaHorariosProfesional =



                horariosProfesional;



              this.cargandoHorarios =



                false;



            },



            error: (error: any) => {



              this.cargandoHorarios =



                false;



              this.mostrarErrorBackend(



                error,



                'No pudimos cargar tus horarios.'



              );



            }



          });



      },



      error: (error: any) => {



        this.cargandoHorarios =



          false;



        this.mostrarErrorBackend(



          error,



          'No pudimos cargar los horarios de apertura.'



        );



      }



    });



}



eliminandoHorarioId: string | null = null;



eliminarHorarioProfesional(



  horarioId: string



): void {



  if (this.eliminandoHorarioId) {



    return;



  }



  this.dialogoService.confirmar({



    titulo:



      '¿Eliminar horario?',



    mensaje:



      'Este bloque dejará de estar disponible para recibir turnos.',



    textoConfirmar:



      'Sí, eliminar',



    textoCancelar:



      'Cancelar',



    variante:



      'danger'



  })



  .then(resultado => {



    if (!resultado) {



      return;



    }



    this.eliminandoHorarioId =



      horarioId;



    /*



     * Lo sacamos visualmente YA.



     * Guardamos copia por si backend falla.



     */



    const horarioEliminado =



      this.listaHorariosProfesional



        .find(x => x.id === horarioId);



    this.listaHorariosProfesional =



      this.listaHorariosProfesional



        .filter(



          horario =>



            horario.id !== horarioId



        );



    this.profesionalService



      .eliminarHorarioProfesional(



        horarioId



      )



      .subscribe({



        next: () => {



          this.eliminandoHorarioId =



            null;



          this.alertaService.success(



            'Horario eliminado'



          );



          /*



           * IMPORTANTE:



           * NO hacemos cargarHorarios()



           * ni recargamos toda la pantalla.



           *



           * El estado/configuración lo podemos



           * actualizar silenciosamente.



           */



          this.cargarEstadoConfiguracion();



        },



        error: (error: any) => {



          this.eliminandoHorarioId =



            null;



          /*



           * Rollback visual.



           */



          if (horarioEliminado) {



            this.listaHorariosProfesional = [



              ...this.listaHorariosProfesional,



              horarioEliminado



            ].sort(



              (a, b) =>



                a.diaSemana -



                b.diaSemana



            );



          }



          this.mostrarErrorBackend(



            error,



            'No pudimos eliminar el horario.'



          );



        }



      });



  });



}// =====================================================



// PASO 5



// HORARIOS DE APERTURA DE LA SUCURSAL



// =====================================================



horariosAperturaSucursal(



  sucursalId: string



): HorarioSucursal[] {



  return this.listaHorariosSucursal



    .filter(



      x => x.sucursalId === sucursalId



    )



    .sort(



      (a, b) =>



        a.diaSemana - b.diaSemana



    );



}obtenerHorarioAperturaDia(



  sucursalId: string,



  diaSemana: number



): HorarioSucursal | undefined {



  return this.listaHorariosSucursal



    .find(



      x =>



        x.sucursalId === sucursalId &&



        x.diaSemana === diaSemana



    );



}



// =====================================================



// PASO 5



// GUARDAR HORARIO



// =====================================================



async guardarHorarioProfesional(): Promise<void> {
  if (this.guardandoHorario || this.cargandoHorarios) return;

  const profesionalOrganizacionId = this.profesionalOrganizacionId;
  const { sucursalId, horaInicio, horaFin } = this.nuevoHorarioProfesional;
  const ids = [...new Set(this.nuevoHorarioProfesional.profesionalEspecialidadIds)]
    .filter(id => this.especialidadesProfesional.some(e => e.id === id && e.activo));
  const dias = this.diasSemana.filter(d => d.seleccionado);

  if (!profesionalOrganizacionId) {
    this.mostrarError('No pudimos identificar la organización.');
    return;
  }
  if (!ids.length || !sucursalId || !horaInicio || !horaFin) {
    this.mostrarError('Seleccioná al menos una especialidad, una sucursal y el horario.');
    return;
  }
  if (!dias.length) {
    this.mostrarError('Seleccioná al menos un día.');
    return;
  }
  const inicio = this.normalizarHora(horaInicio);
  const fin = this.normalizarHora(horaFin);
  if (inicio >= fin) {
    this.mostrarError('La hora de inicio debe ser anterior a la hora de fin.');
    return;
  }

  for (const dia of dias) {
    const apertura = this.obtenerHorarioAperturaDia(sucursalId, dia.id);
    if (!apertura) {
      this.mostrarError(dia.nombre + ': la sucursal no tiene horario de apertura configurado.');
      return;
    }
    if (inicio < this.normalizarHora(apertura.horaInicio) || fin > this.normalizarHora(apertura.horaFin)) {
      this.mostrarError(dia.nombre + ': el horario debe estar entre ' +
        apertura.horaInicio.substring(0, 5) + ' y ' + apertura.horaFin.substring(0, 5) + '.');
      return;
    }
  }

  // Las filas existentes no se modifican. Un reintento no vuelve a crear los bloques idénticos.
  const pendientes = ids.flatMap(id => dias.map(dia => ({ id, dia })));
  const total = pendientes.length;
  let creados = 0;
  let existentes = 0;
  const fallos: string[] = [];
  this.guardandoHorario = true;

  try {
    // Secuencial: evita enviar solicitudes simultáneas que compitan por los mismos horarios.
    for (const { id, dia } of pendientes) {
      const yaExiste = this.listaHorariosProfesional.some(h =>
        h.profesionalOrganizacionId === profesionalOrganizacionId &&
        h.profesionalEspecialidadId === id && h.sucursalId === sucursalId &&
        h.diaSemana === dia.id && this.normalizarHora(h.horaInicio) === inicio &&
        this.normalizarHora(h.horaFin) === fin);
      if (yaExiste) { existentes++; continue; }

      try {
        await firstValueFrom(this.profesionalService.crearHorarioProfesional({
          profesionalOrganizacionId,
          profesionalEspecialidadId: id,
          sucursalId,
          diaSemana: dia.id,
          horaInicio: inicio,
          horaFin: fin
        }));
        creados++;
      } catch (error: any) {
        const nombre = this.especialidadesProfesional.find(e => e.id === id)?.especialidad || 'Especialidad';
        const mensaje = error?.error?.message || error?.error?.mensaje || 'No se pudo guardar.';
        fallos.push(nombre + ' · ' + dia.nombre + ': ' + mensaje);
      }
    }

    if (fallos.length === 0) {
      this.nuevoHorarioProfesional = { profesionalEspecialidadIds: [], sucursalId: '', horaInicio: '', horaFin: '' };
      this.diasSemana.forEach(d => d.seleccionado = false);
      this.alertaService.success('Horarios guardados',
        creados + ' bloques nuevos' + (existentes ? ' y ' + existentes + ' ya configurados.' : '.'));
    } else {
      this.alertaService.warning('Revisá los horarios',
        (creados + existentes) + ' de ' + total + ' bloques disponibles. ' +
        fallos[0] + (fallos.length > 1 ? ' (' + fallos.length + ' bloques con error).' : ''));
    }
    if (creados > 0) {
      this.profesionalService.obtenerEstadoConfiguracion().subscribe({
        next: estado => { this.estado = estado; this.progreso = estado.porcentaje; },
        error: () => { /* El guardado ya finalizó; el perfil se refrescará al recargar. */ }
      });
    }
  } finally {
    this.guardandoHorario = false;
    this.cargarHorarios();
  }
}

private normalizarHora(



  hora: string



): string {



  return hora.length === 5



    ? `${hora}:00`



    : hora;



}



// =====================================================



// HELPER - MOSTRAR ERROR



// =====================================================



private mostrarError(



  mensaje: string



): void {



  this.alertaService.error(



    'Revisá la información',



    mensaje



  );



}



get horariosAgrupados(): any[] {



  const grupos: {



    [key: string]: {



      sucursalId: string;



      profesionalEspecialidadId: string;



      horarios: HorarioProfesional[];



    }



  } = {};



  this.listaHorariosProfesional



    .forEach(horario => {



      const clave =



        `${horario.sucursalId}_${horario.profesionalEspecialidadId}`;



      if (!grupos[clave]) {



        grupos[clave] = {



          sucursalId:



            horario.sucursalId,



          profesionalEspecialidadId:



            horario.profesionalEspecialidadId,



          horarios: []



        };



      }



      grupos[clave].horarios.push(



        horario



      );



    });



  return Object



    .values(grupos)



    .map(grupo => {



      grupo.horarios.sort(



        (a, b) =>



          a.diaSemana -



          b.diaSemana



      );



      return grupo;



    });



}



obtenerNombreEspecialidadProfesional(



  profesionalEspecialidadId: string



): string {



  return (



    this.especialidadesProfesional



      .find(



        x =>



          x.id ===



          profesionalEspecialidadId



      )



      ?.especialidad



    ||



    'Especialidad'



  );



}



obtenerNombreSucursal(



  sucursalId: string



): string {



  return (



    this.listaSucursales



      .find(



        x => x.id === sucursalId



      )



      ?.nombre



    ||



    'Sucursal'



  );



}



// =====================================================



// EDITAR CONFIGURACIÓN



// =====================================================



editarConfiguracion(): void {



  this.abrirEdicionSeccion('perfil');



}



abrirEdicionSeccion(



  seccion:



    | 'perfil'



    | 'especialidades'



    | 'sucursales'



    | 'horarios'



    | 'obras-sociales'



): void {



  if (!this.configuracionCompleta) {



    return;



  }



  if (this.guardandoAtencionVirtual) return;
  this.editandoAtencionVirtual = false;
  this.seccionEditando = seccion;



  switch (seccion) {



    case 'perfil':



      this.pasoActual = 1;



      break;



    case 'especialidades':



      this.pasoActual = 2;



      this.cargarEspecialidades();



      break;



    case 'sucursales':



      this.pasoActual = 3;



      this.cargarSucursales();



      break;



    case 'horarios':

      this.pasoActual = 5;

      this.cargarHorarios();



      break;



    case 'obras-sociales':



      this.cargarObrasSociales();



      break;



  }



}



// =====================================================



// VOLVER AL RESUMEN



// =====================================================



cancelarEdicion(): void {



  this.seccionEditando = null;



  this.cargarDatosResumen();



}



private finalizarEdicionSeccion(



  mensaje: string



): void {



  this.seccionEditando = null;



  this.cargarDatosResumen();



  this.alertaService.success(



    mensaje



  );



}



// =====================================================



// OBRAS SOCIALES



// CARGAR CATÁLOGO + SELECCIÓN DEL PROFESIONAL



// =====================================================



cargarObrasSociales(): void {



  if (this.cargandoObrasSociales) {



    return;



  }



  if (!this.profesionalOrganizacionId) {



    console.warn(



      'No se encontró profesionalOrganizacionId para cargar obras sociales.'



    );



    return;



  }



  this.cargandoObrasSociales = true;



  // Primero obtenemos todas las obras sociales



  // disponibles de la organización activa.



  this.configuracionService



    .obtenerObrasSociales()



    .subscribe({



      next: (respuesta: any) => {



        this.listaObrasSociales =



          respuesta.items ?? [];



        // Después obtenemos cuáles acepta



        // actualmente este profesional.



        this.cargarObrasSocialesProfesional();



      },



      error: (error: any) => {



        this.cargandoObrasSociales = false;



        console.error(



          'Error cargando obras sociales:',



          error



        );



        this.mostrarErrorBackend(



          error,



          'No pudimos cargar las obras sociales disponibles.'



        );



      }



    });



}



// =====================================================



// OBRAS SOCIALES



// CARGAR SELECCIONADAS



// =====================================================



private cargarObrasSocialesProfesional(): void {



  if (!this.profesionalOrganizacionId) {



    this.cargandoObrasSociales = false;



    return;



  }



  this.profesionalService



    .obtenerProfesionalObrasSociales(



      this.profesionalOrganizacionId



    )



    .subscribe({



      next: (



        obrasSociales: ProfesionalObraSocial[]



      ) => {



        this.obrasSocialesSeleccionadas.clear();



        obrasSociales.forEach(



          (obraSocial: any) => {



            this.obrasSocialesSeleccionadas.add(



              obraSocial.id



            );



          }



        );



        this.cargandoObrasSociales = false;



      },



      error: (error: any) => {



        this.cargandoObrasSociales = false;



        console.error(



          'Error cargando obras sociales del profesional:',



          error



        );



        this.mostrarErrorBackend(



          error,



          'No pudimos cargar tus obras sociales.'



        );



      }



    });



}



// =====================================================



// OBRAS SOCIALES



// SABER SI ESTÁ SELECCIONADA



// =====================================================



obraSocialSeleccionada(



  obraSocialId: string



): boolean {



  return this.obrasSocialesSeleccionadas



    .has(obraSocialId);



}



// =====================================================



// OBRAS SOCIALES



// SELECCIONAR / DESELECCIONAR



// =====================================================



toggleObraSocial(



  obraSocialId: string



): void {



  if (



    this.obrasSocialesSeleccionadas



      .has(obraSocialId)



  ) {



    this.obrasSocialesSeleccionadas



      .delete(obraSocialId);



    return;



  }



  this.obrasSocialesSeleccionadas



    .add(obraSocialId);



}



// =====================================================



// OBRAS SOCIALES



// GUARDAR



// =====================================================



guardarObrasSociales(): void {



  if (this.guardandoObrasSociales) {



    return;



  }



  if (!this.profesionalOrganizacionId) {



    this.mostrarError(



      'No pudimos identificar la organización.'



    );



    return;



  }



  this.guardandoObrasSociales = true;



  this.profesionalService



    .guardarProfesionalObrasSociales({



      profesionalOrganizacionId:



        this.profesionalOrganizacionId,



      obrasSocialesIds:



        Array.from(



          this.obrasSocialesSeleccionadas



        )



    })



    .subscribe({



   next: () => {



  this.guardandoObrasSociales = false;



  if (



    this.seccionEditando ===



      'obras-sociales'



  ) {



    this.finalizarEdicionSeccion(



      'Obras sociales actualizadas'



    );



    return;



  }



  this.alertaService.success(



    'Obras sociales actualizadas',



    this.obrasSocialesSeleccionadas.size > 0



      ? 'Actualizamos las obras sociales que aceptás.'



      : 'Tu perfil quedó configurado para atención particular.'



  );



},



      error: (error: any) => {



        this.guardandoObrasSociales = false;



        console.error(



          'Error guardando obras sociales:',



          error



        );



        this.mostrarErrorBackend(



          error,



          'No pudimos actualizar tus obras sociales.'



        );



      }



    });



}



seleccionarFotoProfesional(



  event: Event



): void {



  const input =



    event.target as HTMLInputElement;



  if (



    !input.files ||



    input.files.length === 0



  ) {



    return;



  }



  const archivo =



    input.files[0];



  const reader =



    new FileReader();



  reader.onload = () => {



    this.previewFotoProfesional =



      reader.result as string;



  };



  reader.readAsDataURL(



    archivo



  );



  this.subirFotoProfesional(



    archivo



  );



}



private subirFotoProfesional(



  archivo: File



): void {



  this.subiendoFotoProfesional =



    true;



  this.profesionalService



    .subirFotoProfesional(



      archivo



    )



    .subscribe({



      next: (respuesta: any) => {



        this.subiendoFotoProfesional =



          false;



        this.previewFotoProfesional =



          respuesta.url;



        this.perfil.fotoUrl =



          respuesta.url;



        this.alertaService.success(



  'Foto subida correctamente'



);



      },



      error: (error: any) => {



        this.subiendoFotoProfesional =



          false;



        this.previewFotoProfesional =



          this.perfil?.fotoUrl ?? null;



        this.mostrarErrorBackend(



          error,



          'No pudimos subir la foto.'



        );



      }



    });



}



quitarFotoProfesional(): void {



  this.previewFotoProfesional =



    null;



  this.perfil.fotoUrl =



    null;



}



}
