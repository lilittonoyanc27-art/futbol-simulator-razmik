// Jugadores de los concursos: RAZ, el profesor (en el mismo dispositivo) y rivales virtuales.
import { Es } from '../components/Es';
import { Phrase } from '../i18n/ui';
import { S } from '../i18n/showsUi';
import type { Cefr } from '../store';

export type Contestant = {
  id: 'raz' | 'profe' | 'marco' | 'rodrigo';
  name: string;
  human: boolean;
  color: string;
  skill: number; // solo rivales virtuales: probabilidad de acertar
};

export type PlayMode = 'solo' | 'profe' | 'marco' | 'rodrigo' | 'dos' | 'campeonato';

export const PLAY_MODES: { id: PlayMode; icon: string; label: Phrase }[] = [
  { id: 'solo', icon: '🏃', label: S.solo },
  { id: 'profe', icon: '👩‍🏫', label: S.vsTeacher },
  { id: 'marco', icon: '🔵', label: S.vsMarco },
  { id: 'rodrigo', icon: '🟢', label: S.vsRodrigo },
  { id: 'dos', icon: '⚔️', label: S.vsTwo },
  { id: 'campeonato', icon: '🏆', label: S.championship },
];

const BASE: Record<Cefr, number> = { A1: 0.5, A2: 0.56, B1: 0.62, B2: 0.68 };

export function contestants(mode: PlayMode, level: Cefr): Contestant[] {
  const raz: Contestant = { id: 'raz', name: 'RAZ', human: true, color: '#ff7a00', skill: 1 };
  const profe: Contestant = { id: 'profe', name: S.teacher.es, human: true, color: '#8b5cf6', skill: 1 };
  const marco: Contestant = { id: 'marco', name: 'Marco', human: false, color: '#2563eb', skill: BASE[level] + 0.05 };
  const rodrigo: Contestant = { id: 'rodrigo', name: 'Rodrigo', human: false, color: '#16a34a', skill: BASE[level] };
  switch (mode) {
    case 'solo':
      return [raz];
    case 'profe':
      return [raz, profe];
    case 'marco':
      return [raz, marco];
    case 'rodrigo':
      return [raz, rodrigo];
    default:
      return [raz, marco, rodrigo];
  }
}

export const LOOKS: Record<Contestant['id'], { shirt: string; shorts: string; skin: string; hair: string }> = {
  raz: { shirt: '#ff7a00', shorts: '#0b1d3a', skin: '#e3b18c', hair: '#1a0f08' },
  profe: { shirt: '#8b5cf6', shorts: '#1f2937', skin: '#d9a47e', hair: '#3b2416' },
  marco: { shirt: '#2563eb', shorts: '#ffffff', skin: '#f1c7a5', hair: '#6b4423' },
  rodrigo: { shirt: '#16a34a', shorts: '#111827', skin: '#c68b62', hair: '#0f0a05' },
};

export function PlayersPick({ value, onChange }: { value: PlayMode; onChange: (m: PlayMode) => void }) {
  return (
    <div className="players-pick">
      <Es t={S.whoPlays} as="h3" />
      <div className="mode-pick">
        {PLAY_MODES.map((m) => (
          <button key={m.id} className={`mode-opt ${value === m.id ? 'on' : ''}`} onClick={() => onChange(m.id)}>
            <span className="big">{m.icon}</span>
            <b>{m.label.es}</b>
            {m.id === 'campeonato' && <small>{S.championshipDesc.es}</small>}
          </button>
        ))}
      </div>
      {value !== 'solo' && value !== 'profe' && <Es t={S.rivalsNote} as="small" className="muted" />}
    </div>
  );
}

/** Pantalla intermedia para pasar el dispositivo entre dos personas. */
export function HandOver({ who, onGo }: { who: Contestant; onGo: () => void }) {
  return (
    <div className="card center handover">
      <div className="big-emoji">📱</div>
      <h2>
        <Es t={S.turnOf} /> <span style={{ color: who.color }}>{who.name}</span>
      </h2>
      <Es t={S.passDevice} as="p" className="muted" />
      <button className="btn big" onClick={onGo}>
        ▶️ {S.startMyTurn.es}
      </button>
    </div>
  );
}

export type Standing = { id: Contestant['id']; name: string; color: string; points: number; games: number; wins: number };

export function StandingsTable({ rows }: { rows: Standing[] }) {
  const sorted = [...rows].sort((a, b) => b.points - a.points);
  return (
    <div className="rep-table-wrap">
      <table className="rep-table">
        <thead>
          <tr>
            <th>#</th>
            <th>
              <Es t={S.standings} />
            </th>
            <th>
              <Es t={S.points} />
            </th>
            <th>🏆</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.id}>
              <td className="num">{i + 1}</td>
              <td style={{ color: r.color, fontWeight: 800 }}>{r.name}</td>
              <td className="num">{r.points}</td>
              <td className="num">{r.wins}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
