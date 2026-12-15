// The person's profile (Help and settings, Profile; `<data>/profile.toml`): their name, how the panel and their agent
// address them, and a few words about them that the agent reads at the start of every new interview, so it does not
// ask again what they said once. Plain values and pure functions: what the file says, the checks, and the file
// written back with its comments.

import { readToml, tomlValue } from './toml.ts';

export interface Profile {
  /** How the panel and the agent address them; empty: they have not said. */
  name: string;
  /** A few words about them (their role, what they know well): read by the agent at each new interview. */
  about: string;
  /** Developer tools (argofab-36): a view of what runs the interview under the hood. The panel's alone; never told to the agent. */
  developer: boolean;
}

export const NO_PROFILE: Profile = { name: '', about: '', developer: false };
export const NAME_MOST = 80;
export const ABOUT_MOST = 600;

/** A profile with its checks: a sentence for the first thing wrong. */
export function checkedProfile(asked: { name?: unknown; about?: unknown; developer?: unknown }): Profile {
  const name = String(asked.name ?? '').replace(/\s+/g, ' ').trim();
  const about = String(asked.about ?? '').replace(/\r\n/g, '\n').trim();
  if (name.length > NAME_MOST) throw new Error(`Your name is ${name.length} characters long; keep it to ${NAME_MOST}.`);
  if (about.length > ABOUT_MOST) throw new Error(`About you is ${about.length} characters long; keep it to ${ABOUT_MOST}, a few lines your agent reads at the start of every interview.`);
  return { name, about, developer: asked.developer === true };
}

/** What `profile.toml` says: a sentence naming the line where it cannot be read, or a value that does not fit. */
export function readProfile(text: string): Profile {
  const read = readToml(text, 'profile.toml').tables[''] ?? {};
  for (const [key, value] of Object.entries(read)) {
    if (key !== 'name' && key !== 'about' && key !== 'developer_tools') throw new Error(`profile.toml: there is no setting "${key}"; it holds name, about and developer_tools.`);
    if (key === 'developer_tools' ? typeof value !== 'boolean' : typeof value !== 'string') throw new Error(`profile.toml: ${key} is ${key === 'developer_tools' ? 'true or false' : 'a "string"'}.`);
  }
  return checkedProfile({ ...read, developer: read.developer_tools === true });
}

/** The file written back, each key with what it is for. */
export function profileToml(profile: Profile): string {
  return [
    '# Your profile: Help and settings, Profile, writes this file, and a change made here holds at once.',
    '',
    '# How the panel and your agent address you; empty: they do not use a name.',
    `name = ${tomlValue(profile.name)}`,
    '',
    `# A few words about you (your role, what you know well), at most ${ABOUT_MOST} characters. Your agent reads them at the`,
    '# start of every new interview and does not ask again what they say.',
    `about = ${tomlValue(profile.about)}`,
    '',
    '# Developer tools: a view beside Chat, Design and Prototype of what runs the interview under the hood, read only.',
    `developer_tools = ${profile.developer ? 'true' : 'false'}`,
    '',
  ].join('\n');
}

/** Whether there is anything to tell the agent. */
export const saysAnything = (profile: Profile) => Boolean(profile.name || profile.about);

/** The profile as the agent is told it at the start of an interview: none where it says nothing. */
export function profileSaid(profile: Profile): string {
  if (!saysAnything(profile)) return '';
  const lines = [profile.name ? `Their name: ${profile.name}.` : '', profile.about ? `About them, in their words: ${profile.about.replace(/\n+/g, ' ')}` : ''].filter(Boolean);
  return `The person's profile (written in the panel for every interview, not for this one): ${lines.join(' ')}\nDo not ask what it already answers; confirm anything about it that is particular to this project.`;
}
