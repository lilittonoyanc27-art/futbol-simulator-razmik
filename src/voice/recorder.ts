// Grabación real del micrófono (getUserMedia + MediaRecorder), forma de onda en vivo
// y reconocimiento de voz es-ES en paralelo cuando el navegador lo permite.
import { stopSpeaking } from '../audio/speech';

export const micSupported = () =>
  typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof window !== 'undefined' && 'MediaRecorder' in window;

export const secureContextOk = () => typeof window === 'undefined' || window.isSecureContext;

function pickMime() {
  const opts = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  const MR = (window as any).MediaRecorder;
  for (const m of opts) if (MR?.isTypeSupported?.(m)) return m;
  return '';
}

type RecCtor = new () => any;
const recCtor = (): RecCtor | null => {
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};
export const liveRecognitionSupported = () => typeof window !== 'undefined' && !!recCtor();

export type MicError = 'denied' | 'no-device' | 'insecure' | 'unsupported' | 'failed';

export type RecordingResult = { blob: Blob; mime: string; duration: number; transcripts: string[]; recognitionError?: string };

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private media: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private buf = new Uint8Array(1024);
  private rec: any = null;
  private finals: string[] = [];
  private alternatives: string[] = [];
  private interim = '';
  private recError: string | undefined;
  private t0 = 0;
  onInterim?: (text: string) => void;

  /** Pide permiso (solo al pulsar «Grabar») y empieza a grabar. */
  async start(opts: { recognize?: boolean; maxSeconds?: number; onAutoStop?: () => void } = {}): Promise<{ ok: true } | { ok: false; error: MicError }> {
    if (!secureContextOk()) return { ok: false, error: 'insecure' };
    if (!micSupported()) return { ok: false, error: 'unsupported' };
    stopSpeaking();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e: any) {
      const n = e?.name || '';
      return { ok: false, error: n === 'NotAllowedError' || n === 'SecurityError' ? 'denied' : n === 'NotFoundError' ? 'no-device' : 'failed' };
    }
    const mime = pickMime();
    try {
      this.media = mime ? new MediaRecorder(this.stream, { mimeType: mime }) : new MediaRecorder(this.stream);
    } catch {
      this.cleanup();
      return { ok: false, error: 'unsupported' };
    }
    this.chunks = [];
    this.media.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
    this.media.start(250);
    this.t0 = performance.now();
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AC();
      const src = this.ctx.createMediaStreamSource(this.stream);
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      src.connect(this.analyser);
    } catch {
      this.analyser = null;
    }
    this.finals = [];
    this.alternatives = [];
    this.interim = '';
    this.recError = undefined;
    if (opts.recognize !== false) this.startRecognition();
    if (opts.maxSeconds)
      setTimeout(() => {
        if (this.media?.state === 'recording') opts.onAutoStop?.();
      }, opts.maxSeconds * 1000);
    return { ok: true };
  }

  private startRecognition() {
    const Ctor = recCtor();
    if (!Ctor) {
      this.recError = 'unsupported';
      return;
    }
    try {
      const r = new Ctor();
      r.lang = 'es-ES';
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 3;
      r.onresult = (e: any) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            this.finals.push(res[0].transcript.trim());
            for (let k = 1; k < res.length; k++) this.alternatives.push(res[k].transcript.trim());
          } else interim += res[0].transcript;
        }
        this.interim = interim;
        this.onInterim?.([...this.finals, interim].join(' ').trim());
      };
      r.onerror = (e: any) => {
        this.recError = e?.error || 'error';
      };
      r.start();
      this.rec = r;
    } catch {
      this.recError = 'start-failed';
    }
  }

  elapsed() {
    return this.t0 ? (performance.now() - this.t0) / 1000 : 0;
  }

  /** Datos de forma de onda 0..255 (128 = silencio). */
  wave(): Uint8Array | null {
    if (!this.analyser) return null;
    this.analyser.getByteTimeDomainData(this.buf);
    return this.buf;
  }

  get recording() {
    return this.media?.state === 'recording';
  }

  async stop(): Promise<RecordingResult> {
    const duration = this.elapsed();
    const media = this.media;
    const mime = media?.mimeType || 'audio/webm';
    const blob = await new Promise<Blob>((resolve) => {
      if (!media || media.state === 'inactive') return resolve(new Blob(this.chunks, { type: mime }));
      media.onstop = () => resolve(new Blob(this.chunks, { type: mime }));
      media.stop();
    });
    // Dejamos un momento para que lleguen los últimos resultados del reconocedor.
    const transcripts = await new Promise<string[]>((resolve) => {
      if (!this.rec) return resolve(this.collect());
      const r = this.rec;
      let done = false;
      const fin = () => {
        if (done) return;
        done = true;
        resolve(this.collect());
      };
      r.onend = fin;
      try {
        r.stop();
      } catch {
        fin();
      }
      setTimeout(fin, 1500);
    });
    const recognitionError = transcripts.length ? undefined : this.recError || (this.rec ? 'no-speech' : 'unsupported');
    this.cleanup();
    return { blob, mime, duration, transcripts, recognitionError };
  }

  private collect() {
    const main = [...this.finals, this.interim].join(' ').replace(/\s+/g, ' ').trim();
    const list = main ? [main] : [];
    for (const a of this.alternatives) if (a && !list.includes(a)) list.push(a);
    return list;
  }

  cancel() {
    try {
      this.media?.state === 'recording' && this.media.stop();
      this.rec?.abort?.();
    } catch {
      /* nada */
    }
    this.cleanup();
  }

  private cleanup() {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.analyser = null;
    this.rec = null;
  }
}
