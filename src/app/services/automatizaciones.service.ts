import {
  EnvironmentInjector,
  Injectable
} from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable
} from 'rxjs';
import { environmentProduccion } from '../../environments/environment';











export interface AutomatizacionAccion {
  id: string;

  orden: number;

  tipo: string;

  contenido: string | null;

  archivoUrl: string | null;

  templateNombre: string | null;

  templateIdioma: string | null;

  delayMinutos: number;

  activo: boolean;
}
export interface IniciarWhatsAppOAuthRespuesta {
  success: boolean;
  state: string;
  expiresInSeconds: number;
}

export type EstiloAutomatizacion = "Profesional" | "Cercano";

export interface Automatizacion {
  id: string;

  profesionalId: string | null;

  nombre: string;

  evento: string;
  estilo?: EstiloAutomatizacion | null;

  anticipacionMinutos: number | null;

  demoraMinutos: number | null;

  horaEnvio: string | null;

  canal: string;

  activo: boolean;

  createdAt: string;

  acciones: AutomatizacionAccion[];
}

export interface FinalizarWhatsAppOAuthRespuesta {
  success: boolean;
  estado: string;
  message: string;
}
export interface GuardarAutomatizacionAccionPayload {
  orden: number;

  tipo: string;

  contenido: string | null;

  archivoUrl: string | null;

  templateNombre: string | null;

  templateIdioma: string | null;

  delayMinutos: number;

  activo: boolean;
}


export interface GuardarAutomatizacionPayload {
  nombre: string;

  evento: string;
  estilo?: EstiloAutomatizacion | null;

  anticipacionMinutos: number | null;

  demoraMinutos: number | null;

  horaEnvio: string | null;

  canal: string;

  profesionalId: string | null;

  activo: boolean;

  acciones:
    GuardarAutomatizacionAccionPayload[];
}


// =====================================================
// WHATSAPP
// =====================================================

export interface GuardarWhatsAppConfiguracionPayload {
  profesionalId: string | null;

  numero: string;

  phoneNumberId: string;

  businessAccountId: string;

  accessToken: string;
}


export interface WhatsAppConfiguracion {
  id: string;

  profesionalId: string | null;

  numero: string;

  phoneNumberId: string;

  businessAccountId: string;

  activo: boolean;

  createdAt: string;
}


export interface WhatsAppConfiguracionRespuesta {
  conectado: boolean;

  profesionalId: string | null;

  configuracion:
    WhatsAppConfiguracion | null;
}


export interface GuardarWhatsAppConfiguracionRespuesta {
  success: boolean;

  message: string;

  configuracion:
    WhatsAppConfiguracion;
}


export interface DesconectarWhatsAppRespuesta {
  success: boolean;

  message: string;
}


export interface WhatsAppPruebaRespuesta {
  success: boolean;

  message: string;

  profesionalId?: string | null;

  metaResponse?: any;

  detalle?: string;
}


// =====================================================
// R2
// =====================================================

export interface SubirVideoAutomatizacionRespuesta {
  success: boolean;

  message: string;

  url: string;
}


export interface EstadoPlantillaWhatsAppRespuesta {
  success: boolean;
  nombre: string;
  idioma: string;
  estado: string; // Estado REAL de Meta: APPROVED, PENDING, REJECTED, PAUSED, NO_EXISTE, etc.
  categoria?: string | null;
  enNumeroGeneral?: boolean;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AutomatizacionesService {

  private readonly apiBaseUrl =
    `${environmentProduccion.apiUrl}/automatizaciones`;

  private readonly apiR2BaseUrl =
    `${environmentProduccion.apiUrl}/r2`;

  private readonly apiWhatsAppBaseUrl =
    `${environmentProduccion.apiUrl}/WhatsApp`;

  private readonly apiPlantillasBaseUrl =
    `${environmentProduccion.apiUrl}/whatsapp/plantillas`;


  consultarActualizacionPlantillas(profesionalId: string | null): Observable<{ faltantes: number }> {
    const params = profesionalId ? new HttpParams().set('profesionalId', profesionalId) : new HttpParams();
    return this.http.get<{ faltantes: number }>(
      `${this.apiPlantillasBaseUrl}/actualizacion-disponible`, { params });
  }

  actualizarPlantillasTexto(profesionalId: string | null): Observable<{ errores: number }> {
    const params = profesionalId ? new HttpParams().set('profesionalId', profesionalId) : new HttpParams();
    return this.http.post<{ errores: number }>(
      `${this.apiPlantillasBaseUrl}/instalar-predeterminadas`, null, { params });
  }

  // Consulta el estado real de la plantilla en la WABA autorizada.
  obtenerEstadoPlantillaWhatsApp(
    evento: string, tipo: 'Video' | 'Mensaje', profesionalId: string | null = null,
    estilo: EstiloAutomatizacion | null = null, modalidad: 'Presencial' | 'Virtual' | null = null
  ): Observable<EstadoPlantillaWhatsAppRespuesta> {
    let params = new HttpParams().set('evento', evento).set('tipo', tipo);
    if (profesionalId) params = params.set('profesionalId', profesionalId);
    if (estilo) params = params.set('estilo', estilo);
    if (modalidad) params = params.set('modalidad', modalidad);
    return this.http.get<EstadoPlantillaWhatsAppRespuesta>(
      `${this.apiPlantillasBaseUrl}/estado`, { params });
  }

  // Solo indica el evento: el servidor resuelve el WABA, token y muestra.
  solicitarPlantillaVideo(
    evento: string, profesionalId: string | null = null,
    estilo: EstiloAutomatizacion | null = null, modalidad: "Presencial" | "Virtual" | null = null
  ): Observable<EstadoPlantillaWhatsAppRespuesta> {
    return this.http.post<EstadoPlantillaWhatsAppRespuesta>(
      `${this.apiPlantillasBaseUrl}/instalar-video`, { evento, profesionalId, estilo, modalidad });
  }

  constructor(
    private http:
      HttpClient
  ) {}

// =====================================================
// WHATSAPP - INICIAR CONEXIÓN CON META
// =====================================================

iniciarConexionWhatsAppMeta(
  profesionalId: string | null = null
): Observable<IniciarWhatsAppOAuthRespuesta> {

  return this.http
    .post<IniciarWhatsAppOAuthRespuesta>(
      `${this.apiWhatsAppBaseUrl}/oauth/iniciar`,
      {
        profesionalId
      }
    );
}
  // =====================================================
  // WHATSAPP - OBTENER CONFIGURACIÓN
  //
  // null:
  // organización general
  //
  // GUID:
  // profesional específico
  // =====================================================

  obtenerConfiguracionWhatsApp(
    profesionalId:
      string | null = null
  ): Observable<WhatsAppConfiguracionRespuesta> {

    let params =
      new HttpParams();


    if (profesionalId) {
      params =
        params.set(
          'profesionalId',
          profesionalId
        );
    }


    return this.http
      .get<WhatsAppConfiguracionRespuesta>(
        `${this.apiWhatsAppBaseUrl}/configuracion`,
        {
          params
        }
      );
  }


  // =====================================================
  // WHATSAPP - GUARDAR
  // =====================================================

  guardarConfiguracionWhatsApp(
    payload:
      GuardarWhatsAppConfiguracionPayload
  ): Observable<GuardarWhatsAppConfiguracionRespuesta> {

    return this.http
      .put<GuardarWhatsAppConfiguracionRespuesta>(
        `${this.apiWhatsAppBaseUrl}/configuracion`,
        payload
      );
  }


  // =====================================================
  // WHATSAPP - DESCONECTAR
  // =====================================================

  desconectarWhatsApp(
    profesionalId:
      string | null = null
  ): Observable<DesconectarWhatsAppRespuesta> {

    let params =
      new HttpParams();


    if (profesionalId) {
      params =
        params.set(
          'profesionalId',
          profesionalId
        );
    }


    return this.http
      .delete<DesconectarWhatsAppRespuesta>(
        `${this.apiWhatsAppBaseUrl}/configuracion`,
        {
          params
        }
      );
  }


  // =====================================================
  // WHATSAPP - PRUEBA DE CONFIGURACIÓN REAL
  //
  // Usa:
  // profesional → fallback organización
  // =====================================================

  probarWhatsApp(
    numeroDestino: string,
    profesionalId:
      string | null = null,
    nombreTemplate:
      string = 'hello_world',
    codigoIdioma:
      string = 'en_US'
  ): Observable<WhatsAppPruebaRespuesta> {

    return this.http
      .post<WhatsAppPruebaRespuesta>(
        `${this.apiWhatsAppBaseUrl}/prueba-organizacion`,
        {
          profesionalId,
          numeroDestino,
          nombreTemplate,
          codigoIdioma
        }
      );
  }


  // =====================================================
  // R2 - VIDEO
  // =====================================================

  subirVideoAutomatizacion(
    archivo: File
  ): Observable<SubirVideoAutomatizacionRespuesta> {

    const formData =
      new FormData();


    formData.append(
      'archivo',
      archivo
    );


    return this.http
      .post<SubirVideoAutomatizacionRespuesta>(
        `${this.apiR2BaseUrl}/automatizaciones/video`,
        formData
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - LISTAR
  // =====================================================

  listar():
    Observable<Automatizacion[]> {

    return this.http
      .get<Automatizacion[]>(
        this.apiBaseUrl
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - OBTENER
  // =====================================================

  obtener(
    id: string
  ): Observable<Automatizacion> {

    return this.http
      .get<Automatizacion>(
        `${this.apiBaseUrl}/${id}`
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - CREAR
  // =====================================================

  crear(
    payload:
      GuardarAutomatizacionPayload
  ): Observable<any> {

    return this.http
      .post(
        this.apiBaseUrl,
        payload
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - ACTUALIZAR
  // =====================================================

  actualizar(
    id: string,
    payload:
      GuardarAutomatizacionPayload
  ): Observable<any> {

    return this.http
      .put(
        `${this.apiBaseUrl}/${id}`,
        payload
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - DESACTIVAR
  // =====================================================

  desactivar(
    id: string
  ): Observable<any> {

    return this.http
      .delete(
        `${this.apiBaseUrl}/${id}`
      );
  }


  // =====================================================
  // AUTOMATIZACIONES - PRUEBA TURNO CREADO
  //
  // null:
  // prueba organización
  //
  // GUID:
  // prueba profesional + fallback
  // =====================================================

  probarTurnoCreado(
    numeroDestino: string,
    profesionalId:
      string | null = null
  ): Observable<any> {

    let params =
      new HttpParams();


    if (profesionalId) {
      params =
        params.set(
          'profesionalId',
          profesionalId
        );
    }


    return this.http
      .post(
        `${this.apiBaseUrl}/probar-turno-creado`,
        {
          numeroDestino
        },
        {
          params
        }
      );
  }

  
  // =====================================================
  // WHATSAPP - FINALIZAR AUTORIZACIÓN META
  // =====================================================

  // =====================================================
  // WHATSAPP - FINALIZAR AUTORIZACIÓN META
  // =====================================================

  finalizarConexionWhatsAppMeta(
    code: string,
    state: string,
    wabaId: string | null,
    phoneNumberId: string | null,
    evento: string | null
  ): Observable<FinalizarWhatsAppOAuthRespuesta> {

    return this.http
      .post<FinalizarWhatsAppOAuthRespuesta>(
        `${this.apiWhatsAppBaseUrl}/oauth/finalizar`,
        {
  code,
  state,
  businessAccountId: wabaId,
  phoneNumberId,
  evento
}
      );
  }


}