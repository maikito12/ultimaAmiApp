export type TipoListadoPaciente = 'todos' | 'propios' | 'compartidos' | 'recibidos' | 'enviados';

export interface PacienteListadoUnificadoFiltro {
  page: number;
  pageSize: number;
  search?: string;
  tipo: TipoListadoPaciente;
}

export interface PacienteListadoUnificado {
  id: string;
  pacienteLocalId: string | null;
  nombre: string;
  apellido: string;
  dni: string | null;
  email: string | null;
  telefono: string | null;
  obraSocial: string | null;
  esPacientePropio: boolean;
  tieneHistoriaCompartida: boolean;
  cantidadHistoriasCompartidas: number;
  tieneHistoriaEnviada: boolean;
  cantidadHistoriasEnviadas: number;
  cantidadProfesionalesDestinatarios: number;
  puedeIncorporar: boolean;
}

export interface PacientesListadoUnificadoResultado {
  items: PacienteListadoUnificado[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  totalPropios: number;
  totalCompartidos: number;
  totalRecibidos: number;
  totalEnviados: number;
}
