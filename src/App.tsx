import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, SkipForward, SkipBack, Volume2, VolumeX, Terminal } from 'lucide-react';

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const CANVAS_SIZE = GRID_SIZE * CELL_SIZE;

const TRACKS = [
  { id: 1, title: 'SYS.AUDIO.01 // NEON_NIGHTS', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { id: 2, title: 'SYS.AUDIO.02 // CYBER_CITY', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { id: 3, title: 'SYS.AUDIO.03 // SYNTH_DREAM', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' },
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // UI State (Synced from Game Ref for Overlays)
  const [uiState, setUiState] = useState({ score: 0, gameOver: false, isPaused: false });
  
  // Audio State
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.5);

  // Core Game State (Mutable ref for requestAnimationFrame loop)
  const gameRef = useRef({
    snake: [{ x: 10, y: 10 }],
    direction: { x: 0, y: -1 },
    nextDirection: { x: 0, y: -1 },
    food: { x: 15, y: 5 },
    lastMoveTime: 0,
    speed: 120,
    score: 0,
    gameOver: false,
    isPaused: false,
    shakeUntil: 0,
    particles: [] as Particle[]
  });

  const resetGame = () => {
    gameRef.current = {
      snake: [{ x: 10, y: 10 }],
      direction: { x: 0, y: -1 },
      nextDirection: { x: 0, y: -1 },
      food: { x: Math.floor(Math.random() * GRID_SIZE), y: Math.floor(Math.random() * GRID_SIZE) },
      lastMoveTime: performance.now(),
      speed: 120,
      score: 0,
      gameOver: false,
      isPaused: false,
      shakeUntil: 0,
      particles: []
    };
    setUiState({ score: 0, gameOver: false, isPaused: false });
  };

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      const state = gameRef.current;
      
      if (e.key === ' ') {
        state.isPaused = !state.isPaused;
        setUiState(prev => ({ ...prev, isPaused: state.isPaused }));
        return;
      }

      const { x, y } = state.direction;
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W':
          if (y !== 1) state.nextDirection = { x: 0, y: -1 }; break;
        case 'ArrowDown': case 's': case 'S':
          if (y !== -1) state.nextDirection = { x: 0, y: 1 }; break;
        case 'ArrowLeft': case 'a': case 'A':
          if (x !== 1) state.nextDirection = { x: -1, y: 0 }; break;
        case 'ArrowRight': case 'd': case 'D':
          if (x !== -1) state.nextDirection = { x: 1, y: 0 }; break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Game Loop
  useEffect(() => {
    let animationFrameId: number;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    const update = (time: number) => {
      const state = gameRef.current;
      if (state.gameOver || state.isPaused) return;

      // Update particles
      state.particles = state.particles.filter(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 16; // approx 1 frame at 60fps
        return p.life > 0;
      });

      // Move snake
      if (time - state.lastMoveTime > state.speed) {
        state.direction = state.nextDirection;
        const head = state.snake[0];
        const newHead = { x: head.x + state.direction.x, y: head.y + state.direction.y };

        // Wall Collision
        if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
          state.gameOver = true;
          state.shakeUntil = Date.now() + 500;
          setUiState(prev => ({ ...prev, gameOver: true }));
          return;
        }

        // Self Collision
        if (state.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
          state.gameOver = true;
          state.shakeUntil = Date.now() + 500;
          setUiState(prev => ({ ...prev, gameOver: true }));
          return;
        }

        state.snake.unshift(newHead);

        // Food Collision
        if (newHead.x === state.food.x && newHead.y === state.food.y) {
          state.score += 10;
          state.speed = Math.max(50, state.speed - 2);
          state.shakeUntil = Date.now() + 150;
          setUiState(prev => ({ ...prev, score: state.score }));
          
          // Spawn Juice Particles
          for(let i = 0; i < 20; i++) {
            state.particles.push({
              x: state.food.x * CELL_SIZE + CELL_SIZE / 2,
              y: state.food.y * CELL_SIZE + CELL_SIZE / 2,
              vx: (Math.random() - 0.5) * 12,
              vy: (Math.random() - 0.5) * 12,
              life: 400 + Math.random() * 400,
              maxLife: 800,
              color: Math.random() > 0.5 ? '#00FFFF' : '#FF00FF'
            });
          }

          // Generate new food
          let newFood;
          while (true) {
            newFood = { x: Math.floor(Math.random() * GRID_SIZE), y: Math.floor(Math.random() * GRID_SIZE) };
            if (!state.snake.some(s => s.x === newFood.x && s.y === newFood.y)) break;
          }
          state.food = newFood;
        } else {
          state.snake.pop();
        }
        state.lastMoveTime = time;
      }
    };

    const draw = () => {
      const state = gameRef.current;
      
      // Clear background
      ctx.fillStyle = '#050505';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      ctx.save();
      
      // Screen Shake
      if (Date.now() < state.shakeUntil) {
        const dx = (Math.random() - 0.5) * 10;
        const dy = (Math.random() - 0.5) * 10;
        ctx.translate(dx, dy);
      }

      // Draw Grid (Subtle)
      ctx.strokeStyle = 'rgba(0, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= CANVAS_SIZE; i += CELL_SIZE) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_SIZE); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_SIZE, i); ctx.stroke();
      }

      // Draw Food (Magenta)
      ctx.fillStyle = '#FF00FF';
      ctx.shadowColor = '#FF00FF';
      ctx.shadowBlur = 15;
      ctx.fillRect(state.food.x * CELL_SIZE + 2, state.food.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);

      // Draw Snake (Cyan)
      state.snake.forEach((segment, i) => {
        ctx.fillStyle = i === 0 ? '#FFFFFF' : '#00FFFF';
        ctx.shadowColor = '#00FFFF';
        ctx.shadowBlur = i === 0 ? 20 : 10;
        ctx.fillRect(segment.x * CELL_SIZE + 1, segment.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
      });

      // Draw Particles
      state.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.globalAlpha = p.life / p.maxLife;
        ctx.fillRect(p.x, p.y, 4, 4);
      });
      ctx.globalAlpha = 1.0;

      ctx.restore();
    };

    const loop = (time: number) => {
      update(time);
      draw();
      animationFrameId = requestAnimationFrame(loop);
    };
    
    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, []);

  // Audio Logic
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(e => console.error("AUDIO.ERR:", e));
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, currentTrackIndex]);

  const togglePlay = () => setIsPlaying(!isPlaying);
  const nextTrack = () => { setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length); setIsPlaying(true); };
  const prevTrack = () => { setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length); setIsPlaying(true); };
  const handleTrackEnd = () => nextTrack();

  return (
    <div className="min-h-screen bg-[#050505] text-[#00FFFF] font-mono flex flex-col items-center justify-center p-4 scanlines crt-flicker selection:bg-[#FF00FF] selection:text-black">
      
      {/* Top HUD */}
      <header className="w-full max-w-2xl flex justify-between items-end mb-6 border-b border-[#00FFFF] pb-2">
        <div>
          <h1 className="text-5xl font-bold tracking-tighter glitch" data-text="NEURAL.SNAKE">
            NEURAL.SNAKE
          </h1>
          <div className="text-xs text-[#FF00FF] mt-1 flex items-center gap-2">
            <Terminal size={12} /> SYSTEM.INITIALIZE() // STATUS: ONLINE
          </div>
        </div>
        <div className="text-right">
          <div className="text-sm text-[#00FFFF]/70">DATA.COLLECTED</div>
          <div className="text-4xl font-bold text-[#FF00FF] drop-shadow-[0_0_8px_rgba(255,0,255,0.8)]">
            {uiState.score.toString().padStart(6, '0')}
          </div>
        </div>
      </header>

      {/* Game Container */}
      <main className="relative border-2 border-[#00FFFF] p-1 bg-black shadow-[0_0_30px_rgba(0,255,255,0.15)]">
        <canvas
          ref={canvasRef}
          width={CANVAS_SIZE}
          height={CANVAS_SIZE}
          className="block bg-[#050505]"
        />

        {/* Overlays */}
        {uiState.gameOver && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-20 backdrop-blur-sm border border-[#FF00FF]">
            <h2 className="text-6xl text-[#FF00FF] glitch mb-2 font-bold" data-text="FATAL_ERROR">FATAL_ERROR</h2>
            <p className="text-[#00FFFF] mb-8 text-xl tracking-widest">SYS.HALTED // SCORE: {uiState.score}</p>
            <button 
              onClick={resetGame}
              className="px-8 py-3 border-2 border-[#00FFFF] text-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-colors uppercase tracking-widest font-bold text-xl shadow-[0_0_15px_rgba(0,255,255,0.5)] cursor-pointer"
            >
              REBOOT.SEQ()
            </button>
          </div>
        )}

        {uiState.isPaused && !uiState.gameOver && (
          <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20 backdrop-blur-sm">
            <h2 className="text-5xl text-[#00FFFF] glitch tracking-widest font-bold" data-text="SYS.PAUSED">SYS.PAUSED</h2>
          </div>
        )}
      </main>

      {/* Instructions */}
      <div className="w-full max-w-2xl mt-4 flex justify-between text-xs text-[#00FFFF]/60 uppercase tracking-widest">
        <span>INPUT: [W,A,S,D] OR [ARROWS]</span>
        <span>INTERRUPT: [SPACE]</span>
      </div>

      {/* Audio Terminal */}
      <footer className="w-full max-w-2xl mt-8 border border-[#FF00FF] bg-black p-4 relative shadow-[0_0_20px_rgba(255,0,255,0.2)]">
        <div className="absolute -top-3 left-4 bg-[#050505] px-2 text-[#FF00FF] text-sm font-bold tracking-widest">
          AUDIO.STREAM_ACTIVE
        </div>
        
        <div className="flex items-center justify-between mt-2">
          <div className="flex items-center gap-4 w-1/2">
            <div className="w-10 h-10 border border-[#00FFFF] flex items-center justify-center bg-[#00FFFF]/10">
              <div className={`w-3 h-3 bg-[#FF00FF] ${isPlaying ? 'animate-ping' : ''}`} />
            </div>
            <div className="overflow-hidden">
              <div className="text-lg text-[#00FFFF] truncate font-bold">{TRACKS[currentTrackIndex].title}</div>
              <div className="text-xs text-[#FF00FF] uppercase">Freq: 44.1kHz // Bitrate: 320kbps</div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button onClick={prevTrack} className="text-[#00FFFF] hover:text-[#FF00FF] transition-colors cursor-pointer">
              <SkipBack size={20} />
            </button>
            <button 
              onClick={togglePlay}
              className="w-10 h-10 border border-[#00FFFF] flex items-center justify-center text-[#00FFFF] hover:bg-[#00FFFF] hover:text-black transition-all cursor-pointer shadow-[0_0_10px_rgba(0,255,255,0.3)]"
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-1" />}
            </button>
            <button onClick={nextTrack} className="text-[#00FFFF] hover:text-[#FF00FF] transition-colors cursor-pointer">
              <SkipForward size={20} />
            </button>
          </div>

          <div className="flex items-center gap-2 w-1/4 justify-end">
            {volume === 0 ? <VolumeX size={16} className="text-[#FF00FF]" /> : <Volume2 size={16} className="text-[#00FFFF]" />}
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.01" 
              value={volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-20"
            />
          </div>
        </div>

        <audio 
          ref={audioRef}
          src={TRACKS[currentTrackIndex].url}
          onEnded={handleTrackEnd}
        />
      </footer>
    </div>
  );
}

