// Background work, read of Mythwright and pressed there (argofab-69): its one route, `/api/work`, followed by its events
// and never polled. In the panel's own engine it is all of the work there; in a Mythwright the person connected it is this
// interview's project alone, so nothing else of theirs is ever stopped from here.
//
// Paused is asked as a safe stop: what is at work is finished and nothing new begins. Quiet is a lease of ten minutes,
// asked for again while the person uses the panel (`using`), so it ends by itself once they stop. What the panel keeps is
// the choice between On and Quiet (`background` in settings.toml) and nothing of how the work stands. Whether there is
// such a route is asked, never told by a version: the first with it still said the version before.

import type { Standing, WorkChoice, WorkKept, WorkTold } from '../shared/work.ts';
import { isHeld, workOf } from '../shared/work.ts';
import { BuildRefused } from './building.ts';
import type { Factory } from './factory.ts';
import { grantSaid, MythwrightRefused } from './mythwright.ts';

const TOPICS = 'project.quiet,project.quiet_over,project.holding,project.held,project.going_on,project.created,project.removed,agent.turn.started,agent.turn.finished';
/** How long Quiet is asked for, and how long after one asking it is asked for again while the panel is in use. */
const LEASE = '10m';
const RENEW_MS = 4 * 60_000;
/** How long after an event how it stands is read again, with whatever else comes meanwhile. */
const SOON_MS = 250;

export interface WorkNeeds {
  factory: Factory;
  /** Whether there is a Mythwright to ask now: the engine running, or one connected. */
  reached: () => boolean;
  kept: () => WorkKept;
  keep: (choice: WorkKept) => void;
  changed: () => void;
  now?: () => Date;
}

export class Work {
  private needs: WorkNeeds;
  /** What is asked: every project of the engine's, or one; empty where there is none to ask. */
  private asks: { all: true } | { project: string } | null = null;
  private at = '';
  private standings: Standing[] | null = null;
  private absent = false;
  private leased = 0;
  /** On was chosen while a lease of Quiet runs. Work that was stopped starts as quiet as it was, and is not turned up
   *  while it starts: the lease is ended once Mythwright says it goes on. */
  private endsQuiet = false;
  private stopFollowing: (() => void) | null = null;
  private reading: ReturnType<typeof setTimeout> | null = null;
  private closed = false;

  constructor(needs: WorkNeeds) {
    this.needs = needs;
  }

  /** Follows the work of the interview open now: called on each change, and begins anew only where what is asked is another. */
  watch(project: string | null): void {
    const { factory, reached } = this.needs;
    const asks = this.closed || !reached() ? null : factory.own ? { all: true as const } : project ? { project } : null;
    const at = asks ? `${factory.where()} ${JSON.stringify(asks)}` : '';
    if (at === this.at) return;
    this.stopFollowing?.();
    this.stopFollowing = null;
    Object.assign(this, { at, asks, standings: null, absent: false, leased: 0, endsQuiet: false });
    if (!asks) return;
    const read = () => void this.read(at);
    this.stopFollowing = factory.api.follow(TOPICS, { heard: () => this.soon(), connected: read, behind: read });
  }

  told(): WorkTold | null {
    if (!this.asks) return null;
    const page = 'project' in this.asks ? `${this.needs.factory.where()}/project/${encodeURIComponent(this.asks.project)}` : null;
    if (this.absent) return { can: false, choice: 'on', finishing: false, items: [], page };
    return this.standings && { can: true, ...workOf(this.standings, this.needs.kept()), page };
  }

  private soon(): void {
    const { at } = this;
    this.reading ??= setTimeout(() => {
      this.reading = null;
      void this.read(at);
    }, SOON_MS);
  }

  /** How it stands now, said to the pages where that is another than before. */
  private async read(at: string): Promise<void> {
    const was = JSON.stringify(this.told());
    const { asks } = this;
    if (!asks || at !== this.at) return;
    let standings: Standing[] | null = null;
    let absent = false;
    try {
      const said = await this.needs.factory.api.get(`/api/work${'project' in asks ? `?project=${encodeURIComponent(asks.project)}` : ''}`);
      standings = (said.projects ?? [said]) as Standing[];
    } catch (error) {
      // Only its own word that there is no such route counts as none; out of reach, it is read again as the stream opens.
      absent = error instanceof MythwrightRefused && error.kind === 'no_such_route';
    }
    if (at !== this.at) return;
    this.standings = standings;
    this.absent = absent;
    if (this.endsQuiet && standings && !standings.some((one) => isHeld(one) || one.state === 'starting')) {
      this.endsQuiet = false;
      // Said as an event of its own, and read again then.
      if (standings.some((one) => one.quiet)) await this.press('on').catch(() => undefined);
    }
    if (JSON.stringify(this.told()) !== was) this.needs.changed();
  }

  private press(to: 'stopped' | 'quiet' | 'on'): Promise<unknown> {
    const { api } = this.needs.factory;
    return api.post('/api/work', { to, ...(to === 'stopped' ? { how: 'safe' } : to === 'quiet' ? { for: LEASE } : {}), ...this.asks });
  }

  private clock = () => (this.needs.now?.() ?? new Date()).getTime();

  /** One of the three, pressed by the person. */
  async choose(choice: WorkChoice): Promise<void> {
    const { at } = this;
    if (!this.asks) throw new BuildRefused(409, 'Nothing is being built yet, so there is no background work to turn down.');
    await this.read(at);
    if (this.absent) throw new BuildRefused(409, 'Turning background work down needs a newer Mythwright than this one.');
    if (!this.standings) throw new BuildRefused(503, 'Mythwright does not answer, so nothing was changed: try again in a moment.');
    if (!this.standings.length && choice === 'paused') throw new BuildRefused(409, 'Nothing is being built yet, so there is nothing to pause.');
    const held = this.standings.some(isHeld);
    try {
      if (choice === 'paused') {
        this.endsQuiet = false;
        // Asked of what is stopped already it takes ten seconds, and changes nothing.
        if (!this.standings.every(isHeld)) await this.press('stopped');
      } else {
        const quiet = this.standings.some((one) => one.quiet);
        this.endsQuiet = choice === 'on' && quiet;
        if (held || this.endsQuiet) await this.press('on');
        if (choice === 'quiet') await this.lease();
        this.needs.keep(choice);
      }
    } catch (error) {
      throw this.refused(error);
    } finally {
      await this.read(at);
    }
    this.needs.changed();
  }

  private async lease(): Promise<void> {
    this.leased = this.clock();
    if (this.standings?.length) await this.press('quiet');
  }

  /** The person is using the panel: Quiet asked for again, where it is their choice and the last is getting old. What is
   *  refused is left for the next time; it is the choice itself that says why. */
  async using(): Promise<void> {
    if (!this.standings?.length || this.standings.every(isHeld) || this.needs.kept() !== 'quiet' || this.clock() - this.leased < RENEW_MS) return;
    await this.lease().catch(() => undefined);
  }

  private refused(error: unknown): Error {
    if (!(error instanceof MythwrightRefused)) return error as Error;
    const { factory } = this.needs;
    // A key granted before this takes the three scopes it needs.
    if (error.status === 403 && !factory.own) return new BuildRefused(409, `The key you granted may not turn background work down (${error.message.replace(/^Mythwright said: /, '')}). Grant it anew in a terminal: ${grantSaid(factory.where())}.`);
    return new BuildRefused(error.status >= 400 && error.status < 500 ? error.status : 503, error.message);
  }

  stop(): void {
    this.closed = true;
    this.watch(null);
    if (this.reading) clearTimeout(this.reading);
  }
}
