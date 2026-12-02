import { useMemo } from 'react';
import type { BookingStatus } from './types';

export type InterstitialVariant = 'celebrate' | 'progress' | 'encourage';

// Decide which interstitial (if any) to show given a status transition.
// Returns null if the change isn't worth a fanfare.
export function classifyTransition(
  from: BookingStatus | null,
  to: BookingStatus,
): InterstitialVariant | null {
  if (from === to) return null;
  if (to === 'definite' && from !== 'definite') return 'celebrate';
  if (to === 'tentative' && from === 'prospect') return 'progress';
  if (to === 'cancelled' || to === 'lost') return 'encourage';
  return null;
}

interface InterstitialConfig {
  background: string;
  hero: string;            // big centered emoji on the card
  heroAnimation: string;   // tailwind animation class
  title: string;
  messages: string[];
  confettiEmojis: string[];
  buttonClass: string;
  buttonText: string;
  motion: 'rise' | 'drift'; // confetti motion style
}

const INTERSTITIAL_CONFIG: Record<InterstitialVariant, InterstitialConfig> = {
  celebrate: {
    background:
      'linear-gradient(135deg, rgba(6,95,70,0.92) 0%, rgba(15,118,110,0.92) 50%, rgba(30,58,138,0.92) 100%)',
    hero: '🎉',
    heroAnimation: 'animate-bounce',
    title: 'Definite!',
    messages: [
      "You're crushing it!",
      "Definite > everything else. You did the thing.",
      "That's how it's done.",
      "Look at you, sealing deals like a pro.",
      "Hard work, big win. Well played.",
      "From prospect to definite — perfectly executed.",
      "Boom! Another one in the books.",
      "You make it look easy.",
      "Champion's mindset, champion's results.",
      "The kind of energy we love to see.",
      "Money in motion!",
      "Closed. Locked in. Cha-ching.",
    ],
    confettiEmojis: ['🎉', '🎊', '✨', '⭐', '🚀', '💫', '🎈', '🌟', '🥳', '🎯', '💰', '🏆'],
    buttonClass: 'bg-emerald-600 hover:bg-emerald-700',
    buttonText: 'Continue →',
    motion: 'rise',
  },
  progress: {
    background:
      'linear-gradient(135deg, rgba(30,64,175,0.92) 0%, rgba(67,56,202,0.92) 50%, rgba(126,34,206,0.92) 100%)',
    hero: '🚂',
    heroAnimation: 'animate-bounce',
    title: 'All aboard!',
    messages: [
      'Making great progress!',
      'Picking up steam.',
      'Tentative — one big step closer.',
      'Look at you go. Keep the momentum.',
      'The ball is rolling.',
      'Building toward definite.',
      'On the right track.',
      "Don't stop now — keep going.",
    ],
    confettiEmojis: ['🚂', '💨', '✨', '📈', '⭐', '🛤️', '🌟', '🎯', '⚡'],
    buttonClass: 'bg-indigo-600 hover:bg-indigo-700',
    buttonText: 'Keep going →',
    motion: 'rise',
  },
  encourage: {
    background:
      'linear-gradient(135deg, rgba(120,53,15,0.85) 0%, rgba(67,20,7,0.88) 50%, rgba(31,41,55,0.92) 100%)',
    hero: '🐶',
    heroAnimation: 'animate-pulse',
    title: 'Heads up.',
    messages: [
      "Keep your head up — onto the next one.",
      "You can't win 'em all. Tomorrow's a new day.",
      "Every no gets you closer to a yes.",
      "Shake it off — bigger fish ahead.",
      "Sometimes the best deals are the ones you walk away from.",
      "Good people lose deals. Great people learn from them.",
      "This one wasn't yours. The next one might be.",
      "Hey, this dog believes in you.",
    ],
    confettiEmojis: ['🐶', '🐾', '🌈', '☀️', '💪', '🌸', '🍀', '⭐'],
    buttonClass: 'bg-amber-600 hover:bg-amber-700',
    buttonText: 'Onward →',
    motion: 'drift',
  },
};

interface StatusInterstitialProps {
  variant: InterstitialVariant;
  onDismiss: () => void;
}

export function StatusInterstitial({ variant, onDismiss }: StatusInterstitialProps) {
  const config = INTERSTITIAL_CONFIG[variant];
  const message = useMemo(
    () => config.messages[Math.floor(Math.random() * config.messages.length)],
    [config.messages],
  );

  // Pre-generate confetti so positions/delays are stable across re-renders.
  const confetti = useMemo(
    () => Array.from({ length: variant === 'encourage' ? 35 : 60 }).map((_, i) => ({
      emoji: config.confettiEmojis[i % config.confettiEmojis.length],
      left: Math.random() * 100,
      delay: Math.random() * 3,
      duration: variant === 'encourage' ? 6 + Math.random() * 4 : 4 + Math.random() * 3,
      size: variant === 'encourage' ? 18 + Math.random() * 18 : 22 + Math.random() * 22,
    })),
    [config.confettiEmojis, variant],
  );

  const animationName = config.motion === 'rise' ? 'confetti-rise' : 'confetti-drift';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
      style={{ background: config.background }}
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
    >
      <style>{`
        @keyframes confetti-rise {
          0%   { transform: translateY(110vh) rotate(0deg) scale(0.7); opacity: 0; }
          15%  { opacity: 1; }
          100% { transform: translateY(-20vh) rotate(720deg) scale(1.15); opacity: 0; }
        }
        @keyframes confetti-drift {
          0%   { transform: translateY(-10vh) rotate(0deg) scale(0.8); opacity: 0; }
          15%  { opacity: 0.85; }
          100% { transform: translateY(110vh) rotate(180deg) scale(1); opacity: 0; }
        }
        @keyframes celebrate-pop {
          0%   { transform: scale(0.5); opacity: 0; }
          60%  { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      {confetti.map((c, i) => (
        <span
          key={i}
          className="absolute pointer-events-none select-none"
          style={{
            left: `${c.left}%`,
            top: 0,
            fontSize: `${c.size}px`,
            animation: `${animationName} ${c.duration}s ${c.delay}s linear infinite`,
          }}
        >
          {c.emoji}
        </span>
      ))}

      <div
        className="relative bg-white rounded-3xl shadow-2xl px-12 py-10 max-w-lg mx-4 text-center"
        style={{ animation: 'celebrate-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
      >
        <div className={`text-7xl mb-4 ${config.heroAnimation}`}>{config.hero}</div>
        <h1 className="text-4xl font-extrabold text-gray-900 mb-2">{config.title}</h1>
        <p className="text-xl text-gray-700 mb-7 font-medium">{message}</p>
        <button
          type="button"
          onClick={onDismiss}
          autoFocus
          className={`px-8 py-3 text-white rounded-xl font-semibold text-lg shadow-md hover:shadow-lg transition-shadow ${config.buttonClass}`}
        >
          {config.buttonText}
        </button>
      </div>
    </div>
  );
}
