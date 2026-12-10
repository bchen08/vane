/**
 * Grove → Figma Specs bundle: a specs-ready Markdown file, one SVG wireframe per screen, and annotations.
 */
import type { FileMap, Spec } from '../types';
import { slugify, specMarkdown } from '../spec';
import { wireLayerNames, wireToSvg } from '../wire';
import { projectDef } from '../stages';

const one = (t: string) => (t ?? '').replace(/\s*\n\s*/g, ' ').trim();

export function figmaFiles(spec: Spec): FileMap {
  // Figma Specs is for screens. A project that is not an app has none: ship the spec and say so.
  if ((spec.project ?? 'app') !== 'app') {
    const def = projectDef(spec.project);
    const name = def.name.charAt(0).toLowerCase() + def.name.slice(1);
    return {
      'grove-figma/SPEC.md': specMarkdown(spec),
      'grove-figma/README.md': [
        `# ${spec.title} — Figma Specs bundle`, '',
        `This project is ${name}, so it has no screens: there are no wireframes and no annotations in this bundle.`, '',
        `\`SPEC.md\` is the whole spec, with its ${def.sketch.many} under “${def.sketch.section}”. Everything in it comes from ink on the living line of the tree. You can still drag it onto a Figma or FigJam canvas to keep it as a Spec; for building, the Spec Kit, Kiro or Markdown export is the better fit.`, '',
        'See `DECISIONS.md` for whose each decision was and which approaches were dropped, and `AGENTS.md` for how an agent should ask a question instead of guessing.', '',
      ].join('\n'),
    };
  }
  const files: FileMap = {};
  const featureById = new Map(spec.features.map((f) => [f.id, f]));
  const annotations: { screen: string; nodeId: string; label: string; text: string; requirementIds: string[] }[] = [];
  const notes: string[] = ['## Screen annotations', ''];
  if (spec.screens.length === 0) notes.push('_No screens are in ink yet._', '');

  spec.screens.forEach((sc, i) => {
    const name = one(sc.name.text) || `Screen ${i + 1}`;
    const file = `wireframes/${String(i + 1).padStart(2, '0')}-${slugify(name)}.svg`;
    files[`grove-figma/${file}`] = wireToSvg(sc.wire, { name, tone: 'ink' });
    const shown = sc.shows.map((id) => featureById.get(id)).filter((f) => !!f);
    const reqIds = shown.map((f) => `F${f!.n}`);
    const layers = wireLayerNames(sc.wire);
    notes.push(`### ${name}${sc.isStart ? ' (start)' : ''}`, '', `Frame: \`${file}\` · device: ${sc.wire.device}`, '');
    annotations.push({
      screen: name, nodeId: name, label: name,
      text: `${sc.isStart ? 'First screen someone sees. ' : ''}${shown.length ? `Shows ${shown.map((f) => `F${f!.n} ${one(f!.title.text)}`).join('; ')}.` : 'No feature is linked to this screen.'}`,
      requirementIds: reqIds,
    });
    sc.wire.els.forEach((el, k) => {
      const text = `${el.type}${el.label ? `: ${one(el.label)}` : ''}`;
      annotations.push({ screen: name, nodeId: layers[k], label: `${k + 1}`, text, requirementIds: reqIds });
      notes.push(`${k + 1}. \`${layers[k]}\` — [${el.type}] ${one(el.label)}`.trimEnd());
    });
    notes.push('');
    if (shown.length) {
      notes.push('Requirements on this screen:', '');
      for (const f of shown) {
        notes.push(`- **F${f!.n}** ${one(f!.title.text)}`);
        for (const d of f!.doneWhen) notes.push(`  - Done when: ${one(d.text)}`);
      }
      notes.push('');
    }
  });

  files['grove-figma/SPEC.md'] = specMarkdown(spec).trimEnd() + '\n\n' + notes.join('\n').trimEnd() + '\n';
  files['grove-figma/annotations.json'] = JSON.stringify(annotations, null, 2) + '\n';
  files['grove-figma/README.md'] = [
    `# ${spec.title} — Figma Specs bundle`, '',
    'Exported from Grove. Everything here comes from ink on the living line of the tree.', '',
    '## Import', '',
    '1. Open a Figma design file or a FigJam board.',
    '2. Drag `SPEC.md` onto the canvas. Figma turns a Markdown file into a Spec; agents can then read it through Figma\'s MCP server.',
    '3. Drag the files in `wireframes/` onto the canvas. Each SVG comes in as a frame named after its screen, with one named layer per element.',
    '4. `annotations.json` lists, per screen and layer (`nodeId` is the layer name), the note to attach and the features (`F1`, `F2`, …) it serves.', '',
    'Note: depending on your import settings, SVG text may arrive as outlines rather than editable text. The layer names still carry the labels.', '',
    'See `DECISIONS.md` for whose each decision was and which approaches were dropped, and `AGENTS.md` for how an agent should ask a question instead of guessing.', '',
  ].join('\n');
  return files;
}
