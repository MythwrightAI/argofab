// What an interview held in a channel makes is the project's (decision 0030, A4; decision 0032): the spec a page of
// the project, "Spec", its revisions the spec's versions and Approve a `decide` block at its top for people; the
// prototype the project's file `prototype/index.html`; the objectives and the pins the project's tables `objectives`
// and `pins`, a pin's thread its record's comments. The agent writes each with `mw`, as itself; the person's presses
// in the panel are said there as them (an objective changed, a pin, its reply, Approve). The panel reads each back,
// as the session's entries, whenever the factory says it changed (it never polls), as it reads the channel.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FIGURE_NAME } from '../shared/session.ts';
import type { FromChannel } from '../shared/fromchannel.ts';
import type { Attached, PinTarget, Quoted, Spot } from '../shared/session.ts';
import type { Step } from '../shared/steps.ts';
import type { Tour } from '../../moonglass/src/core/tour.ts';
import { readTour } from '../../moonglass/src/core/tour.ts';
import { commentKey, Marks } from './marks.ts';
import type { Api, Heard } from './mythwright.ts';
import { MythwrightRefused } from './mythwright.ts';

const at = (part: string) => encodeURIComponent(part);
/** The spec's page, by its title in the project. */
export const SPEC_TITLE = 'Spec';
/** The id of the `decide` block at the spec's top that approves it (and the plan with it). */
export const APPROVE = 'approve';
/** The prototype, a file of the project. */
export const PROTOTYPE = 'prototype/index.html';
/** The editor template a prototype was made from, where it was, beside it. */
export const PROTOTYPE_TEMPLATE = 'prototype/template.txt';
/** Its played simulation, moon glass's tour as JSON, beside it (argofab-49). */
export const SIMULATION = 'prototype/simulation.json';
/** The project's tables, and the columns each is made with beside its title. */
export const TABLES = {
  objectives: { title: 'Objectives', columns: [['Step', 'text'], ['Learn', 'text'], ['Order', 'number'], ['Fixed', 'flag'], ['Notes', 'text']] },
  pins: { title: 'Pins', columns: [['Pin', 'text'], ['Target', 'text'], ['Figure', 'text'], ['Version', 'number'], ['X', 'number'], ['Y', 'number'], ['W', 'number'], ['H', 'number'], ['Inside', 'text'], ['View', 'text'], ['Spot', 'text'], ['Resolved', 'flag']] },
} as const;
/** What the factory is followed for, beside the channel's own events. */
export const PART_TOPICS = 'topic.revised,topic.decided,record.created,record.updated,record.removed,record.commented,project.file.changed';

/** The Approve block, as the agent writes it at the spec's top. */
export const APPROVE_BLOCK = ['```decide', 'Approve | Not yet', `name: ${APPROVE}`, 'who: people', '```'].join('\n');

/** The spec as the person reads it: the page's body with its Approve block left out. */
export function specText(body: string): string {
  return body.replace(/```decide[ \t]*\n(?:(?!```)[\s\S])*?name:[ \t]*approve[ \t]*\n(?:(?!```)[\s\S])*?```[ \t]*\n?/i, '').trim();
}

/** What the project's parts came to, kept in the session's channel.json beside the channel. */
export interface Parts {
  /** The spec's page, once found. */
  spec: string | null;
  /** Each prototype the file was, in order: its versions, each kept whole (the file holds only the latest). */
  prototypes: { hash: string; at: string; html: string; template?: string }[];
  /** Each simulation the file beside it was (argofab-49), with the prototype's version it was written for. */
  simulations?: { hash: string; at: string; version: number; tour: Tour }[];
  /** What each part says, as entries, as last read. */
  said: { spec: FromChannel[]; prototype: FromChannel[]; objectives: FromChannel[]; pins: FromChannel[] };
}

export const NO_PARTS: Parts = { spec: null, prototypes: [], said: { spec: [], prototype: [], objectives: [], pins: [] } };
type Part = keyof Parts['said'];

/** Which of a project's parts an event of the factory is about, where it is one of `project`'s; null otherwise. */
export function partOf(event: Heard, project: string, spec: string | null): Part | null {
  const data = event.data as Record<string, unknown>;
  if (event.topic === 'project.file.changed') return data.project === project && String(data.path ?? '').startsWith('prototype/') ? 'prototype' : null;
  if (event.topic.startsWith('topic.')) return data.record === spec || (data.project === project && data.title === SPEC_TITLE) ? 'spec' : null;
  if (data.project === project && (data.collection === 'objectives' || data.collection === 'pins')) return data.collection as Part;
  // A page made is said as a record of the pages' table: the spec, until it is found.
  return event.topic === 'record.created' && !spec ? 'spec' : null;
}

/** A page's picture as a figure's name: its own where it is one, else one of its id; never two alike in a version. */
function figureName(id: string, name: string, media: string, taken: ReadonlyMap<string, string>): string {
  const ext = ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/svg+xml': 'svg' } as Record<string, string>)[media] ?? 'png';
  let chosen = FIGURE_NAME.test(name) ? name : `${id}.${ext}`;
  if (taken.has(chosen) && taken.get(chosen) !== id) chosen = `${id}-${chosen}`;
  return chosen;
}

/**
 * What a person said on a pin, naming the files they attached: a comment there holds none, so they are attached to the
 * pin's row, and the words say so for the agent (argofab-51). The panel shows the files themselves, and the words without.
 */
const ATTACHED = / \[attached to this row: [^\]]*\]$/;
export const naming = (text: string, files: readonly Attached[]) => (files.length ? `${text} [attached to this row: ${files.map((one) => one.name.replace(/[[\]]/g, '')).join(', ')}]` : text);
const unnamed = (text: string) => text.replace(ATTACHED, '');

const iso = (ms: unknown) => new Date(Number(ms) || Date.now()).toISOString();
const notFound = (error: unknown) => error instanceof MythwrightRefused && error.status === 404;

export class ProjectParts {
  private api: Api;
  private marks: Marks;
  constructor(api: Api, marks = new Marks()) {
    this.api = api;
    this.marks = marks;
  }

  /** The project's tables, made where it has none: the shipped blueprint `std/table` applied as the person, then a
   *  column at a time. */
  async tables(project: string): Promise<void> {
    const have = new Set((((await this.api.get(`/api/collections?project=${at(project)}`)).collections ?? []) as any[]).map((one) => String(one.name)));
    for (const [name, table] of Object.entries(TABLES)) {
      if (have.has(name)) continue;
      const applied = await this.api.post('/api/apply', { blueprint: 'std/table', project, key: `table-${name}`, params: { name, title: table.title, layout: 'table' }, force: true, wait: true });
      if (applied.finished && applied.finished.status !== 'ok') throw new MythwrightRefused(`Mythwright could not make the table ${name}: ${applied.finished.error ?? applied.finished.status}.`, 502);
      for (const [label, kind] of table.columns) await this.api.post(`/api/collections/${at(project)}/${name}/fields`, { label, kind });
    }
  }

  /** One part read again from the factory, into `parts`; a spec's figures kept in `figures` (a version's folder). */
  async read(project: string, parts: Parts, part: Part, figures?: (version: number) => string): Promise<Parts> {
    if (part === 'spec') return this.spec(project, parts, figures);
    if (part === 'prototype') return this.prototype(project, parts);
    const records = await this.records(project, part);
    if (part === 'objectives') return { ...parts, said: { ...parts.said, objectives: objectivesOf(records) } };
    const said: FromChannel[] = [];
    for (const record of records) {
      if (!String(record.created_by ?? '').startsWith('user:')) continue;
      const asked = Date.now();
      const history = ((await this.api.get(`/api/records/${at(record.id)}/history`)).history ?? []) as any[];
      for (const line of history) if (line.topic === 'record.commented') this.marks.read(commentKey(record.id, line.seq), line.data?.reactions, asked);
      said.push(...pinOf(record, history));
    }
    return { ...parts, said: { ...parts.said, pins: said } };
  }

  /** Every part read again. */
  async readAll(project: string, parts: Parts, figures?: (version: number) => string): Promise<Parts> {
    for (const part of ['spec', 'prototype', 'objectives', 'pins'] as const) parts = await this.read(project, parts, part, figures).catch(() => parts);
    return parts;
  }

  private async records(project: string, table: string): Promise<any[]> {
    try {
      return ((await this.api.get(`/api/collections/${at(project)}/${table}/records`)).records ?? []) as any[];
    } catch (error) {
      if (notFound(error)) return [];
      throw error;
    }
  }

  private async spec(project: string, parts: Parts, figures?: (version: number) => string): Promise<Parts> {
    let page = parts.spec;
    if (!page) {
      const pages = ((await this.api.get('/api/pages')).pages ?? []) as any[];
      const found = pages.find((one) => (one.data?.project ?? one.project) === project && (one.data?.title ?? one.title) === SPEC_TITLE);
      if (!found) return parts;
      page = String(found.id);
    }
    const revisions = ((await this.api.get(`/api/pages/${at(page)}/revisions`)).revisions ?? []) as any[];
    // The page's own pictures (`![…](attachment:<id>)`), as the spec's figures: by their names, kept with the version.
    const attached = new Map((((await this.api.get(`/api/records/${at(page)}/attachments`).catch(() => ({}))).attachments ?? []) as any[]).map((one) => [String(one.id), one]));
    const said: FromChannel[] = [];
    let last = '';
    for (const one of revisions) {
      const body = specText(String(one.body ?? ''));
      if (!body || body === last) continue;
      last = body;
      const version = said.length + 1;
      const named = new Map<string, string>();
      const text = body.replace(/(!\[[^\]]*\]\()attachment:([\w-]+)/g, (whole, head: string, id: string) => {
        const file = attached.get(id);
        if (!file) return whole;
        const name = figureName(id, String(file.name ?? ''), String(file.media ?? ''), named);
        named.set(name, id);
        return `${head}${name}`;
      });
      const kept: string[] = [];
      for (const [name, id] of named) {
        const folder = figures?.(version);
        if (!folder) continue;
        if (!existsSync(join(folder, name))) {
          const bytes = await this.api.bytes(`/api/attachments/${at(id)}`).catch(() => null);
          if (!bytes) continue;
          mkdirSync(folder, { recursive: true, mode: 0o700 });
          writeFileSync(join(folder, name), bytes, { mode: 0o600 });
        }
        kept.push(name);
      }
      said.push({ kind: 'spec', from: 'agent', version, text, figures: kept, at: iso(one.at), message: `${page}#${one.nth}` } as FromChannel);
    }
    const blocks = ((await this.api.get(`/api/pages/${at(page)}/decided`)).blocks ?? []) as any[];
    const approve = blocks.find((one) => one.block === APPROVE);
    for (const one of approve?.history ?? []) {
      if (!String(one.by ?? '').startsWith('user:') || String(one.choice ?? '') !== String(approve.choices?.[0] ?? 'Approve')) continue;
      const when = Number(one.at);
      const version = said.filter((spec) => Date.parse(spec.at) <= when).length;
      const prototype = parts.prototypes.filter((proto) => Date.parse(proto.at) <= when).length;
      if (version) said.push({ kind: 'approved', from: 'person', version, prototype: prototype || null, at: iso(when), message: `${page}#approve-${one.nth}` } as FromChannel);
    }
    return { ...parts, spec: page, said: { ...parts.said, spec: said } };
  }

  private async prototype(project: string, parts: Parts): Promise<Parts> {
    let html: string;
    try {
      html = String((await this.api.get(`/api/projects/${at(project)}/file?path=${at(PROTOTYPE)}`)).content ?? '');
    } catch (error) {
      if (notFound(error)) return parts;
      throw error;
    }
    if (!html.trim()) return parts;
    const hash = createHash('sha256').update(html).digest('hex');
    let prototypes = parts.prototypes;
    if (prototypes.at(-1)?.hash !== hash) {
      const template = await this.api
        .get(`/api/projects/${at(project)}/file?path=${at(PROTOTYPE_TEMPLATE)}`)
        .then((said) => String(said.content ?? '').trim())
        .catch(() => '');
      prototypes = [...prototypes, { hash, at: new Date().toISOString(), html, ...(template ? { template } : {}) }];
    }
    const said = prototypes.map((one, nth) => ({ kind: 'prototype', from: 'agent', version: nth + 1, html: one.html, ...(one.template ? { template: one.template } : {}), at: one.at, message: `prototype#${nth + 1}` }) as FromChannel);
    // The simulation beside it, for the version there when it was written; one that is not a tour is not played.
    let simulations = parts.simulations ?? [];
    const text = await this.api
      .get(`/api/projects/${at(project)}/file?path=${at(SIMULATION)}`)
      .then((answer) => String(answer.content ?? ''))
      .catch(() => '');
    const told = createHash('sha256').update(text).digest('hex');
    if (text.trim() && simulations.at(-1)?.hash !== told) {
      try {
        simulations = [...simulations, { hash: told, at: new Date().toISOString(), version: prototypes.length, tour: readTour(JSON.parse(text)) }];
      } catch {
        // Not a tour: INTERVIEWER.md says the file is played only where it is one.
      }
    }
    const played = simulations.filter((one) => one.version > 0).map((one, nth) => ({ kind: 'simulation', from: 'agent', version: one.version, tour: one.tour, at: one.at, message: `simulation#${nth + 1}` }) as FromChannel);
    return { ...parts, prototypes, simulations, said: { ...parts.said, prototype: [...said, ...played] } };
  }

  /** The person's Approve, pressed on the spec's block. */
  async approve(parts: Parts): Promise<void> {
    if (!parts.spec) throw new MythwrightRefused(`There is no page "${SPEC_TITLE}" in the project yet to approve: the agent writes it.`, 409);
    const blocks = ((await this.api.get(`/api/pages/${at(parts.spec)}/decided`)).blocks ?? []) as any[];
    const block = blocks.find((one) => one.block === APPROVE);
    if (!block) throw new MythwrightRefused(`The spec has no Approve block at its top; ask the agent to put it back (a \`decide\` block named ${APPROVE}, who: people).`, 409);
    await this.api.post(`/api/pages/${at(parts.spec)}/decide`, { block: APPROVE, choice: String(block.choices?.[0] ?? 'Approve') });
  }

  /** The objectives as the person changed them in the panel, written to the table as them. */
  async objectives(project: string, steps: readonly Step[]): Promise<void> {
    const records = await this.records(project, 'objectives');
    const byStep = new Map(records.map((one) => [String(one.data?.step ?? ''), one]));
    for (const [order, step] of steps.entries()) {
      const fields = { title: step.name, step: step.id, learn: step.learn, order: order + 1, fixed: Boolean(step.fixed) };
      const kept = byStep.get(step.id);
      if (kept) await this.api.patch(`/api/records/${at(kept.id)}`, { fields });
      else await this.api.post(`/api/collections/${at(project)}/objectives/records`, { fields });
      byStep.delete(step.id);
    }
    for (const gone of byStep.values()) await this.api.delete(`/api/records/${at(gone.id)}`);
  }

  /** The files the person sent with a comment, attached to the pin's row. */
  private async attach(record: string, files: readonly Attached[]): Promise<void> {
    for (const file of files) await this.api.send(`/api/records/${at(record)}/attachments?name=${at(file.name)}`, readFileSync(file.path), file.type);
  }

  /** A pin the person put, a record of the pins table, with its files; its id. One whose files did not go is not left. */
  async pin(project: string, pin: { id: string; target: PinTarget; figure: string; version: number; x: number; y: number; w?: number; h?: number; view: string; spot: Spot | null; inside?: Spot[]; quoted?: Quoted; text: string; files?: Attached[] }): Promise<string> {
    const files = pin.files ?? [];
    const record = await this.api.post(`/api/collections/${at(project)}/pins/records`, { fields: { title: naming(pin.text, files), pin: pin.id, target: pin.target, figure: pin.figure, version: pin.version, x: pin.x, y: pin.y, ...(pin.w && pin.h ? { w: pin.w, h: pin.h, inside: JSON.stringify(pin.inside ?? []) } : {}), view: pin.view, spot: pin.quoted || pin.spot ? JSON.stringify(pin.quoted ?? pin.spot) : '', resolved: false } });
    try {
      await this.attach(String(record.id), files);
    } catch (error) {
      await this.api.delete(`/api/records/${at(String(record.id))}`).catch(() => undefined);
      throw error;
    }
    return String(record.id);
  }

  /** The person's reply on a pin, with its files, or it resolved (or opened again); the reply's own message. */
  async pinSaid(project: string, pin: string, said: { text: string; files?: Attached[] } | { resolved: boolean }): Promise<string | null> {
    const record = (await this.records(project, 'pins')).find((one) => String(one.data?.pin ?? one.id) === pin);
    if (!record) throw new MythwrightRefused(`The project's pins have no ${pin}.`, 404);
    if (!('text' in said)) {
      await this.api.patch(`/api/records/${at(record.id)}`, { fields: { resolved: said.resolved } });
      return null;
    }
    const files = said.files ?? [];
    const body = naming(said.text, files);
    await this.attach(record.id, files);
    await this.api.post(`/api/records/${at(record.id)}/comments`, { body });
    if (!files.length) return null;
    const history = ((await this.api.get(`/api/records/${at(record.id)}/history`)).history ?? []) as any[];
    const line = history.findLast((one) => one.topic === 'record.commented' && one.data?.body === body);
    return line ? `${record.id}#${line.seq}` : null;
  }
}

/** The objectives' rows as the session's entries: the steps in their order, and each one's notes. */
export function objectivesOf(records: readonly any[]): FromChannel[] {
  if (!records.length) return [];
  const rows = [...records].sort((a, b) => Number(a.data?.order ?? 0) - Number(b.data?.order ?? 0) || Number(a.number ?? 0) - Number(b.number ?? 0));
  const steps: Step[] = rows.map((one) => ({ id: String(one.data?.step || one.id), name: String(one.data?.title ?? ''), learn: String(one.data?.learn ?? ''), ...(one.data?.fixed ? { fixed: true } : {}) }));
  const latest = Math.max(...rows.map((one) => Number(one.updated ?? one.created ?? 0)));
  const by = rows.find((one) => Number(one.updated ?? one.created ?? 0) === latest)?.edited_by ?? '';
  const said: FromChannel[] = [{ kind: 'steps', from: String(by).startsWith('user:') ? 'person' : 'agent', steps, change: 'the objectives table', at: iso(latest), message: 'objectives' } as FromChannel];
  for (const one of rows) {
    const text = String(one.data?.notes ?? '').trim();
    if (text) said.push({ kind: 'note', from: 'agent', id: `n-${steps[rows.indexOf(one)]!.id}`, step: steps[rows.indexOf(one)]!.id, text, replaces: null, at: iso(one.updated ?? one.created), message: `${one.id}#notes` } as FromChannel);
  }
  return said;
}

/** A pin's row and its history as the session's entries: the pin, each reply, and whether it stands resolved. */
export function pinOf(record: any, history: readonly any[]): FromChannel[] {
  const data = record.data ?? {};
  const id = String(data.pin || record.id);
  let spot: Spot | null = null;
  try {
    spot = data.spot ? (JSON.parse(String(data.spot)) as Spot) : null;
  } catch {
    spot = null;
  }
  const target = (['prototype', 'figure', 'words', 'plan'].includes(String(data.target)) ? data.target : 'prototype') as PinTarget;
  // On words of the spec (argofab-86), the row's spot is those words, those either side and the headings over them.
  const quoted = target === 'words' && spot ? (spot as unknown as Quoted) : undefined;
  // An area (argofab-46): its width and height beside x and y, and what lies in it; a row with none is a spot.
  let inside: Spot[] = [];
  try {
    inside = data.inside ? (JSON.parse(String(data.inside)) as Spot[]) : [];
  } catch {
    inside = [];
  }
  const area = Number(data.w) > 0 && Number(data.h) > 0 ? { w: Number(data.w), h: Number(data.h), ...(inside.length ? { inside } : {}) } : {};
  const said: FromChannel[] = [{ kind: 'pin', from: 'person', id, target, figure: String(data.figure ?? ''), version: Number(data.version ?? 1), x: Number(data.x ?? 0), y: Number(data.y ?? 0), ...area, view: String(data.view ?? ''), ...(quoted ? { spot: null, quoted: { quote: String(quoted.quote ?? ''), before: String(quoted.before ?? ''), after: String(quoted.after ?? ''), under: Array.isArray(quoted.under) ? quoted.under.map(String) : [] } } : { spot }), text: unnamed(String(data.title ?? '')), at: iso(record.created), message: record.id } as FromChannel];
  for (const line of history) {
    if (line.topic !== 'record.commented') continue;
    const by = String(line.data?.by ?? line.actor ?? '');
    said.push({ kind: 'pin-reply', from: by.startsWith('agent:') ? 'agent' : 'person', pin: id, text: unnamed(String(line.data?.body ?? '')), at: iso(line.ts), message: `${record.id}#${line.seq}` } as FromChannel);
  }
  if (data.resolved) said.push({ kind: 'pin-resolve', from: 'person', pin: id, resolved: true, at: iso(record.updated), message: `${record.id}#resolved` } as FromChannel);
  return said;
}
