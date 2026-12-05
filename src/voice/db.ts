// Almacenamiento local (IndexedDB) de grabaciones y audios del profesor. Nada sale del dispositivo.
import type { Phrase } from '../i18n/ui';

export type ErrType =
  | 'gramática'
  | 'conjugación'
  | 'tiempo verbal'
  | 'artículo'
  | 'preposición'
  | 'concordancia'
  | 'orden de palabras'
  | 'vocabulario'
  | 'naturalidad';

export type Correction = { wrong: string; right: string; type: ErrType; es: string; hy: string };

export type Analysis = {
  verdict: 'correct' | 'errors' | 'unclear' | 'off_topic';
  corrected: string;
  corrected_hy: string;
  errors: Correction[];
  summary_es: string;
  summary_hy: string;
  answers_question: boolean;
  grammar_ok: boolean;
  vocabulary_ok: boolean;
  more_natural: string;
  new_words: Phrase[];
  reply_es: string;
  reply_hy: string;
};

/** Resultado de juegos de palabras: comprobación exacta local (sin IA). */
export type WordCheck = { expected: string; ok: boolean; skipped?: boolean };

export type Recording = {
  id: string;
  date: number;
  game: string; // 'habla' | 'abecedario' | 'ruleta' | …
  topic: Phrase;
  question: Phrase;
  audio?: Blob;
  mime?: string;
  duration: number; // segundos
  transcript: string;
  source: 'browser' | 'server' | 'typed';
  analysis?: Analysis | null;
  word?: WordCheck;
  aiError?: string; // por qué no hubo análisis automático
  attempt: number;
  firstId?: string; // id del primer intento (para comparar)
  level?: string;
  teacher?: { score?: number; comment?: string; corrected?: string; reviewed?: number };
};

export type TeacherAudio = { id: string; blob: Blob; mime: string };

const DB = 'raz7-voz';
let dbp: Promise<IDBDatabase> | null = null;

export const idbSupported = () => typeof indexedDB !== 'undefined';

function open(): Promise<IDBDatabase> {
  if (!dbp)
    dbp = new Promise((resolve, reject) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('recordings')) db.createObjectStore('recordings', { keyPath: 'id' }).createIndex('date', 'date');
        if (!db.objectStoreNames.contains('teacherAudio')) db.createObjectStore('teacherAudio', { keyPath: 'id' });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  return dbp;
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        t.oncomplete = () => resolve(req ? req.result : undefined);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      }),
  );
}

const listeners = new Set<() => void>();
export const onRecordingsChange = (f: () => void) => {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
};
const changed = () => listeners.forEach((f) => f());

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export async function saveRecording(r: Recording) {
  await tx('recordings', 'readwrite', (s) => s.put(r));
  changed();
  return r;
}
export async function updateRecording(id: string, patch: Partial<Recording>) {
  const cur = await getRecording(id);
  if (!cur) return;
  await saveRecording({ ...cur, ...patch });
}
export const getRecording = (id: string) => tx<Recording>('recordings', 'readonly', (s) => s.get(id));
export async function listRecordings(): Promise<Recording[]> {
  const all = (await tx<Recording[]>('recordings', 'readonly', (s) => s.getAll())) || [];
  return all.sort((a, b) => b.date - a.date);
}
export async function deleteRecording(id: string) {
  await tx('recordings', 'readwrite', (s) => s.delete(id));
  changed();
}
export async function deleteAllRecordings() {
  await tx('recordings', 'readwrite', (s) => s.clear());
  await tx('teacherAudio', 'readwrite', (s) => s.clear());
  changed();
}

export const saveTeacherAudio = (a: TeacherAudio) => tx('teacherAudio', 'readwrite', (s) => s.put(a));
export const getTeacherAudio = (id: string) => tx<TeacherAudio>('teacherAudio', 'readonly', (s) => s.get(id));
export const deleteTeacherAudio = (id: string) => tx('teacherAudio', 'readwrite', (s) => s.delete(id));

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function extFor(mime?: string) {
  if (!mime) return 'webm';
  if (mime.includes('mp4') || mime.includes('aac')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  if (mime.includes('wav')) return 'wav';
  return 'webm';
}
