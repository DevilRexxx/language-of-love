import { TOTAL_SENTENCES } from '../utils/petalCoordinates';

const PHASES = ['bud', 'stem', 'bloom', 'quote'];

export default function HudOverlay({
  sentences,
  languages,
  totalLanguages,
  activePhase,
  quoteVisible,
  userControlled,
  onSelectPhase,
  onReadWords,
  onReplay,
  onResumeOrbit,
}) {
  return (
    <div className="hud-overlay">
      {/* Top-Left Counters (exact layout from video) */}
      <div className="hud-stats">
        <div className="stat-block">
          <div className="stat-label">Sentences</div>
          <div className="stat-value">
            <span className="stat-current">{sentences.toLocaleString()}</span>
            <span className="stat-total">
              {' '}
              / {TOTAL_SENTENCES.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="stat-block">
          <div className="stat-label">Languages</div>
          <div className="stat-value">
            <span className="stat-current">{languages}</span>
            <span className="stat-total"> / {totalLanguages}</span>
          </div>
        </div>
      </div>

      {/* Top-Right Minimal Controls */}
      <div className="hud-actions">
        <button
          type="button"
          className="hud-btn"
          onClick={onReadWords}
          title="Zoom inside the rose to read the 117 languages"
        >
          Read Words
        </button>
        {userControlled && (
          <button
            type="button"
            className="hud-btn"
            onClick={onResumeOrbit}
            title="Resume gentle auto-orbit"
          >
            Auto-Orbit
          </button>
        )}
        <button
          type="button"
          className="hud-btn"
          onClick={onReplay}
          title="Replay full animation"
        >
          ↻ Replay
        </button>
      </div>

      {/* Bottom-Center Poetic Quote */}
      <div className={`hud-quote ${quoteVisible ? 'is-visible' : ''}`}>
        <p>Love has no language,</p>
        <p>yet every language knows how to express it.</p>
      </div>

      {/* Bottom-Left Phase Indicator */}
      <nav className="hud-phases" aria-label="Animation phases">
        {PHASES.map((phase) => {
          const isActive = activePhase === phase;
          return (
            <button
              key={phase}
              type="button"
              className={`phase-item ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelectPhase(phase)}
            >
              <span className="phase-dot">•</span>
              <span className="phase-name">{phase}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom-Right Subtle Interaction Hint */}
      <div className="hud-hint">Drag · Zoom</div>
    </div>
  );
}
