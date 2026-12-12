// The Mythwright factory the approved spec is built in (decision 0019), reached through its command line, `mw`, run
// as the person who runs this server: the project made for the session, the plan's cards written to its board, the
// board read back as Mythwright says it is, and its events followed so the panel is told when the board changes,
// whoever changed it. Nothing of the board is kept here: Mythwright holds the cards.
//
// Which `mw` is run is `ARGOFAB_MW` (the program; `mw` on the path unless said), and which factory it asks is
// `ARGOFAB_MW_URL`, else `factory_url` in `<data>/settings.toml`, else the one `mw` finds by itself. A check gives
// a stand-in for the program, or a factory of its own on a port of its own: never the person's.

import type { ChildProcess } from 'node:child_process';
import { execFile, spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Board, CardKind, PlanCard, Written } from '../shared/plan.ts';
import type { Program } from '../shared/team.ts';
import { differs } from '../shared/plan.ts';

/** A sentence saying what went wrong in the factory, and what to do. */
export class FactoryRefused extends Error {}

export interface FactoryOptions {
  /** The `mw` program. */
  program: string;
  /** The factory's address, or none for the one `mw` finds. */
  url: () => string;
  /** Where the address is set, for the sentence that says how to point at another. */
  settingsFile: string;
}

/** A kind as the board titles it: Feature, Epic. */
const kindName = (kind: string) => kind.charAt(0).toUpperCase() + kind.slice(1);

export class Factory {
  private options: FactoryOptions;

  constructor(options: FactoryOptions) {
    this.options = options;
  }

  /** The factory's address as said, or how `mw` finds one. */
  where(): string {
    return this.options.url() || 'the factory mw finds (http://127.0.0.1:7700 unless MW_URL or its sign-in says another)';
  }

  private args(args: string[]): string[] {
    const url = this.options.url();
    return [...args, '--json', ...(url ? ['--url', url] : [])];
  }

  /** One `mw` command, what it answered as JSON, or a sentence saying why not. */
  mw(args: string[]): Promise<any> {
    return new Promise((done, failed) => {
      execFile(this.options.program, this.args(args), { timeout: 60_000, maxBuffer: 64 << 20 }, (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException).code === 'ENOENT')
          return failed(new FactoryRefused(`From the approved spec on, the build is made with Mythwright, and there is no \`${this.options.program}\` here to reach it with: install Mythwright, or say where its mw is with ARGOFAB_MW.`));
        if (error) {
          const said = String(stderr || error.message).trim().replace(/^error:\s*/i, '').split('\n')[0]!;
          if (/connect|refused|answer|reach|no daemon|not running/i.test(said) && !/^`/.test(said))
            return failed(new FactoryRefused(`No Mythwright factory answers at ${this.where()} (${said}). From the approved spec on, the build is made with Mythwright: start it (mw up), or point at the one to use with factory_url in ${this.options.settingsFile}.`));
          return failed(new FactoryRefused(`Mythwright said: ${said}`));
        }
        try {
          done(stdout.trim() ? JSON.parse(stdout) : {});
        } catch {
          done({ text: stdout });
        }
      });
    });
  }

  /** `mw help` as it prints it: every command and topic of the Mythwright here, read when asked. */
  help(): Promise<string> {
    return new Promise((done, failed) => {
      execFile(this.options.program, ['help'], { timeout: 30_000, maxBuffer: 8 << 20 }, (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException).code === 'ENOENT') return failed(new FactoryRefused(`There is no \`${this.options.program}\` here: install Mythwright, or say where its mw is with ARGOFAB_MW.`));
        if (error) return failed(new FactoryRefused(`mw help said: ${String(stderr || error.message).trim()}`));
        done(stdout);
      });
    });
  }

  /** One command a setup says, as the person; what it answered. */
  run(args: string[]): Promise<unknown> {
    return this.mw(args);
  }

  /** Whether a factory answers, as whom; a sentence saying how to reach one where none does. */
  async answers(): Promise<string> {
    const me = await this.mw(['whoami']);
    return String(me.account?.name ?? me.name ?? 'someone');
  }

  /**
   * A new project for the build: made under the id asked (or with a number after, where it is taken), then given its
   * title; its id.
   */
  async project(id: string, title: string): Promise<string> {
    let last: unknown;
    for (const tried of [id, `${id}-2`, `${id}-3`]) {
      try {
        const made = String((await this.mw(['project', 'create', tried])).id);
        if (title && title !== made) await this.mw(['project', 'rename', made, title]);
        return made;
      } catch (error) {
        last = error;
        if (!(error instanceof FactoryRefused) || /No Mythwright factory|no `/.test(error.message)) throw error;
      }
    }
    throw last;
  }

  /** The project's board as Mythwright says it is, with each card's kind and release by name. */
  async board(project: string): Promise<Board> {
    const [board, kinds, releases] = await Promise.all([this.mw(['board', project]), this.mw(['board', 'kinds', project]), this.mw(['record', 'list', project, 'releases'])]);
    const named = (rows: any[]) => new Map<string, string>((rows ?? []).map((one: any) => [String(one.id), String(one.data?.title ?? one.title ?? '')]));
    const kindOf = named(kinds.kinds);
    const kindList: CardKind[] = (kinds.kinds ?? []).map((one: any) => ({ name: String(one.data?.title ?? '').toLowerCase(), description: String(one.data?.description ?? ''), colour: String(one.data?.colour ?? 'grey') }));
    const releaseOf = named(releases.records);
    const cards: PlanCard[] = (board.items ?? []).map((item: any) => {
      const more = item.more ?? {};
      return {
        id: String(item.id),
        title: String(item.title ?? ''),
        kind: (kindOf.get(String(more.kind ?? '')) ?? '').toLowerCase(),
        priority: String(more.priority ?? 'normal'),
        labels: (item.labels ?? []).map(String),
        after: (more.after ?? []).map(String),
        milestone: releaseOf.get(String(more.release ?? '')) ?? '',
        done: String(item.body ?? ''),
        status: String(item.status ?? ''),
        partOf: String(more.part_of ?? ''),
      };
    });
    // What a card waits on is what is on the board: Mythwright goes on naming a card in the Trash (so a restore puts
    // it back as it was), which the plan takes as nothing.
    const there = new Set(cards.map((one) => one.id));
    for (const card of cards) {
      card.after = card.after.filter((one) => there.has(one));
      if (!there.has(card.partOf)) card.partOf = '';
    }
    return { project, columns: (board.columns ?? []).map(String), kinds: kindList, cards };
  }

  /** Each milestone a release of the board, made where there is none of its name yet. */
  private async releases(project: string, names: string[]): Promise<void> {
    const there = await this.mw(['record', 'list', project, 'releases']);
    const have = new Set((there.records ?? []).map((one: any) => String(one.data?.title ?? '')));
    for (const name of new Set(names.filter(Boolean))) if (!have.has(name)) await this.mw(['record', 'add', project, 'releases', `title=${name}`]);
  }

  /**
   * A plan written to the board: releases for its milestones, its new cards added to the first column, every card's
   * Waits on set once all are there (so a new card may wait on another new one), the cards it changes changed and
   * those it takes away put in Mythwright's Trash. The ids each card has on the board, and the cards touched.
   */
  async write(board: Board, plan: readonly Written[], kinds: readonly CardKind[] = []): Promise<{ ids: Record<string, string>; touched: string[] }> {
    const project = board.project;
    for (const kind of kinds) {
      const args = ['board', 'kinds', 'add', project, kindName(kind.name), '--colour', kind.colour];
      if (kind.description) args.push('--description', kind.description);
      await this.mw(args);
    }
    await this.releases(project, plan.filter((one) => !one.remove).map((one) => one.milestone));
    const ids: Record<string, string> = {};
    const touched: string[] = [];
    for (const card of plan) if (card.there) ids[card.id] = card.id;
    for (const card of plan.filter((one) => !one.there && !one.remove)) {
      const args = ['board', 'add', project, card.title, '--status', board.columns[0] ?? 'backlog', '--field', `kind=${kindName(card.kind)}`, '--field', `priority=${card.priority}`];
      if (card.done) args.push('--body', card.done);
      for (const label of card.labels) args.push('--label', label);
      if (card.milestone) args.push('--field', `release=${card.milestone}`);
      const added = await this.mw(args);
      ids[card.id] = String(added.id);
      touched.push(String(added.id));
    }
    const real = (id: string) => ids[id] ?? id;
    for (const card of plan.filter((one) => !one.remove)) {
      const after = card.after.map(real);
      const was = board.cards.find((one) => one.id === card.id);
      const partOf = card.partOf ? real(card.partOf) : '';
      if (!card.there) {
        const later = [...(after.length ? [`after=${after.join(',')}`] : []), ...(partOf ? [`part_of=${partOf}`] : [])];
        if (later.length) await this.mw(['board', 'set', real(card.id), ...later]);
        continue;
      }
      if (!was || !differs({ ...card, after, partOf }, was)) continue;
      await this.mw(['board', 'set', card.id, `title=${card.title}`, `body=${card.done}`, `kind=${kindName(card.kind)}`, `priority=${card.priority}`, `release=${card.milestone}`, `labels=${card.labels.join(',')}`, `after=${after.join(',')}`, `part_of=${partOf}`]);
      touched.push(card.id);
    }
    for (const card of plan.filter((one) => one.there && one.remove)) {
      await this.mw(['api', 'DELETE', `/api/board/items/${card.id}`]);
      touched.push(card.id);
    }
    return { ids, touched };
  }

  /** One card changed as the person asked in the panel; only the fields given. */
  async change(card: string, fields: Partial<Pick<PlanCard, 'title' | 'kind' | 'priority' | 'labels' | 'after' | 'milestone' | 'done' | 'partOf'>>, project: string): Promise<void> {
    const said: string[] = [];
    if (fields.title !== undefined) said.push(`title=${fields.title}`);
    if (fields.done !== undefined) said.push(`body=${fields.done}`);
    if (fields.kind !== undefined) said.push(`kind=${kindName(fields.kind)}`);
    if (fields.priority !== undefined) said.push(`priority=${fields.priority}`);
    if (fields.labels !== undefined) said.push(`labels=${fields.labels.join(',')}`);
    if (fields.after !== undefined) said.push(`after=${fields.after.join(',')}`);
    if (fields.partOf !== undefined) said.push(`part_of=${fields.partOf}`);
    if (fields.milestone !== undefined) {
      if (fields.milestone) await this.releases(project, [fields.milestone]);
      said.push(`release=${fields.milestone}`);
    }
    if (said.length) await this.mw(['board', 'set', card, ...said]);
  }

  /** A project given another id (and title); the old id answers as an alias. The factory starts again to carry it. */
  async rename(project: string, title: string, id: string): Promise<string> {
    const done = await this.mw(['project', 'rename', project, title, '--id', id]);
    return String(done.id_change?.to ?? id);
  }

  /**
   * A draft project taken out of the factory: what runs for it stopped first (its board, fleet and the rest, each
   * from its root), then the project forgotten into the Trash, its files left where they are.
   */
  async forget(project: string): Promise<void> {
    const running = await this.mw(['processes']);
    for (const one of (running.instances ?? []).filter((each: any) => each.project === project && !each.parent)) await this.mw(['stop', String(one.id)]);
    await this.mw(['project', 'forget', project]);
  }

  /** A card moved to another column of its board. */
  async move(card: string, column: string): Promise<void> {
    await this.mw(['board', 'move', card, column]);
  }

  /** The programs agents may run on: the factory's adapters, and its packages with whether each program is here. */
  async programs(): Promise<Program[]> {
    const [packages, adapters] = await Promise.all([this.mw(['package', 'list']), this.mw(['agent', 'adapters'])]);
    const found: Program[] = (Array.isArray(adapters) ? adapters : []).map((name: string) => ({ name: String(name), title: String(name), available: true }));
    // `packages` are installed (available: their program is on this machine); `offered` are not installed yet.
    for (const [one, installed] of [...(packages.packages ?? []).map((one: any) => [one, true]), ...(packages.offered ?? []).map((one: any) => [one, false])] as [any, boolean][]) {
      if (one.agent === false) continue;
      const known = found.find((other) => other.name === one.name);
      const program = { name: String(one.name), title: String(one.title ?? one.name), available: installed && Boolean(one.available) };
      if (known) Object.assign(known, program);
      else found.push(program);
    }
    return found;
  }

  /** The agents of a project that are there and active, by name, with their adapter. */
  async agents(project: string): Promise<{ name: string; adapter: string; role: string }[]> {
    const listed = await this.mw(['agent', 'list']);
    return (listed.agents ?? []).filter((one: any) => one.project === project && one.active !== false).map((one: any) => ({ name: String(one.name), adapter: String(one.adapter ?? ''), role: String(one.role ?? '') }));
  }

  /** A team written as Mythwright's settings file, applied as one write; the version its rows are at, read first. */
  async applyTeam(project: string, team: (version: number) => string): Promise<void> {
    const listed = await this.mw(['settings', 'list', project]);
    const file = (listed.files ?? []).find((one: any) => one.kind === 'team');
    const version = Number(String(file?.text ?? '').match(/^version\s*=\s*(\d+)/m)?.[1] ?? 1);
    const folder = mkdtempSync(join(tmpdir(), 'team-'));
    try {
      const path = join(folder, 'team.toml');
      writeFileSync(path, team(version), { mode: 0o600 });
      await this.mw(['settings', 'apply', project, 'team', '--from', path]);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }

  /** The project's board stages, each with its record's id. */
  async stages(project: string): Promise<{ id: string; does: string; title: string; column: string }[]> {
    const listed = await this.mw(['record', 'list', project, 'stages']);
    return (listed.records ?? []).map((one: any) => ({ id: String(one.id), does: String(one.data?.does ?? ''), title: String(one.data?.title ?? ''), column: String(one.data?.column ?? one.data?.title ?? '') }));
  }

  /** A record's fields set, each `name=value` as `mw record set` takes them. */
  async set(record: string, fields: string[]): Promise<void> {
    await this.mw(['record', 'set', record, ...fields]);
  }

  /** An agent the person brings, invited into the project: the invitation, a password shown to them once. */
  async invite(name: string, project: string): Promise<string> {
    const made = await this.mw(['agent', 'invite', name, '--project', project, '--template', 'helper']);
    return String(made.invitation ?? '');
  }

  /** Someone added to a channel. */
  async join(channel: string, who: string): Promise<void> {
    await this.mw(['channel', 'add', channel, who]);
  }

  /**
   * Follows the factory's board events, calling `changed` for each that is about `project`; begun again two seconds
   * after `mw events` ends (the factory went down, or was started again), until stopped. Returns what stops it.
   */
  follow(project: string, changed: () => void): () => void {
    let child: ChildProcess | null = null;
    let stopped = false;
    let again: ReturnType<typeof setTimeout> | null = null;
    const start = () => {
      if (stopped) return;
      child = spawn(this.options.program, this.args(['events', '--follow', '--topics', 'board.**,record.**']), { stdio: ['ignore', 'pipe', 'ignore'] });
      let rest = '';
      child.stdout!.on('data', (part: Buffer) => {
        rest += part.toString('utf8');
        const lines = rest.split('\n');
        rest = lines.pop() ?? '';
        for (const line of lines) {
          try {
            const event = JSON.parse(line) as { data?: { project?: string } };
            if (event.data?.project === project) changed();
          } catch {
            // a line that is not an event: nothing to follow in it
          }
        }
      });
      child.on('error', () => undefined);
      child.on('exit', () => {
        child = null;
        // The one timer here: mw events ended (the factory went down or was started again), and nothing tells us
        // when it is back, so it is asked again after a pause.
        if (!stopped) again = setTimeout(start, 2_000);
      });
    };
    start();
    return () => {
      stopped = true;
      if (again) clearTimeout(again);
      child?.kill();
    };
  }
}
