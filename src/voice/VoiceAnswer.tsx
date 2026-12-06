import { useEffect, useRef, useState } from 'react';
import { Btn, Es } from '../components/Es';
import { V } from '../i18n/voiceUi';
import { Phrase } from '../i18n/ui';
import { speak } from '../audio/speech';
import { ding } from '../audio/sfx';
import { useGame, Cefr } from '../store';
import { liveRecognitionSupported, micSupported, MicError, VoiceRecorder } from './recorder';
import { Analysis, Recording, deleteRecording, downloadBlob, extFor, newId, saveRecording, updateRecording } from './db';
import { analyzeAnswer, getHint, Hint, serverStatus, transcribeAudio } from './ai';
import { useVoice } from './store';
import { offlineHint } from './hints';

// ---------------- Forma de onda y temporizador ----------------
export function Waveform({ rec }: { rec: VoiceRecorder | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      const c = ref.current;
      if (c) {
        const w = (c.width = c.clientWidth * 2),
          h = (c.height = c.clientHeight * 2);
        const g = c.getContext('2d')!;
        g.clearRect(0, 0, w, h);
        const data = rec?.wave();
        g.lineWidth = 5;
        g.strokeStyle = '#ff7a00';
        g.beginPath();
        if (data) {
          const step = data.length / 64;
          for (let i = 0; i < 64; i++) {
            const v = Math.abs(data[Math.floor(i * step)] - 128) / 128;
            const bh = Math.max(4, v * h * 1.8);
            const x = (i + 0.5) * (w / 64);
            g.moveTo(x, h / 2 - bh / 2);
            g.lineTo(x, h / 2 + bh / 2);
          }
        } else {
          const t = performance.now() / 200;
          for (let i = 0; i < 64; i++) {
            const bh = 6 + Math.abs(Math.sin(t + i * 0.4)) * h * 0.3;
            const x = (i + 0.5) * (w / 64);
            g.moveTo(x, h / 2 - bh / 2);
            g.lineTo(x, h / 2 + bh / 2);
          }
        }
        g.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [rec]);
  return <canvas ref={ref} className="wave" />;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function Timer({ rec }: { rec: VoiceRecorder | null }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const i = setInterval(() => setT(rec?.elapsed() || 0), 200);
    return () => clearInterval(i);
  }, [rec]);
  return <span className="rec-timer">⏺ {fmt(t)}</span>;
}

const micErrorText = (e: MicError): Phrase =>
  e === 'denied' ? V.micDenied : e === 'no-device' ? V.micMissing : e === 'insecure' ? V.micInsecure : V.micUnsupported;

// ---------------- Consentimiento ----------------
export function ConsentGate({ children }: { children: React.ReactNode }) {
  const c = useVoice((s) => s.consent);
  const set = useVoice((s) => s.setConsent);
  const [parent, setParent] = useState(false);
  const [ai, setAi] = useState(true);
  const [audio, setAudio] = useState(false);
  const [pin, setPin] = useState('');
  if (c.parent) return <>{children}</>;
  return (
    <div className="card consent">
      <Es t={V.consentTitle} as="h2" />
      <Es t={V.consentText} as="p" />
      <label className="check">
        <input type="checkbox" checked={parent} onChange={(e) => setParent(e.target.checked)} /> <Es t={V.consentParent} />
      </label>
      <label className="check">
        <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} /> <Es t={V.consentAi} />
      </label>
      <label className="check">
        <input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} /> <Es t={V.consentAudio} />
      </label>
      <label className="field">
        <Es t={V.consentPin} />
        <input inputMode="numeric" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
      </label>
      <Btn
        label={V.consentAccept}
        icon="✅"
        className="primary"
        disabled={!parent}
        onClick={() => set({ parent: true, ai, audioUpload: audio, date: Date.now(), pin: pin.length === 4 ? pin : undefined })}
      />
      {!parent && <Es t={V.consentNeeded} as="small" className="muted" />}
    </div>
  );
}

// ---------------- Botón de micrófono para respuestas cortas (juegos de palabras) ----------------
type MicProps = {
  game: string;
  topic: Phrase;
  question: Phrase;
  onDone: (transcripts: string[], rec: Recording | null) => void;
  maxSeconds?: number;
  disabled?: boolean;
  small?: boolean;
  save?: boolean; // false: no guardar en «Mis grabaciones» (p. ej., una sola letra)
};
export function MicButton({ game, topic, question, onDone, maxSeconds = 8, disabled, small, save = true }: MicProps) {
  const consent = useVoice((s) => s.consent);
  const [state, setState] = useState<'idle' | 'rec' | 'busy'>('idle');
  const [err, setErr] = useState<Phrase | null>(null);
  const [live, setLive] = useState('');
  const recRef = useRef<VoiceRecorder | null>(null);
  const level = useGame((s) => s.cefr);

  const stop = async () => {
    const r = recRef.current;
    if (!r || !r.recording) return;
    setState('busy');
    const res = await r.stop();
    recRef.current = null;
    let transcripts = res.transcripts;
    let source: Recording['source'] = 'browser';
    if (!transcripts.length && consent.audioUpload && (await serverStatus()).stt) {
      const t = await transcribeAudio(res.blob);
      if (t.ok && t.data.text) {
        transcripts = [t.data.text];
        source = 'server';
      }
    }
    const rec: Recording = {
      id: newId(),
      date: Date.now(),
      game,
      topic,
      question,
      audio: res.blob,
      mime: res.mime,
      duration: res.duration,
      transcript: transcripts[0] || '',
      source,
      attempt: 1,
      level,
    };
    if (save) await saveRecording(rec).catch(() => undefined);
    setState('idle');
    setLive('');
    if (!transcripts.length) setErr(res.recognitionError === 'unsupported' ? V.noRecognition : V.noSpeech);
    onDone(transcripts, rec);
  };

  const start = async () => {
    setErr(null);
    if (!consent.parent) return setErr(V.consentNeeded);
    const r = new VoiceRecorder();
    r.onInterim = setLive;
    const ok = await r.start({ maxSeconds, onAutoStop: stop });
    if (!ok.ok) return setErr(micErrorText(ok.error));
    recRef.current = r;
    setState('rec');
  };

  useEffect(() => () => recRef.current?.cancel(), []);

  if (!micSupported()) return null;
  return (
    <div className={`mic-wrap ${small ? 'small' : ''}`}>
      <button className={`mic-btn ${state === 'rec' ? 'on' : ''}`} disabled={disabled || state === 'busy'} onClick={() => (state === 'rec' ? stop() : start())}>
        {state === 'rec' ? '⏹' : '🎤'}
      </button>
      {state === 'rec' && (
        <div className="mic-live">
          <Waveform rec={recRef.current} />
          <Timer rec={recRef.current} /> <span className="muted">{live}</span>
        </div>
      )}
      {err && <Es t={err} as="small" className="warn" />}
    </div>
  );
}

// ---------------- Resaltado de errores ----------------
function highlight(text: string, frags: string[], cls: string) {
  const parts: { t: string; hit: boolean }[] = [];
  const low = text.toLowerCase();
  const marks: [number, number][] = [];
  for (const f of frags) {
    if (!f.trim()) continue;
    const i = low.indexOf(f.toLowerCase());
    if (i >= 0 && !marks.some(([a, b]) => i < b && i + f.length > a)) marks.push([i, i + f.length]);
  }
  marks.sort((a, b) => a[0] - b[0]);
  let pos = 0;
  for (const [a, b] of marks) {
    if (a > pos) parts.push({ t: text.slice(pos, a), hit: false });
    parts.push({ t: text.slice(a, b), hit: true });
    pos = b;
  }
  if (pos < text.length) parts.push({ t: text.slice(pos), hit: false });
  return parts.map((p, i) => (p.hit ? <mark key={i} className={cls}>{p.t}</mark> : <span key={i}>{p.t}</span>));
}

export function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!blob) return setUrl('');
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url;
}

// ---------------- Panel de corrección ----------------
export function Feedback({ rec, onRetry }: { rec: Recording; onRetry?: () => void }) {
  const a = rec.analysis;
  const [showExp, setShowExp] = useState(true);
  const [showHy, setShowHy] = useState(false);
  const url = useBlobUrl(rec.audio);
  const corrected = rec.teacher?.corrected || a?.corrected || '';
  return (
    <div className="feedback">
      {url && (
        <div className="fb-row">
          <Es t={V.yourRecording} as="b" />
          <audio src={url} controls preload="metadata" />
        </div>
      )}
      <div className="fb-row">
        <Es t={V.yourAnswer} as="b" />
        <div className="fb-text">{a ? highlight(rec.transcript, a.errors.map((e) => e.wrong), 'bad') : rec.transcript || '—'}</div>
      </div>
      {!a && !rec.teacher?.corrected && <Es t={rec.aiError === 'no_consent' ? V.aiNoConsent : rec.aiError === 'not_configured' ? V.aiOff : rec.aiError ? V.aiFailed : V.savedForTeacher} as="p" className="muted" />}
      {a?.verdict === 'correct' && (
        <div className="fb-ok">
          <Es t={V.excellent} as="b" />
        </div>
      )}
      {a?.verdict === 'unclear' && <Es t={V.unclear} as="p" className="warn" />}
      {a?.verdict === 'off_topic' && <Es t={V.offTopic} as="p" className="warn" />}
      {corrected && (a?.verdict === 'errors' || a?.verdict === 'off_topic' || rec.teacher?.corrected) && (
        <div className="fb-row">
          <Es t={V.corrected} as="b" />
          <div className="fb-text">
            {highlight(corrected, a ? a.errors.map((e) => e.right) : [], 'good')}{' '}
            <button className="mini" onClick={() => speak(corrected, { force: true })}>
              🔊
            </button>
          </div>
          {showHy && a?.corrected_hy && <div className="phrase-hy" lang="hy">🇦🇲 {a.corrected_hy}</div>}
        </div>
      )}
      {a && a.errors.length > 0 && (
        <div className="fb-errors">
          <Es t={V.grammarErrors} as="b" />
          {a.errors.map((e, i) => (
            <div key={i} className="fb-err">
              <div>
                <mark className="bad">{e.wrong}</mark> → <mark className="good">{e.right}</mark>{' '}
                <button className="mini" onClick={() => speak(e.right, { force: true })}>
                  🔊
                </button>{' '}
                <small className="pill">{e.type}</small>
              </div>
              {showExp && (
                <>
                  <div className="fb-exp">🇪🇸 {e.es}</div>
                  <div className="fb-exp" lang="hy">
                    🇦🇲 {e.hy}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {a && (a.summary_es || a.more_natural) && showExp && (
        <div className="fb-row">
          {a.summary_es && <Es t={{ es: a.summary_es, hy: a.summary_hy }} as="p" />}
          {a.more_natural && a.more_natural.trim() !== corrected.trim() && (
            <p>
              <Es t={V.moreNatural} as="b" /> <i>{a.more_natural}</i>{' '}
              <button className="mini" onClick={() => speak(a.more_natural, { force: true })}>
                🔊
              </button>
            </p>
          )}
        </div>
      )}
      {a && a.new_words.length > 0 && (
        <div className="fb-row">
          <Es t={V.newWords} as="b" />
          <div className="chips">
            {a.new_words.map((w, i) => (
              <Es key={i} t={w} className="chip" speakOnClick />
            ))}
          </div>
        </div>
      )}
      {(rec.teacher?.comment || rec.teacher?.score !== undefined) && (
        <div className="fb-row teacher-note">
          <Es t={V.reviewed} as="b" /> {rec.teacher?.score !== undefined && <span className="pill">{rec.teacher.score}/10</span>} <span>{rec.teacher?.comment}</span>
        </div>
      )}
      <div className="row wrap">
        {url && <Btn label={V.playMine} icon="▶️" className="small" onClick={() => new Audio(url).play().catch(() => undefined)} />}
        {corrected && <Btn label={V.playCorrection} icon="🔊" className="small" onClick={() => speak(corrected, { force: true })} />}
        {a && <Btn label={showExp ? V.hideExplanation : V.seeExplanation} icon="💡" className="small" onClick={() => setShowExp(!showExp)} />}
        {a?.corrected_hy && <Btn label={showHy ? V.hideTranslation : V.seeTranslation} icon="🇦🇲" className="small" onClick={() => setShowHy(!showHy)} />}
        {onRetry && <Btn label={V.tryAgain} icon="🔁" className="small" onClick={onRetry} />}
      </div>
    </div>
  );
}

// ---------------- Respuesta oral completa (grabar → texto → análisis) ----------------
export type AnswerContext = {
  game: string;
  topic: Phrase;
  character: string;
  question: Phrase;
  level: Cefr;
  mode: 'guided' | 'free' | 'exam';
  history: { who: 'npc' | 'raz'; text: string }[];
};

type Props = AnswerContext & {
  defer?: boolean; // no mostrar correcciones ahora
  showHint?: boolean;
  firstId?: string;
  attempt?: number;
  onResult: (rec: Recording) => void;
  onRetry?: () => void;
};

export function VoiceAnswer(props: Props) {
  const { game, topic, character, question, level, mode, history, defer, showHint = true, onResult, onRetry } = props;
  const consent = useVoice((s) => s.consent);
  const addErrors = useVoice((s) => s.addErrors);
  const [stage, setStage] = useState<'idle' | 'rec' | 'stt' | 'review' | 'analyzing' | 'done'>('idle');
  const [typed, setTyped] = useState(!micSupported());
  const [text, setText] = useState('');
  const [live, setLive] = useState('');
  const [err, setErr] = useState<Phrase | null>(null);
  const [rec, setRec] = useState<Recording | null>(null);
  const [hint, setHint] = useState<Hint | null | 'offline'>(null);
  const [hintBusy, setHintBusy] = useState(false);
  const recRef = useRef<VoiceRecorder | null>(null);
  const url = useBlobUrl(rec?.audio);

  useEffect(() => () => recRef.current?.cancel(), []);

  const stopRec = async () => {
    const r = recRef.current;
    if (!r || !r.recording) return;
    setStage('stt');
    const res = await r.stop();
    recRef.current = null;
    let t = res.transcripts[0] || '';
    let source: Recording['source'] = 'browser';
    if (!t && consent.audioUpload && (await serverStatus()).stt) {
      const s = await transcribeAudio(res.blob);
      if (s.ok && s.data.text) {
        t = s.data.text;
        source = 'server';
      }
    }
    const r2: Recording = {
      id: newId(),
      date: Date.now(),
      game,
      topic,
      question,
      audio: res.blob,
      mime: res.mime,
      duration: res.duration,
      transcript: t,
      source,
      attempt: props.attempt || 1,
      firstId: props.firstId,
      level,
    };
    await saveRecording(r2).catch(() => undefined);
    setRec(r2);
    setText(t);
    setLive('');
    if (!t) setErr(res.recognitionError === 'unsupported' ? V.noRecognition : V.noSpeech);
    setStage('review');
  };

  const startRec = async () => {
    setErr(null);
    const r = new VoiceRecorder();
    r.onInterim = setLive;
    const ok = await r.start({ maxSeconds: 60, onAutoStop: stopRec });
    if (!ok.ok) {
      setErr(micErrorText(ok.error));
      setTyped(true);
      return;
    }
    recRef.current = r;
    setStage('rec');
  };

  const discard = async () => {
    if (rec) await deleteRecording(rec.id).catch(() => undefined);
    setRec(null);
    setText('');
    setErr(null);
    setStage('idle');
  };

  const submit = async () => {
    const answer = text.trim();
    if (!answer) return;
    let r = rec;
    const edited = !!r && r.transcript !== answer;
    if (!r) {
      r = { id: newId(), date: Date.now(), game, topic, question, duration: 0, transcript: answer, source: 'typed', attempt: props.attempt || 1, firstId: props.firstId, level };
      await saveRecording(r).catch(() => undefined);
    } else if (edited) {
      r = { ...r, transcript: answer, source: 'typed' };
      await updateRecording(r.id, { transcript: answer, source: 'typed' }).catch(() => undefined);
    }
    setStage('analyzing');
    let analysis: Analysis | null = null;
    let aiError: string | undefined;
    const st = await serverStatus();
    if (!st.ai) aiError = 'not_configured';
    else if (!consent.ai) aiError = 'no_consent';
    else {
      const res = await analyzeAnswer({ level, topic: topic.es, character, question: question.es, answer, source: r.source, mode, history });
      if (res.ok) analysis = res.data;
      else aiError = res.error;
    }
    const done: Recording = { ...r, analysis, aiError };
    await updateRecording(r.id, { analysis, aiError }).catch(() => undefined);
    if (analysis && analysis.errors.length) addErrors(analysis.errors, answer, analysis.corrected);
    if (analysis) ding(analysis.verdict === 'correct');
    setRec(done);
    setStage('done');
    onResult(done);
  };

  const askHint = async () => {
    setHintBusy(true);
    const st = await serverStatus();
    if (st.ai && consent.ai) {
      const h = await getHint({ question: question.es, level, topic: topic.es });
      setHint(h.ok ? h.data : 'offline');
    } else setHint('offline');
    setHintBusy(false);
  };

  const off = offlineHint(question.es);
  return (
    <div className="voice-answer">
      {stage !== 'done' && (
        <>
          {!typed && (stage === 'idle' || stage === 'rec') && (
            <div className="mic-area">
              <button className={`mic-big ${stage === 'rec' ? 'on' : ''}`} onClick={() => (stage === 'rec' ? stopRec() : startRec())} aria-label={stage === 'rec' ? V.stop.es : V.record.es}>
                {stage === 'rec' ? '⏹' : '🎤'}
              </button>
              <div className="mic-side">
                <Btn label={stage === 'rec' ? V.stop : V.record} icon={stage === 'rec' ? '⏹' : '⏺'} className={stage === 'rec' ? 'danger' : 'primary'} onClick={() => (stage === 'rec' ? stopRec() : startRec())} />
                {stage === 'rec' ? (
                  <>
                    <Waveform rec={recRef.current} />
                    <div>
                      <Timer rec={recRef.current} /> <Es t={V.listening} as="small" />
                    </div>
                    {live && <div className="live-text">{live}</div>}
                  </>
                ) : (
                  !liveRecognitionSupported() && <Es t={V.noRecognition} as="small" className="muted" />
                )}
              </div>
            </div>
          )}
          {stage === 'stt' && <div className="muted">⏳</div>}
          {(stage === 'review' || typed) && (
            <div className="review">
              {rec && (
                <>
                  <Es t={V.youSaid} as="b" />
                  {rec.source !== 'typed' && <Es t={V.recognizedBy} as="small" className="muted" />}
                </>
              )}
              <textarea value={text} rows={2} placeholder={V.typeHere.es} onChange={(e) => setText(e.target.value)} lang="es" />
              <Es t={V.sendNotice} as="small" className="muted" />
              <div className="row wrap">
                <Btn label={V.analyze} icon="✅" className="primary" disabled={!text.trim()} onClick={submit} />
                {url && <Btn label={V.playMine} icon="▶️" className="small" onClick={() => new Audio(url).play().catch(() => undefined)} />}
                {rec?.audio && <Btn label={V.download} icon="💾" className="small" onClick={() => downloadBlob(rec.audio!, `raz7-${rec.id}.${extFor(rec.mime)}`)} />}
                {rec && <Btn label={V.delete} icon="🗑️" className="small" onClick={discard} />}
                {micSupported() && <Btn label={V.tryAgain} icon="🔁" className="small" onClick={() => { discard(); setTyped(false); }} />}
              </div>
            </div>
          )}
          {stage === 'analyzing' && <Es t={V.thinking} as="p" className="muted pulse" />}
          {err && <Es t={err} as="p" className="warn" />}
          <div className="row wrap">
            {!typed && stage === 'idle' && <Btn label={V.writeInstead} icon="⌨️" className="small ghost" onClick={() => setTyped(true)} />}
            {showHint && stage !== 'analyzing' && <Btn label={V.hint} icon="💡" className="small ghost" disabled={hintBusy} onClick={askHint} />}
          </div>
          {hint && (
            <div className="hint-box">
              {hint === 'offline' ? (
                <>
                  <Es t={V.hintOffline} as="small" className="muted" />
                  <Es t={off.hint} as="p" />
                  <p>
                    <Es t={V.hintStarter} as="b" /> <Es t={off.starter} speakOnClick />
                  </p>
                </>
              ) : (
                <>
                  <Es t={{ es: hint.hint_es, hy: hint.hint_hy }} as="p" />
                  <p>
                    <Es t={V.hintStarter} as="b" /> <Es t={{ es: hint.starter_es, hy: hint.starter_hy }} speakOnClick />
                  </p>
                  <div className="chips">
                    {hint.words.map((w, i) => (
                      <Es key={i} t={w} className="chip" speakOnClick />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </>
      )}
      {stage === 'done' && rec && (defer ? <Es t={rec.analysis || rec.aiError ? V.deferred : V.savedForTeacher} as="p" className="muted" /> : <Feedback rec={rec} onRetry={onRetry} />)}
    </div>
  );
}
