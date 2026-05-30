/**
 * Tipos de documentos soportados formalmente
 */
export type DocumentType = 
  | 'Autodetectar'
  | 'Factura'
  | 'Remito'
  | 'Presupuesto'
  | 'Recibo'
  | 'Planilla'
  | 'Informe'
  | 'Nota'
  | 'Otro';

/**
 * Interface del resultado del digitalizador multimodal
 */
export interface DigitalizationResult {
  tipoDocumento: string;
  textoPlano: string;
  jsonDoc: Record<string, any>;
  csvDoc: string;
  modelUsed: string;
  processedAt: string;
  fileName: string;
  fileSize: string;
  thumbnail: string; // Base64 thumbnail para el preview de historial
}

/**
 * Opciones para los modelos multimodales
 */
export interface ModelOption {
  value: string;
  label: string;
  description: string;
}

/**
 * Pasos del estado de digitalización para informar al usuario de forma clara
 */
export interface ScanStep {
  id: 'idle' | 'rendering_pdf' | 'compressing' | 'calling_api' | 'parsing' | 'done' | 'error';
  label: string;
  status: 'pending' | 'active' | 'completed' | 'failed';
}
