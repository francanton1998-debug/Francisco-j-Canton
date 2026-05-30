import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload, Camera, RefreshCw, Sparkles, FileText, 
  AlertCircle, ChevronRight, Zap, CheckCircle 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentType, ScanStep } from '../types';
import { convertFileToBase64Image, formatFileSize } from '../utils/fileHelpers';

interface ScannerFormProps {
  onDigitalize: (data: { imageBase64: string; mimeType: string; docTypeHint: DocumentType; model: string; fileName: string; fileSize: string }) => Promise<void>;
  isProcessing: boolean;
  scanSteps: ScanStep[];
}

const DOCUMENT_TYPES: { value: DocumentType; label: string; desc: string }[] = [
  { value: 'Autodetectar', label: 'Autodetectar', desc: 'Permitir que la IA identifique el tipo' },
  { value: 'Factura', label: 'Factura', desc: 'Comprobantes fiscales de compra o venta' },
  { value: 'Remito', label: 'Remito', desc: 'Documentos de entrega de mercadería' },
  { value: 'Presupuesto', label: 'Presupuesto', desc: 'Estimaciones de costos y cotizaciones' },
  { value: 'Recibo', label: 'Recibo', desc: 'Comprobantes de cobro o pago' },
  { value: 'Planilla', label: 'Planilla', desc: 'Cuadros, listas, tablas o inventarios' },
  { value: 'Informe', label: 'Informe', desc: 'Documentos, memorándums o reportes' },
  { value: 'Nota', label: 'Nota', desc: 'Notas generales, actas o anotaciones' },
  { value: 'Otro', label: 'Otro / General', desc: 'Cualquier otro papel o archivo' }
];

const MODELS = [
  { value: 'servidor-default', label: 'Predeterminado de Servidor (Vercel/.env)', desc: 'Utiliza de forma automática el modelo especificado en la variable de entorno GEMINI_MODEL.', badge: 'Entorno' },
  { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', desc: 'Modelo insignia actual. Balance óptimo entre velocidad, costo y precisión para digitalizaciones estructuradas.', badge: 'Recomendado' },
  { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', desc: 'Modelo premium para digitalizaciones sumamente densas, tablas hiper-complejas o PDFs multipágina.', badge: 'Máxima Calidad' },
  { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash', desc: 'Modelo de latencia ultra baja para extracciones instantáneas de texto y campos clave.', badge: 'Ultra Veloz' }
];

export default function ScannerForm({ onDigitalize, isProcessing, scanSteps }: ScannerFormProps) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [processedBase64, setProcessedBase64] = useState<string | null>(null);
  const [processedMimeType, setProcessedMimeType] = useState<string | null>(null);
  
  const [docTypeHint, setDocTypeHint] = useState<DocumentType>('Autodetectar');
  const [selectedModel, setSelectedModel] = useState<string>('servidor-default');
  
  const [pdfProgress, setPdfProgress] = useState<number>(0);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Estados de cámara en vivo
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Detener cámara al desmontar
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    setErrorText(null);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorText(null);
    if (e.target.files && e.target.files[0]) {
      await processSelectedFile(e.target.files[0]);
    }
  };

  const processSelectedFile = async (file: File) => {
    // Validar tipo
    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf';
    
    if (!isImage && !isPdf) {
      setErrorText("El archivo debe ser una imagen (PNG, JPG, WEBP) o un archivo de tipo PDF.");
      return;
    }

    if (isCameraActive) {
      stopCamera();
    }

    setSelectedFile(file);
    setPdfProgress(0);

    try {
      // Si es imagen, hacemos una vista previa rápida local instantánea
      if (isImage) {
        setFilePreview(URL.createObjectURL(file));
      } else {
        // En PDF se mostrará un ícono elegante y el loader de renderizado de canvas
        setFilePreview(null);
      }

      const result = await convertFileToBase64Image(file, (percent) => {
        setPdfProgress(percent);
      });

      setProcessedBase64(result.base64);
      setProcessedMimeType(result.mimeType);
      
      // Si era PDF, guardamos la imagen JPEG parseada para poder previsualizarla en miniatura
      if (isPdf) {
        setFilePreview(`data:image/jpeg;base64,${result.base64}`);
      }
    } catch (err: any) {
      setErrorText(err.message || "No se pudo leer el archivo seleccionado.");
      setSelectedFile(null);
      setFilePreview(null);
      setProcessedBase64(null);
    }
  };

  // Funciones de Cámara
  const startCamera = async () => {
    setErrorText(null);
    setSelectedFile(null);
    setFilePreview(null);
    setProcessedBase64(null);
    setIsCameraActive(true);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment', // Preferir trasera en móviles
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      });
      
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error("Error activando cámara:", err);
      setErrorText("No se pudo acceder a la cámara. Por favor asegúrate de otorgar permisos de cámara o sube un archivo.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      
      const context = canvas.getContext('2d');
      if (context) {
        // Dibujar el frame del video en el lienzo temporal
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Convertir a JPEG de alta fidelidad
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setFilePreview(dataUrl);
        
        const base64Clean = dataUrl.split(',')[1];
        setProcessedBase64(base64Clean);
        setProcessedMimeType('image/jpeg');
        
        // Crear un objeto File ficticio para la metadata de la UI
        const timestamp = new Date().toLocaleTimeString().replace(/:/g, '-');
        const simulatedFile = new File([], `captura_camara_${timestamp}.jpg`, { type: 'image/jpeg' });
        setSelectedFile(simulatedFile);
        
        stopCamera();
      }
    }
  };

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!processedBase64 || !processedMimeType || !selectedFile) return;

    onDigitalize({
      imageBase64: processedBase64,
      mimeType: processedMimeType,
      docTypeHint,
      model: selectedModel === 'servidor-default' ? '' : selectedModel,
      fileName: selectedFile.name,
      fileSize: selectedFile.size > 0 ? formatFileSize(selectedFile.size) : 'Captura de Cámara'
    });
  };

  const activeStep = scanSteps.find(s => s.status === 'active');

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-xl shadow-slate-100/40 p-6 md:p-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand-red" />
            Cargar o Capturar Archivo
          </h2>
          <p className="text-sm text-slate-500">Sube una foto, un archivo PDF o captura con la cámara de tu dispositivo</p>
        </div>
        
        <div className="flex gap-2">
          {!isCameraActive ? (
            <button
              id="btn-active-cam"
              type="button"
              onClick={startCamera}
              disabled={isProcessing}
              className="px-4 py-2 bg-brand-red-light hover:bg-[#ffebeb] text-brand-red rounded-lg text-sm font-medium transition flex items-center gap-2 disabled:opacity-50"
            >
              <Camera className="w-4 h-4" />
              Escanear con Cámara
            </button>
          ) : (
            <button
              id="btn-stop-cam"
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-medium transition"
            >
              Cancelar Cámara
            </button>
          )}
        </div>
      </div>

      {errorText && (
        <div className="mb-6 p-4 bg-rose-50 border border-rose-100 text-rose-800 rounded-xl text-sm flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>{errorText}</div>
        </div>
      )}

      <form onSubmit={handleScanSubmit} className="space-y-6">
        
        {/* Zona Interactiva de Archivo / Cámara en Vivo */}
        <div className="relative">
          <AnimatePresence mode="wait">
            {/* 1. Modo Webcam Activa */}
            {isCameraActive && (
              <motion.div 
                key="camera"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="relative overflow-hidden rounded-xl bg-slate-950 border border-slate-800 flex flex-col items-center justify-center min-h-[350px] aspect-[4/3] max-h-[420px] mx-auto"
              >
                <video 
                  ref={videoRef}
                  autoPlay
                  playsInline
                  className="w-full h-full object-cover rounded-xl"
                  id="webcam-preview"
                />
                
                <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 to-transparent flex flex-col items-center gap-2">
                  <div className="text-xs text-slate-300 font-mono tracking-wide bg-slate-900/60 backdrop-blur-md px-2.5 py-1 rounded-sm border border-slate-800/20 mb-1">
                    CÁMARA TRASERA PREFERIDA (MOBILE RESPONSIVE)
                  </div>
                  <button
                    id="btn-capture"
                    type="button"
                    onClick={capturePhoto}
                    className="w-16 h-16 bg-white hover:bg-slate-100 text-slate-950 active:scale-95 rounded-full border-4 border-slate-700 flex items-center justify-center shadow-lg transition-transform"
                    title="Capturar Foto"
                  >
                    <div className="w-10 h-10 bg-brand-red rounded-full flex items-center justify-center">
                      <Camera className="w-5 h-5 text-white" />
                    </div>
                  </button>
                </div>
              </motion.div>
            )}

            {/* 2. Drag and Drop o Archivo ya seleccionado */}
            {!isCameraActive && (
              <motion.div
                key="uploader"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                onClick={() => !filePreview && fileInputRef.current?.click()}
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors relative min-h-[220px] flex flex-col items-center justify-center ${
                  dragActive ? 'border-brand-red bg-brand-red-light' : 'border-slate-200 hover:border-brand-red bg-slate-50/30'
                } ${filePreview ? 'bg-white p-4 !border-solid border-slate-100 shadow-inner' : ''}`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  accept="image/*,application/pdf"
                  className="hidden"
                  id="input-file"
                />

                {filePreview ? (
                  <div className="w-full space-y-4">
                    <div className="relative mx-auto max-h-[300px] overflow-hidden rounded-lg max-w-[400px] border border-slate-100 flex items-center justify-center bg-slate-100">
                      <img 
                        src={filePreview} 
                        alt="Vista previa" 
                        className="w-full h-auto object-contain max-h-[300px]"
                      />
                      
                      {/* Badge sobre papel cargado */}
                      <div className="absolute top-2 right-2 bg-brand-red text-white text-xs px-2.5 py-1 font-medium rounded-full shadow flex items-center gap-1">
                        <CheckCircle className="w-3.5 h-3.5" />
                        Imagen Lista
                      </div>
                    </div>
                    
                    <div className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-left max-w-lg mx-auto">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-brand-red-light text-brand-red rounded-lg shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{selectedFile?.name}</p>
                          <p className="text-xs text-slate-500">
                            {selectedFile ? formatFileSize(selectedFile.size) : 'Calculando...'}
                          </p>
                        </div>
                      </div>
                      
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFile(null);
                          setFilePreview(null);
                          setProcessedBase64(null);
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        title="Eliminar archivo"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-12 h-12 bg-brand-red-light text-brand-red rounded-2xl flex items-center justify-center mx-auto shadow-md shadow-brand-red-light/45">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-brand-red font-semibold hover:underline">Haz clic para subir un archivo</span> o arrástralo aquí
                    </div>
                    <p className="text-xs text-slate-400">PDF, PNG, JPG, JPEG o WEBP (el PDF se convierte automáticamente a imagen en el navegador)</p>
                  </div>
                )}

                {/* Loader de renderizado PDF.js */}
                {selectedFile && selectedFile.type === 'application/pdf' && !processedBase64 && (
                  <div className="absolute inset-0 bg-white/95 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center p-6 text-center z-10">
                    <div className="p-3 bg-brand-red-light text-brand-red rounded-full animate-pulse mb-3">
                      <FileText className="w-8 h-8" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">Renderizando PDF a Imagen</p>
                    <p className="text-xs text-slate-500 mb-4">Iniciando motor de renderizado PDF.js client-side...</p>
                    
                    <div className="w-full max-w-xs bg-slate-100 rounded-full h-2.5 overflow-hidden">
                      <div 
                        className="bg-brand-red h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${pdfProgress}%` }}
                      ></div>
                    </div>
                    <span className="text-xs font-medium text-slate-600 mt-1.5">{pdfProgress}%</span>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Panel de Configuración de Digitalización */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          
          {/* Columna Izquierda: Tipo sugerido de documento */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <span>Sugerir Tipo de Documento (Hint)</span>
              <span className="text-xs font-normal text-slate-400">(Opcional)</span>
            </label>
            <div className="relative">
              <select
                id="select-doc-type"
                value={docTypeHint}
                onChange={(e) => setDocTypeHint(e.target.value as DocumentType)}
                disabled={isProcessing}
                className="w-full bg-slate-50 hover:bg-slate-100/50 border border-slate-200 hover:border-slate-300 text-slate-800 py-2.5 pl-3 pr-8 rounded-xl text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red cursor-pointer disabled:opacity-50"
              >
                {DOCUMENT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label} — {type.desc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Columna Derecha: Selección de Modelo */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
              <span>Modelo de Inteligencia Artificial (Gemini)</span>
            </label>
            <div className="relative">
              <select
                id="select-ai-model"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                disabled={isProcessing}
                className="w-full bg-slate-50 hover:bg-slate-100/50 border border-slate-200 hover:border-slate-300 text-slate-800 py-2.5 pl-3 pr-8 rounded-xl text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-brand-red/20 focus:border-brand-red cursor-pointer disabled:opacity-50"
              >
                {MODELS.map((model) => (
                  <option key={model.value} value={model.value}>
                    {model.label} ({model.badge})
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-500">
              {MODELS.find(m => m.value === selectedModel)?.desc}
            </p>
          </div>

        </div>

        {/* Botón de Envío / Estado de Carga */}
        <div className="pt-4 border-t border-slate-50">
          <AnimatePresence mode="wait">
            {isProcessing ? (
              <motion.div 
                key="loader"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-brand-red-light border border-brand-red-border rounded-xl p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-brand-red flex items-center justify-center animate-spin">
                      <RefreshCw className="w-4 h-4 text-white" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {activeStep ? activeStep.label : 'Enviando a Gemini...'}
                      </p>
                      <p className="text-xs text-slate-500">Esto suele tomar entre 4 y 7 segundos.</p>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-brand-red bg-brand-red-light px-2.5 py-1 rounded-full border border-brand-red-border/30">
                    Procesando...
                  </div>
                </div>

                {/* Barra de Progreso Simulada de Pasos */}
                <div className="grid grid-cols-5 gap-2 pt-1">
                  {scanSteps.map((step, idx) => {
                    const status = step.status;
                    return (
                      <div key={idx} className="flex flex-col gap-1.5">
                        <div className={`h-1.5 rounded-full transition-colors duration-300 ${
                          status === 'completed' ? 'bg-brand-red' :
                          status === 'active' ? 'bg-brand-red/50 animate-pulse' : 'bg-slate-200'
                        }`} />
                        <span className={`text-[10px] text-center truncate ${
                          status === 'active' ? 'text-brand-red font-medium' :
                          status === 'completed' ? 'text-slate-600' : 'text-slate-400'
                        }`}>
                          {step.id === 'rendering_pdf' ? 'Renderizado' :
                           step.id === 'calling_api' ? 'Gemini AI' :
                           step.id === 'parsing' ? 'Formato' :
                           step.id === 'done' ? 'Listo' : 'Inicio'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            ) : (
              <motion.button
                key="btn-submit"
                id="btn-scan-submit"
                type="submit"
                disabled={!processedBase64}
                whileActive={{ scale: 0.99 }}
                className={`w-full py-3.5 pr-4 pl-4 rounded-xl font-semibold text-sm transition-all focus:outline-none focus:ring-4 focus:ring-brand-red/20 shadow-lg flex items-center justify-center gap-2 ${
                  processedBase64 
                    ? 'bg-brand-red hover:bg-brand-red-hover text-white shadow-brand-red-light/50' 
                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed shadow-none'
                }`}
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>Digitalizar Comprobante con Gemini</span>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

      </form>
    </div>
  );
}
