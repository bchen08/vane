import { Mic } from './icons';

/**
 * The microphone on a line: speak instead of typing. What is said lands in the line as the student's own
 * words (CLAUDE.md §8, "Speaking"). Pressed while it listens; press again to stop.
 */
export function MicButton(p: { listening: boolean; onToggle: () => void; className?: string; size?: number }) {
  const label = p.listening ? 'Stop listening' : 'Speak';
  return (
    <button
      type="button" className={`icon-btn mic-btn${p.listening ? ' is-listening' : ''}${p.className ? ` ${p.className}` : ''}`}
      aria-pressed={p.listening} aria-label={label} title={p.listening ? label : 'Speak instead of typing'}
      // the line keeps the keyboard: pressing the mic does not take the caret out of it
      onMouseDown={(e) => e.preventDefault()}
      onClick={p.onToggle}
    >
      <Mic size={p.size ?? 16} />
    </button>
  );
}
