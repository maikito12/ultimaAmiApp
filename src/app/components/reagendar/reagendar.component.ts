import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ContextoReagendamiento, DisponibilidadDiaReagendamiento, ReagendamientoPublicoService, ResultadoReagendamiento } from '../../services/reagendamiento-publcio.service';


interface DiaCalendario {
  fecha: string;
  numero: number;
  actual: boolean;
  habilitado: boolean;
  cantidad: number;
}

@Component({
  selector: 'app-reagendar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './reagendar.component.html',
  styleUrls: ['./reagendar.component.css']
})
export class ReagendarComponent implements OnInit {
  token = '';
  contexto: ContextoReagendamiento | null = null;
  resultado: ResultadoReagendamiento | null = null;
  cargando = true;
  cargandoDisponibilidad = false;
  guardando = false;
  error = '';
  errorDisponibilidad = '';
  fechaSeleccionada = '';
  horaSeleccionada = '';
  mes = new Date().getMonth();
  anio = new Date().getFullYear();
  dias: DiaCalendario[] = [];
  disponibilidad: Record<string, DisponibilidadDiaReagendamiento> = {};
  readonly diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  readonly meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  readonly hoyMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);

  constructor(
    private readonly route: ActivatedRoute,
    private readonly reagendamiento: ReagendamientoPublicoService
  ) {}

  ngOnInit(): void {
    this.token = this.route.snapshot.queryParamMap.get('token') || this.route.snapshot.paramMap.get('token') || '';
    if (!this.token) {
      this.cargando = false;
      this.error = 'El enlace de reagendamiento no es válido.';
      return;
    }

    this.reagendamiento.contexto(this.token).subscribe({
      next: contexto => {
        this.contexto = contexto;
        this.cargando = false;
        this.cargarDisponibilidad();
      },
      error: error => {
        this.cargando = false;
        this.error = this.mensajeError(error, 'El enlace venció o el turno ya no puede reagendarse.');
      }
    });
  }

  get nombreMes(): string { return `${this.meses[this.mes]} de ${this.anio}`; }
  get esVirtual(): boolean {
    const modalidad = this.contexto?.modalidad;
    return modalidad === 1 || modalidad === 'Virtual';
  }

  get horarios(): string[] {
    if (!this.fechaSeleccionada) return [];
    return this.disponibilidad[this.fechaSeleccionada]?.horarios ?? [];
  }

  cupos(hora: string): number | null {
    const cantidad = this.disponibilidad[this.fechaSeleccionada]?.cuposPorHorario?.[hora];
    return typeof cantidad === 'number' && cantidad > 0 ? cantidad : null;
  }

  get mostrarCupos(): boolean {
    return !this.esVirtual && !!this.contexto?.profesionalMotivoConsultaId;
  }
  get puedeVolver(): boolean {
    return new Date(this.anio, this.mes, 1).getTime() > this.hoyMes.getTime();
  }

  cambiarMes(diferencia: number): void {
    if (this.guardando || this.cargandoDisponibilidad || (diferencia < 0 && !this.puedeVolver)) return;
    const nuevo = new Date(this.anio, this.mes + diferencia, 1);
    this.anio = nuevo.getFullYear();
    this.mes = nuevo.getMonth();
    this.fechaSeleccionada = '';
    this.horaSeleccionada = '';
    this.cargarDisponibilidad();
  }

  elegirDia(dia: DiaCalendario): void {
    if (this.guardando || this.cargandoDisponibilidad || !dia.actual || !dia.habilitado) return;
    this.fechaSeleccionada = dia.fecha;
    this.horaSeleccionada = '';
  }

  elegirHora(hora: string): void {
    if (this.guardando || this.cargandoDisponibilidad || !this.horarios.includes(hora)) return;
    this.horaSeleccionada = hora;
  }

  confirmar(): void {
    if (!this.contexto || !this.fechaSeleccionada || !this.horaSeleccionada ||
        this.guardando || this.cargandoDisponibilidad || !this.horarios.includes(this.horaSeleccionada)) return;
    this.guardando = true;
    this.error = '';
    this.reagendamiento.confirmar(this.token, this.fechaSeleccionada, this.horaSeleccionada)
      .pipe(finalize(() => this.guardando = false))
      .subscribe({
        next: res => {
          if (!res.ok) {
            this.error = res.message || 'No pudimos cambiar el turno.';
            this.cargarDisponibilidad();
            return;
          }
          this.resultado = res;
          // El mismo turno se actualizó; no se crea una segunda reserva.
        },
        error: err => {
          this.error = this.mensajeError(err, 'No pudimos cambiar el turno. Tu reserva original sigue vigente si el cambio no fue confirmado.');
          // Puede haberse ocupado el horario: actualizamos disponibilidad.
          this.cargarDisponibilidad();
        }
      });
  }

  cargarDisponibilidad(): void {
    if (!this.contexto || this.cargandoDisponibilidad || this.resultado) return;
    this.errorDisponibilidad = '';
    this.cargandoDisponibilidad = true;
    this.disponibilidad = {};
    this.horaSeleccionada = '';
    this.construirCalendario();

    // Esta consulta valida el token, conserva modalidad, motivo y duración
    // y excluye de la ocupación el turno que se está moviendo.
    this.reagendamiento.disponibilidad(this.token, this.anio, this.mes + 1)
      .pipe(finalize(() => this.cargandoDisponibilidad = false))
      .subscribe({
        next: mes => {
          this.disponibilidad = Object.fromEntries(mes.dias.map(d => [d.fecha, d]));
          this.construirCalendario();
          if (this.fechaSeleccionada && !this.dias.some(d =>
            d.fecha === this.fechaSeleccionada && d.habilitado)) {
            this.fechaSeleccionada = '';
          }
        },
        error: err => {
          this.errorDisponibilidad = this.mensajeError(err, 'No pudimos cargar los horarios disponibles. Intentá nuevamente.');
          this.fechaSeleccionada = '';
          this.disponibilidad = {};
          this.construirCalendario();
        }
      });
  }

  private construirCalendario(): void {
    const primero = new Date(this.anio, this.mes, 1);
    const cantidad = new Date(this.anio, this.mes + 1, 0).getDate();
    const inicio = (primero.getDay() + 6) % 7;
    const celdas: DiaCalendario[] = [];
    for (let i = 0; i < inicio; i++) celdas.push({fecha: '', numero: 0, actual: false, habilitado: false, cantidad: 0});
    for (let dia = 1; dia <= cantidad; dia++) {
      const fecha = this.formatearFecha(this.anio, this.mes, dia);
      const info = this.disponibilidad[fecha];
      // El backend ya aplica fecha, anticipación mínima y zona horaria
      // de la organización: no volver a filtrar con el reloj del paciente.
      const horas = info?.horarios ?? [];
      celdas.push({
        fecha, numero: dia, actual: true,
        habilitado: !!info && !info.fueraDeRango && horas.length > 0,
        cantidad: horas.length
      });
    }
    this.dias = celdas;
  }

  private formatearFecha(anio: number, mesDesdeCero: number, dia: number): string {
    return `${anio}-${String(mesDesdeCero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
  }

  private mensajeError(error: any, fallback: string): string {
    const cuerpo = error?.error;
    if (typeof cuerpo?.message === 'string') return cuerpo.message;
    if (typeof cuerpo?.mensaje === 'string') return cuerpo.mensaje;
    return fallback;
  }
}
