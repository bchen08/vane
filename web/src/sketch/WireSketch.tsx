/**
 * WireSketch — a screen as a low-fidelity wireframe: a rounded device outline holding 1px boxes and grey bars.
 * Dashed and grey while it is the pencil's; solid once the student has drawn or inked it.
 * Pure presentational: all edits go out through onChange(newWire) with a new object.
 */
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Wire, WireEl, WireElType } from '../../../shared/types';
import { newId } from '../../../shared/ids';
import { Pop } from '../ui/Pop';
import { ArrowDown, ArrowUp, Cross, Desktop, Phone, Plus } from '../ui/icons';
import './sketch.css';

const EL_TYPES: WireElType[] = ['heading', 'text', 'input', 'button', 'list', 'image', 'tabs', 'toggle', 'divider', 'card'];

const EL_HEIGHT: Record<WireElType, number> = {
  heading: 24, text: 38, input: 32, button: 32, list: 52, image: 86, tabs: 30, toggle: 24, divider: 9, card: 58,
};
const EL_NAME: Record<WireElType, string> = {
  heading: 'Heading', text: 'Text', input: 'Input', button: 'Button', list: 'List', image: 'Image',
  tabs: 'Tabs', toggle: 'Toggle', divider: 'Divider', card: 'Card',
};
const DEFAULT_LABEL: Record<WireElType, string> = {
  heading: 'Title',
  text: 'A line or two of words',
  input: 'Type here',
  button: 'Go',
  list: 'First item',
  image: 'Picture',
  tabs: 'One / Two / Three',
  toggle: 'Switch',
  divider: '',
  card: 'A card',
};
const GAP = 10;
/** Rough average glyph width of the interface face, in em — used to shorten labels that would overflow. */
const CHAR_W = 0.56;

function layout(wire: Wire, width?: number) {
  const phone = wire.device !== 'desktop';
  const W = Math.max(160, Math.round(width ?? (phone ? 240 : 400)));
  const padX = phone ? 16 : 18;
  const top = phone ? 30 : 36;
  const bottom = phone ? 22 : 16;
  let y = top;
  const rows = (wire.els ?? []).map((el) => {
    const h = EL_HEIGHT[el.type] ?? 30;
    const row = { el, y, h };
    y += h + GAP;
    return row;
  });
  const contentBottom = rows.length ? y - GAP : top + 72;
  const H = Math.max(Math.round(phone ? W * 1.4 : W * 0.62), contentBottom + bottom);
  return { phone, W, H, padX, top, rows, innerW: W - padX * 2 };
}

function fit(s: string, px: number, size: number): string {
  const max = Math.max(3, Math.floor(px / (size * CHAR_W)));
  return s.length > max ? s.slice(0, max - 1).trimEnd() + '…' : s;
}

function Device({ L }: { L: ReturnType<typeof layout> }) {
  const { W, H } = L;
  if (L.phone) {
    return (
      <g>
        <rect className="w-frame" x={0.75} y={0.75} width={W - 1.5} height={H - 1.5} rx={18} />
        <rect className="w-bar" x={W / 2 - 14} y={11} width={28} height={4} rx={2} />
      </g>
    );
  }
  return (
    <g>
      <rect className="w-frame" x={0.75} y={0.75} width={W - 1.5} height={H - 1.5} rx={8} />
      <path className="w-line" d={`M1 22.5 H${W - 1}`} />
      {[12, 22, 32].map((cx) => <circle key={cx} className="w-bar" cx={cx} cy={11.5} r={2.5} />)}
    </g>
  );
}

function tabNames(label: string): string[] {
  const names = label.split(/[\/,]/).map((s) => s.trim()).filter(Boolean).slice(0, 4);
  while (names.length < 3) names.push('');
  return names;
}

/** A grey bar: a stand-in for a line of words. */
const Bar = (p: { x: number; y: number; w: number; h?: number }) => (
  <rect className="w-bar" x={p.x} y={p.y} width={Math.max(4, p.w)} height={p.h ?? 6} rx={(p.h ?? 6) / 2} />
);

function drawEl(el: WireEl, x: number, y: number, w: number, hideLabel: boolean): ReactNode {
  const label = hideLabel ? '' : (el.label ?? '').trim();
  const words = (
    s: string, tx: number, ty: number, size: number,
    o: { weight?: number; anchor?: 'start' | 'middle'; quiet?: boolean; room?: number } = {},
  ): ReactNode =>
    s ? (
      <text className={`w-text${o.quiet ? ' w-text--quiet' : ''}`} x={tx} y={ty} fontSize={size} fontWeight={o.weight ?? 400} textAnchor={o.anchor ?? 'start'}>
        {fit(s, o.room ?? w, size)}
      </text>
    ) : null;

  switch (el.type) {
    case 'heading':
      return label ? words(label, x, y + 18, 16, { weight: 600 }) : <Bar x={x} y={y + 7} w={w * 0.55} h={10} />;
    case 'text':
      return (
        <g>
          {label ? words(label, x, y + 11, 12) : <Bar x={x} y={y + 4} w={w * 0.9} />}
          <Bar x={x} y={y + 19} w={w} />
          <Bar x={x} y={y + 30} w={w * 0.62} />
        </g>
      );
    case 'input':
      return (
        <g>
          <rect className="w-box" x={x + 0.5} y={y + 0.5} width={w - 1} height={31} rx={4} />
          {label ? words(label, x + 10, y + 20, 12, { quiet: true, room: w - 20 }) : <Bar x={x + 10} y={y + 13} w={w * 0.4} />}
        </g>
      );
    case 'button':
      return (
        <g>
          <rect className="w-box w-fill" x={x + 0.5} y={y + 0.5} width={w - 1} height={31} rx={6} />
          {label ? words(label, x + w / 2, y + 20.5, 13, { weight: 600, anchor: 'middle', room: w - 24 }) : <Bar x={x + w * 0.35} y={y + 13} w={w * 0.3} />}
        </g>
      );
    case 'list':
      return (
        <g>
          {[0, 1, 2].map((i) => {
            const ry = y + i * 18;
            return (
              <g key={i}>
                <rect className="w-box" x={x + 0.5} y={ry + 3.5} width={8} height={8} rx={2} />
                {i === 0 && label ? null : <Bar x={x + 16} y={ry + 5} w={(w - 16) * [0.72, 0.6, 0.45][i]} />}
              </g>
            );
          })}
          {words(label, x + 16, y + 12, 12, { room: w - 16 })}
        </g>
      );
    case 'image':
      return (
        <g>
          <rect className="w-box" x={x + 0.5} y={y + 0.5} width={w - 1} height={67} rx={4} />
          <path className="w-line" d={`M${x + 4} ${y + 4} L${x + w - 4} ${y + 64} M${x + w - 4} ${y + 4} L${x + 4} ${y + 64}`} />
          {words(label, x + w / 2, y + 82, 11, { anchor: 'middle', quiet: true })}
        </g>
      );
    case 'tabs': {
      const names = tabNames(hideLabel ? '' : el.label ?? '');
      const sw = w / names.length;
      return (
        <g>
          <path className="w-line" d={`M${x} ${y + 28.5} H${x + w}`} />
          <path className="w-strong" d={`M${x + 4} ${y + 28} H${x + sw - 4}`} />
          {names.map((n, i) =>
            n ? (
              <g key={i}>{words(n, x + sw * i + sw / 2, y + 18, 12, { anchor: 'middle', weight: i === 0 ? 600 : 400, quiet: i !== 0, room: sw - 8 })}</g>
            ) : (
              <Bar key={i} x={x + sw * i + sw * 0.25} y={y + 11} w={sw * 0.5} />
            ),
          )}
        </g>
      );
    }
    case 'toggle':
      return (
        <g>
          {label ? words(label, x, y + 16, 12, { room: w - 44 }) : <Bar x={x} y={y + 9} w={w * 0.4} />}
          <rect className="w-box" x={x + w - 32.5} y={y + 4.5} width={32} height={16} rx={8} />
          <circle className="w-knob" cx={x + w - 8.5} cy={y + 12.5} r={5} />
        </g>
      );
    case 'divider':
      return <path className="w-line" d={`M${x} ${y + 4.5} H${x + w}`} />;
    case 'card':
      return (
        <g>
          <rect className="w-box" x={x + 0.5} y={y + 0.5} width={w - 1} height={57} rx={6} />
          {label ? words(label, x + 10, y + 20, 13, { weight: 600, room: w - 20 }) : <Bar x={x + 10} y={y + 12} w={w * 0.4} h={8} />}
          <Bar x={x + 10} y={y + 30} w={w - 20} />
          <Bar x={x + 10} y={y + 41} w={(w - 20) * 0.6} />
        </g>
      );
    default:
      return null;
  }
}

export function WireSketch(p: { wire: Wire; tone: 'pencil' | 'ink'; name?: string; width?: number; editable?: boolean; onChange?: (w: Wire) => void }) {
  const { name } = p;
  const tone: 'pencil' | 'ink' = p.tone === 'pencil' ? 'pencil' : 'ink';
  const wire: Wire = { device: p.wire?.device === 'desktop' ? 'desktop' : 'phone', els: p.wire?.els ?? [] };
  const editable = !!p.editable && !!p.onChange;
  const L = layout(wire, p.width);

  const root = useRef<HTMLElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const cancelled = useRef(false);
  const refocus = useRef(false);

  const emit = (els: WireEl[], device: Wire['device'] = wire.device) => p.onChange?.({ device, els });
  const move = (i: number, by: number) => {
    const j = i + by;
    if (j < 0 || j >= wire.els.length) return;
    const next = [...wire.els];
    [next[i], next[j]] = [next[j], next[i]];
    emit(next);
  };
  const remove = (id: string) => emit(wire.els.filter((e) => e.id !== id));
  const add = (type: WireElType) => emit([...wire.els, { id: newId('e_'), type, label: DEFAULT_LABEL[type] }]);
  const begin = (el: WireEl) => { cancelled.current = false; refocus.current = false; setDraft(el.label ?? ''); setEditing(el.id); };
  const finish = () => {
    const id = editing;
    if (!id) return;
    const cur = wire.els.find((e) => e.id === id);
    const label = draft.trim();
    setEditing(null);
    if (!cancelled.current && cur && label && label !== cur.label) emit(wire.els.map((e) => (e.id === id ? { ...e, label } : e)));
    if (refocus.current) {
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-el="${CSS.escape(id)}"] .wire-row-edit`)?.focus());
    }
  };
  const rowKeys = (e: KeyboardEvent, i: number, el: WireEl) => {
    if (e.altKey && e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); }
    else if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); }
    else if (e.key === 'Delete') { e.preventDefault(); remove(el.id); }
  };

  const summary = wire.els.length
    ? wire.els.map((e) => (e.label ? `${e.type} “${e.label}”` : e.type)).join(', ')
    : 'nothing on this screen yet';

  return (
    <figure ref={root} className="wire" data-tone={tone} data-device={wire.device} data-editable={editable || undefined} style={{ width: L.W }}>
      <div className="wire-stage" style={{ width: L.W, height: L.H }}>
        <svg
          className="wire-svg"
          width={L.W}
          height={L.H}
          viewBox={`0 0 ${L.W} ${L.H}`}
          role="img"
          aria-label={`${name ? name + ' — ' : ''}${wire.device} screen ${tone === 'pencil' ? 'in pencil' : 'in ink'}: ${summary}`}
        >
          <Device L={L} />
          {L.rows.map(({ el, y }) => (
            <g key={el.id}>{drawEl(el, L.padX, y, L.innerW, editing === el.id)}</g>
          ))}
          {L.rows.length === 0 && (
            <rect className="w-empty" x={L.padX + 0.5} y={L.top + 4.5} width={L.innerW - 1} height={63} rx={6} />
          )}
        </svg>

        {editable &&
          L.rows.map(({ el, y, h }, i) => (
            <div key={el.id} className="wire-row" data-el={el.id} style={{ left: L.padX - 5, top: y - 4, width: L.innerW + 10, height: h + 8 }}>
              {editing === el.id ? (
                <input
                  className="field field--sm wire-row-input"
                  autoFocus
                  value={draft}
                  aria-label={`Words on this ${el.type}`}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={(e) => e.currentTarget.select()}
                  onBlur={finish}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') { e.preventDefault(); refocus.current = true; e.currentTarget.blur(); }
                    else if (e.key === 'Escape') { e.preventDefault(); cancelled.current = true; refocus.current = true; e.currentTarget.blur(); }
                  }}
                />
              ) : el.type === 'divider' ? (
                <button type="button" className="wire-row-edit" aria-label="Divider line. Alt and arrow keys move it, Delete removes it." onKeyDown={(e) => rowKeys(e, i, el)} />
              ) : (
                <button
                  type="button"
                  className="wire-row-edit"
                  aria-label={`${el.type}: ${el.label || 'no words yet'}. Press Enter to change the words; Alt and arrow keys move it, Delete removes it.`}
                  title="Change the words"
                  onClick={() => begin(el)}
                  onKeyDown={(e) => rowKeys(e, i, el)}
                />
              )}
              {editing !== el.id && (
                <span className="wire-row-tools">
                  <button type="button" className="icon-btn" aria-label={`Move this ${el.type} up`} title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={14} /></button>
                  <button type="button" className="icon-btn" aria-label={`Move this ${el.type} down`} title="Move down" disabled={i === L.rows.length - 1} onClick={() => move(i, 1)}><ArrowDown size={14} /></button>
                  <button type="button" className="icon-btn wire-row-remove" aria-label={`Remove this ${el.type}`} title="Remove" onClick={() => remove(el.id)}><Cross size={14} /></button>
                </span>
              )}
            </div>
          ))}
      </div>

      {name && !editable ? <figcaption className="wire-name">{name}</figcaption> : null}

      {editable && (
        <div className="wire-tray">
          <Pop
            label="Add a part" className="wire-parts"
            trigger={(props) => (
              <button type="button" className="btn btn--sm" title="Add a part" {...props}><Plus size={14} /> Part</button>
            )}
          >
            {() => (
              <div className="menu" role="group" aria-label="Add a part">
                {EL_TYPES.map((type) => (
                  <button key={type} type="button" onClick={() => add(type)}>{EL_NAME[type]}</button>
                ))}
              </div>
            )}
          </Pop>
          <div className="seg" role="group" aria-label="Drawn as">
            <button type="button" aria-pressed={wire.device === 'phone'} aria-label="Phone" title="Phone" onClick={() => wire.device !== 'phone' && emit([...wire.els], 'phone')}><Phone size={14} /></button>
            <button type="button" aria-pressed={wire.device === 'desktop'} aria-label="Desktop" title="Desktop" onClick={() => wire.device !== 'desktop' && emit([...wire.els], 'desktop')}><Desktop size={14} /></button>
          </div>
        </div>
      )}
    </figure>
  );
}

export default WireSketch;
