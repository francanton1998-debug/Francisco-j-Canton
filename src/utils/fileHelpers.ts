/**
 * Formatea el tamaño del archivo de bytes a un string legible (KB o MB)
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Convierte un archivo de imagen o PDF a Base64.
 * Si es PDF, renderiza la primera página utilizando PDF.js en el cliente
 * y devuelve la imagen renderizada en JPEG para el procesamiento multimodal.
 * 
 * @param file Archivo cargado (Image o PDF)
 * @param onProgress Callback opcional para reportar progreso
 */
export async function convertFileToBase64Image(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ base64: string; mimeType: string }> {
  return new Promise(async (resolve, reject) => {
    // Si es un archivo PDF de tipo de datos MIME
    if (file.type === 'application/pdf') {
      try {
        if (onProgress) onProgress(10);
        const reader = new FileReader();
        
        reader.onload = async function () {
          try {
            if (onProgress) onProgress(30);
            const typedarray = new Uint8Array(this.result as ArrayBuffer);
            
            // Acceder a pdfjsLib inyectada globalmente mediante index.html
            const pdfjsLib = (window as any).pdfjsLib;
            if (!pdfjsLib) {
              throw new Error("La librería PDF.js no se cargó correctamente. Por favor, recarga y reintenta.");
            }
            
            if (onProgress) onProgress(45);
            // Cargar el documento PDF
            const loadingTask = pdfjsLib.getDocument({ data: typedarray });
            const pdf = await loadingTask.promise;
            
            if (onProgress) onProgress(60);
            
            // Renderizar la primera página (página 1)
            const page = await pdf.getPage(1);
            
            // Renderizar a un canvas con buen nivel de detalle (factor de escala 1.8)
            const scale = 1.8;
            const viewport = page.getViewport({ scale });
            
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            const context = canvas.getContext('2d');
            
            if (!context) {
              throw new Error("No se pudo inicializar el contexto 2D del Canvas.");
            }
            
            if (onProgress) onProgress(80);
            
            // Renderizar contenido
            const renderContext = {
              canvasContext: context,
              viewport: viewport
            };
            
            await page.render(renderContext).promise;
            if (onProgress) onProgress(95);
            
            // Obtener compresión JPEG de calidad alta (0.85) para optimizar el tamaño de transferencia
            const base64DataUrl = canvas.toDataURL('image/jpeg', 0.85);
            // Extraer solo la parte base64 (removiendo el header data:image/jpeg;base64,)
            const base64Clean = base64DataUrl.split(',')[1];
            
            resolve({
              base64: base64Clean,
              mimeType: 'image/jpeg'
            });
          } catch (err) {
            reject(new Error(`Fallo al procesar el PDF: ${err instanceof Error ? err.message : String(err)}`));
          }
        };

        reader.onerror = () => reject(new Error("Error de lectura del archivo PDF."));
        reader.readAsArrayBuffer(file);
      } catch (err) {
        reject(err);
      }
    } 
    // Si ya es una imagen directa
    else if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      if (onProgress) onProgress(20);
      
      reader.onload = () => {
        if (onProgress) onProgress(90);
        const dataUrl = reader.result as string;
        const mimeType = file.type;
        const base64Clean = dataUrl.split(',')[1];
        resolve({
          base64: base64Clean,
          mimeType
        });
      };
      
      reader.onerror = () => reject(new Error("Error de lectura del archivo de imagen."));
      reader.readAsDataURL(file);
    } else {
      reject(new Error("Tipo de archivo no soportado. Debe ser una imagen o PDF."));
    }
  });
}
