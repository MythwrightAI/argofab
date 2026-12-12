// How the person's own agent comes in (decision 0013), as an external agent joins Mythwright: the panel shows an
// invitation once; the agent hands it to `connect`, which trades it for a credential kept in a file only the person
// can read. Only hashes are kept here: `<data>/invitation.json` (single use, an hour) and `<data>/agent.json`.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { writeWhole } from './store.ts';

const INVITATION_LASTS_MS = 60 * 60 * 1000;
// Letters and digits that cannot be read as one another.
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

export interface Agent {
  name: string;
  joined: string;
}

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
  join(invitation: string, name: string): string | null {
    const kept = this.read<{ hash: string; expires: string }>('invitation.json');
    if (!kept || !same(invitation.trim(), kept.hash) || new Date(kept.expires) <= this.now()) return null;
    const credential = randomBytes(32).toString('base64url');
    const agent = { name: name.trim().slice(0, 60) || 'Your agent', joined: this.now().toISOString(), credential: hash(credential).toString('hex') };
    writeWhole(join(this.dir, 'agent.json'), `${JSON.stringify(agent)}\n`);
    rmSync(join(this.dir, 'invitation.json'), { force: true });
    return credential;
  }

  /** The agent joined, or none. */
  agent(): Agent | null {
    const kept = this.read<Agent & { credential: string }>('agent.json');
    return kept ? { name: kept.name, joined: kept.joined } : null;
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
