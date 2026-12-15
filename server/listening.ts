// Whether the agent listens, works, or has gone quiet (argofab-39). The one place that says so: the agent's line, the
// pins, the changes asked and the nudge are all told from here, and the page guesses no time of its own.
//
// Listening is Mythwright's "connected or away" for an external agent, by the connection's lifetime: the agent listens
// while a `wait` is held open under its credential. A `wait` is a long poll, answered and asked again, so one short
// grace (ten seconds) lies between one that brought nothing and the next.
//
// Working is what it does between a `wait` that handed it something and the next one: it judges what was said, draws,
// writes. A command of its own says the same. It holds until the agent waits again, or until it has sent nothing for
// as long as `working_for` says (ten minutes to start): an agent that died looks the same as one thinking hard, so only
// a long silence is called inactive.

export interface ListeningOptions {
  /** How long after a `wait` ends, having brought nothing, the agent still counts as listening. */
  graceMs: number;
  /** How long an agent at work may be silent before it is inactive (`working_for`), read each time it is asked. */
  workingFor: () => number;
  /** When it last listened, to keep: said once it has stopped. */
  stopped: (at: Date) => void;
  /** What the page is told has changed. */
  changed: () => void;
  now?: () => number;
}

export class Listening {
  private held = 0;
  private waitedAt = -Infinity;
  private activeAt = -Infinity;
  private quiet: ReturnType<typeof setTimeout> | undefined;
  private silent: ReturnType<typeof setTimeout> | undefined;
  private readonly options: ListeningOptions;
  private readonly now: () => number;

  constructor(options: ListeningOptions) {
    this.options = options;
    this.now = options.now ?? Date.now;
  }

  /** A `wait` is held open, or one ended within the grace. */
  get listening(): boolean {
    return this.held > 0 || this.now() - this.waitedAt < this.options.graceMs;
  }

  /** At work: handed something, or heard from, since it last waited, and not silent for too long. */
  get working(): boolean {
    return this.held === 0 && this.now() - this.activeAt < this.options.workingFor();
  }

  /** A `wait` begins: whatever it worked on before, it listens now. */
  waits(): void {
    this.held += 1;
    this.activeAt = -Infinity;
    clearTimeout(this.silent);
  }

  /** A `wait` that was held is over; `handed` where it brought something to work on. */
  ended(handed: boolean): void {
    this.held = Math.max(0, this.held - 1);
    this.over(handed);
  }

  /** A `wait` answered at once, never held: one that brought nothing leaves it nothing to work on. */
  answered(handed: boolean): void {
    if (!handed) this.activeAt = -Infinity;
    this.over(handed);
  }

  private over(handed: boolean): void {
    this.waitedAt = this.now();
    if (handed) this.active();
    clearTimeout(this.quiet);
    this.quiet = setTimeout(() => {
      // A wait held again, or a new agent joined since (nothing of the one before is kept as its own): nothing to keep.
      if (this.held === 0 && Number.isFinite(this.waitedAt)) this.options.stopped(new Date(this.waitedAt));
      this.options.changed();
    }, this.options.graceMs + 20);
    this.quiet.unref?.();
  }

  /** The agent was heard from (a command of its own): at work, and told so where it was not before. */
  heard(): void {
    const was = this.working;
    this.active();
    if (this.working !== was) this.options.changed();
  }

  /** Another agent joined: nothing of the one before is its own, and connecting is the first thing heard from it. */
  joined(): void {
    this.waitedAt = -Infinity;
    this.active();
  }

  /**
   * As the server starts: an agent that was handed something (`handedAt`) and has not listened since is at work on it
   * still, so starting the panel again does not call it gone.
   */
  resumed(handedAt: string | null, lastListening: string | null): void {
    const handed = handedAt ? Date.parse(handedAt) : Number.NaN;
    const listened = lastListening ? Date.parse(lastListening) : -Infinity;
    if (Number.isFinite(handed) && listened <= handed + 1000) this.active(handed);
  }

  /** The server stops: whether it listened just then, so that moment is kept. */
  stop(): boolean {
    const listened = this.listening;
    clearTimeout(this.quiet);
    clearTimeout(this.silent);
    return listened;
  }

  private active(at = this.now()): void {
    this.activeAt = at;
    this.watch();
  }

  /** Tells the page as the silence grows too long; asked again then, since the setting may have been changed. */
  private watch(): void {
    clearTimeout(this.silent);
    const left = this.activeAt + this.options.workingFor() - this.now();
    if (!(left > 0)) return;
    this.silent = setTimeout(() => (this.working ? this.watch() : this.options.changed()), left + 20);
    this.silent.unref?.();
  }
}
