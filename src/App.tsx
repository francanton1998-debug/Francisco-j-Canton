import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  HelpCircle, 
  ArrowRight, 
  CornerDownRight, 
  AlertCircle, 
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ScanStep, DocumentType } from './types';

// Componentes modulares
import ScannerForm from './components/ScannerForm';
import ResultVisualizer from './components/ResultVisualizer';
import AuthScreen from './components/AuthScreen';
import UserBar from './components/UserBar';
import DocumentHistoryList from './components/DocumentHistoryList';

// Configuración de base de datos y utilidades
import { isFirebaseConfigured } from './firebase';
import { 
  fetchUserDocuments, 
  saveDocument, 
  deleteUserDocument, 
  updateDocumentCategory, 
  normalizeCategory,
  DB_Document 
} from './services/db_service';

const INITIAL_STEPS: ScanStep[] = [
  { id: 'idle', label: 'Carga de Archivo', status: 'completed' },
  { id: 'rendering_pdf', label: 'Procesamiento de PDF', status: 'pending' },
  { id: 'calling_api', label: 'Modelos de Gemini AI', status: 'pending' },
  { id: 'parsing', label: 'Generación de Formatos', status: 'pending' },
  { id: 'done', label: 'Completado', status: 'pending' }
];

// Función para crear una miniatura de imagen ultra liviana para la previsualización del historial
async function createMiniThumbnail(base64Image: string, mimeType: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const maxDim = 80;
      let w = img.width;
      let h = img.height;
      if (w > h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      } else {
        resolve(`data:${mimeType};base64,${base64Image}`);
      }
    };
    img.onerror = () => {
      resolve('');
    };
    img.src = `data:${mimeType};base64,${base64Image}`;
  });
}

export default function App() {
  const [user, setUser] = useState<{ uid: string; email: string; displayName: string; photoURL?: string; isDemo?: boolean } | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  
  const [documents, setDocuments] = useState<DB_Document[]>([]);
  const [activeDoc, setActiveDoc] = useState<DB_Document | null>(null);
  
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [scanSteps, setScanSteps] = useState<ScanStep[]>(INITIAL_STEPS);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('todos');

  // Cargar documentos del usuario desde el backend de base de datos
  const loadDocuments = async (uid: string) => {
    try {
      const docs = await fetchUserDocuments(uid);
      setDocuments(docs);
      if (docs.length > 0) {
        setActiveDoc(prev => {
          if (prev) {
            const found = docs.find(d => d.id === prev.id);
            return found || docs[0];
          }
          return docs[0];
        });
      } else {
        setActiveDoc(null);
      }
    } catch (err: any) {
      console.error("Error al cargar documentos del usuario:", err);
    }
  };

  // Inicializar estado de login y sesión
  useEffect(() => {
    // Si Firebase está listo, montar el observer real de Firebase Auth
    if (isFirebaseConfigured) {
      const { auth } = require('./firebase');
      const unsubscribe = auth.onAuthStateChanged(async (firebaseUser: any) => {
        setIsAuthLoading(true);
        if (firebaseUser) {
          const loggedUser = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || 'Usuario de Google',
            photoURL: firebaseUser.photoURL || ''
          };
          setUser(loggedUser);
          await loadDocuments(loggedUser.uid);
        } else {
          setUser(null);
          setDocuments([]);
          setActiveDoc(null);
        }
        setIsAuthLoading(false);
      });
      return () => unsubscribe();
    } else {
      // Modo Demo de Fallback Local
      const isDemoSessionActive = localStorage.getItem('demo_session_active') === 'true';
      if (isDemoSessionActive) {
        const demoUser = {
          uid: 'demo_user_invitado',
          email: 'invitado@crucianelli.com',
          displayName: 'Invitado Crucianelli',
          isDemo: true
        };
        setUser(demoUser);
        loadDocuments(demoUser.uid);
      }
      setIsAuthLoading(false);
    }
  }, []);

  // Manejo de Inicio de Sesión de Demostración
  const handleSignInMock = () => {
    const demoUser = {
      uid: 'demo_user_invitado',
      email: 'invitado@crucianelli.com',
      displayName: 'Invitado Crucianelli',
      isDemo: true
    };
    localStorage.setItem('demo_session_active', 'true');
    setUser(demoUser);
    loadDocuments(demoUser.uid);
  };

  // Manejo de Logout de Sesión
  const handleLogout = () => {
    localStorage.removeItem('demo_session_active');
    setUser(null);
    setDocuments([]);
    setActiveDoc(null);
  };

  // Manejo del Login de Google Exitoso
  const handleSignInSuccess = (userData: any) => {
    setUser(userData);
    loadDocuments(userData.uid);
  };

  // Digitalizar y estructurar archivo
  const handleDigitalize = async (data: { 
    imageBase64: string; 
    mimeType: string; 
    docTypeHint: DocumentType; 
    model: string; 
    fileName: string; 
    fileSize: string 
  }) => {
    if (!user) return;
    setIsProcessing(true);
    setErrorText(null);
    
    const steps: ScanStep[] = [
      { id: 'idle', label: 'Sincronizando archivo', status: 'completed' },
      { id: 'rendering_pdf', label: 'Procesamiento de PDF', status: data.fileName.endsWith('.pdf') ? 'active' : 'completed' },
      { id: 'calling_api', label: 'Conectando con Gemini...', status: data.fileName.endsWith('.pdf') ? 'pending' : 'active' },
      { id: 'parsing', label: 'Análisis de Formatos', status: 'pending' },
      { id: 'done', label: 'Listo', status: 'pending' }
    ];
    setScanSteps(steps);

    // Timeout visual
    await new Promise((r) => setTimeout(r, 600));

    try {
      setScanSteps(prev => prev.map(s => {
        if (s.id === 'rendering_pdf') return { ...s, status: 'completed' };
        if (s.id === 'calling_api') return { ...s, status: 'active' };
        return s;
      }));

      // Petición al backend
      const response = await fetch('/api/digitalize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: data.imageBase64,
          mimeType: data.mimeType,
          docTypeHint: data.docTypeHint !== 'Autodetectar' ? data.docTypeHint : undefined,
          model: data.model
        })
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || errJson.details || `Error en el servidor de IA (${response.status})`);
      }

      const responseData = await response.json();

      setScanSteps(prev => prev.map(s => {
        if (s.id === 'calling_api') return { ...s, status: 'completed' };
        if (s.id === 'parsing') return { ...s, status: 'active' };
        return s;
      }));

      // Miniatura
      const thumbnail = await createMiniThumbnail(data.imageBase64, data.mimeType);

      // Normalizar categoría interpretada a la oficial exigida
      const officialCategory = normalizeCategory(responseData.tipoDocumento);

      // Guardar en la DB (Firestore/LocalStorage)
      const savedDoc = await saveDocument({
        userId: user.uid,
        texto: responseData.textoPlano,
        jsonDoc: responseData.jsonDoc,
        csvDoc: responseData.csvDoc,
        fecha: new Date().toISOString(),
        nombreArchivo: data.fileName,
        fileSize: data.fileSize,
        categoria: officialCategory,
        modeloUsado: responseData.modelUsed || 'Gemini',
        thumbnail
      });

      setScanSteps(prev => prev.map(s => {
        if (s.id === 'parsing') return { ...s, status: 'completed' };
        if (s.id === 'done') return { ...s, status: 'completed' };
        return s;
      }));

      // Refrescar lista de documentos
      await loadDocuments(user.uid);
      
      // Seleccionar el nuevo documento digitalizado
      setActiveDoc(savedDoc);

    } catch (err: any) {
      console.error(err);
      setErrorText(err.message || 'No se pudo completar la digitalización.');
      setScanSteps(prev => prev.map(s => {
        if (s.status === 'active') return { ...s, status: 'failed' };
        return s;
      }));
    } finally {
      setIsProcessing(false);
    }
  };

  // Eliminar un documento del historial por ID
  const handleDeleteDoc = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("¿Seguro que deseas eliminar permanentemente este documento del almacenamiento?")) return;

    try {
      await deleteUserDocument(docId);
      if (activeDoc?.id === docId) {
        setActiveDoc(null);
      }
      await loadDocuments(user!.uid);
    } catch (err: any) {
      alert("Error al eliminar documento de la base de datos.");
    }
  };

  // Modificar categoría del documento de la base de datos en tiempo real
  const handleCategoryChange = async (newCategory: 'facturas' | 'remitos' | 'presupuestos' | 'notas' | 'informes' | 'otros') => {
    if (!activeDoc || !user) return;
    try {
      await updateDocumentCategory(activeDoc.id, newCategory);
      // Actualizar state local
      setActiveDoc(prev => (prev ? { ...prev, categoria: newCategory } : null));
      await loadDocuments(user.uid);
    } catch (err) {
      alert("Error al actualizar la categoría del documento.");
    }
  };

  // Mostrar indicador de carga de Auth inicial
  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center font-sans text-slate-100">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-slate-750 border-t-emerald-500 animate-spin rounded-full"></div>
          <span className="text-xs font-bold text-slate-400 font-mono tracking-wider">Cargando Sistema Crucianelli...</span>
        </div>
      </div>
    );
  }

  // Si el usuario no ha iniciado sesión, mostrar AuthScreen
  if (!user) {
    return (
      <AuthScreen 
        onSignInMock={handleSignInMock} 
        onSignInSuccess={handleSignInSuccess} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans text-slate-900">
      
      {/* Header Corporativo con Estado de la sesión */}
      <header className="bg-white border-b border-slate-150 py-5 sticky top-0 z-40 shadow-sm shadow-slate-100/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-emerald-500/10">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900 tracking-tight leading-none uppercase">Digitalizador Crucianelli</h1>
              <span className="text-[11px] text-slate-500 font-medium">Bases NoSQL Conectadas • Zero-Trust</span>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 border border-emerald-250 border-emerald-200 text-emerald-700 rounded-xl flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              Servidor Activo
            </span>
          </div>
        </div>
      </header>

      {/* Barra de Perfil e Información de Base de Datos */}
      <UserBar user={user} onLogout={handleLogout} />

      {/* Contenedor Principal (Bento Grid Responsive) */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex-grow w-full space-y-8">
        
        {errorText && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-4 bg-rose-50 border border-rose-100 rounded-2xl text-rose-800 flex items-start gap-3 text-sm shadow-sm"
          >
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-semibold block">Error durante la digitalización:</span>
              <p className="text-xs text-rose-700">{errorText}. Verifica tu conexión a internet.</p>
            </div>
          </motion.div>
        )}

        {/* Bento Grid Dual Columnas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* COLUMNA IZQUIERDA: Formulario de Carga / Fotos + Info Técnica (5 columnas) */}
          <div className="lg:col-span-5 space-y-8">
            <ScannerForm 
              onDigitalize={handleDigitalize} 
              isProcessing={isProcessing} 
              scanSteps={scanSteps} 
            />

            {/* Panel de Guía de Procesos */}
            <div className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-950 p-6 shadow-xl relative overflow-hidden">
              <div className="absolute -right-6 -bottom-6 w-24 h-24 bg-emerald-600/10 rounded-full blur-2xl" />
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-mono mb-3">Guía de Digitalización</h4>
              
              <ul className="space-y-3 text-xs leading-relaxed text-slate-300">
                <li className="flex items-start gap-2.5">
                  <CornerDownRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Formato de Entorno:</strong> Al subir a Github, completa tus API keys en Vercel para conectarlo dinámicamente con tu proyecto de Firebase <strong>"digitalizacion-de-datos"</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CornerDownRight className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span><strong>Categorización Inteligente:</strong> Gemini detecta el documento, y se normaliza de forma automatizada. Puedes editarla en la visualización en caso de error.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* COLUMNA DERECHA: Visor + Historial de Base de Datos (7 columnas) */}
          <div className="lg:col-span-7 space-y-8 animate-fade-in-up">
            
            <AnimatePresence mode="wait">
              {activeDoc ? (
                <motion.div
                  key={activeDoc.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                >
                  <ResultVisualizer 
                    result={{
                      tipoDocumento: activeDoc.modeloUsado ? `${activeDoc.categoria.toUpperCase()} (${activeDoc.modeloUsado})` : activeDoc.categoria.toUpperCase(),
                      textoPlano: activeDoc.texto,
                      jsonDoc: activeDoc.jsonDoc,
                      csvDoc: activeDoc.csvDoc,
                      modelUsed: activeDoc.modeloUsado || 'Gemini',
                      processedAt: new Date(activeDoc.fecha).toLocaleString('es-AR'),
                      fileName: activeDoc.nombreArchivo,
                      fileSize: activeDoc.fileSize,
                      thumbnail: activeDoc.thumbnail,
                      categoria: activeDoc.categoria,
                      id: activeDoc.id
                    }} 
                    onCategoryChange={handleCategoryChange}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="placeholder"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="bg-white rounded-2xl border border-dashed border-slate-200 p-12 text-center flex flex-col items-center justify-center min-h-[460px]"
                >
                  <div className="w-16 h-16 bg-slate-50 text-slate-400 rounded-3xl flex items-center justify-center mb-4 border border-slate-100">
                    <BookOpen className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-1">Sin digitalizaciones activas</h3>
                  <p className="text-slate-500 text-sm max-w-sm mb-6 leading-relaxed">
                    Sube un nuevo remito, factura o presupuesto para guardarlo en la base de datos de inmediato.
                  </p>
                  
                  <div className="flex items-center gap-1.5 text-xs text-emerald-750 text-emerald-800 font-semibold bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200">
                    <span>Carga un documento a la izquierda para empezar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Listado de Historial */}
            <DocumentHistoryList 
              documents={documents}
              activeDoc={activeDoc}
              onSelectDoc={(doc) => setActiveDoc(doc)}
              onDeleteDoc={handleDeleteDoc}
              filterCategory={filterCategory}
              onFilterChange={(cat) => setFilterCategory(cat)}
            />

          </div>

        </div>

      </main>

      {/* Footer Legal */}
      <footer className="bg-white border-t border-slate-150 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400 font-medium">
          <p>© {new Date().getFullYear()} Digitalizador Crucianelli. Todos los derechos reservados.</p>
          <div className="flex gap-4">
            <span>Enlazado con Firebase</span>
            <span>•</span>
            <span>Estilo Industrial de Alta Fidelidad</span>
          </div>
        </div>
      </footer>

    </div>
  );
}
