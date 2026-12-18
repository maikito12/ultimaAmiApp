import {
  OnInit, ChangeDetectionStrategy, Component, ElementRef,
  NgZone, OnDestroy, PLATFORM_ID, ViewChild, computed, inject, signal
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Subscription, catchError, of, switchMap, timeout, timer } from 'rxjs';
import { environmentProduccion } from '../../../environments/environment';


interface LandingFeature {
  icono: string;
  etiqueta: string;
  titulo: string;
  descripcion: string;
  tono: 'menta' | 'crema' | 'lavanda' | 'blanco';
}

interface LandingEstadistica {
  valor: number;
  sufijo?: string;
  titulo: string;
  detalle: string;
  etiquetaAccesible: string;
}

interface EstadisticasPublicas {
  turnosGestionados: number;
  mensajesAutomatizados?: number;
  porcentajeAsistencia: number | null;
  actualizadoUtc: string;
}

interface LandingFaq {
  pregunta: string;
  respuesta: string;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingComponent implements OnInit, OnDestroy {
  readonly marca = 'CoriaSalud';
  readonly anioActual = new Date().getFullYear();

  // Precio comercial informado; actualizar juntos landing y configuración de planes.
  readonly precioProfesional = 62000;
  readonly precioSecretariaAdicional = 30000;

  readonly cantidadProfesionales = signal(1);
  readonly secretariasAdicionales = signal(0);
  readonly secretariasIncluidas = computed(() => Math.ceil(this.cantidadProfesionales() / 3));
  readonly importeProfesionales = computed(() => this.cantidadProfesionales() * this.precioProfesional);
  readonly importeSecretarias = computed(() => this.secretariasAdicionales() * this.precioSecretariaAdicional);
  readonly totalMensual = computed(() => this.importeProfesionales() + this.importeSecretarias());

  ajustarCantidad(campo: 'profesionales' | 'secretarias', delta: number): void {
    const estado = campo === 'profesionales' ? this.cantidadProfesionales : this.secretariasAdicionales;
    const minimo = campo === 'profesionales' ? 1 : 0;
    estado.update(valor => Math.max(minimo, Math.min(999, valor + delta)));
  }

  cambiarCantidad(campo: 'profesionales' | 'secretarias', evento: Event): void {
    const entrada = evento.target as HTMLInputElement;
    const estado = campo === 'profesionales' ? this.cantidadProfesionales : this.secretariasAdicionales;
    const minimo = campo === 'profesionales' ? 1 : 0;
    const numero = entrada.valueAsNumber;
    const cantidad = Number.isFinite(numero)
      ? Math.max(minimo, Math.min(999, Math.floor(numero)))
      : estado();
    estado.set(cantidad);
    entrada.value = String(cantidad);
  }

  readonly formatoNumero = new Intl.NumberFormat('es-AR');

  readonly prestacionesPlan = [
    'Agenda, turnos y sobreturnos',
    'Reservas públicas y reagendamiento',
    'Motivos de consulta, honorarios y cupos simultáneos',
    'Atención presencial y virtual',
    'Gestión de pacientes e historia clínica',
    'Automatizaciones por WhatsApp y correo electrónico',
    'Equipo, sucursales y red de profesionales',
    'Estadísticas de actividad'
  ];

  // Nunca se publican cifras de ejemplo: se muestran los datos del servidor.
  readonly estadisticas = signal<LandingEstadistica[]>([]);
  readonly cifrasVisibles = signal<number[]>([]);

  private readonly http = inject(HttpClient);
  private readonly esNavegador = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly zona = inject(NgZone);
  private readonly puedeAnimar = this.esNavegador &&
    typeof IntersectionObserver !== 'undefined' &&
    typeof window.requestAnimationFrame === 'function' &&
    typeof window.matchMedia === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private consulta?: Subscription;
  private observador?: IntersectionObserver;
  private fotograma: number | null = null;
  private yaAnimo = false;

  ngOnInit(): void {
    if (!this.esNavegador) return;

    const url =environmentProduccion.apiUrl.replace(/\/+$/, '') + '/publico/estadisticas';
    // Carga inicial y actualización periódica mientras la landing siga abierta.
    // Se evita instalar otro temporizador si el componente se destruye.
    this.consulta = timer(0, 10 * 60 * 1000).pipe(
      switchMap(() => this.http.get<EstadisticasPublicas | null>(url, {
        params: { 'ngsw-bypass': 'true' }
      }).pipe(
        timeout(10000),
        catchError(() => of(null))
      ))
    ).subscribe(datos => this.cargarCifras(datos));
  }

  private cargarCifras(datos: EstadisticasPublicas | null): void {
    if (!datos || !Number.isSafeInteger(datos.turnosGestionados) ||
        datos.turnosGestionados < 30) {
      this.detenerAnimacion();
      this.cifrasVisibles.set([]);
      this.estadisticas.set([]);
      return;
    }

    const nuevas: LandingEstadistica[] = [
      {
        valor: datos.turnosGestionados,
        titulo: 'Turnos gestionados',
        detalle: 'Reservas organizadas desde CoriaSalud.',
        etiquetaAccesible: this.formatoNumero.format(datos.turnosGestionados)
      }
    ];

    const mensajes = datos.mensajesAutomatizados;
    if (typeof mensajes === 'number' && Number.isSafeInteger(mensajes) && mensajes >= 0) {
      nuevas.push({
        valor: mensajes,
        titulo: 'Mensajes automatizados',
        detalle: 'Comunicaciones enviadas automáticamente desde CoriaSalud.',
        etiquetaAccesible: this.formatoNumero.format(mensajes)
      });
    }

    const tasa = datos.porcentajeAsistencia;
    if (typeof tasa === 'number' && Number.isFinite(tasa) && tasa >= 0 && tasa <= 100) {
      nuevas.push({
        valor: tasa,
        sufijo: '%',
        titulo: 'Tasa de asistencia',
        detalle: 'Entre las citas con resultado de asistencia registrado.',
        etiquetaAccesible: this.formatoNumero.format(tasa) + ' por ciento'
      });
    }

    if (nuevas.length < 2) {
      this.detenerAnimacion();
      this.cifrasVisibles.set([]);
      this.estadisticas.set([]);
      return;
    }

    if (this.fotograma !== null) {
      cancelAnimationFrame(this.fotograma);
      this.fotograma = null;
    }
    this.cifrasVisibles.set(nuevas.map(item =>
      this.puedeAnimar && !this.yaAnimo ? 0 : item.valor));
    this.estadisticas.set(nuevas);
  }

  // La sección sólo existe una vez que llegaron datos válidos; ViewChild
  // escucha su aparición en lugar de buscarla antes de la respuesta HTTP.
  @ViewChild('panelEstadisticas')
  private set panelEstadisticas(ref: ElementRef<HTMLElement> | undefined) {
    this.observador?.disconnect();
    this.observador = undefined;
    if (!ref || !this.puedeAnimar || this.yaAnimo) return;

    this.zona.runOutsideAngular(() => {
      this.observador = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting) || !this.estadisticas().length) return;
        this.observador?.disconnect();
        this.observador = undefined;
        this.yaAnimo = true;
        this.animarCifras();
      }, { threshold: 0.15 });

      this.observador.observe(ref.nativeElement);
    });
  }

  private animarCifras(): void {
    const inicio = performance.now();
    const duracion = 1250;

    const avanzar = (ahora: number): void => {
      const progreso = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      const suavizado = 1 - Math.pow(1 - progreso, 3);

      this.zona.run(() => {
        this.cifrasVisibles.set(this.estadisticas().map(item => {
          if (progreso === 1) return item.valor;
          const factor = item.sufijo === '%' ? 10 : 1;
          return Math.round(item.valor * suavizado * factor) / factor;
        }));
      });

      this.fotograma = progreso < 1 ? requestAnimationFrame(avanzar) : null;
    };

    this.fotograma = requestAnimationFrame(avanzar);
  }

  private detenerAnimacion(): void {
    this.observador?.disconnect();
    this.observador = undefined;
    if (this.fotograma !== null) {
      cancelAnimationFrame(this.fotograma);
      this.fotograma = null;
    }
  }

  ngOnDestroy(): void {
    this.consulta?.unsubscribe();
    this.detenerAnimacion();
  }

  menuAbierto = false;
  preguntaAbierta: number | null = 0;

  readonly funcionalidades: LandingFeature[] = [
    {
      icono: 'calendar',
      etiqueta: 'AGENDA',
      titulo: 'Turnos, sin complicaciones.',
      descripcion: 'Organizá horarios, cupos simultáneos, descansos, confirmaciones y cancelaciones desde una agenda clara.',
      tono: 'menta'
    },
    {
      icono: 'link',
      etiqueta: 'RESERVAS ONLINE',
      titulo: 'Tus pacientes reservan cuando quieren.',
      descripcion: 'Compartí un enlace para reservar consultas presenciales o virtuales, según la disponibilidad que configures.',
      tono: 'crema'
    },
    {
      icono: 'users',
      etiqueta: 'PACIENTES',
      titulo: 'La información, organizada.',
      descripcion: 'Centralizá los datos de pacientes y el seguimiento de las consultas en un mismo espacio de trabajo.',
      tono: 'blanco'
    },
    {
      icono: 'message',
      etiqueta: 'COMUNICACIÓN',
      titulo: 'Menos mensajes manuales.',
      descripcion: 'Configurá comunicaciones operativas de turnos por WhatsApp y correo, según los canales habilitados.',
      tono: 'lavanda'
    },
    {
      icono: 'building',
      etiqueta: 'EQUIPOS',
      titulo: 'Un lugar para todo tu equipo.',
      descripcion: 'Gestioná profesionales, secretarías y múltiples sucursales con accesos según cada rol.',
      tono: 'blanco'
    },
    {
      icono: 'chart',
      etiqueta: 'REPORTES',
      titulo: 'Decisiones con más claridad.',
      descripcion: 'Consultá información de turnos y actividad para entender mejor el funcionamiento de tu espacio.',
      tono: 'menta'
    }
  ];

  readonly preguntas: LandingFaq[] = [
    {
      pregunta: '¿Sirve para un profesional independiente y para un centro de salud?',
      respuesta: 'Sí. La plataforma está pensada para profesionales que atienden por su cuenta y para organizaciones que necesitan coordinar varios profesionales y sucursales.'
    },
    {
      pregunta: '¿Los pacientes tienen que registrarse para pedir un turno?',
      respuesta: 'No. Pueden reservar desde el enlace público de la organización completando los datos necesarios para gestionar la solicitud.'
    },
    {
      pregunta: '¿Puedo trabajar con más de una sucursal?',
      respuesta: 'Sí. Podés organizar la disponibilidad de profesionales y sus horarios en diferentes sucursales.'
    },
    {
      pregunta: '¿La plataforma envía recordatorios?',
      respuesta: 'Incluye herramientas para automatizar comunicaciones operativas de turnos por los canales configurados, como WhatsApp y correo electrónico. La disponibilidad depende de la configuración e integración de cada organización.'
    },
    {
      pregunta: '¿Cómo se calcula el costo de la suscripción?',
      respuesta: 'Cada profesional abona $62.000 ARS por mes. Se incluye una secretaria por cada grupo de hasta tres profesionales; cada secretaria adicional cuesta $30.000 ARS mensuales. Los cargos de WhatsApp se abonan a Meta por separado.'
    },
    {
      pregunta: '¿Cómo puedo empezar a usarla?',
      respuesta: 'Podés crear una cuenta desde el botón «Empezar ahora» y continuar con la configuración de tu organización y profesionales.'
    }
  ];

  toggleMenu(): void {
    this.menuAbierto = !this.menuAbierto;
  }

  cerrarMenu(): void {
    this.menuAbierto = false;
  }

  togglePregunta(indice: number): void {
    this.preguntaAbierta = this.preguntaAbierta === indice ? null : indice;
  }
}
