/**
 * Grove — speaking is writing (CLAUDE.md §3.2 item 25). The mic on a line is a second keyboard: these are the
 * pure rules for where heard words land in a line, and for when a mark is noted as spoken.
 */
import { describe, expect, it } from 'vitest';
import { mostlySpoken, spokenInto, spokenLeft } from './speech';

describe('spokenInto — where what was heard lands in the line', () => {
  it('an empty line starts with what was heard, capital first', () => {
    expect(spokenInto('', 'the bins overflow every thursday')).toBe('The bins overflow every thursday');
    expect(spokenInto('   ', 'the bins overflow')).toBe('The bins overflow');
    expect(spokenInto('', 'iPads go missing')).toBe('IPads go missing');   // a capital first, nothing cleverer — the student can fix it in the line
  });

  it('a line under way goes on, one space on — lower case mid-sentence, a capital after a full stop', () => {
    expect(spokenInto('The bins overflow', 'every thursday')).toBe('The bins overflow every thursday');
    expect(spokenInto('The bins overflow ', 'every thursday')).toBe('The bins overflow every thursday');
    expect(spokenInto('The bins overflow.', 'nobody takes them out')).toBe('The bins overflow. Nobody takes them out');
    expect(spokenInto('The bins overflow. ', 'nobody takes them out')).toBe('The bins overflow. Nobody takes them out');
    expect(spokenInto('Whose turn is it?', 'nobody knows')).toBe('Whose turn is it? Nobody knows');
    expect(spokenInto('Done when', 'the name is at the top')).toBe('Done when the name is at the top');
  });

  it('what was typed is never changed: speaking only adds', () => {
    const typed = 'i typed this in lower case';
    const out = spokenInto(typed, 'and said this');
    expect(out.startsWith(typed)).toBe(true);
    expect(out).toBe('i typed this in lower case and said this');
  });

  it('a fresh line of several starts its own sentence', () => {
    expect(spokenInto('The bins overflow\n', 'the list is on one phone')).toBe('The bins overflow\nThe list is on one phone');
  });

  it('collapses the whitespace a recogniser leaves, and nothing heard changes nothing', () => {
    expect(spokenInto('', '  two   people \n turn up ')).toBe('Two people turn up');
    for (const nothing of ['', '   ', '\n']) {
      expect(spokenInto('Half a line', nothing)).toBe('Half a line');
      expect(spokenInto('', nothing)).toBe('');
    }
    expect(spokenInto(undefined as unknown as string, 'hello')).toBe('Hello');
    expect(spokenInto('Kept', undefined as unknown as string)).toBe('Kept');
  });

  it('an opener with a gap takes the words where the gap is — the first gap first', () => {
    expect(spokenInto('Every time …, ', 'I open the fridge', { gap: true })).toBe('Every time I open the fridge, ');
    // a frame with two gaps is filled in order; once they are gone the line goes on as any other
    let line = spokenInto('… can’t … because …', 'the four of us', { gap: true });
    expect(line).toBe('The four of us can’t … because …');
    line = spokenInto(line, 'see the list', { gap: true });
    expect(line).toBe('The four of us can’t see the list because …');
    line = spokenInto(line, 'it lives on one phone', { gap: true });
    expect(line).toBe('The four of us can’t see the list because it lives on one phone');
    line = spokenInto(line, 'and it is never charged', { gap: true });
    expect(line).toBe('The four of us can’t see the list because it lives on one phone and it is never charged');
  });

  it('an opener with no gap is finished at its end, in lower case', () => {
    expect(spokenInto('It happens to ', 'the six of us who share the shed', { gap: true })).toBe('It happens to the six of us who share the shed');
    expect(spokenInto('Today, the four flatmates ', 'message the group chat', { gap: true })).toBe('Today, the four flatmates message the group chat');
  });

  it('without the opener flag an ellipsis the student typed is left alone', () => {
    expect(spokenInto('Wait … what', 'happens next')).toBe('Wait … what happens next');
  });

  it('a literally typed line — a command, a call, an input — is never capitalised', () => {
    expect(spokenInto('', 'rota tonight', { keepCase: true })).toBe('rota tonight');
    expect(spokenInto('rota swap.', 'then rota tonight', { keepCase: true })).toBe('rota swap. then rota tonight');
    expect(spokenInto('…', 'rota tonight', { gap: true, keepCase: true })).toBe('rota tonight');
  });
});

describe('mostlySpoken — when a mark is noted as said aloud', () => {
  it('most of the text arrived by voice', () => {
    const text = 'The bins overflow every Thursday';
    expect(mostlySpoken(text.length, text)).toBe(true);
    expect(mostlySpoken(Math.ceil(text.length * 0.7), text)).toBe(true);
    expect(mostlySpoken(Math.floor(text.length * 0.5), text)).toBe(false);
    expect(mostlySpoken(0, text)).toBe(false);
  });

  it('a line typed after one spoken word is typed; a spoken line with a typed fix is still spoken', () => {
    expect(mostlySpoken('Bins'.length, 'Bins are left out on the pavement for three days')).toBe(false);
    expect(mostlySpoken('the bins overflow every thursday'.length, 'The bins overflow every Thursday!')).toBe(true);
  });

  it('nothing on the line is nothing said', () => {
    expect(mostlySpoken(10, '')).toBe(false);
    expect(mostlySpoken(10, '   ')).toBe(false);
    expect(mostlySpoken(0, '')).toBe(false);
    expect(mostlySpoken(5, undefined as unknown as string)).toBe(false);
  });

  it('an opener the page gave is not the student\'s voice: a short answer said into a long opener is not "mostly spoken"', () => {
    const line = 'Every time I open the fridge, ';
    expect(mostlySpoken('I open the fridge'.length, line)).toBe(false);
    expect(mostlySpoken('I open the fridge there is nothing I can cook with'.length, 'Every time I open the fridge there is nothing I can cook with')).toBe(true);
  });
});

describe('spokenLeft — what was heard, after the student changed the line by hand', () => {
  const said = 'The bins overflow every thursday';

  it('a spoken line selected and typed over is a typed line', () => {
    // the first key replaces the selection: nothing of the line is left standing, so nothing heard is
    const left = spokenLeft(said.length, said, 'W');
    expect(left).toBe(0);
    expect(mostlySpoken(left, 'We never know whose turn it is')).toBe(false);
  });

  it('…and so is one pasted over in one go, however short the paste', () => {
    const left = spokenLeft(said.length, said, 'Mina forgets');
    expect(left).toBe(0);
    expect(mostlySpoken(left, 'Mina forgets')).toBe(false);
  });

  it('a spoken line with one word put right is still spoken — at its end, or in the middle', () => {
    let line = 'The bins overflow every ';                       // "thursday" taken out…
    let left = spokenLeft(said.length, said, line);
    expect(left).toBe(line.length);
    for (const key of 'Tuesday') { left = spokenLeft(left, line, line + key); line += key; }   // …and "Tuesday" typed in
    expect(left).toBe('The bins overflow every '.length);
    expect(mostlySpoken(left, line)).toBe(true);

    // "bins" selected and "c" typed over it: what stands is what came before and after
    left = spokenLeft(said.length, said, 'The c overflow every thursday');
    expect(left).toBe(said.length - 'bins'.length);
    expect(mostlySpoken(left, 'The cans overflow every thursday')).toBe(true);
  });

  it('typing on after speaking takes nothing away', () => {
    expect(spokenLeft(said.length, said, `${said} and nobody minds`)).toBe(said.length);
    expect(spokenLeft(said.length, `${said} and`, `${said} and `)).toBe(said.length);
    expect(spokenLeft(said.length, said, `Honestly, ${said}`)).toBe(said.length);
  });

  it('an emptied line has nothing spoken left in it, and a typed line never gains any', () => {
    expect(spokenLeft(said.length, said, '')).toBe(0);
    expect(spokenLeft(0, 'typed', 'typed more')).toBe(0);
    expect(spokenLeft(5, undefined as unknown as string, 'anything')).toBe(0);
    expect(spokenLeft(5, 'spoke', undefined as unknown as string)).toBe(0);
    expect(spokenLeft(4, 'aaaa', 'aaa')).toBe(3);                // a repeated letter is not counted from both ends
  });
});
