// Estado persistente de la práctica oral: consentimiento, ajustes del profesor,
// errores del alumno, temas propios, preguntas falladas e informes.
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Cefr } from '../store';
import type { Phrase } from '../i18n/ui';
import type { Correction } from './db';

export type Consent = {
  parent: boolean; // el padre/madre/tutor autoriza grabar la voz en este dispositivo
  date?: number;
  ai: boolean; // permite enviar el TEXTO reconocido al servicio de IA
  audioUpload: boolean; // permite enviar el AUDIO al reconocimiento del servidor
  pin?: string; // PIN del modo profesor (opcional)
};

export type ErrItem = Correction & {
  id: string;
  sentence: string;
  corrected: string;
  date: number;
  seen: number;
  fixed: number;
};

export type TeacherQuestion = { id: string; q: Phrase; level: Cefr; audioId?: string };
export type TeacherTopic = { id: string; icon: string; title: Phrase; character: string; questions: TeacherQuestion[] };
export type Failed = { key: string; topic: Phrase; topicId: string; q: Phrase; date: number };

export type SessionReport = {
  id: string;
  date: number;
  topic: Phrase;
  mode: 'guided' | 'free' | 'exam';
  level: Cefr;
  answers: number;
  analyzed: number;
  correct: number;
  grammarOk: number;
  vocabOk: number;
  understood: number;
  words: number;
  seconds: number;
  errorTypes: Record<string, number>;
  newWords: Phrase[];
  recordingIds: string[];
};

type S = {
  consent: Consent;
  correction: 'immediate' | 'end';
  errors: ErrItem[];
  topics: TeacherTopic[];
  failed: Failed[];
  reports: SessionReport[];
  setConsent: (c: Partial<Consent>) => void;
  revokeConsent: () => void;
  setCorrection: (c: 'immediate' | 'end') => void;
  addErrors: (list: Correction[], sentence: string, corrected: string) => void;
  practiceError: (id: string, ok: boolean) => void;
  removeError: (id: string) => void;
  saveTopic: (t: TeacherTopic) => void;
  deleteTopic: (id: string) => void;
  addFailed: (f: Failed) => void;
  clearFailed: (key?: string) => void;
  addReport: (r: SessionReport) => void;
  wipe: () => void;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zñ0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const useVoice = create<S>()(
  persist(
    (set) => ({
      consent: { parent: false, ai: false, audioUpload: false },
      correction: 'immediate',
      errors: [],
      topics: [],
      failed: [],
      reports: [],
      setConsent: (c) => set((s) => ({ consent: { ...s.consent, ...c } })),
      revokeConsent: () => set({ consent: { parent: false, ai: false, audioUpload: false } }),
      setCorrection: (correction) => set({ correction }),
      addErrors: (list, sentence, corrected) =>
        set((s) => {
          const errors = [...s.errors];
          for (const e of list) {
            const key = norm(e.wrong) + '→' + norm(e.right);
            const found = errors.find((x) => norm(x.wrong) + '→' + norm(x.right) === key);
            if (found) {
              found.seen++;
              found.date = Date.now();
              found.sentence = sentence;
              found.corrected = corrected;
            } else errors.unshift({ ...e, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, sentence, corrected, date: Date.now(), seen: 1, fixed: 0 });
          }
          return { errors: errors.slice(0, 300) };
        }),
      practiceError: (id, ok) => set((s) => ({ errors: s.errors.map((e) => (e.id === id ? { ...e, fixed: ok ? e.fixed + 1 : 0 } : e)) })),
      removeError: (id) => set((s) => ({ errors: s.errors.filter((e) => e.id !== id) })),
      saveTopic: (t) => set((s) => ({ topics: s.topics.some((x) => x.id === t.id) ? s.topics.map((x) => (x.id === t.id ? t : x)) : [...s.topics, t] })),
      deleteTopic: (id) => set((s) => ({ topics: s.topics.filter((t) => t.id !== id) })),
      addFailed: (f) => set((s) => ({ failed: [f, ...s.failed.filter((x) => x.key !== f.key)].slice(0, 200) })),
      clearFailed: (key) => set((s) => ({ failed: key ? s.failed.filter((x) => x.key !== key) : [] })),
      addReport: (r) => set((s) => ({ reports: [r, ...s.reports].slice(0, 50) })),
      wipe: () => set({ errors: [], failed: [], reports: [] }),
    }),
    { name: 'raz7-voz-v1' },
  ),
);

export { norm as normText };
