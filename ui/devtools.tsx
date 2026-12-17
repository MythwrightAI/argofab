// Developer tools (argofab-36), the view behind Profile's switch: what runs the interview under the hood, read only, a
// line a thing, the newest first; each opens its whole JSON, and in a channel's interview opens in Mythwright too. A
// filter by kind. Read again as the session changes (the page never polls: what it is told says when).

import { useEffect, useState } from 'preact/hooks';
import { Segmented } from '../../moonglass/src/preact/index.ts';
import { ProjectHood } from './hood.tsx';
import type { Told } from './live.ts';
import { get } from './live.ts';

interface DevLine {
  id: string;
  kind: string;
  at: string;
  title: string;
  data: unknown;
  link?: string;
}

/** What each kind of line is called in the filter. */
const KINDS: Record<string, string> = { entry: 'Entries', command: "The agent's commands", file: 'Files', message: 'Channel messages', process: 'Processes', turn: "The agent's turns", problem: 'Problems' };

const time = (at: string) => (at ? new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');

/** Developer tools: what runs the interview (argofab-36), or the project as Mythwright has it (argofab-116, hood.tsx). */
export function DevTools({ told }: { told: Told }) {
  const [part, setPart] = useState<'interview' | 'project'>('interview');
  const project = Boolean(told.session?.state.project ?? told.channel?.project);
  return (
    <div class="devtools">
      <div class="devtools-parts">
        <Segmented label="Developer tools shows" options={project ? (['interview', 'project'] as const) : (['interview'] as const)} value={project ? part : 'interview'} onChange={setPart} names={{ interview: 'The interview', project: 'Its Mythwright project' }} />
      </div>
      {project && part === 'project' ? <ProjectHood told={told} /> : <InterviewLines told={told} />}
    </div>
  );
}

function InterviewLines({ told }: { told: Told }) {
  const [lines, setLines] = useState<DevLine[] | null>(null);
  const [problem, setProblem] = useState('');
  const [kind, setKind] = useState('all');
  const last = told.session?.state.last ?? 0;
  useEffect(() => {
    get<{ lines: DevLine[] }>('/api/devtools').then(
      (answer) => {
        setLines(answer.lines);
        setProblem('');
      },
      (failed: Error) => setProblem(failed.message),
    );
  }, [told.session?.id, last, told.agent?.name]);
  const kinds = [...new Set((lines ?? []).map((one) => one.kind))];
  const shown = (lines ?? []).filter((one) => kind === 'all' || one.kind === kind);
  return (
    <div class="devtools-interview">
      <div class="devtools-bar">
        <strong>Developer tools</strong>
        <span class="dim">What runs this interview, read only, the newest first.</span>
        <label class="devtools-filter">
          <span>Show</span>
          <select value={kind} onChange={(event) => setKind((event.target as HTMLSelectElement).value)} aria-label="Show lines of one kind">
            <option value="all">Everything ({lines?.length ?? 0})</option>
            {kinds.map((one) => (
              <option key={one} value={one}>
                {KINDS[one] ?? one} ({(lines ?? []).filter((each) => each.kind === one).length})
              </option>
            ))}
          </select>
        </label>
      </div>
      {problem && <p class="error">{problem}</p>}
      {!lines && !problem && <p class="dim devtools-empty">Reading…</p>}
      <ol class="devtools-lines" aria-label="What runs the interview">
        {shown.map((one) => (
          <li key={one.id} class="devtools-line" data-kind={one.kind}>
            <details>
              <summary>
                <span class="devtools-time">{time(one.at)}</span>
                <span class="devtools-kind">{one.kind}</span>
                <span class="devtools-title">{one.title}</span>
              </summary>
              {one.link && (
                <a class="mg-button quiet devtools-open" href={one.link} target="_blank" rel="noreferrer">
                  Open in Mythwright ↗
                </a>
              )}
              <pre class="devtools-json">{JSON.stringify(one.data, null, 2)}</pre>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
