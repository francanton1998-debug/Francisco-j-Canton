import React, { useState } from 'react';
import { 
  History, 
  Trash2, 
  FileText, 
  Filter, 
  Search,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { DB_Document } from '../services/db_service';

interface DocumentHistoryListProps {
  documents: DB_Document[];
  activeDoc: DB_Document | null;
  onSelectDoc: (doc: DB_Document) => void;
  onDeleteDoc: (docId: string, e: React.MouseEvent) => void;
  filterCategory: string;
  onFilterChange: (category: string) => void;
}

// Categorías oficiales exigidas por el usuario
const CATEGORIES: { value: string; label: string; color: string; bg: string; border: string }[] = [
  { value: 'todos', label: 'Todos', color: 'text-slate-700', bg: 'bg-slate-100', border: 'border-slate-200' },
  { value: 'facturas', label: 'Facturas', color: 'text-blue-700', bg: 'bg-blue-50', border: 'border-blue-200' },
  { value: 'remitos', label: 'Remitos', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  { value: 'presupuestos', label: 'Presupuestos', color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
  { value: 'notas', label: 'Notas', color: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  { value: 'informes', label: 'Informes', color: 'text-indigo-700', bg: 'bg-indigo-50', border: 'border-indigo-200' },
  { value: 'otros', label: 'Otros', color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200' }
];

export default function DocumentHistoryList({
  documents,
  activeDoc,
  onSelectDoc,
  onDeleteDoc,
  filterCategory,
  onFilterChange
}: DocumentHistoryListProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Filtrado final de búsqueda y categoría
  const filteredDocs = documents.filter(doc => {
    const matchesCategory = filterCategory === 'todos' || doc.categoria === filterCategory;
    const matchesSearch = doc.nombreArchivo.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (doc.texto && doc.texto.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  // Contadores dinámicos por categoría
  const getCategoryCount = (catValue: string) => {
    if (catValue === 'todos') return documents.length;
    return documents.filter(d => d.categoria === catValue).length;
  };

  const formatDate = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-md p-6 space-y-4">
      
      {/* Header del Historial */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-slate-500" />
          <h3 className="font-semibold text-slate-900 text-base">Historial Digitalizado</h3>
        </div>
        <span className="text-xs font-bold font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md">
          {documents.length} {documents.length === 1 ? 'doc' : 'docs'}
        </span>
      </div>

      {/* Buscador Integrado */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input 
          type="text"
          placeholder="Buscar por nombre o contenido..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-slate-50 hover:bg-slate-100/55 pl-10 pr-4 py-2 text-xs font-medium border border-slate-200 hover:border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-red/10 focus:border-brand-red transition"
        />
      </div>

      {/* Filtros Horizontales de Categoría */}
      <div className="w-full">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin scroll-smooth -mx-2 px-2">
          {CATEGORIES.map(cat => {
            const count = getCategoryCount(cat.value);
            const isSelected = filterCategory === cat.value;
            
            return (
              <button
                key={cat.value}
                onClick={() => onFilterChange(cat.value)}
                className={`text-[11px] font-bold px-3 py-1.5 rounded-full border transition shrink-0 flex items-center gap-1 cursor-pointer ${
                  isSelected 
                    ? 'bg-slate-900 border-slate-900 text-white shadow-sm' 
                    : `${cat.bg} ${cat.border} ${cat.color} hover:bg-white`
                }`}
              >
                <span>{cat.label}</span>
                <span className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-white' : 'bg-slate-200/50 text-slate-500'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Listado de Documentos Filtros */}
      {filteredDocs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[360px] overflow-y-auto scrollbar-thin pr-1 pb-1">
          {filteredDocs.map((doc, idx) => {
            const isActive = activeDoc?.id === doc.id;
            const categoryConfig = CATEGORIES.find(c => c.value === doc.categoria) || CATEGORIES[6];

            return (
              <div
                key={doc.id}
                id={`document-history-item-${doc.id}`}
                onClick={() => onSelectDoc(doc)}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition flex items-center gap-3 relative overflow-hidden select-none hover:shadow-sm ${
                  isActive 
                    ? 'border-emerald-600 bg-emerald-50/20 shadow-md shadow-emerald-50/10' 
                    : 'border-slate-150 hover:border-emerald-500 hover:bg-slate-50/10 hover:shadow-inner'
                }`}
              >
                {/* Visualizer Thumbnail */}
                {doc.thumbnail ? (
                  <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-slate-100 flex items-center justify-center bg-slate-50 shadow-inner">
                    <img src={doc.thumbnail} alt="" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-lg shrink-0 bg-slate-100 text-slate-400 border border-slate-200 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-slate-400" />
                  </div>
                )}

                <div className="min-w-0 flex-grow space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className={`inline-block text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border tracking-wider font-mono ${categoryConfig.bg} ${categoryConfig.border} ${categoryConfig.color}`}>
                      {doc.categoria}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(doc.fecha).split(',')[0]}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 truncate leading-tight mt-1" title={doc.nombreArchivo}>
                    {doc.nombreArchivo}
                  </p>
                  <p className="text-[10px] text-slate-540 text-slate-400 font-mono">
                    Tamaño: {doc.fileSize || 'Desconocido'}
                  </p>
                </div>

                {/* Acciones de item */}
                <div className="flex shrink-0">
                  <button
                    id={`btn-del-doc-${doc.id}`}
                    onClick={(e) => onDeleteDoc(doc.id, e)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition"
                    title="Eliminar del almacenamiento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="p-8 text-center text-slate-450 bg-slate-50 border border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center">
          <AlertCircle className="w-5 h-5 text-slate-400 mb-2" />
          <p className="text-xs font-semibold text-slate-500">
            {searchQuery 
              ? 'No se encontraron documentos en esta búsqueda.' 
              : 'Aún no posees documentos clasificados en esta categoría.'}
          </p>
        </div>
      )}

    </div>
  );
}
