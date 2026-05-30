import React from 'react';
import { 
  Sparkles, 
  LogIn, 
  Info, 
  Database, 
  Lock, 
  ShieldCheck,
  CheckCircle2,
  Globe
} from 'lucide-react';
import { motion } from 'motion/react';
import { isFirebaseConfigured, auth, GoogleAuthProvider, signInWithPopup } from '../firebase';

interface AuthScreenProps {
  onSignInMock: () => void;
  onSignInSuccess: (userData: any) => void;
}

export default function AuthScreen({ onSignInMock, onSignInSuccess }: AuthScreenProps) {
  
  const handleGoogleLogin = async () => {
    if (!isFirebaseConfigured) {
      // Si no está configurado, usamos sesión demo
      onSignInMock();
      return;
    }

    try {
      const provider = new GoogleAuthProvider();
      // Sugerido por la guía de skills: popup es más flexible en el iframe
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        onSignInSuccess({
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName || 'Usuario de Google',
          photoURL: result.user.photoURL || ''
        });
      }
    } catch (err: any) {
      console.error("Error al autenticar con Google:", err);
      alert(`Error de autenticación: ${err.message || 'Verifica la consola de desarrollador para detalles.'}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden font-sans text-slate-100">
      
      {/* Fondo estético tecnológico */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[300px] h-[300px] bg-red-600/5 rounded-full blur-2xl pointer-events-none" />

      {/* Tarjeta de Login */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative z-10"
      >
        
        {/* Cabecera de la Marca */}
        <div className="flex flex-col items-center text-center space-y-4 mb-8">
          <div className="w-14 h-14 bg-emerald-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-emerald-500/20">
            <Sparkles className="w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-teal-200 tracking-tight leading-none uppercase">
              Digitalizador Crucianelli
            </h1>
            <p className="text-[11px] text-slate-450 mt-1.5 uppercase font-mono tracking-widest text-[#a3b3cc]">
              Panel de Automatización Multimodal
            </p>
          </div>
        </div>

        {/* Detalles del canal e integraciones */}
        <div className="space-y-4 mb-8 bg-slate-950/60 rounded-2xl p-4 border border-slate-800/80">
          <h3 className="text-xs font-bold text-emerald-455 text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Enlace de Seguridad Unificado
          </h3>
          <ul className="space-y-2 text-xs text-slate-400">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Autenticación de Google SSO segura</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Sincronización robusta con Cloud Firestore</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Categorización: Facturas, Remitos y más</span>
            </li>
          </ul>
        </div>

        {/* Botoneras e integración de Login */}
        <div className="space-y-4">
          <button
            onClick={handleGoogleLogin}
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-2xl transition-all shadow-lg hover:shadow-emerald-600/30 flex items-center justify-center gap-3 active:scale-[0.98]"
          >
            <LogIn className="w-5 h-5" />
            <span>Ingresar con Google</span>
          </button>

          {/* Fallback de Demostración si no está configurado Firebase */}
          {!isFirebaseConfigured ? (
            <div className="space-y-4 mt-6 pt-6 border-t border-slate-800/80 text-center">
              <div className="text-xs text-slate-450 bg-amber-500/10 border border-amber-500/20 text-amber-300 p-3.5 rounded-xl flex items-start gap-2.5">
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-left leading-relaxed">
                  <strong>Paso Temporal:</strong> Las claves cliente de Firebase no están provistas aún en las variables del entorno de desarrollo de este sandbox. Puedes usar el modo de demostración para probar todo con almacenamiento local inmediatamente.
                </p>
              </div>
              <button
                onClick={onSignInMock}
                className="text-xs font-bold text-slate-400 hover:text-white underline transition block mx-auto py-1"
              >
                Continuar en Modo de Demostración (Offline)
              </button>
            </div>
          ) : (
            <p className="text-center text-[10px] text-slate-500">
              Conexión de Firebase establecida con éxito
            </p>
          )}
        </div>

        {/* Pie de la tarjeta */}
        <div className="mt-8 text-center border-t border-slate-800/40 pt-4 flex items-center justify-center gap-2 text-[10px] text-slate-500">
          <Database className="w-3 h-3" />
          <span>Proyecto: "digitalizacion-de-datos"</span>
          <span>•</span>
          <Globe className="w-3 h-3" />
          <span>Listo para Vercel</span>
        </div>

      </motion.div>
    </div>
  );
}
