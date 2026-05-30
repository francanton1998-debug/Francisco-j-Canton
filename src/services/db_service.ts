import { db, isFirebaseConfigured, handleFirestoreError, OperationType } from '../firebase';
import { 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  orderBy, 
  deleteDoc, 
  doc 
} from 'firebase/firestore';

export interface DB_Document {
  id: string;
  userId: string;
  texto: string;
  jsonDoc: Record<string, any>;
  csvDoc: string;
  fecha: string; // ISO date string
  nombreArchivo: string;
  fileSize: string;
  categoria: 'facturas' | 'remitos' | 'presupuestos' | 'notas' | 'informes' | 'otros';
  modeloUsado?: string;
  thumbnail: string;
}

// Helper para normalizar el tipo detectado a las categorías oficiales solicitadas
export function normalizeCategory(detectedType: string): 'facturas' | 'remitos' | 'presupuestos' | 'notas' | 'informes' | 'otros' {
  const normalized = detectedType.toLowerCase().trim();
  
  if (normalized.includes('factura') || normalized.includes('invoice') || normalized.includes('ticket')) {
    return 'facturas';
  }
  if (normalized.includes('remito') || normalized.includes('delivery Note') || normalized.includes('despacho')) {
    return 'remitos';
  }
  if (normalized.includes('presupuesto') || normalized.includes('cotización') || normalized.includes('presupuestos') || normalized.includes('quote')) {
    return 'presupuestos';
  }
  if (normalized.includes('nota') || normalized.includes('recibo') || normalized.includes('compromiso')) {
    return 'notas';
  }
  if (normalized.includes('informe') || normalized.includes('planilla') || normalized.includes('report') || normalized.includes('informes')) {
    return 'informes';
  }
  return 'otros';
}

const COLLECTION_PATH = 'documentos';

/**
 * Guarda un documento en Firestore si está configurado, de lo contrario lo guarda en LocalStorage
 */
export async function saveDocument(docData: Omit<DB_Document, 'id'>): Promise<DB_Document> {
  const tempId = `doc_${Date.now()}`;
  
  if (isFirebaseConfigured && db) {
    try {
      const docRef = await addDoc(collection(db, COLLECTION_PATH), {
        userId: docData.userId,
        texto: docData.texto,
        jsonDoc: docData.jsonDoc,
        csvDoc: docData.csvDoc,
        fecha: docData.fecha,
        nombreArchivo: docData.nombreArchivo,
        fileSize: docData.fileSize,
        categoria: docData.categoria,
        modeloUsado: docData.modeloUsado || 'Autodetectado',
        thumbnail: docData.thumbnail
      });
      return {
        ...docData,
        id: docRef.id
      };
    } catch (error: any) {
      handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_PATH}/${tempId}`);
    }
  }

  // Fallback a almacenamiento local de simulación
  const docWithId: DB_Document = { ...docData, id: tempId };
  const localDocs = getLocalStorageDocs();
  localDocs.unshift(docWithId);
  setLocalStorageDocs(localDocs);
  return docWithId;
}

/**
 * Obtiene todos los documentos correspondientes a un usuario
 */
export async function fetchUserDocuments(userId: string, categoriaFilter?: string): Promise<DB_Document[]> {
  if (isFirebaseConfigured && db) {
    try {
      const docsCollection = collection(db, COLLECTION_PATH);
      let firestoreQuery = query(docsCollection, where('userId', '==', userId));
      
      const querySnapshot = await getDocs(firestoreQuery);
      let results: DB_Document[] = [];
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        results.push({
          id: doc.id,
          userId: data.userId,
          texto: data.texto,
          jsonDoc: data.jsonDoc,
          csvDoc: data.csvDoc,
          fecha: data.fecha,
          nombreArchivo: data.nombreArchivo,
          fileSize: data.fileSize,
          categoria: data.categoria,
          modeloUsado: data.modeloUsado,
          thumbnail: data.thumbnail
        });
      });
      
      // Ordenar por fecha cronológica inversa en memoria para no requerir index compuesto inicial en Firebase de primera mano
      results.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
      
      if (categoriaFilter && categoriaFilter !== 'todos') {
        results = results.filter(d => d.categoria === categoriaFilter);
      }
      return results;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, COLLECTION_PATH);
    }
  }

  // Fallback LocalStorage
  let localDocs = getLocalStorageDocs().filter(d => d.userId === userId);
  if (categoriaFilter && categoriaFilter !== 'todos') {
    localDocs = localDocs.filter(d => d.categoria === categoriaFilter);
  }
  return localDocs;
}

/**
 * Elimina un documento específico por ID
 */
export async function deleteUserDocument(docId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      const docRef = doc(db, COLLECTION_PATH, docId);
      await deleteDoc(docRef);
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_PATH}/${docId}`);
    }
  }

  // Fallback LocalStorage
  let localDocs = getLocalStorageDocs();
  localDocs = localDocs.filter(d => d.id !== docId);
  setLocalStorageDocs(localDocs);
}

/**
 * Actualiza la categoría de un documento específico
 */
export async function updateDocumentCategory(docId: string, newCategory: 'facturas' | 'remitos' | 'presupuestos' | 'notas' | 'informes' | 'otros'): Promise<void> {
  if (isFirebaseConfigured && db) {
    try {
      const { updateDoc, doc } = await import('firebase/firestore');
      const docRef = doc(db, COLLECTION_PATH, docId);
      await updateDoc(docRef, { categoria: newCategory });
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_PATH}/${docId}`);
    }
  }

  // Fallback LocalStorage
  const localDocs = getLocalStorageDocs();
  const index = localDocs.findIndex(d => d.id === docId);
  if (index !== -1) {
    localDocs[index].categoria = newCategory;
    setLocalStorageDocs(localDocs);
  }
}

// Helpers para LocalStorage de Fallback
function getLocalStorageDocs(): DB_Document[] {
  const data = localStorage.getItem('firebase_fallback_documents');
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function setLocalStorageDocs(docs: DB_Document[]): void {
  localStorage.setItem('firebase_fallback_documents', JSON.stringify(docs));
}
