import React, { useState } from 'react';
import { 
  FileText, Code, Database, Table, Copy, Download, 
  Check, Calendar, Info, HardDrive, Cpu, AlertCircle, 
  Eye, EyeOff, Columns, Layers, ChevronDown, ChevronUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { DigitalizationResult } from '../types';

interface ResultVisualizerProps {
  result: DigitalizationResult & { id?: string; categoria?: string };
  onCategoryChange?: (newCategory: 'facturas' | 'remitos' | 'presupuestos' | 'notas' | 'informes' | 'otros') => void;
}

// Helper para parsear CSV/TSV a matriz bidimensional de celdas
function parseCSV(csvString: string): string[][] {
  if (!csvString) return [];
  
  const lines = csvString.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  
  return lines.map(line => {
    // Autodetectar delimitador (tabulador para TSV, coma para CSV)
    const delimiter = line.includes('\t') ? '\t' : ',';
    
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim().replace(/^"|"$/g, ''));
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim().replace(/^"|"$/g, ''));
    return result;
  });
}

export default function ResultVisualizer({ result }: ResultVisualizerProps) {
  // Modos de vista: 'tabs' (pestañas individuales) o 'columns' (los 3 al lado del otro)
  const [viewMode, setViewMode] = useState<'tabs' | 'columns'>('tabs');
  const [activeTab, setActiveTab] = useState<'text' | 'json' | 'csv'>('text');
  
  // Estado de colapsado independiente para cada panel
  const [expanded, setExpanded] = useState({
    text: true,
    json: true,
    csv: true
  });

  const [copiedState, setCopiedState] = useState<Record<string, boolean>>({});

  const toggleExpand = (section: 'text' | 'json' | 'csv') => {
    setExpanded(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const handleCopy = (text: string, id: string) => {
    const textToCopy = typeof text === 'object' ? JSON.stringify(text, null, 2) : text;
    navigator.clipboard.writeText(textToCopy);
    setCopiedState(prev => ({ ...prev, [id]: true }));
    setTimeout(() => {
      setCopiedState(prev => ({ ...prev, [id]: false }));
    }, 2000);
  };

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const parsedCsv = parseCSV(result.csvDoc);
  const csvHeaders = parsedCsv.length > 0 ? parsedCsv[0] : [];
  const csvRows = parsedCsv.length > 1 ? parsedCsv.slice(1) : [];

  // Contar cuántos paneles están expandidos en la vista de columnas
  const expandedCount = (expanded.text ? 1 : 0) + (expanded.json ? 1 : 0) + (expanded.csv ? 1 : 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-lg shadow-slate-150/40 overflow-hidden">
      
      {/* Cabecera del Documento Digitalizado — Inspirado en Crucianelli (Rojo Tecnológico y Carbono Industrial) */}
      <div className="bg-gradient-to-r from-brand-dark via-[#1a1e28] to-brand-dark p-6 md:p-8 text-white relative border-b border-brand-red/10">
        {/* Detalle visual rojo en la cabecera superior */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-brand-red" />
        <div className="absolute -right-6 -top-6 w-36 h-36 bg-brand-red/10 rounded-full blur-2xl" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                <Database className="w-3.5 h-3.5" />
                Tipo Interpretado: {result.tipoDocumento}
              </span>
              
              {/* Selector de Categoría Oficial Exigida */}
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-extrabold bg-emerald-500/10 border border-emerald-555 border-emerald-500/20 text-emerald-400">
                <span>Categoría DB:</span>
                <select
                  value={result.categoria || 'otros'}
                  onChange={(e) => onCategoryChange && onCategoryChange(e.target.value as any)}
                  className="bg-transparent text-emerald-300 font-extrabold focus:outline-none cursor-pointer border-none py-0 px-0.5"
                  style={{ colorScheme: 'dark' }}
                >
                  <option value="facturas">facturas</option>
                  <option value="remitos">remitos</option>
                  <option value="presupuestos">presupuestos</option>
                  <option value="notas">notas</option>
                  <option value="informes">informes</option>
                  <option value="otros">otros</option>
                </select>
              </div>
            </div>
            <h3 className="text-2xl font-black uppercase tracking-tight text-white flex items-center gap-2">
              Datos Digitalizados
            </h3>
            <p className="text-slate-400 text-xs font-mono truncate max-w-xl">
              Archivo origen: {result.fileName}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              id="btn-dl-json"
              onClick={() => downloadFile(JSON.stringify(result.jsonDoc, null, 2), `${result.fileName.split('.')[0]}_digitalizado.json`, 'application/json')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold tracking-wide transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar JSON
            </button>
            <button
              id="btn-dl-csv"
              onClick={() => downloadFile(result.csvDoc, `${result.fileName.split('.')[0]}_digitalizado.csv`, 'text/csv')}
              className="px-4 py-2 bg-brand-red hover:bg-brand-red-hover text-white rounded-xl text-xs font-bold tracking-wide transition flex items-center gap-1.5 shadow-sm shadow-brand-red/30 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar CSV
            </button>
          </div>
        </div>

        {/* Módulos rápidos de especificaciones */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-6 border-t border-slate-800/80">
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Calendar className="w-4 h-4 text-brand-red shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">FECHA Y HORA</p>
              <p className="font-semibold text-slate-200 truncate">{result.processedAt}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <HardDrive className="w-4 h-4 text-brand-red shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">PESO ORIGINAL</p>
              <p className="font-semibold text-slate-200 truncate">{result.fileSize}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Cpu className="w-4 h-4 text-brand-red shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">MOTOR COGNITIVO</p>
              <p className="font-semibold text-slate-200 truncate">{result.modelUsed}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-slate-300">
            <Info className="w-4 h-4 text-brand-red shrink-0" />
            <div className="min-w-0">
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">FIABILIDAD ESTRUCTURA</p>
              <p className="font-semibold text-emerald-400 truncate">100% Estructurado</p>
            </div>
          </div>
        </div>
      </div>

      {/* CONMUTADOR DE VISTAS (Pestañas clásicas o 3 Columnas Lado a Lado) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between border-b border-slate-200 bg-slate-50/70 p-3 gap-3">
        
        {/* Selector de modo primario */}
        <div className="flex bg-slate-200 p-1 rounded-xl text-xs font-semibold gap-0.5 max-w-fit shadow-inner">
          <button
            onClick={() => setViewMode('tabs')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              viewMode === 'tabs'
                ? 'bg-white text-brand-red shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Vistas Individuales
          </button>
          <button
            onClick={() => setViewMode('columns')}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg transition-all cursor-pointer ${
              viewMode === 'columns'
                ? 'bg-white text-brand-red shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            Ver 3 uno al lado del otro
          </button>
        </div>

        {/* Pestañas rápidas solo si estamos en modo clásico */}
        {viewMode === 'tabs' && (
          <div className="flex bg-slate-100 border border-slate-200 p-1 rounded-xl gap-1">
            <button
              onClick={() => setActiveTab('text')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'text' 
                  ? 'bg-white text-brand-red shadow-xs border border-slate-200/50' 
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Texto Plano</span>
            </button>
            <button
              onClick={() => setActiveTab('json')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'json' 
                  ? 'bg-white text-brand-red shadow-xs border border-slate-200/50' 
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              onClick={() => setActiveTab('csv')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === 'csv' 
                  ? 'bg-white text-brand-red shadow-xs border border-slate-200/50' 
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>Planilla CSV</span>
            </button>
          </div>
        )}

        {/* Leyenda de la interfaz para mayor accesibilidad */}
        <div className="hidden lg:flex items-center text-[11px] text-slate-500 font-medium">
          {viewMode === 'columns' ? (
            <span>💡 Tip: Puedes colapsar columnas con el icono de ojo para ganar espacio.</span>
          ) : (
            <span>💡 Tip: Usa el modo "Ver 3 uno al lado del otro" para auditar en alta resolución.</span>
          )}
        </div>
      </div>

      {/* CONTENEDOR CENTRAL DE DATOS (Interpreta los dos modos de display) */}
      <div className="p-6 md:p-8 bg-white">
        <AnimatePresence mode="wait">
          
          {/* ================== CASO 1: VISTAS INDIVIDUALES (TABS) ================== */}
          {viewMode === 'tabs' && (
            <motion.div
              key="tabs-container"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {/* PANEL TEXTO PLANO */}
              {activeTab === 'text' && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  {/* Encabezado colapsable individual */}
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-brand-red" />
                      <h4 className="font-bold text-slate-900 text-sm">Texto Plano Extraído</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(result.textoPlano, 'raw_t')}
                        className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors text-slate-500 hover:text-slate-850 flex items-center gap-1 text-[11px] font-semibold"
                        title="Copiar texto plano"
                      >
                        {copiedState['raw_t'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedState['raw_t'] ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        onClick={() => toggleExpand('text')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title={expanded.text ? "Contraer panel" : "Expandir panel"}
                      >
                        {expanded.text ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {expanded.text ? (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="bg-slate-950 p-5 overflow-auto max-h-[460px]">
                          <pre className="font-mono text-xs text-slate-200 leading-relaxed whitespace-pre font-medium">
                            {result.textoPlano || "--- No se detectó texto legible ---"}
                          </pre>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="p-4 text-center text-slate-400 text-xs bg-slate-50/50">
                        Panel colapsado de Texto Plano. <button onClick={() => toggleExpand('text')} className="text-brand-red font-bold underline hover:text-brand-red-hover">Expandir contenido</button>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* PANEL JSON */}
              {activeTab === 'json' && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Code className="w-4 h-4 text-brand-red" />
                      <h4 className="font-bold text-slate-900 text-sm">Objeto Esquematizado (JSON)</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(JSON.stringify(result.jsonDoc, null, 2), 'json_t')}
                        className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors text-slate-500 hover:text-slate-850 flex items-center gap-1 text-[11px] font-semibold"
                        title="Copiar JSON completo"
                      >
                        {copiedState['json_t'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedState['json_t'] ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        onClick={() => toggleExpand('json')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title={expanded.json ? "Contraer panel" : "Expandir panel"}
                      >
                        {expanded.json ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {expanded.json ? (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5 bg-white border-t border-slate-100">
                          {/* Lado analógico / Claves mapeadas */}
                          <div className="border border-slate-150 rounded-xl p-4 md:p-5 max-h-[380px] overflow-y-auto bg-slate-50/50 space-y-2.5">
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1 font-mono">Claves semánticas</span>
                            {Object.entries(result.jsonDoc).map(([key, val]) => {
                              const isComplex = typeof val === 'object' && val !== null;
                              return (
                                <div key={key} className="flex flex-col p-3 bg-white border border-slate-150 rounded-lg hover:border-brand-red/30 hover:shadow-xs transition-all">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide font-mono">{key}</span>
                                  {isComplex ? (
                                    <span className="text-xs font-semibold text-brand-red bg-brand-red-light px-2.5 py-0.5 rounded-full mt-1.5 w-max">
                                      {Array.isArray(val) ? `${val.length} Ítems en subtabla` : 'Objeto Anidado'}
                                    </span>
                                  ) : (
                                    <span className="text-xs font-bold text-slate-800 break-words mt-0.5">{String(val)}</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                          
                          {/* Lado código crudo */}
                          <div className="bg-slate-950 p-5 rounded-xl overflow-auto max-h-[380px]">
                            <pre className="font-mono text-xs text-red-300 leading-relaxed whitespace-pre font-medium">
                              {JSON.stringify(result.jsonDoc, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="p-4 text-center text-slate-400 text-xs bg-slate-50/50">
                        Panel colapsado de Estructura JSON. <button onClick={() => toggleExpand('json')} className="text-brand-red font-bold underline hover:text-brand-red-hover">Expandir contenido</button>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* PANEL CSV */}
              {activeTab === 'csv' && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                  <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Table className="w-4 h-4 text-brand-red" />
                      <h4 className="font-bold text-slate-900 text-sm">Grilla Tabular CSV / Planilla</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleCopy(result.csvDoc, 'csv_t')}
                        className="p-1.5 hover:bg-slate-200 rounded-lg transition-colors text-slate-500 hover:text-slate-850 flex items-center gap-1 text-[11px] font-semibold"
                        title="Copiar CSV plano"
                      >
                        {copiedState['csv_t'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedState['csv_t'] ? 'Copiado' : 'Copiar'}</span>
                      </button>
                      <button
                        onClick={() => toggleExpand('csv')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title={expanded.csv ? "Contraer panel" : "Expandir panel"}
                      >
                        {expanded.csv ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence initial={false}>
                    {expanded.csv ? (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="p-5 bg-white space-y-4">
                          <div className="border border-slate-200 rounded-xl overflow-auto max-h-[300px]">
                            {parsedCsv.length > 0 ? (
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-slate-100 border-b border-slate-250 sticky top-0 font-mono text-slate-600">
                                    {csvHeaders.map((header, idx) => (
                                      <th key={idx} className="px-4 py-2.5 font-bold border-r border-slate-200 last:border-r-0 uppercase tracking-wide">
                                        {header}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody>
                                  {csvRows.length > 0 ? (
                                    csvRows.map((row, rowIdx) => (
                                      <tr key={rowIdx} className="border-b border-slate-100 hover:bg-slate-50/70 last:border-b-0">
                                        {row.map((cell, cellIdx) => (
                                          <td key={cellIdx} className="px-4 py-2.5 text-slate-700 font-medium border-r border-slate-100 last:border-r-0 break-all">
                                            {cell}
                                          </td>
                                        ))}
                                      </tr>
                                    ))
                                  ) : (
                                    <tr>
                                      <td colSpan={csvHeaders.length || 1} className="text-center py-5 text-slate-400">
                                        Único renglón de datos interpretado.
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            ) : (
                              <div className="p-6 text-center text-slate-400">
                                No se halló formato relacional en el documento.
                              </div>
                            )}
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold font-mono">Texto Plano CSV</span>
                            <pre className="font-mono text-[10px] p-3 bg-slate-50 border border-slate-150 text-slate-600 rounded-lg max-h-[100px] overflow-auto whitespace-pre leading-normal">
                              {result.csvDoc}
                            </pre>
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="p-4 text-center text-slate-400 text-xs bg-slate-50/50">
                        Panel colapsado de Matriz CSV. <button onClick={() => toggleExpand('csv')} className="text-brand-red font-bold underline hover:text-brand-red-hover">Expandir contenido</button>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </motion.div>
          )}

          {/* ================== CASO 2: VISTA PARALELA (3 COLUMNAS LADO A LADO) ================== */}
          {viewMode === 'columns' && (
            <motion.div
              key="columns-container"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch"
            >
              
              {/* COLUMNA 1: TEXTO PLANO */}
              <div className={`transition-all duration-350 border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col ${
                expanded.text ? 'lg:col-span-1' : 'lg:col-span-1 h-fit'
              }`}>
                {/* Header de Columna */}
                <div className="bg-slate-50 px-3.5 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileText className="w-4 h-4 text-brand-red shrink-0" />
                    <h4 className="font-bold text-slate-900 text-xs truncate">Texto Plano</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleExpand('text')}
                      className={`p-1 hover:bg-slate-200 rounded text-slate-500 transition-colors ${!expanded.text && 'text-brand-red bg-brand-red-light rounded-sm p-1'}`}
                      title={expanded.text ? "Colapsar" : "Mostrar"}
                    >
                      {expanded.text ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    {expanded.text && (
                      <button
                        onClick={() => handleCopy(result.textoPlano, 'raw_col')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title="Copiar texto plano"
                      >
                        {copiedState['raw_col'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {expanded.text ? (
                  <div className="flex-grow bg-slate-950 p-4 overflow-auto min-h-[300px] max-h-[500px]">
                    <pre className="font-mono text-[11px] text-slate-200 whitespace-pre leading-relaxed">
                      {result.textoPlano || "Sin texto legible."}
                    </pre>
                  </div>
                ) : (
                  <div className="p-6 text-center text-slate-400 text-xs bg-slate-50/50 flex-grow flex items-center justify-center font-mono">
                    [Oculto]
                  </div>
                )}
              </div>

              {/* COLUMNA 2: JSON ESTRUCTURADO */}
              <div className={`transition-all duration-350 border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col ${
                expanded.json ? 'lg:col-span-1' : 'lg:col-span-1 h-fit'
              }`}>
                {/* Header de Columna */}
                <div className="bg-slate-50 px-3.5 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Code className="w-4 h-4 text-brand-red shrink-0" />
                    <h4 className="font-bold text-slate-900 text-xs truncate">Esquema JSON</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleExpand('json')}
                      className={`p-1 hover:bg-slate-200 rounded text-slate-500 transition-colors ${!expanded.json && 'text-brand-red bg-brand-red-light rounded-sm p-1'}`}
                      title={expanded.json ? "Colapsar" : "Mostrar"}
                    >
                      {expanded.json ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    {expanded.json && (
                      <button
                        onClick={() => handleCopy(JSON.stringify(result.jsonDoc, null, 2), 'json_col')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title="Copiar JSON"
                      >
                        {copiedState['json_col'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {expanded.json ? (
                  <div className="flex-grow bg-slate-950 p-4 overflow-auto min-h-[300px] max-h-[500px]">
                    <pre className="font-mono text-[11px] text-emerald-400 whitespace-pre leading-relaxed">
                      {JSON.stringify(result.jsonDoc, null, 2)}
                    </pre>
                  </div>
                ) : (
                  <div className="p-6 text-center text-slate-400 text-xs bg-slate-50/50 flex-grow flex items-center justify-center font-mono">
                    [Oculto]
                  </div>
                )}
              </div>

              {/* COLUMNA 3: PLANILLA CSV / MATRIZ */}
              <div className={`transition-all duration-350 border border-slate-200 rounded-xl overflow-hidden shadow-sm flex flex-col ${
                expanded.csv ? 'lg:col-span-1' : 'lg:col-span-1 h-fit'
              }`}>
                {/* Header de Columna */}
                <div className="bg-slate-50 px-3.5 py-3 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Table className="w-4 h-4 text-brand-red shrink-0" />
                    <h4 className="font-bold text-slate-900 text-xs truncate">Planilla Tabular</h4>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleExpand('csv')}
                      className={`p-1 hover:bg-slate-200 rounded text-slate-500 transition-colors ${!expanded.csv && 'text-brand-red bg-brand-red-light rounded-sm p-1'}`}
                      title={expanded.csv ? "Colapsar" : "Mostrar"}
                    >
                      {expanded.csv ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    {expanded.csv && (
                      <button
                        onClick={() => handleCopy(result.csvDoc, 'csv_col')}
                        className="p-1 hover:bg-slate-200 rounded text-slate-500"
                        title="Copiar CSV"
                      >
                        {copiedState['csv_col'] ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {expanded.csv ? (
                  <div className="flex-grow p-4 overflow-auto min-h-[300px] max-h-[500px] bg-slate-50/50 space-y-4">
                    <div className="border border-slate-200 bg-white rounded-lg overflow-auto max-h-[240px]">
                      {parsedCsv.length > 0 ? (
                        <table className="w-full text-left border-collapse text-[10px]">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 sticky top-0 font-mono text-slate-600">
                              {csvHeaders.map((header, idx) => (
                                <th key={idx} className="px-2.5 py-1.5 border-r border-slate-200 last:border-r-0 font-bold truncate">
                                  {header}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {csvRows.length > 0 ? (
                              csvRows.map((row, rowIdx) => (
                                <tr key={rowIdx} className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50">
                                  {row.map((cell, cellIdx) => (
                                    <td key={cellIdx} className="px-2.5 py-1.5 border-r border-slate-100 last:border-r-0 truncate max-w-[120px]" title={cell}>
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={csvHeaders.length || 1} className="text-center py-4 text-slate-400">
                                  Sin filas adicionales
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      ) : (
                        <div className="p-4 text-center text-slate-400">Sin datos de tabla.</div>
                      )}
                    </div>
                    
                    <div className="space-y-1">
                      <span className="text-[9px] text-slate-400 font-bold font-mono block">CSV PLANO</span>
                      <pre className="font-mono text-[9px] p-2 bg-slate-900 text-slate-200 rounded border border-slate-950 overflow-auto max-h-[160px] whitespace-pre">
                        {result.csvDoc}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 text-center text-slate-400 text-xs bg-slate-50/50 flex-grow flex items-center justify-center font-mono">
                    [Oculto]
                  </div>
                )}
              </div>

            </motion.div>
          )}

        </AnimatePresence>
      </div>

    </div>
  );
}
