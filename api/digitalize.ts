import { GoogleGenAI, Type } from "@google/genai";

// Inicialización diferida del cliente Gemini para evitar dependencias fallidas en arranque
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("La clave de API de Gemini (GEMINI_API_KEY) no está configurada como variable de entorno.");
    }
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

/**
 * Handler de digitalización para Vercel Serverless Functions y Express
 */
export default async function handler(req: any, res: any) {
  // Asegurarse de que sea método POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Solo se acepta POST.' });
  }

  try {
    const { imageBase64, mimeType, docTypeHint, model } = req.body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'Falta la imagen codificada en Base64 en el cuerpo de la solicitud.' });
    }

    const ai = getAiClient();
    
    // Si el usuario especifica un modelo, se usa; en su defecto se usa la variable GEMINI_MODEL u un fallback seguro
    const selectedModel = model || process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    console.log(`[API] Digitalizando documento de tipo ${docTypeHint || 'Autodetectar'} usando ${selectedModel}`);

    // Construcción de instrucciones especializadas para digitalizar con alta fidelidad
    const systemInstruction = `Eres un sistema experto y ultra preciso de digitalización de documentos (facturas, remitos, notas, presupuestos, informes, recibos, planillas, etc.).
Tu misión es extraer toda la información disponible en la imagen y estructurarla en 3 formatos complementarios indispensables:
1. TEXTO PLANO: Una transcripción limpia, legible y bien formateada de todo el texto visible, manteniendo la jerarquía visual del documento (títulos, secciones, subtotales, totales).
2. JSON: Un objeto de base de datos JSON estructurado, dinámico y autoexplicativo que capture de forma inteligente todos los pares clave-valor relevantes (líneas de ítems, emisor, receptor, fechas, totales, impuestos, números de documento, etc.). Los nombres de las claves deben ser en español de ser posible y estar bien normalizados.
3. CSV o TSV: Una representación tabular. Si el documento contiene una tabla principal de ítems o planillas, debes transcribirla a filas y columnas delimitadas por comas (CSV) o tabulaciones (TSV). Si es un documento de tipo clave-valor o texto continuo sin tablas claras, genera una tabla relacional de claves y valores con columnas claras (ej: "Clave","Valor Extracted").

Tu respuesta DEBE coincidir estrictamente con el siguiente esquema JSON de retorno. No incluyas explicaciones adicionales fuera del esquema JSON, mantén la rigidez sintáctica.`;

    const userPrompt = `Por favor, analiza la imagen adjunta e interpreta su estructura.
Información del contexto del usuario:
- Tipo sugerido del documento: ${docTypeHint || 'Autodetectar'}
Extrae toda la información con el mayor nivel de detalle posible y rellena el esquema JSON estructurado.`;

    const imagePart = {
      inlineData: {
        mimeType: mimeType || 'image/jpeg',
        data: imageBase64,
      },
    };

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents: [
        imagePart,
        { text: userPrompt },
      ],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tipoDocumento: {
              type: Type.STRING,
              description: "El tipo de documento identificado formalmente (ej. Factura, Remito, Recibo, Presupuesto, Nota de venta, Planilla, Informe, Nota general)."
            },
            textoPlano: {
              type: Type.STRING,
              description: "Transcripción fiel, legible y altamente estructurada en formato de texto plano con espaciados lógicos."
            },
            jsonDoc: {
              type: Type.STRING,
              description: "Un string JSON perfectamente válido que encapsula todo el objeto de datos del documento de forma anidada y semántica."
            },
            csvDoc: {
              type: Type.STRING,
              description: "Contenido completo en formato CSV o TSV correspondiente a las tablas del informe o ítems principales de facturas/recibos."
            }
          },
          required: ["tipoDocumento", "textoPlano", "jsonDoc", "csvDoc"]
        }
      }
    });

    const responseText = response.text;
    if (!responseText) {
      throw new Error("No se recibió respuesta del servicio cognitivo de Gemini.");
    }

    // Parsear el retorno JSON principal
    const data = JSON.parse(responseText);

    // Parsear jsonDoc como un objeto JSON real en lugar de string de vuelta al cliente
    let parsedJsonDoc = null;
    try {
      parsedJsonDoc = JSON.parse(data.jsonDoc);
    } catch (parseErr) {
      console.warn("La respuesta jsonDoc no pudo ser parseada recursivamente, se devuelve como string:", data.jsonDoc);
      parsedJsonDoc = { raw_text: data.jsonDoc };
    }

    return res.status(200).json({
      tipoDocumento: data.tipoDocumento,
      textoPlano: data.textoPlano,
      jsonDoc: parsedJsonDoc,
      csvDoc: data.csvDoc,
      modelUsed: selectedModel
    });

  } catch (err: any) {
    console.error("[API ERROR] Error en el procesamiento del digitalizador:", err);
    return res.status(500).json({
      error: "Error interno al procesar el documento con el modelo Gemini.",
      details: err.message || "Error desconocido en el servidor de inteligencia artificial."
    });
  }
}
