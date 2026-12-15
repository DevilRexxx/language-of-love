import { useCallback, useRef, useState } from 'react';
import RoseCanvas, { PHASE_TIMES } from './components/RoseCanvas';
import HudOverlay from './components/HudOverlay';
import languageData from './data/languageData.json';

export default function App() {
  const [stats, setStats] = useState({ sentences: 0, languages: 1 });
  const [activePhase, setActivePhase] = useState('bud');
  const [quoteVisible, setQuoteVisible] = useState(false);
  const [userControlled, setUserControlled] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [seekRequest, setSeekRequest] = useState(null);

  const lastStatsUpdateRef = useRef(0);

  const handleStatsUpdate = useCallback((sentences, languages) => {
    const now = performance.now();
    // Throttle React HUD re-renders smoothly while 3D runs at full 60fps
    if (now - lastStatsUpdateRef.current < 45 && sentences < 22186) return;
    lastStatsUpdateRef.current = now;
    setStats((prev) =>
      prev.sentences === sentences && prev.languages === languages
        ? prev
        : { sentences, languages }
    );
  }, []);

  const handleSelectPhase = useCallback((phase) => {
    setUserControlled(false);
    setAutoOrbit(true);
    setQuoteVisible(phase === 'quote');
    setSeekRequest({ time: PHASE_TIMES[phase] ?? 0, nonce: Date.now() });
  }, []);

  const handleReadWords = useCallback(() => {
    setUserControlled(false);
    setAutoOrbit(true);
    setQuoteVisible(false);
    setActivePhase('bloom');
    setSeekRequest({ time: PHASE_TIMES.closeup, nonce: Date.now() });
  }, []);

  const handleReplay = useCallback(() => {
    setUserControlled(false);
    setAutoOrbit(true);
    setQuoteVisible(false);
    setActivePhase('bud');
    setStats({ sentences: 0, languages: 1 });
    setSeekRequest({ time: 0, nonce: Date.now() });
  }, []);

  const handleResumeOrbit = useCallback(() => {
    setUserControlled(false);
    setAutoOrbit(true);
  }, []);

  const handleUserInteract = useCallback(() => {
    setUserControlled(true);
    setAutoOrbit(false);
  }, []);

  return (
    <main className="app-shell">
      <RoseCanvas
        seekRequest={seekRequest}
        autoOrbit={autoOrbit}
        onStatsUpdate={handleStatsUpdate}
        onPhaseChange={setActivePhase}
        onQuoteVisibility={setQuoteVisible}
        onUserInteract={handleUserInteract}
      />

      <HudOverlay
        sentences={stats.sentences}
        languages={stats.languages}
        totalLanguages={languageData.length}
        activePhase={activePhase}
        quoteVisible={quoteVisible}
        userControlled={userControlled}
        onSelectPhase={handleSelectPhase}
        onReadWords={handleReadWords}
        onReplay={handleReplay}
        onResumeOrbit={handleResumeOrbit}
      />
    </main>
  );
}
