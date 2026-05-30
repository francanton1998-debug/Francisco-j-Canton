import React from 'react';
import { 
  LogOut, 
  User, 
  Database, 
  CheckCircle2, 
  AlertTriangle,
  Sparkles,
  Info
} from 'lucide-react';
import { isFirebaseConfigured, signOut, auth } from '../firebase';

interface UserBarProps {
  user: {
    uid: string;
    email: string;
    displayName: string;
    photoURL?: string;
    isDemo?: boolean;
  } | null;
  onLogout: () => void;
}

export default function UserBar({ user, onLogout }: UserBarProps) {
  
  const handleLogoutClick = async () => {
    if (user?.isDemo) {
      onLogout();
      return;
    }

    if (isFirebaseConfigured && auth) {
      try {
        await signOut(auth);
        onLogout();
      } catch (err) {
        console.error("Error al cerrar sesión de Firebase:", err);
      }
    }
  };

  if (!user) return null;

  return (
    <div className="bg-white border-b border-slate-100 py-3 px-4 sm:px-6 lg:px-8 shadow-sm">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Info del Usuario Logeado */}
        <div className="flex items-center gap-3 w-full sm:w-auto">
          {user.photoURL ? (
            <img 
              referrerPolicy="no-referrer"
              src={user.photoURL} 
              alt={user.displayName} 
              className="w-10 h-10 rounded-full border border-slate-200 shadow-sm" 
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-sm">
              <User className="w-5 h-5" />
            </div>
          )}
          
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800 leading-none">
                {user.displayName}
              </span>
              {user.isDemo ? (
                <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 border border-amber-200 text-amber-800 rounded-lg uppercase tracking-wide">
                  Demo Local
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-lg uppercase tracking-wide">
                  En la Nube (Google)
                </span>
              )}
            </div>
            <span className="text-xs text-slate-500 font-mono block mt-0.5">{user.email}</span>
          </div>
        </div>

        {/* Estado del motor Firestore / Vercel */}
        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          
          {/* Indicador de Firebase en la Nube */}
          <div className="text-xs font-semibold px-3 py-1.5 rounded-xl border flex items-center gap-1.5 bg-slate-50 border-slate-200 text-slate-600">
            {isFirebaseConfigured ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-slate-800">Conectado a Firebase ("digitalizacion-de-datos")</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-slate-600" title="Ideal para desplegar en Vercel">
                  Modo Fallback Local (Configura .env para Vercel)
                </span>
              </>
            )}
          </div>

          {/* Botón de Salida */}
          <button
            onClick={handleLogoutClick}
            className="flex items-center gap-1.5 px-3.5 py-1.5 border border-slate-200 hover:border-slate-350 bg-white hover:bg-slate-55 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 transition shadow-sm"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </button>
        </div>

      </div>
    </div>
  );
}
