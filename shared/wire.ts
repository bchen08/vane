/**
 * Grove — wireframe → standalone SVG string. Pure; no external fonts.
 * Every element sits in its own <g id="…"> so Figma names the layers; the root group carries the screen name.
 */
import type { Wire, WireEl } from './types';

export function escapeXml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
}

/** Layer names used for each element's <g id>, in order; unique within the screen. */
export function wireLayerNames(wire: Wire): string[] {
  const seen = new Map<string, number>();
  return (wire?.els ?? []).map((el) => {
    const base = (el.label ?? '').replace(/\s+/g, ' ').trim() || el.type;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base} ${n}`;
  });
}

function wrap(text: string, maxChars: number, maxLines = 4): string[] {
  const words = (text ?? '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].replace(/.{0,2}$/, '') + '…';
    return kept;
  }
  return lines.length ? lines : [''];
}
function fit(text: string, maxChars: number): string {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  return t.length > maxChars ? t.slice(0, Math.max(1, maxChars - 1)) + '…' : t;
}

export function wireToSvg(wire: Wire, o: { name?: string; tone?: 'ink' | 'pencil'; width?: number } = {}): string {
  const tone = o.tone ?? 'ink';
  const stroke = tone === 'ink' ? '#1b2a41' : '#8a8d91';
  const soft = tone === 'ink' ? '#e9edf3' : '#efefed';
  const faint = tone === 'ink' ? '#b9c2cf' : '#cfd0d1';
  const paper = '#fffdf8';
  const font = "Helvetica, Arial, sans-serif";
  const device = wire?.device === 'desktop' ? 'desktop' : 'phone';
  const els: WireEl[] = wire?.els ?? [];
  const names = wireLayerNames({ device, els });

  const W = device === 'phone' ? 320 : 720;
  const minH = device === 'phone' ? 640 : 480;
  const pad = device === 'phone' ? 20 : 32;
  const top = device === 'phone' ? 46 : 52;
  const iw = W - pad * 2;
  const gap = 14;
  const cpl = (fs: number) => Math.max(6, Math.floor(iw / (fs * 0.54)));
  const sw = tone === 'ink' ? 1.5 : 1.25;
  const t = (x: number, y: number, s: string, fs: number, extra = '') =>
    `<text x="${x}" y="${y}" font-family="${font}" font-size="${fs}" fill="${stroke}"${extra}>${escapeXml(s)}</text>`;

  let y = top;
  const parts: string[] = [];
  els.forEach((el, i) => {
    const label = (el.label ?? '').trim();
    const x = pad;
    let h = 0;
    let body = '';
    switch (el.type) {
      case 'heading': {
        const lines = wrap(label || 'Heading', cpl(20), 2);
        h = lines.length * 26;
        body = lines.map((ln, k) => t(x, y + 20 + k * 26, ln, 20, ' font-weight="700"')).join('');
        break;
      }
      case 'text': {
        const lines = wrap(label || 'Text', cpl(13), 4);
        h = lines.length * 18 + 2;
        body = lines.map((ln, k) => t(x, y + 13 + k * 18, ln, 13)).join('');
        break;
      }
      case 'input': {
        h = 40;
        body = `<rect x="${x}" y="${y}" width="${iw}" height="${h}" rx="6" fill="${paper}" stroke="${stroke}" stroke-width="${sw}"/>`
          + t(x + 12, y + 25, fit(label || 'Type here', cpl(13) - 3), 13, ' opacity="0.65"');
        break;
      }
      case 'button': {
        h = 42;
        body = `<rect x="${x}" y="${y}" width="${iw}" height="${h}" rx="8" fill="${stroke}" stroke="${stroke}" stroke-width="${sw}"/>`
          + `<text x="${x + iw / 2}" y="${y + 26}" text-anchor="middle" font-family="${font}" font-size="14" font-weight="700" fill="${paper}">${escapeXml(fit(label || 'Button', cpl(14) - 2))}</text>`;
        break;
      }
      case 'list': {
        const rows = 3;
        const rh = 32;
        const head = label ? 20 : 0;
        h = head + rows * rh;
        body = (label ? t(x, y + 12, fit(label, cpl(12)), 12, ' font-weight="700"') : '');
        for (let r = 0; r < rows; r++) {
          const ry = y + head + r * rh;
          body += `<circle cx="${x + 9}" cy="${ry + rh / 2}" r="5" fill="${soft}" stroke="${stroke}" stroke-width="1"/>`
            + `<rect x="${x + 24}" y="${ry + rh / 2 - 4}" width="${Math.round(iw * (0.62 - r * 0.12))}" height="8" rx="4" fill="${faint}"/>`
            + `<line x1="${x}" y1="${ry + rh}" x2="${x + iw}" y2="${ry + rh}" stroke="${faint}" stroke-width="1"/>`;
        }
        break;
      }
      case 'image': {
        h = device === 'phone' ? 120 : 160;
        body = `<rect x="${x}" y="${y}" width="${iw}" height="${h}" rx="4" fill="${soft}" stroke="${stroke}" stroke-width="${sw}"/>`
          + `<line x1="${x}" y1="${y}" x2="${x + iw}" y2="${y + h}" stroke="${faint}" stroke-width="1"/>`
          + `<line x1="${x + iw}" y1="${y}" x2="${x}" y2="${y + h}" stroke="${faint}" stroke-width="1"/>`
          + (label ? `<rect x="${x + 8}" y="${y + h - 26}" width="${Math.min(iw - 16, fit(label, cpl(11) - 4).length * 6.4 + 14)}" height="18" rx="3" fill="${paper}"/>`
            + t(x + 15, y + h - 13, fit(label, cpl(11) - 4), 11) : '');
        break;
      }
      case 'tabs': {
        h = 36;
        let tabs = label.split(/\s*[|,/·]\s*/).map((s) => s.trim()).filter(Boolean).slice(0, 5);
        if (tabs.length === 0) tabs = ['Tab'];
        const tw = iw / tabs.length;
        body = `<line x1="${x}" y1="${y + h - 1}" x2="${x + iw}" y2="${y + h - 1}" stroke="${faint}" stroke-width="1"/>`;
        tabs.forEach((tab, k) => {
          const maxc = Math.max(3, Math.floor(tw / 7.2));
          body += `<text x="${x + tw * k + tw / 2}" y="${y + 21}" text-anchor="middle" font-family="${font}" font-size="13"${k === 0 ? ' font-weight="700"' : ' opacity="0.7"'} fill="${stroke}">${escapeXml(fit(tab, maxc))}</text>`;
          if (k === 0) body += `<line x1="${x + 6}" y1="${y + h - 1.5}" x2="${x + tw - 6}" y2="${y + h - 1.5}" stroke="${stroke}" stroke-width="3"/>`;
        });
        break;
      }
      case 'toggle': {
        h = 30;
        body = t(x, y + 20, fit(label || 'Toggle', cpl(13) - 8), 13)
          + `<rect x="${x + iw - 44}" y="${y + 4}" width="44" height="22" rx="11" fill="${soft}" stroke="${stroke}" stroke-width="${sw}"/>`
          + `<circle cx="${x + iw - 13}" cy="${y + 15}" r="7.5" fill="${stroke}"/>`;
        break;
      }
      case 'divider': {
        h = 10;
        body = `<line x1="${x}" y1="${y + 5}" x2="${x + iw}" y2="${y + 5}" stroke="${faint}" stroke-width="1.5"/>`;
        break;
      }
      case 'card':
      default: {
        h = 78;
        body = `<rect x="${x}" y="${y}" width="${iw}" height="${h}" rx="10" fill="${paper}" stroke="${stroke}" stroke-width="${sw}"/>`
          + t(x + 14, y + 26, fit(label || 'Card', cpl(14) - 4), 14, ' font-weight="700"')
          + `<rect x="${x + 14}" y="${y + 40}" width="${Math.round(iw * 0.7)}" height="7" rx="3.5" fill="${faint}"/>`
          + `<rect x="${x + 14}" y="${y + 55}" width="${Math.round(iw * 0.45)}" height="7" rx="3.5" fill="${faint}"/>`;
        break;
      }
    }
    parts.push(`    <g id="${escapeXml(names[i])}" data-type="${escapeXml(el.type)}">${body}</g>`);
    y += h + gap;
  });

  if (els.length === 0) {
    parts.push(`    <g id="empty">${`<text x="${W / 2}" y="${top + 40}" text-anchor="middle" font-family="${font}" font-size="13" fill="${stroke}" opacity="0.6">Nothing drawn yet</text>`}</g>`);
  }

  const H = Math.max(minH, y + (device === 'phone' ? 34 : 20));
  const name = (o.name ?? '').replace(/\s+/g, ' ').trim() || 'Screen';
  const m = 12;
  const title = 26;
  const vbW = W + m * 2;
  const vbH = H + m * 2 + title;
  const outW = o.width && o.width > 0 ? Math.round(o.width) : vbW;
  const outH = Math.round((vbH * outW) / vbW);

  const frame = device === 'phone'
    ? `<rect x="0" y="0" width="${W}" height="${H}" rx="30" fill="${paper}" stroke="${stroke}" stroke-width="2"/>`
      + `<rect x="${W / 2 - 34}" y="14" width="68" height="7" rx="3.5" fill="${faint}"/>`
      + `<rect x="${W / 2 - 50}" y="${H - 16}" width="100" height="4" rx="2" fill="${faint}"/>`
    : `<rect x="0" y="0" width="${W}" height="${H}" rx="10" fill="${paper}" stroke="${stroke}" stroke-width="2"/>`
      + `<line x1="0" y1="34" x2="${W}" y2="34" stroke="${stroke}" stroke-width="1.5"/>`
      + [18, 36, 54].map((cx) => `<circle cx="${cx}" cy="17" r="5" fill="${soft}" stroke="${stroke}" stroke-width="1"/>`).join('')
      + `<rect x="${W / 2 - 150}" y="9" width="300" height="16" rx="8" fill="${soft}"/>`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="0 0 ${vbW} ${vbH}" role="img" aria-label="${escapeXml(name)} wireframe">`,
    `  <title>${escapeXml(name)}</title>`,
    `  <g id="${escapeXml(name)}" transform="translate(${m}, ${m})">`,
    `    <g id="${escapeXml(name)} / title"><text x="2" y="15" font-family="${font}" font-size="13" font-weight="700" fill="${stroke}">${escapeXml(name)}</text></g>`,
    `    <g id="${escapeXml(name)} / frame" transform="translate(0, ${title})">`,
    `    <g id="device">${frame}</g>`,
    ...parts,
    `    </g>`,
    `  </g>`,
    `</svg>`,
    '',
  ].join('\n');
}
