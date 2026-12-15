// How the person's own agent comes in (decision 0013), as an external agent joins Mythwright: the panel shows an
// invitation once; the agent hands it to `connect`, which trades it for a credential kept in a file only the person
// can read. Only hashes are kept here: `<data>/invitation.json` (single use, an hour) and `<data>/agent.json`.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeWhole } from './files.ts';

const INVITATION_LASTS_MS = 60 * 60 * 1000;
// Letters and digits that cannot be read as one another.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export interface Agent {
  name: string;
  joined: string;
  /** The model it runs on, as the agent said it (never guessed); empty where it said none. */
  model: string;
  /** The models it says its program offers, the person's to choose from (argofab-27); none where it said none. */
  models: string[];
  /** The model the person asked it to run on, until it answers (says its model, or says something); none otherwise. */
  asked: string | null;
  /** The person asked which models it offers (argofab-42), until it answers the same way. */
  askedList: boolean;
  /** When it last listened: the moment its last `wait` ended, kept once it stopped listening; null before then. */
  lastListening: string | null;
  /** The agent it took over from (Switch agent), or none. */
  tookOver: string | null;
}

const modelOf = (said: string) => said.replace(/\s+/g, ' ').trim().slice(0, 80);
/** The models offered, as said: each once, at most twelve. */
const modelsOf = (said: readonly unknown[]) => [...new Set(said.map((one) => modelOf(String(one))).filter(Boolean))].slice(0, 12);

const hash = (secret: string) => createHash('sha256').update(secret).digest();

function same(secret: string, kept: string): boolean {
  const want = Buffer.from(kept, 'hex');
  const got = hash(secret);
  return want.length === got.length && timingSafeEqual(want, got);
}

function code(): string {
  const bytes = randomBytes(20);
  const letters = [...bytes].map((byte) => ALPHABET[byte % ALPHABET.length]).join('');
  return letters.match(/.{5}/g)!.join('-');
}

export class Doors {
  private dir: string;
  private now: () => Date;

  constructor(dir: string, now: () => Date = () => new Date()) {
    this.dir = dir;
    this.now = now;
  }

  private read<T>(name: string): T | null {
    const path = join(this.dir, name);
    return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null;
  }

  /** A new invitation, said once here and never again; any earlier one stops working. */
  invite(): string {
    const made = code();
    const expires = new Date(this.now().getTime() + INVITATION_LASTS_MS).toISOString();
    writeWhole(join(this.dir, 'invitation.json'), `${JSON.stringify({ hash: hash(made).toString('hex'), expires })}\n`);
    return made;
  }

  /**
   * Trades an invitation for a credential, once; any agent joined before is let go. The credential, or null for every
   * kind of wrong invitation alike (unknown, used, expired).
   */
  join(invitation: string, name: string, model = '', models: readonly unknown[] = []): string | null {
    const kept = this.read<{ hash: string; expires: string }>('invitation.json');
    if (!kept || !same(invitation.trim(), kept.hash) || new Date(kept.expires) <= this.now()) return null;
    const credential = randomBytes(32).toString('base64url');
    // One agent at a time: a join takes over from the one before, whose credential then lets nobody in.
    const before = this.agent();
    const called = name.trim().slice(0, 60) || 'Your agent';
    const agent = { name: called, model: modelOf(model), models: modelsOf(models), joined: this.now().toISOString(), credential: hash(credential).toString('hex'), ...(before && before.name !== called ? { tookOver: before.name } : {}) };
    writeWhole(join(this.dir, 'agent.json'), `${JSON.stringify(agent)}\n`);
    rmSync(join(this.dir, 'invitation.json'), { force: true });
    return credential;
  }

  /** The agent joined, or none. */
  agent(): Agent | null {
    const kept = this.read<Agent & { credential: string }>('agent.json');
    return kept ? { name: kept.name, joined: kept.joined, model: kept.model ?? '', models: kept.models ?? [], asked: kept.asked ?? null, askedList: kept.askedList ?? false, lastListening: kept.lastListening ?? null, tookOver: kept.tookOver ?? null } : null;
  }

  /** When the agent last listened (its last `wait` ended), kept as it stops listening, as Mythwright keeps
   *  `last_connected` for an external agent. */
  setLastListening(at: string): void {
    // Kept as the server stops too, when its data may be going (a check's scratch folder): a write that fails then
    // loses only this moment, never the server.
    try {
      const kept = this.read<Agent & { credential: string }>('agent.json');
      if (kept) writeWhole(join(this.dir, 'agent.json'), `${JSON.stringify({ ...kept, lastListening: at })}\n`);
    } catch {
      // nothing else to do
    }
  }

  /** The model the joined agent runs on, as it says it now (empty: none said), and the models it offers where it says
   *  them; saying it answers what the person asked. */
  setModel(model: string, models?: readonly unknown[]): Agent | null {
    const kept = this.read<Agent & { credential: string }>('agent.json');
    if (!kept) return null;
    writeWhole(join(this.dir, 'agent.json'), `${JSON.stringify({ ...kept, model: modelOf(model), ...(models ? { models: modelsOf(models) } : {}), asked: null, askedList: false })}\n`);
    return this.agent();
  }

  /** The model the person asked the agent to run on (one it offers), or null once the agent has answered; `list`: they
   *  asked which models it offers. */
  setAsked(model: string | null, list = false): Agent | null {
    const kept = this.read<Agent & { credential: string }>('agent.json');
    if (!kept) return null;
    writeWhole(join(this.dir, 'agent.json'), `${JSON.stringify({ ...kept, asked: model, askedList: list })}\n`);
    return this.agent();
  }

  /** Whether a credential is the joined agent's. */
  holds(credential: string): boolean {
    const kept = this.read<{ credential: string }>('agent.json');
    return Boolean(kept && credential && same(credential, kept.credential));
  }

  /** Lets the agent go: its credential stops working. */
  leave(): void {
    rmSync(join(this.dir, 'agent.json'), { force: true });
  }
}
