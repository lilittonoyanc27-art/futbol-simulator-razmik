// Plató RAZ: acceso a los concursos de televisión.
import { Btn, Es } from '../components/Es';
import { UI } from '../i18n/ui';
import { S } from '../i18n/showsUi';
import { ABC_ROUNDS } from '../data/abc';
import { RIDDLES } from '../data/ruleta';

export function ShowsHub({ onBack, go }: { onBack: () => void; go: (s: 'abcSetup' | 'ruletaSetup') => void }) {
  const fut = ABC_ROUNDS.filter((r) => r.group === 'futbol').length;
  const oth = ABC_ROUNDS.length - fut;
  return (
    <div className="screen shows">
      <div className="screen-head">
        <Btn label={UI.back} icon="⬅️" className="ghost small" onClick={onBack} />
        <Es t={S.showsTitle} as="h2" />
      </div>
      <div className="shows-grid">
        <div className="show-card abc">
          <div className="show-icon">🔤</div>
          <Es t={S.abcTitle} as="h3" />
          <Es t={S.abcDesc} as="p" />
          <small className="muted">
            {fut} + {oth} · 27 × {ABC_ROUNDS.length}
          </small>
          <Btn label={UI.play} icon="▶️" className="big" onClick={() => go('abcSetup')} />
        </div>
        <div className="show-card ruleta">
          <div className="show-icon">🎡</div>
          <Es t={S.ruletaTitle} as="h3" />
          <Es t={S.ruletaDesc} as="p" />
          <small className="muted">{RIDDLES.length} · A1–B2</small>
          <Btn label={UI.play} icon="▶️" className="big" onClick={() => go('ruletaSetup')} />
        </div>
      </div>
    </div>
  );
}
