// The command line: the agent's commands, said to the panel's server over HTTP with the agent's credential, and the
// person's `serve`. Its credential is kept in the person's settings (decision 0013), one file per address, readable
// by them alone and never printed.

import type { Try } from '../shared/tries.ts';
import { type ChoiceGroup, GROUP_PAST, groupedOf } from '../shared/choices.ts';
import { deadSaid, leftOut, triesIn, TriesRefused } from '../shared/tries.ts';
import type { Task } from '../shared/waiting.ts';
import { atHand, tasksIn, TasksRefused } from '../shared/waiting.ts';
import { alike } from '../shared/several.ts';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve as resolvePath } from 'node:path';
import { createInterface } from 'node:readline';
import { openWindow } from './window.ts';
import { brand, CLI, configDir, dataDir, env, keepWaiting, PORT, ROOT } from '../shared/brand.ts';
import type { Entry, Folded } from '../shared/session.ts';
import { FIGURE_NAME, titleOf, UNTITLED } from '../shared/session.ts';
import { missingSections, stepIndex, stepName } from '../shared/steps.ts';
import type { Asked } from './parse.ts';
import { help, Misread, optionsOf, parse, secondsOf } from './parse.ts';
import type { Seen } from './print.ts';
import { describe, extensionsSection, filesTable, next, pinsTable, planTable, programsTable, prototypeWarnings, remarkWarnings, setupTable, standing, stepsTable, teamTable } from './print.ts';
import type { Program } from '../shared/team.ts';
import { readTeam, teamOf } from '../shared/team.ts';
import { readSetup } from '../shared/setup.ts';
import type { Board } from '../shared/plan.ts';
import { readPlan } from '../shared/plan.ts';
import { listTemplates, pictureOf, writeTemplate } from './templates.ts';
import { withColours } from '../shared/palette.ts';
import { teamSvg } from '../shared/teamsvg.ts';
import { mythwrightAgent } from './asagent.ts';
import { grantCommand } from './grant.ts';
import { makeLink } from '../server/signin.ts';

/** The agent named with `--as`, as `mw --as` names one. */
let asFlag: unknown;

const NAME = brand.id;
const WAIT_S = 110;
const MOST_WAIT_S = 280;
/** About how many steps a simulation may have and still be short enough to watch (argofab-49). */
const SIMULATION_STEPS = 12;

class Said extends Error {}

function urlOf(flags: Asked['flags']): string {
  if (typeof flags.url === 'string') return flags.url.replace(/\/+$/, '');
  const fromEnv = env('URL');
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  const kept = join(configDir(), 'connected.json');
  if (existsSync(kept)) return (JSON.parse(readFileSync(kept, 'utf8')) as { url: string }).url;
  return `http://127.0.0.1:${PORT}`;
}

function credentialFile(url: string): string {
  const where = new URL(url);
  return join(configDir(), `agent-${where.hostname}-${where.port || '80'}.token`);
}

/** What a command is sent with: the credential connect kept, else (an interview held in a channel) the agent's own
 *  Mythwright credential, which the panel asks the factory about. */
function authorization(url: string): string {
  if (!existsSync(credentialFile(url))) {
    const theirs = mythwrightAgent(typeof asFlag === 'string' ? asFlag : undefined);
    if (theirs) return `Mythwright ${theirs}`;
  }
  return `Bearer ${credential(url)}`;
}

function credential(url: string): string {
  const file = credentialFile(url);
  if (!existsSync(file)) throw new Said(`Not connected to ${url}. Ask the person for a new invitation from the panel (the lines they paste carry it), and run ${NAME} connect.`);
  if ((statSync(file).mode & 0o077) !== 0) throw new Said(`${file} may be read by others than its owner; it is a password. Make it theirs alone (chmod 600) or connect again.`);
  return readFileSync(file, 'utf8').trim();
}

async function call(url: string, method: 'GET' | 'POST', path: string, body?: unknown, signed = true): Promise<any> {
  const headers: Record<string, string> = {};
  if (signed) headers.authorization = authorization(url);
  if (body !== undefined) headers['content-type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(`${url}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Said(`Nothing answers at ${url}. Is the panel's server running? The person starts it with ${NAME} serve.`);
  }
  const answer = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new Said(answer.error ?? `The server answered ${response.status}.`);
  return answer;
}

async function readAll(): Promise<string> {
  const parts: Buffer[] = [];
  for await (const part of process.stdin) parts.push(part as Buffer);
  return Buffer.concat(parts).toString('utf8');
}

async function invitationIn(): Promise<string> {
  if (!process.stdin.isTTY) return (await readAll()).trim();
  const reading = createInterface({ input: process.stdin, output: process.stderr });
  const line = await new Promise<string>((done) => reading.question('The invitation from the panel: ', done));
  reading.close();
  return line.trim();
}

function printWaited(answer: { entries: Entry[]; state: Folded }, _seconds: number): void {
  if (!answer.entries.length) {
    // Before the person's first message there is nothing for the agent to do but wait: it says so plainly, so the
    // agent does not fill the silence with a question of its own (which the server would refuse anyway).
    if (answer.state && answer.state.brief === null) {
      console.log(`The person has not written what they want to build yet; the panel's front screen asks them. Do not ask anything yourself: run \`${CLI} wait --forever\` in the background now, so their first message wakes you.`);
    } else console.log(`Nothing yet. Run \`${CLI} wait --forever\` in the background now, so my next message wakes you.`);
    return;
  }
  for (const entry of answer.entries) console.log(describe(entry, answer.state, NAME));
  const then = next(answer.entries, answer.state, NAME);
  if (then) console.log(then);
}

/** The choices as said, under their headings (`group: Colour`), each one's visual after `::` ("Ripple::ripple.html") sent
 *  first, and what --show names. */
async function choicesOf(url: string, flags: Record<string, string | boolean | undefined>): Promise<{ options: string[]; groups: { groups?: ChoiceGroup[] }; shows: (string | null)[]; show: string | undefined }> {
  const { options: said, groups } = groupedOf(optionsOf(flags.options));
  const plain = (one: string) => one.split('::')[0]!.trim();
  const options = said.map(plain);
  const shows = await Promise.all(said.map((one) => (one.includes('::') ? visualOf(url, one.slice(one.indexOf('::') + 2).trim()) : null)));
  const show = typeof flags.show === 'string' ? await visualOf(url, flags.show) : undefined;
  return { options, groups: groups.length ? { groups: groups.map((one) => ({ name: one.name, choices: one.choices.map(plain) })) } : {}, shows, show };
}

/**
 * What a question or a choice shows, as the server takes it: `prototype` (or `prototype#<anchor>`) as said; a
 * template as that choice would make it (`template:<id>{options}`, card argofab-19), written here and sent as a
 * visual, so a look or a layout per choice takes no file of the agent's; or a file (an HTML page, an SVG or a picture)
 * sent first, by its name.
 */
async function visualOf(url: string, said: string): Promise<string> {
  if (/^prototype(#.*)?$/.test(said)) return said;
  const template = said.match(/^template:([a-z0-9][a-z0-9-]*)(\{.*\})?$/s);
  if (template) {
    const options = template[2] ?? '{}';
    let html: string;
    let name: string;
    try {
      // Its look among its options: `"look":"light"`, `"dark"` or `"system"` (writeTemplate, argofab-24); the project's
      // title and the prototype's own options where it does not say them (argofab-35).
      const state = (await call(url, 'GET', '/api/agent/session').catch(() => null))?.session?.state as Folded | undefined;
      const title = state ? titleOf(state) : '';
      const drawn = pictureOf(template[1]!, options, state?.prototype ?? null, title === UNTITLED ? '' : title);
      ({ html } = writeTemplate(template[1]!, drawn));
      // Named by the template and what it is drawn with, so the same choice is sent once and two never share a name.
      name = `template-${template[1]}-${createHash('sha256').update(JSON.stringify(drawn)).digest('hex').slice(0, 10)}.html`;
    } catch (error) {
      throw new Said(`${said} could not be drawn: ${(error as Error).message}`);
    }
    return sendVisual(url, name, Buffer.from(html));
  }
  const path = resolvePath(said);
  if (!existsSync(path)) throw new Said(`There is no file ${said} to show; give an .html page, an .svg or a picture, say template:<id>{options} for a template as a choice would make it, or prototype#<anchor>.`);
  return sendVisual(url, basename(path), readFileSync(path));
}

/** A visual sent to the panel before the question that names it; what the question says to show it. */
async function sendVisual(url: string, name: string, bytes: Buffer): Promise<string> {
  const response = await fetch(`${url}/api/agent/visual?name=${encodeURIComponent(name)}`, {
    method: 'POST',
    headers: { authorization: authorization(url), 'content-type': 'application/octet-stream' },
    body: new Uint8Array(bytes),
  });
  if (!response.ok) throw new Said(((await response.json().catch(() => ({}))) as { error?: string }).error ?? `The panel refused ${name} (${response.status}).`);
  return `visual:${name}`;
}

async function waitFor(url: string, seconds: number, forever = false): Promise<void> {
  // The panel's server may be starting again (a new version of the panel): a wait goes on through it, asking again
  // for half a minute at most, a second apart, before it says nothing answers. --forever asks again each time the
  // server's longest wait runs out, so it ends only when the person says something: one command left running in the
  // background wakes the agent with it, however long the pause.
  const until = Date.now() + seconds * 1000;
  let tries = 0;
  for (;;) {
    try {
      const left = forever ? MOST_WAIT_S : Math.max(0, Math.ceil((until - Date.now()) / 1000));
      const answer = await call(url, 'GET', `/api/agent/wait?timeout=${left}`);
      // Another agent took over the session: this one stops here.
      if (answer.replaced) {
        console.log(`You were replaced by ${answer.replaced}; stop here.`);
        return;
      }
      // The server stopped while it held the wait: ask again once it is back, within the same time.
      if (answer.stopping && left > 0 && tries++ < 30) {
        await new Promise((done) => setTimeout(done, 1_000));
        continue;
      }
      tries = 0;
      if (forever && !answer.entries.length) continue;
      printWaited(answer, seconds);
      return answer.entries.length ? sayDead(answer.state as Folded) : undefined;
    } catch (error) {
      if (!(error instanceof Said) || !error.message.startsWith('Nothing answers at') || tries++ >= 30) throw error;
      await new Promise((done) => setTimeout(done, 1_000));
    }
  }
}

/**
 * The prototype written from an editor template and shown, in under a second: the person's layout kept where they
 * left one of the same template, unless --layout says another.
 */
async function prototypeFrom(url: string, id: string, flags: Asked['flags']): Promise<void> {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Said(`Name the template: ${NAME} prototype from video-editor (${NAME} templates lists them).`);
  const seen = await call(url, 'GET', '/api/agent/session');
  const kept = (seen.session?.state as Folded | undefined)?.layout;
  const layout = typeof flags.layout === 'string' ? flags.layout : kept?.template === id ? kept.layout : undefined;
  if (typeof layout === 'string' && !existsSync(layout)) throw new Said(`There is no layout file ${layout}.`);
  let written: { html: string; warned: string };
  try {
    written = writeTemplate(id, { options: typeof flags.options === 'string' ? flags.options : undefined, title: typeof flags.title === 'string' ? flags.title : undefined, accent: typeof flags.accent === 'string' ? flags.accent : undefined, layout });
  } catch (error) {
    throw new Said((error as Error).message);
  }
  // The colours the person set on the prototype are kept, as the layout is (decision 0040).
  const colours = (seen.session?.state as Folded | undefined)?.palettes?.prototype?.colours ?? [];
  written.html = withColours(written.html, colours);
  if (typeof flags.out === 'string') writeFileSync(flags.out, written.html);
  const answer = await call(url, 'POST', '/api/agent/prototype', { html: written.html, template: id, ...(typeof flags.options === 'string' && flags.options.trim().startsWith('{') ? { options: flags.options } : {}) });
  const keptToo = [layout !== undefined && typeof flags.layout !== 'string' ? 'in the layout they left it in' : '', colours.length ? 'with the colours they set' : ''].filter(Boolean).join(' and ');
  console.log(`Prototype version ${answer.entry.version} is the ${id} template, shown to the person in the Prototype view${keptToo ? `, ${keptToo}` : ''}.`);
  if (written.warned) console.log(`Left out: ${written.warned.split('\n').map((one) => one.replace(/^template: /, '')).join('; ')}.`);
  if (typeof flags.out === 'string') console.log(`The file is kept as ${flags.out}: edit it where options cannot say what the spec does, then ${NAME} prototype write ${flags.out}.`);
  console.log(`Change it with --options first. Show a panel of it beside a question with --show prototype#<panel>. Each layout change and each colour the person sets reaches your wait. Next: ${NAME} wait.`);
}

/** The controls of the latest prototype that did nothing as the panel pressed them in a copy of it (argofab-81). */
function sayDead(state: Folded | undefined): void {
  const version = state?.prototype?.version;
  const found = version ? state?.pressed?.[String(version)] : undefined;
  const said = found && state?.phase !== 'approved' ? deadSaid(version!, found.pressed, found.dead) : '';
  if (said) console.log(said);
}

function refusingTries(text: string): Try[] {
  try {
    return triesIn(text);
  } catch (error) {
    throw error instanceof TriesRefused ? new Said(error.message) : error;
  }
}

async function run(argv: string[]): Promise<void> {
  const asked = parse(argv, NAME);
  const { flags, words } = asked;
  asFlag = flags.as;
  const url = urlOf(flags);
  switch (asked.command) {
    case 'help':
      process.stdout.write(help(NAME, words || undefined));
      return;
    case 'connect': {
      const invitation = await invitationIn();
      if (!invitation) throw new Said(`Hand the invitation on standard input: printf '%s' '<invitation>' | ${NAME} connect`);
      const answer = await call(url, 'POST', '/api/agent/join', { invitation, name: typeof flags.name === 'string' ? flags.name : '', model: typeof flags.model === 'string' ? flags.model : '', models: typeof flags.models === 'string' ? flags.models.split('|') : [] }, false);
      mkdirSync(configDir(), { recursive: true, mode: 0o700 });
      const file = credentialFile(url);
      writeFileSync(file, `${answer.credential}\n`, { mode: 0o600 });
      chmodSync(file, 0o600);
      writeFileSync(join(configDir(), 'connected.json'), `${JSON.stringify({ url })}\n`, { mode: 0o600 });
      console.log(`Connected to ${url}; session ${answer.session} is open. Your credential is kept in ${file}, readable by the person alone.`);
      // Everything the agent is told comes now, through the command line: the person pasted only a few lines.
      const told = await call(url, 'GET', '/api/agent/instructions');
      console.log(`\n${told.text}\n`);
      console.log(`Next: follow the instructions above: ${NAME} session to see where it stands, then begin the interview.`);
      console.log(keepWaiting(CLI));
      return;
    }
    case 'model': {
      const answer = await call(url, 'POST', '/api/agent/model', { model: words, ...(typeof flags.offers === 'string' ? { models: flags.offers.split('|') } : {}) });
      const offered: string[] = answer.agent?.models ?? [];
      console.log(`The panel shows you as ${answer.agent?.name}${answer.agent?.model ? ` ${answer.agent.model}` : ''}${offered.length ? `, offering ${offered.join(', ')} for the person to choose from` : ''}.`);
      return;
    }
    case 'instructions': {
      process.stdout.write(`${(await call(url, 'GET', '/api/agent/instructions')).text}\n`);
      return;
    }
    case 'pins': {
      const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
      console.log(pinsTable(seen.session.state, NAME));
      return;
    }
    case 'reply': {
      const [pin, ...rest] = words.split(' ');
      const text = rest.join(' ').trim();
      if (!pin || !text) throw new Said(`Name the pin and say it: ${NAME} reply p3 "I made the export button larger."`);
      await call(url, 'POST', '/api/agent/reply', { pin, text });
      console.log(`Answered in pin ${pin}'s thread; the person sees it there.`);
      return;
    }
    case 'files': {
      const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
      console.log(filesTable(seen.session.entries));
      return;
    }
    case 'extensions': {
      if (words === 'set') {
        if (process.stdin.isTTY) throw new Said(`Hand the extensions on standard input, one a line, "name | what it does | what they supply": ${NAME} extensions set < extensions.txt`);
        const extensions = (await readAll())
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [name, does, ...supply] = line.split('|');
            return { name: name!.trim(), does: (does ?? '').trim(), supply: supply.join('|').trim() };
          });
        const answer = await call(url, 'POST', '/api/agent/extensions', { extensions });
        const state = answer.state as Folded;
        console.log(`Recorded ${state.extensions.length ? state.extensions.map((one) => one.name).join(', ') : 'no extensions'}; each is in the brief, with a card for the building agent. Put this in the spec:\n`);
        console.log(extensionsSection(state));
        return;
      }
      if (words) throw new Said(`extensions takes set, or nothing: ${NAME} extensions, ${NAME} extensions set < extensions.txt`);
      const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
      console.log(extensionsSection(seen.session.state));
      return;
    }
    case 'objectives': {
      if (words === 'set') {
        if (process.stdin.isTTY) throw new Said(`Hand the objectives on standard input, one a line, "name | what to learn or do": ${NAME} objectives set < objectives.txt`);
        const steps = (await readAll())
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [name, ...learn] = line.split('|');
            // A last part "group: <name>" puts it in the left column's group of that name (shared/groups.ts).
            const group = learn.length > 1 ? learn.at(-1)!.match(/^\s*group:\s*(.+?)\s*$/i)?.[1] : undefined;
            return { name: name!.trim(), learn: (group ? learn.slice(0, -1) : learn).join('|').trim(), ...(group ? { group } : {}) };
          });
        const answer = await call(url, 'POST', '/api/agent/objectives', { steps });
        console.log(`The objectives are shown to the person: ${(answer.entry as Extract<Entry, { kind: 'steps' }>).change}.`);
        console.log(stepsTable(answer.state as Folded));
        return;
      }
      if (words === 'clear') {
        await call(url, 'POST', '/api/agent/objectives', { clear: true, steps: [] });
        console.log('The objectives are cleared; the panel shows no bar until you propose some (after the first answer).');
        return;
      }
      if (words) throw new Said(`objectives takes set or clear, or nothing: ${NAME} objectives, ${NAME} objectives set < objectives.txt, ${NAME} objectives clear`);
      const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
      console.log(stepsTable(seen.session.state));
      return;
    }
    case 'doing': {
      if (words && words !== 'clear') throw new Said(`Hand the list on standard input, a line each: printf 'doing | Choosing the stack\\nwaiting | Drawing the choices' | ${NAME} doing; or ${NAME} doing clear`);
      let tasks: Task[] = [];
      try {
        if (!words) tasks = tasksIn(await readAll());
      } catch (error) {
        throw error instanceof TasksRefused ? new Said(error.message) : error;
      }
      await call(url, 'POST', '/api/agent/doing', { tasks });
      const now = atHand(tasks);
      console.log(tasks.length ? `The person sees ${now ? `"${now.words}", ${now.nth} of ${now.of}` : `your list of ${tasks.length}`}. Say it again as a line is begun or done.` : 'The list is taken away.');
      return;
    }
    case 'session': {
      const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
      console.log(standing(seen, NAME));
      return;
    }
    case 'ask': {
      if (typeof flags.services === 'string') {
        // A card for each service the person named, with what it could do here (argofab-77); its icon sent first.
        let given: unknown;
        try {
          if (!existsSync(flags.services)) throw new Said(`There is no file ${flags.services}.`);
          given = JSON.parse(readFileSync(flags.services, 'utf8'));
        } catch (error) {
          throw error instanceof Said ? error : new Said(`${flags.services} is not JSON (${(error as Error).message}): a list of { "name", "line", "does": ["…", "…"], "needs", "leaves", "icon": "notion.svg" }.`);
        }
        const beside = dirname(resolvePath(flags.services));
        const services = await Promise.all((Array.isArray(given) ? given : []).map(async (one: Record<string, unknown>) => (typeof one?.icon === 'string' ? { ...one, icon: await visualOf(url, resolvePath(beside, one.icon)) } : one)));
        const answer = await call(url, 'POST', '/api/agent/ask', { question: words, services, why: typeof flags.why === 'string' ? flags.why : '' });
        console.log(`Asked ${answer.entry.id}; the panel shows a card for each of ${services.map((one) => one.name).join(', ')}, with room for more on each and Add another.`);
        if (flags.wait) return waitFor(url, secondsOf(flags.timeout, WAIT_S, MOST_WAIT_S));
        console.log(`Next: ${NAME} wait for the answer; then ${NAME} extensions set with what they ticked.`);
        return;
      }
      const { options, groups, shows, show } = await choicesOf(url, flags);
      const answer = await call(url, 'POST', '/api/agent/ask', { question: words, options, ...groups, why: typeof flags.why === 'string' ? flags.why : '', multi: Boolean(flags.multi), ...aloneIn(flags), ...(show ? { show } : {}), ...(shows.some(Boolean) ? { shows } : {}) });
      const visuals = [show, ...shows].filter(Boolean).length;
      console.log(`Asked ${answer.entry.id}; the panel shows it${options.length ? ` with ${options.length} choices` : ''}${visuals ? `, ${visuals === 1 ? 'a visual' : `${visuals} visuals`} beside them` : ''} and room for the person's own answer.`);
      if (options.length > GROUP_PAST && !groups.groups) console.log(`${options.length} choices are many to read in one list: next time put them under headings, as "group: Colour|Red|Green|group: Size|Small" in --options.`);
      const word = !flags.multi && alike(options);
      if (word) console.log(`Several choices begin with "${word}": could any two of them be wanted together? The person may take several all the same; next time ask with --multi (now: ${NAME} reword ${answer.entry.id} "<the question>" --multi).`);
      if (flags.wait) return waitFor(url, secondsOf(flags.timeout, WAIT_S, MOST_WAIT_S));
      console.log(`Next: ${NAME} wait for the answer.`);
      return;
    }
    case 'reword': {
      const [id, ...rest] = words.split(' ');
      const text = rest.join(' ').trim();
      if (!id || !text) throw new Said(`Name the question and say it again: ${NAME} reword q1 "What kind of editor do you need?"`);
      const body: Record<string, unknown> = { question: id, text };
      const { options, groups, shows, show } = await choicesOf(url, flags);
      if (typeof flags.options === 'string') Object.assign(body, { options }, groups);
      if (shows.some(Boolean)) body.shows = shows;
      if (show) body.show = show;
      if (typeof flags.why === 'string') body.why = flags.why;
      Object.assign(body, flags.multi ? { multi: true } : {}, aloneIn(flags));
      await call(url, 'POST', '/api/agent/reword', body);
      console.log(`Reworded ${id} in place${show || shows.some(Boolean) ? ', with what it shows' : ''}; the person's half-written answer stays. Next: ${NAME} wait for the answer.`);
      return;
    }
    case 'title': {
      const answer = await call(url, 'POST', '/api/agent/title', { text: words });
      console.log(`The project is called "${(answer.entry as { text: string }).text}" in the panel. Next: ${NAME} wait, or ask the first question.`);
      return;
    }
    case 'reask': {
      const id = words.trim();
      if (!/^q\d+$/.test(id) || typeof flags.why !== 'string') throw new Said(`Name the question and say why it no longer fits: ${NAME} reask q3 --why "they now want video, not photos"`);
      const body: Record<string, unknown> = { question: id, why: flags.why };
      if (typeof flags.question === 'string') body.text = flags.question;
      const { options, groups, shows, show } = await choicesOf(url, flags);
      if (typeof flags.options === 'string') Object.assign(body, { options }, groups);
      if (shows.some(Boolean)) body.shows = shows;
      if (show) body.show = show;
      const answer = await call(url, 'POST', '/api/agent/reask', body);
      const open = (answer.state as Folded).open;
      console.log(`Asked ${id} again; its earlier answer is kept with your reason. ${open?.id === id ? `It is the open question now: ${NAME} wait for its answer.` : `It comes up once ${open?.id ?? 'the open question'} is answered.`}`);
      return;
    }
    case 'drop': {
      const id = words.trim();
      if (!/^q\d+$/.test(id) || typeof flags.why !== 'string') throw new Said(`Name the question and say why it is no longer asked: ${NAME} drop q4 --why "moot now that it is a video editor"`);
      const answer = await call(url, 'POST', '/api/agent/drop', { question: id, why: flags.why });
      const open = (answer.state as Folded).open;
      console.log(`Dropped ${id}.${open ? ` ${open.id} is open now: ${NAME} wait for its answer.` : ` No question is open: ask the next, or ${NAME} wait.`}`);
      return;
    }
    case 'take': {
      const id = words.trim();
      if (!/^q\d+$/.test(id)) throw new Said(`Name the open question whose answer the person wrote: ${NAME} take q4, with --chose "Yes" where their words name a choice.`);
      const chosen = typeof flags.chose === 'string' ? flags.chose.split('|').map((one) => one.trim()).filter(Boolean) : [];
      const answer = await call(url, 'POST', '/api/agent/take', { question: id, chosen });
      const open = (answer.state as Folded).open;
      console.log(`Took what the person wrote as the answer to ${id}${chosen.length ? ` (chose: ${chosen.join('; ')})` : ''}.${open ? ` ${open.id} is open now: ${NAME} wait for its answer.` : ` Next: note what you understood (${NAME} note "..."), then ask the next question, or move the step.`}`);
      return;
    }
    case 'wait':
      return waitFor(url, secondsOf(flags.timeout, WAIT_S, MOST_WAIT_S), flags.forever === true);
    case 'note': {
      const body: Record<string, string> = { text: words };
      if (typeof flags.step === 'string') body.step = flags.step;
      if (typeof flags.replaces === 'string') body.replaces = flags.replaces;
      const answer = await call(url, 'POST', '/api/agent/note', body);
      const entry = answer.entry as Extract<Entry, { kind: 'note' }>;
      const under = entry.step ? `under ${stepName(entry.step, (answer.state as Folded).steps)}` : 'at the start, before any objective';
      console.log(`Noted ${entry.id} ${under}${entry.replaces ? `, in place of ${entry.replaces}` : ''}.`);
      for (const one of remarkWarnings(words, NAME)) console.log(`Note: ${one}`);
      return;
    }
    case 'say': {
      const answer = await call(url, 'POST', '/api/agent/say', { text: words });
      console.log(`Said ${answer.entry.id}; the panel shows it. (${NAME} unsay ${answer.entry.id} takes it back.)`);
      for (const one of remarkWarnings(words, NAME)) console.log(`Note: ${one}`);
      return;
    }
    case 'unsay':
      await call(url, 'POST', '/api/agent/unsay', { id: words });
      console.log(`Took ${words} back; the panel no longer shows it, and the transcript keeps it marked so.`);
      return;
    case 'step': {
      const answer = await call(url, 'POST', '/api/agent/step', { step: words });
      const step = (answer.entry as Extract<Entry, { kind: 'step' }>).step;
      const steps = (answer.state as Folded).steps;
      const learn = steps.find((one) => one.id === step)?.learn;
      console.log(`${stepName(step, steps)} is the current objective (${stepIndex(step, steps) + 1} of ${steps.length}).${learn ? ` To learn or do here: ${learn}` : ''}`);
      return;
    }
    case 'spec': {
      if (words !== 'write' && words !== 'draft') throw new Said(`spec takes one word, write, or draft for a piece of it: ${NAME} spec write < spec.md`);
      if (process.stdin.isTTY) throw new Said(`Hand it on standard input: ${NAME} spec ${words} < spec.md`);
      const text = await readAll();
      // Its figures: each picture on a line of its own, found in the folder --figures names.
      const folder = resolvePath(typeof flags.figures === 'string' ? flags.figures : '.');
      const named = [...text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((one) => one[1]!).filter((src) => !/^[a-z]+:/i.test(src));
      const found: { name: string; path: string }[] = [];
      const missing: string[] = [];
      for (const src of new Set(named)) {
        const name = basename(src);
        const path = [join(folder, src), join(folder, name)].find((one) => existsSync(one));
        if (path && FIGURE_NAME.test(name)) found.push({ name, path });
        else missing.push(FIGURE_NAME.test(name) ? `${src} (not in ${folder})` : `${src} (a figure is a .png, .jpg, .webp or .svg with a plain name)`);
      }
      const send = async (version: number) => {
        for (const one of found) {
          const response = await fetch(`${url}/api/agent/figure?version=${version}&name=${encodeURIComponent(one.name)}`, {
            method: 'POST',
            headers: { authorization: authorization(url), 'content-type': 'application/octet-stream' },
            body: readFileSync(one.path),
          });
          if (!response.ok) missing.push(`${one.name} (${((await response.json().catch(() => ({}))) as { error?: string }).error ?? response.status})`);
        }
      };
      if (words === 'draft') {
        const told = (await call(url, 'POST', '/api/agent/spec-draft', { text })) as { draft: { sections: string[] } };
        await send(1);
        console.log(`The person can read ${told.draft.sections.length} of its sections as a draft: ${told.draft.sections.join(', ')}. They approve it only whole.`);
        if (missing.length) console.log(`Pictures not here yet (send the section again with them, or the whole spec): ${missing.join('; ')}.`);
        console.log(`Next: the sections after these, then the whole of it with ${NAME} spec write < spec.md.`);
        return;
      }
      const answer = await call(url, 'POST', '/api/agent/spec', { text, figures: found.map((one) => one.name) });
      const version = answer.entry.version as number;
      await send(version);
      console.log(`Spec version ${version} is shown to the person, with Approve${found.length ? `, and ${found.length - missing.filter((one) => found.some((f) => one.startsWith(f.name))).length} figure${found.length === 1 ? '' : 's'}` : ''}.`);
      if (missing.length) console.log(`Missing figures (the spec shows a marked gap for each): ${missing.join('; ')}.`);
      const headless = missingSections(text, (answer.state as Folded).steps);
      if (headless.length) console.log(`It has no heading for: ${headless.join('; ')}. Add them unless leaving them out is on purpose.`);
      console.log(`Next: ${NAME} wait for the person to approve it, or say what should change.`);
      return;
    }
    case 'templates':
      try {
        console.log(listTemplates(typeof flags.find === 'string' ? flags.find : undefined));
      } catch (error) {
        throw new Said((error as Error).message);
      }
      console.log(`\nStart the prototype from one: ${NAME} prototype from <template> [--options '<json>'] [--title "…"]. Fit it to the spec with the options each lists (its tools, panels, effects, …), as JSON with only the ones you change.`);
      return;
    case 'prototype': {
      const [verb, ...rest] = words.split(' ');
      if (verb === 'from') return prototypeFrom(url, rest.join(' ').trim(), flags);
      if (verb === 'try') {
        if (process.stdin.isTTY) throw new Said(`Hand the list on standard input, a line each: printf 'works | Run a kernel | #run\\nshown | Read its counters | a page cannot read them' | ${NAME} prototype try`);
        const tries = refusingTries(await readAll());
        const answer = await call(url, 'POST', '/api/agent/tries', { tries });
        const state = answer.state as Folded;
        const works = tries.filter((one) => one.works).length;
        console.log(`The person sees what they can try in version ${answer.entry.version}: ${works}, and ${tries.length - works} shown only.`);
        const left = state.spec ? leftOut(state.spec.text, tries) : [];
        if (left.length) console.log(`The spec's must-haves this leaves out, which the person is told are missing: ${left.join('; ')}. Make each work, or say why it is only shown.`);
        sayDead(state);
        if (state?.phase !== 'approved' && !state?.pressed?.[String(answer.entry.version)]) console.log('Its controls are not all pressed yet: that waits for a moment when the person is not using it, and a later command of yours says which did nothing.');
        return;
      }
      if (verb !== 'write') throw new Said(`prototype takes the word from, write or try: ${NAME} prototype from video-editor, or ${NAME} prototype write <file.html>`);
      const path = rest.join(' ').trim();
      let html: string;
      if (path) {
        if (!existsSync(path)) throw new Said(`There is no file ${path}.`);
        html = readFileSync(path, 'utf8');
      } else if (process.stdin.isTTY) {
        throw new Said(`Name the file, or hand it on standard input: ${NAME} prototype write prototype.html`);
      } else html = await readAll();
      const answer = await call(url, 'POST', '/api/agent/prototype', { html });
      console.log(`Prototype version ${answer.entry.version} is shown to the person beside the spec, in a sandbox: it runs its own scripts and reaches nothing else.`);
      for (const one of prototypeWarnings(html)) console.log(one);
      console.log(`Next: do each must-have in it yourself, say which work (${NAME} prototype try < list), its simulation, the plan, then ${NAME} wait.`);
      return;
    }
    case 'simulation': {
      const path = words.trim();
      let text: string;
      if (path) {
        if (!existsSync(path)) throw new Said(`There is no file ${path}.`);
        text = readFileSync(path, 'utf8');
      } else if (process.stdin.isTTY) throw new Said(`Name the file, or hand it on standard input: ${NAME} simulation simulation.json`);
      else text = await readAll();
      let tour: unknown;
      try {
        tour = JSON.parse(text);
      } catch (error) {
        throw new Said(`The simulation is not JSON (${(error as Error).message}): write moon glass's tour, { "steps": [ { "target", "do", "title", "says" } ] }.`);
      }
      const answer = await call(url, 'POST', '/api/agent/simulation', { tour });
      const steps = (answer.entry.tour as { steps: unknown[] }).steps.length;
      console.log(`The simulation of prototype version ${answer.entry.version} is kept, ${steps} ${steps === 1 ? 'step' : 'steps'}: the person is asked whether to see it, and Play simulation plays it whenever.`);
      if (steps > SIMULATION_STEPS) console.log(`It has ${steps} steps; about ${SIMULATION_STEPS} at most keeps it short enough to watch. Leave out what repeats, keeping every main screen once.`);
      sayDead(answer.state as Folded);
      console.log(`Next: ${NAME} wait: where the person leaves it reaches you.`);
      return;
    }
    case 'plan': {
      const [verb, ...rest] = words.split(' ');
      if (!verb) {
        const answer = await call(url, 'GET', '/api/agent/plan');
        console.log(planTable(answer.board as Board, NAME));
        return;
      }
      if (verb === 'toml') {
        process.stdout.write((await call(url, 'GET', '/api/agent/plan')).toml as string);
        return;
      }
      if (verb !== 'write') throw new Said(`plan takes toml or write, or nothing: ${NAME} plan write < plan.toml`);
      const path = rest.join(' ').trim();
      let text: string;
      if (path) {
        if (!existsSync(path)) throw new Said(`There is no file ${path}.`);
        text = readFileSync(path, 'utf8');
      } else if (process.stdin.isTTY) throw new Said(`Name the file, or hand it on standard input: ${NAME} plan write plan.toml`);
      else text = await readAll();
      let read;
      try {
        read = readPlan(text, path || 'plan.toml');
      } catch (error) {
        throw new Said(error instanceof Error ? error.message : String(error));
      }
      const answer = await call(url, 'POST', '/api/agent/plan', { cards: read.cards, kinds: read.kinds, project: read.project });
      const board = answer.board as Board | null;
      console.log(`The plan is on the board of Mythwright project ${board?.project ?? '(unread)'}: ${answer.entry.change}.`);
      const renamed = Object.entries(answer.ids as Record<string, string>).filter(([mine, theirs]) => mine !== theirs);
      if (renamed.length) console.log(`Each new card's id on the board: ${renamed.map(([mine, theirs]) => `${mine} is ${theirs}`).join(', ')}. Use those from now on (${NAME} plan toml prints them).`);
      if (board) console.log(`\n${planTable(board, NAME)}`);
      if (answer.note) console.log(`\n${answer.note}`);
      sayDead(answer.state as Folded);
      return;
    }
    case 'programs': {
      const answer = await call(url, 'GET', '/api/agent/programs');
      console.log(programsTable(answer.programs as Program[], answer.external as { name: string }[]));
      return;
    }
    case 'team': {
      const [verb, ...rest] = words.split(' ');
      if (!verb) {
        const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
        const board = seen.session.state.project ? ((await call(url, 'GET', '/api/agent/plan').catch(() => ({ board: null }))).board as Board | null) : null;
        console.log(teamTable(seen.session.state, board));
        return;
      }
      if (verb === 'diagram') {
        // The team as a picture, for a question about it to show: ask … --show team.svg.
        const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
        const team = teamOf(seen.session.state.team);
        const out = typeof flags.out === 'string' ? flags.out : 'team.svg';
        writeFileSync(out, teamSvg(team));
        console.log(`The team is drawn in ${out}. Show it beside a question about the fleet: ${NAME} ask "<question>" --options "…" --show ${out}.`);
        return;
      }
      if (verb !== 'propose') throw new Said(`team takes propose or diagram, or nothing: ${NAME} team propose < team.toml`);
      const path = rest.join(' ').trim();
      let text: string;
      if (path) {
        if (!existsSync(path)) throw new Said(`There is no file ${path}.`);
        text = readFileSync(path, 'utf8');
      } else if (process.stdin.isTTY) throw new Said(`Name the file, or hand it on standard input: ${NAME} team propose team.toml`);
      else text = await readAll();
      let read;
      try {
        read = readTeam(text, path || 'team.toml');
      } catch (error) {
        throw new Said(error instanceof Error ? error.message : String(error));
      }
      const answer = await call(url, 'POST', '/api/agent/team', { members: read.rows, review: read.review });
      console.log(`The person sees who is on the team, and these as proposed until they keep them: ${answer.entry.change}. Say in one line why it is shaped so (${NAME} say "..."), then ${NAME} wait.`);
      return;
    }
    case 'offers': {
      const answer = await call(url, 'GET', '/api/agent/offers');
      console.log(`What Mythwright offers, as its help says it now. A setup item is one of these commands that makes or sets something of the project ({project} for its id); ${NAME} help setup says how.\n`);
      process.stdout.write(answer.help as string);
      return;
    }
    case 'setup': {
      const [verb, ...rest] = words.split(' ');
      if (!verb) {
        const seen = (await call(url, 'GET', '/api/agent/session')) as Seen;
        console.log(setupTable(seen.session.state, NAME));
        return;
      }
      if (verb !== 'propose') throw new Said(`setup takes propose, or nothing: ${NAME} setup propose < setup.toml`);
      const path = rest.join(' ').trim();
      let text: string;
      if (path) {
        if (!existsSync(path)) throw new Said(`There is no file ${path}.`);
        text = readFileSync(path, 'utf8');
      } else if (process.stdin.isTTY) throw new Said(`Name the file, or hand it on standard input: ${NAME} setup propose setup.toml`);
      else text = await readAll();
      let items;
      try {
        items = readSetup(text, path || 'setup.toml');
      } catch (error) {
        throw new Said(error instanceof Error ? error.message : String(error));
      }
      const answer = await call(url, 'POST', '/api/agent/setup', { items });
      console.log(`The setup is shown to the person as a list they keep, leave or change: ${answer.entry.change}. Build runs those they keep. Then ${NAME} wait.`);
      return;
    }
    case 'leave': {
      await call(url, 'POST', '/api/agent/leave', {});
      rmSync(credentialFile(url), { force: true });
      console.log('Disconnected; the credential is removed.');
      return;
    }
    case 'serve':
      return serveCommand(flags);
    case 'open':
      return openCommand(flags);
    case 'grant':
      return process.exit(await grantCommand(flags));
  }
}

const PID_FILE = join(ROOT, '.serve.pid');

/** The process id of a server `serve --background` started that is still running, or none. */
function running(): number | null {
  if (!existsSync(PID_FILE)) return null;
  const pid = Number(readFileSync(PID_FILE, 'utf8').trim());
  try {
    const said = readFileSync(`/proc/${pid}/cmdline`, 'utf8').split('\0');
    return said.includes(CLI) && said.includes('serve') ? pid : null;
  } catch {
    return null;
  }
}

/** The choices `--alone` names, split as the choices are. */
const aloneIn = (flags: Asked['flags']) => (typeof flags.alone === 'string' ? { alone: flags.alone.split('|').map((one) => one.trim()).filter(Boolean) } : {});

/** The port a command was given, or the panel's own. */
function portOf(flags: Asked['flags']): number {
  const port = typeof flags.port === 'string' ? Number(flags.port) : PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Said(`--port is a port number, not "${flags.port}".`);
  return port;
}

/** The sentence that hands the person a link: a password until it is used, so said only to the terminal. */
const linkSaid = (link: string) => `Sign a browser in to the panel with this link, once, within two minutes (${NAME} open makes another; treat it as a password until it is used):\n${link}`;

/**
 * A link that signs a browser in to the panel (decision 0036): made in its data folder, which only the person may
 * write, and printed, or opened in the panel's window.
 */
async function openCommand(flags: Asked['flags']): Promise<void> {
  const port = portOf(flags);
  const data = typeof flags.data === 'string' ? flags.data : dataDir();
  const answered = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(5000) }).then(
    () => true,
    () => false,
  );
  if (!answered) throw new Said(`Nothing serves the panel on port ${port}: ${NAME} serve --background starts it, and prints a link itself.`);
  const link = makeLink(data, port);
  if (!flags.window) return console.log(linkSaid(link));
  const opened = openWindow(link);
  console.log('ran' in opened ? `Opened the panel, signed in, in its window (${opened.ran.split(' ')[0]}).` : opened.missing);
}

async function serveCommand(flags: Asked['flags']): Promise<void> {
  const port = portOf(flags);
  if (flags.stop) {
    const pid = running();
    rmSync(PID_FILE, { force: true });
    if (!pid) return console.log('Nothing was being served from here.');
    process.kill(pid, 'SIGTERM');
    return console.log(`Stopped the server (process ${pid}).`);
  }
  const data = typeof flags.data === 'string' ? flags.data : dataDir();
  // Once the server answers at `url`: a link that signs a browser in, printed, or the window opened with one (the
  // program it ran said without the link, which is a password until used), or what to do where there is none.
  const windowed = (url: string) => {
    const link = makeLink(data, Number(new URL(url).port));
    if (!flags.window) return console.log(linkSaid(link));
    const opened = openWindow(link);
    console.log('ran' in opened ? `Opened the panel, signed in, in its window (${opened.ran.split(' ')[0]}).` : opened.missing);
  };
  if (flags.background) {
    const was = running();
    if (was) {
      console.log(`Already serving (process ${was}); ${NAME} serve --stop stops it.`);
      return windowed(`http://127.0.0.1:${port}`);
    }
    const log = openSync(join(ROOT, '.serve.log'), 'a');
    const args = [CLI, 'serve', '--port', String(port), ...(typeof flags.data === 'string' ? ['--data', flags.data] : []), ...(flags['no-build'] ? ['--no-build'] : [])];
    const child = spawn(process.execPath, args, { detached: true, stdio: ['ignore', log, log, 'ipc'] });
    const ready = await new Promise<string>((done, failed) => {
      child.once('message', (said) => done(String(said)));
      child.once('exit', (code) => failed(new Said(`The server stopped as it started (${code}); .serve.log says why.`)));
    });
    writeFileSync(PID_FILE, `${child.pid}\n`);
    child.disconnect();
    child.unref();
    console.log(`${ready} (process ${child.pid}); ${NAME} serve --stop stops it.`);
    return windowed(ready.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0] ?? `http://127.0.0.1:${port}`);
  }
  if (!flags['no-build']) {
    const built = spawnSync(join(ROOT, 'build'), { stdio: 'inherit' });
    if (built.status !== 0) throw new Said('The panel did not build; what ./build said is above.');
  }
  const { serve } = await import('../server/serve.ts');
  const served = await serve({ port, data, dist: env('DIST'), engine: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') throw new Said(`Port ${port} is taken: a server is running there already, or something else is. --port names another.`);
    throw error;
  });
  const said = `Serving the panel on http://127.0.0.1:${served.port}`;
  console.log(`${said}, its sessions kept in ${data}.`);
  // Started apart (--background), what it says goes to .serve.log, where no link belongs: the command that started it
  // prints the link instead.
  if (process.send) process.send(said);
  else windowed(`http://127.0.0.1:${served.port}`);
  const stop = () => served.close().then(() => process.exit(0));
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
}

run(process.argv.slice(2)).catch((error: unknown) => {
  if (error instanceof Said || error instanceof Misread) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
});
