import { HelpCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GameViewport, type GameOverlayPanel } from './components/GameViewport';
import { buildET7Blueprint } from './game/mapBlueprint';
import { SCHOOL_LOGO_URL } from './game/survivalConfig';
import type { GameState } from './game/types';

export default function App() {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [activePanel, setActivePanel] = useState<GameOverlayPanel>('none');
  const blueprint = useMemo(() => buildET7Blueprint(), []);

  const togglePanel = (panel: GameOverlayPanel) => {
    if (panel !== 'controls' && gameState === 'TITLE_MENU') {
      setGameState('PLAYING');
    }
    setActivePanel((prev) => (prev === panel ? 'none' : panel));
  };

  const handlePrimaryAction = () => {
    setActivePanel('none');
    if (gameState === 'PLAYING') {
      setGameState('PAUSED');
    } else {
      setGameState('PLAYING');
    }
  };

  return (
    <div className="h-screen flex flex-col bg-[#13171d] text-[#f1f5f9] overflow-hidden">
      {/* Clean 3-Zone Game Header with Official ET7 School Logo */}
      <header className="flex items-center justify-between gap-3 sm:gap-6 px-3 sm:px-6 py-2.5 bg-[#161b23] border-b border-[#242c37] shrink-0">
        {/* Zone 1: Official ET7 Logo + Single wordmark */}
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <img
            src={SCHOOL_LOGO_URL}
            alt="Logo Escuela ET7"
            className="w-8 h-8 object-contain shrink-0"
          />
          <span className="text-sm sm:text-base font-bold tracking-tight text-slate-50">
            Escuela ET7
          </span>
        </div>

        {/* Zone 2: Clean single-line game menu links */}
        <nav
          aria-label="Menú del juego"
          className="flex items-center gap-3.5 sm:gap-6 overflow-x-auto"
        >
          {(
            [
              { id: 'map', label: 'Mapa' },
              { id: 'missions', label: 'Misiones' },
              { id: 'powers', label: 'Poderes' },
              { id: 'ranking', label: 'Ranking' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => togglePanel(item.id)}
              className={`py-1 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 border-b-2 cursor-pointer ${
                activePanel === item.id
                  ? 'text-amber-400 border-amber-500'
                  : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Dedicated Help button + Primary game action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => togglePanel('controls')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activePanel === 'controls'
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-[#1e2633] text-sky-300 border-sky-500/50 hover:bg-sky-600/25 hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Ayuda</span>
          </button>
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 rounded-lg hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {gameState === 'PLAYING' ? 'Pausar' : 'Jugar'}
          </button>
        </div>
      </header>

      {/* Full-Screen Playable Game Stage */}
      <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
        <GameViewport
          blueprint={blueprint}
          gameState={gameState}
          setGameState={setGameState}
          activePanel={activePanel}
          setActivePanel={setActivePanel}
        />
      </main>
    </div>
  );
}
