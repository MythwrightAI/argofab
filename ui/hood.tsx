// Developer tools' Mythwright part (argofab-116, decision 0049): the interview's project as Mythwright has it, drawn here
// in the panel's own look. Its channels, read and written as the person (by default the person talks to the root agent
// alone, in the drawer; here every channel of the project is open); its pages and its tables, read; and what runs there,
// its processes and its agents with their turns. Each thing says its address in Mythwright. Read as it is opened, and
// again as the session changes (the page never polls).

import { useEffect, useState } from 'preact/hooks';
import { Segmented } from '../../moonglass/src/preact/index.ts';
import type { Told } from './live.ts';
import { get, send } from './live.ts';

interface Project {
  project: string;
  address: string;
  channels: { id: string; name: string; title: string }[];
  pages: { id: string; title: string }[];
  tables: { name: string; title: string }[];
  processes: { id: string; blueprint: string; state: string; data: unknown }[];
  agents: { name: string; program: string; state: string }[];
}
type Part = 'channels' | 'pages' | 'tables' | 'runs';
const PARTS = { channels: 'Channels', pages: 'Pages', tables: 'Tables', runs: 'What runs' };

/** One thing read when it is chosen, and again as the session changes. */
function useRead<T>(path: string | null, last: number): { read: T | null; problem: string; again: () => void } {
  const [read, setRead] = useState<T | null>(null);
  const [problem, setProblem] = useState('');
  const [nth, setNth] = useState(0);
  useEffect(() => {
    if (!path) return;
    let gone = false;
    get<T>(path).then(
      (answer) => !gone && (setRead(answer), setProblem('')),
      (failed: Error) => !gone && setProblem(failed.message),
    );
    return () => void (gone = true);
  }, [path, last, nth]);
  return { read, problem, again: () => setNth((was) => was + 1) };
}

function Channel({ id, last }: { id: string; last: number }) {
  const { read, problem, again } = useRead<{ messages: { id: string; who: string; body: string; at: string }[]; address: string }>(`/api/devtools/channel/${encodeURIComponent(id)}`, last);
  const [words, setWords] = useState('');
  const [refused, setRefused] = useState('');
  const post = () => {
    if (!words.trim()) return;
    send(`/api/devtools/channel/${encodeURIComponent(id)}`, { text: words }).then(
      () => (setWords(''), setRefused(''), again()),
      (failed: Error) => setRefused(failed.message),
    );
  };
  return (
    <div class="hood-channel">
      {problem && <p class="error">{problem}</p>}
      {read && <p class="dim hood-address">In Mythwright: <code>{read.address}</code></p>}
      <ol class="hood-messages" aria-label="Its messages, the latest last">
        {[...(read?.messages ?? [])].reverse().map((one) => (
          <li key={one.id}>
            <strong>{one.who}</strong> <span class="dim">{one.at ? new Date(one.at).toLocaleTimeString() : ''}</span>
            <p>{one.body}</p>
          </li>
        ))}
      </ol>
      <div class="hood-post">
        <textarea class="field" rows={2} aria-label="Post in this channel, as you" placeholder="Post here, as you" value={words} onInput={(event) => setWords((event.target as HTMLTextAreaElement).value)} onKeyDown={(event) => event.key === 'Enter' && (event.ctrlKey || event.metaKey) && (event.preventDefault(), post())} />
        <button type="button" class="mg-button" onClick={post} aria-keyshortcuts="Control+Enter">
          Post
        </button>
      </div>
      {refused && <p class="error" role="alert">{refused}</p>}
    </div>
  );
}

function Page({ id, last }: { id: string; last: number }) {
  const { read, problem } = useRead<{ title: string; body: string; address: string }>(`/api/devtools/page/${encodeURIComponent(id)}`, last);
  return (
    <div class="hood-page">
      {problem && <p class="error">{problem}</p>}
      {read && (
        <>
          <p class="dim hood-address">In Mythwright: <code>{read.address}</code></p>
          <pre class="devtools-json">{read.body}</pre>
        </>
      )}
    </div>
  );
}

function Table({ name, last }: { name: string; last: number }) {
  const { read, problem } = useRead<{ rows: Record<string, unknown>[]; more: number; address: string }>(`/api/devtools/table/${encodeURIComponent(name)}`, last);
  const columns = [...new Set((read?.rows ?? []).flatMap((one) => Object.keys(one)))].slice(0, 8);
  const cell = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value) ?? '').slice(0, 120);
  return (
    <div class="hood-table">
      {problem && <p class="error">{problem}</p>}
      {read && <p class="dim hood-address">In Mythwright: <code>{read.address}</code>{read.more ? `; ${read.more} more rows there` : ''}</p>}
      {read && !read.rows.length && <p class="dim">No rows.</p>}
      {read && read.rows.length > 0 && (
        <table class="hood-rows">
          <thead>
            <tr>
              {columns.map((one) => (
                <th key={one}>{one}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {read.rows.map((row, at) => (
              <tr key={String(row.id ?? at)}>
                {columns.map((one) => (
                  <td key={one}>{cell(row[one])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Turns({ name, last }: { name: string; last: number }) {
  const { read, problem } = useRead<{ turns: unknown[] }>(`/api/devtools/agent/${encodeURIComponent(name)}/turns`, last);
  return (
    <>
      {problem && <p class="error">{problem}</p>}
      {read && <pre class="devtools-json">{JSON.stringify(read.turns, null, 2)}</pre>}
    </>
  );
}

/** Each of a list, opened in place as it is pressed. */
function Opened<T>({ items, idOf: keyOf, title, body, none }: { items: T[]; idOf: (one: T) => string; title: (one: T) => string; body: (one: T) => preact.ComponentChildren; none: string }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!items.length) return <p class="dim devtools-empty">{none}</p>;
  return (
    <ul class="hood-list">
      {items.map((one) => (
        <li key={keyOf(one)} class={open === keyOf(one) ? 'is-open' : ''}>
          <button type="button" class="hood-item" aria-expanded={open === keyOf(one)} onClick={() => setOpen(open === keyOf(one) ? null : keyOf(one))}>
            {title(one)}
          </button>
          {open === keyOf(one) && body(one)}
        </li>
      ))}
    </ul>
  );
}

export function ProjectHood({ told }: { told: Told }) {
  const last = told.session?.state.last ?? 0;
  const [part, setPart] = useState<Part>('channels');
  const { read, problem } = useRead<Project>(told.session ? '/api/devtools/project' : null, last);
  return (
    <div class="hood">
      <div class="devtools-bar">
        <Segmented label="Of the project in Mythwright" options={['channels', 'pages', 'tables', 'runs'] as const} value={part} onChange={setPart} names={PARTS} counts={read ? { channels: read.channels.length, pages: read.pages.length, tables: read.tables.length, runs: read.processes.length + read.agents.length } : undefined} />
        {read && (
          <span class="dim">
            Project <code>{read.project}</code> at <code>{read.address}</code>
          </span>
        )}
      </div>
      {problem && <p class="error">{problem}</p>}
      {!read && !problem && <p class="dim devtools-empty">Reading…</p>}
      {read && part === 'channels' && <Opened items={read.channels} idOf={(one) => one.id} title={(one) => `#${one.name}${one.title ? ` · ${one.title}` : ''}`} body={(one) => <Channel id={one.id} last={last} />} none="The project has no channel." />}
      {read && part === 'pages' && <Opened items={read.pages} idOf={(one) => one.id} title={(one) => one.title || one.id} body={(one) => <Page id={one.id} last={last} />} none="The project has no page." />}
      {read && part === 'tables' && <Opened items={read.tables} idOf={(one) => one.name} title={(one) => (one.title === one.name ? one.name : `${one.title} (${one.name})`)} body={(one) => <Table name={one.name} last={last} />} none="The project has no table." />}
      {read && part === 'runs' && (
        <>
          <h4 class="hood-head">Processes</h4>
          <Opened items={read.processes} idOf={(one) => one.id} title={(one) => `${one.blueprint || 'process'} · ${one.state}`} body={(one) => <pre class="devtools-json">{JSON.stringify(one.data, null, 2)}</pre>} none="Nothing runs in the project." />
          <h4 class="hood-head">Agents</h4>
          <Opened items={read.agents} idOf={(one) => one.name} title={(one) => `${one.name}${one.program ? ` · ${one.program}` : ''}${one.state ? ` · ${one.state}` : ''}`} body={(one) => <Turns name={one.name} last={last} />} none="The project has no agent yet." />
        </>
      )}
    </div>
  );
}
