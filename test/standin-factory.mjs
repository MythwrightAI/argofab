#!/usr/bin/env node
// A stand-in for a Mythwright factory's HTTP API and its event stream, for the checks: the routes the wizard asks
// (decision 0020), answering as the real one does (test/factory.ts runs the same against a real factory of its own,
// to keep the two alike), held to the person's credential and those of agents it gives (`agentToken`). Its state is written whole to a JSON file after each change, for a
// check to read. Never the person's factory: it answers on a free port of its own.
//
//   import { standinFactory } from './standin-factory.mjs';   const factory = await standinFactory({ file, token });
//
// As the panel's own engine (test/standin-engine.mjs, `engine`) it has an owner, signed in as by reading its data folder,
// who makes keys of named scopes and revokes them; what takes more than a key holds is refused as Mythwright refuses it.

import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readToml } from '../shared/toml.ts';
import { channelRoutes } from './standin-channels.mjs';
import { partRoutes } from './standin-parts.mjs';
import { workRoutes, workTakes } from './standin-work.mjs';

const KINDS = [
  { title: 'Feature', colour: 'purple', description: 'A new capability or request' },
  { title: 'Task', colour: 'blue', description: 'A specific piece of work' },
  { title: 'Bug', colour: 'red', description: "Something isn't working" },
  { title: 'Issue', colour: 'amber', description: 'A problem or question to look into' },
];
const COLOURS = ['grey', 'accent', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'];
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

class Refused extends Error {
  constructor(status, message, kind = 'invalid') {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

export async function standinFactory({ file, token, port = 0, engine = null, work = true }) {
  const state = { projects: {}, agents: [], aliases: {}, forgotten: [], seq: 0 };
  const streams = new Set();
  /** The agents it does not start with a stream of their own open (since when, how many), and when each last left. */
  const open = new Map();
  const left = new Map();
  const save = () => {
    writeFileSync(`${file}.next`, JSON.stringify(state, null, 2));
    renameSync(`${file}.next`, file);
  };
  const emit = (topic, data) => {
    const event = { seq: ++state.seq, ts: Date.now(), topic, source: { actor: 'user:standin' }, data };
    // Only to a stream still open: one ended as the stand-in closes may still say an agent left as it goes.
    for (const stream of streams) if (!stream.writableEnded && !stream.destroyed) stream.write(`data: ${JSON.stringify(event)}\nid: at-${state.seq}\n\n`);
  };
  const projectOf = (id) => {
    const project = state.projects[id] ?? state.projects[state.aliases[id]];
    if (!project) throw new Refused(404, `there is no project ${id}`, 'not_found');
    return project;
  };
  const idOf = (id) => (state.projects[id] ? id : state.aliases[id] ?? id);
  const cardOf = (id) => {
    for (const [name, project] of Object.entries(state.projects)) {
      const card = project.items.find((one) => one.id === id);
      if (card) return { name, project, card };
    }
    throw new Refused(404, `there is no card ${id}`, 'not_found');
  };
  const recordOf = (id) => {
    for (const project of Object.values(state.projects)) for (const table of ['releases', 'stages']) for (const one of project[table]) if (one.id === id) return one;
    throw new Refused(404, `there is no record ${id}`, 'not_found');
  };
  const ring = (project, card, after) => {
    const by = new Map(project.items.map((one) => [one.id, one.id === card ? after : (one.more.after ?? [])]));
    const seen = new Set();
    const visit = (id, path) => {
      if (path.includes(id)) return [...path.slice(path.indexOf(id)), id];
      if (seen.has(id)) return null;
      seen.add(id);
      for (const next of by.get(id) ?? []) {
        const found = visit(next, [...path, id]);
        if (found) return found;
      }
      return null;
    };
    return visit(card, []);
  };
  const setField = (name, project, card, key, value) => {
    const record = (table, id) => {
      if (!project[table].some((one) => one.id === id)) throw new Refused(400, `\`${id}\` is not a record of \`${table}\``);
    };
    if (value === null || value === '' || (Array.isArray(value) && !value.length)) return void delete card.more[key];
    if (key === 'priority') {
      if (!['urgent', 'high', 'normal', 'low'].includes(value)) throw new Refused(400, `\`${value}\` is not a priority`);
    } else if (key === 'kind') {
      if (!project.kinds.some((_, at) => `${name}-kinds-${at + 1}` === value)) throw new Refused(400, `\`${value}\` is not a record of \`kinds\`, which is what the \`kind\` of \`board\` names`);
    } else if (key === 'release') record('releases', value);
    else if (key === 'part_of') {
      if (!project.items.some((one) => one.id === value)) throw new Refused(400, `\`${value}\` is not a record of \`board\``);
    } else if (key === 'after') {
      for (const one of value) if (!project.items.some((other) => other.id === one)) throw new Refused(400, `\`${one}\` is not a record of \`board\``);
      const circle = ring(project, card.id, value);
      if (circle) throw new Refused(400, `${card.id} cannot wait on what waits on it: ${circle.join(' waits on ')}, and they would each wait on the next for ever. Leave one of them out of what it waits on instead`);
    } else throw new Refused(400, `a card has no field \`${key}\``);
    card.more[key] = value;
  };

  const tokens = new Map(token ? [[token, 'user:standin']] : []);
  // An engine's keys, each held to its scopes: `keys` in the state says each made, without its secret, and its end.
  const scoped = new Map();
  if (engine && existsSync(file)) {
    Object.assign(state, JSON.parse(readFileSync(file, 'utf8')));
    for (const one of state.keys ?? []) if (!one.revoked) tokens.set(one.secret, 'user:standin'), scoped.set(one.secret, one);
  }
  /** What a request takes beyond the panel's everyday key, as Mythwright 0.5 asks it. */
  const takes = (method, path, body) => {
    if (method === 'POST' && path === '/api/work') return workTakes(body);
    if (method === 'POST' && (path === '/api/packages' || path === '/api/parts/workspace')) return ['admin'];
    if (method === 'PUT' && path.startsWith('/api/agent/templates/')) return ['admin'];
    if (method === 'POST' && path.endsWith('/environments')) return ['shell', 'secrets:use'];
    if (method === 'PATCH' && /^\/api\/projects\/[^/]+$/.test(path) && body.id !== undefined) return ['admin'];
    if (method === 'DELETE' && /^\/api\/projects\/[^/]+$/.test(path)) return ['admin'];
    if (method === 'POST' && /^\/api\/processes\/[^/]+\/stop$/.test(path)) return ['blueprints:run'];
    return [];
  };
  const keyed = (method, path, body, secret) => {
    const mine = scoped.get(secret);
    if (method === 'GET' && path === '/api/me' && mine) return { actor: 'user:standin', account: { id: 'standin', name: 'Stand-in', role: 'owner' }, principal: { kind: 'user', key: mine.id, name: mine.name, scopes: mine.scopes } };
    if (method === 'POST' && path === '/api/credentials') {
      const made = { id: `key_${(state.keys ?? []).length + 1}`, name: body.name, scopes: body.scopes, secret: `standin_key_${Math.random().toString(36).slice(2)}`, revoked: false };
      state.keys = [...(state.keys ?? []), made];
      tokens.set(made.secret, 'user:standin');
      scoped.set(made.secret, made);
      return { id: made.id, name: made.name, scopes: made.scopes, token: made.secret };
    }
    const id = method === 'DELETE' && path.match(/^\/api\/credentials\/([^/]+)$/)?.[1];
    if (id) {
      const one = (state.keys ?? []).find((each) => each.id === id);
      if (!one) throw new Refused(404, 'there is no such key', 'not_found');
      one.revoked = true;
      tokens.delete(one.secret);
      return { revoked: id };
    }
    if (method === 'POST' && path === '/api/auth/logout') return tokens.delete(secret), {};
    if (method === 'POST' && path === '/api/system/stop') return setTimeout(engine.end, 20), {};
    return undefined;
  };
  state.templates = {};
  state.pages = [];
  const channels = channelRoutes({ state, emit: (topic, data) => emit(topic, data), Refused, projectOf, idOf });
  const parts = partRoutes({ state, emit: (topic, data) => emit(topic, data), Refused, projectOf, idOf });
  // `work: false` is a Mythwright from before it could turn background work down.
  const worked = work ? workRoutes({ state, emit: (topic, data) => emit(topic, data), Refused }) : null;
  const route = async (method, path, query, body, who) => {
    let found;
    const stands = worked?.route(method, path, query, body);
    if (stands !== undefined) return stands;
    const said = channels(method, path, query, body, who) ?? parts(method, path, query, body, who);
    if (said !== undefined) return said;
    if (method === 'GET' && path === '/api/me') return { actor: who, account: { id: who.split(':')[1], name: 'Stand-in', role: 'owner' } };
    if (method === 'GET' && path === '/api/meta') return { version: engine?.version ?? '0.0.0-standin', project_starts: [{ name: 'board', on: true }, { name: 'fleet', on: true }, { name: 'docs', on: true }, { name: 'ab', on: false }] };
    if (method === 'GET' && path === '/api/projects') return { projects: Object.entries(state.projects).map(([id, one]) => ({ id, name: one.name })) };
    if (method === 'POST' && path === '/api/projects') {
      const id = slug(String(body.name ?? ''));
      // A name taken is refused saying whose it is, as Mythwright does since its card 1462; never made as id-2.
      const holder = state.projects[id] ? id : state.aliases[id];
      if (holder) throw new Refused(409, `\`${body.name}\` is taken: there is already a project ${state.projects[holder]?.name ?? holder} (\`${holder}\`, made by user:standin). Call this one something else, or open that one`, 'conflict');
      if (!(body.set_up ?? []).includes('board')) throw new Refused(400, 'the stand-in makes only projects set up with a board');
      state.made = [...(state.made ?? []), id];
      state.projects[id] = {
        name: body.name,
        columns: ['backlog', 'ready', 'doing', 'review', 'done'],
        items: [],
        kinds: KINDS.map((one) => ({ ...one })),
        releases: [],
        next: 1,
        team: 1,
        stages: [
          { id: `${id}-stages-1`, data: { title: 'work', column: 'ready', does: 'work', role: 'worker', pass: 'review' } },
          { id: `${id}-stages-2`, data: { title: 'review', column: 'review', does: 'review', role: 'reviewer', pass: 'done' } },
        ],
        running: [`in_${id}_project`, `in_${id}_board`, `in_${id}_fleet`],
        environments: [],
        asked: body.set_up,
        setUp: body.set_up,
      };
      // A setting up that stops once the project is there, as a check asks (`failSetUp`): the create is refused, and
      // the project stays, half set up, until its setting up is applied again.
      if (state.failSetUp) {
        state.failSetUp = false;
        state.projects[id].setUp = [];
        throw new Refused(500, `${id} was made, and its setting up stopped: std/board did not start`, 'internal');
      }
      if ((body.set_up ?? []).includes('fleet')) for (const role of ['architect', 'worker']) state.agents.push({ name: `${id}-${role}-1`, project: id, adapter: 'builtin', role, active: true });
      return { id, name: body.name };
    }
    if ((found = path.match(/^\/api\/projects\/([^/]+)\/environments$/)) && method === 'POST') {
      const project = projectOf(idOf(decodeURIComponent(found[1])));
      if (!body.name) throw new Refused(400, '`name` is needed');
      if (project.environments.includes(body.name)) throw new Refused(409, `there is an environment ${body.name} already`, 'conflict');
      project.environments.push(body.name);
      return { name: body.name };
    }
    if ((found = path.match(/^\/api\/projects\/([^/]+)$/))) {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      if (method === 'GET') return { id, name: project.name };
      if (method === 'PATCH') {
        if (body.name) project.name = body.name;
        if (body.id) {
          if (state.projects[body.id]) throw new Refused(409, `there is a project ${body.id} already`, 'conflict');
          state.projects[body.id] = project;
          delete state.projects[id];
          state.aliases[id] = body.id;
          for (const one of state.agents) if (one.project === id) one.project = body.id;
          // The factory starts again to carry it: every stream ends, and opens again from where it was.
          for (const stream of streams) stream.end();
          return { id, name: project.name, id_change: { to: body.id, restarts: true } };
        }
        return { id, name: project.name };
      }
      if (method === 'DELETE') {
        if (project.running.length) throw new Refused(409, `${id} still runs ${project.running.join(', ')}: stop them first`, 'conflict');
        state.forgotten.push(id);
        delete state.projects[id];
        return { ok: true, trash: `trash_${id}` };
      }
    }
    if ((found = path.match(/^\/api\/projects\/([^/]+)\/settings\/team(\/apply)?$/))) {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      if (method === 'GET') return { kind: 'team', version: project.team, text: `kind = "team"\nname = "${id}"\nversion = ${project.team}\n` };
      const read = readToml(String(body.text ?? ''), 'team.toml');
      if (Number(read.tables['']?.version) !== project.team) throw new Refused(409, `the file was written from version ${read.tables['']?.version}, and the rows are at version ${project.team}`, 'conflict');
      for (const one of state.agents) if (one.project === id && one.adapter !== 'external') one.active = false;
      for (const row of read.arrays.agents ?? []) {
        if (!row.adapter) throw new Refused(400, `row ${row.title} says no adapter`);
        for (let at = 1; at <= Number(row.count ?? 1); at++) state.agents.push({ name: `${id}-${row.title}-${at}`, project: id, adapter: row.adapter, role: row.role, active: true });
      }
      project.team += 1;
      project.applied = read.arrays.agents;
      return { applied: true };
    }
    if ((found = path.match(/^\/api\/board\/([^/]+)$/)) && method === 'GET') {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      return { project: id, columns: project.columns, items: project.items };
    }
    if ((found = path.match(/^\/api\/board\/([^/]+)\/kinds$/))) {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      if (method === 'POST') {
        const kind = { title: String(body.add), colour: body.colour ?? 'grey', description: body.description ?? '' };
        if (!COLOURS.includes(kind.colour)) throw new Refused(400, `\`${kind.colour}\` is not a \`colour\` of \`kinds\``);
        if (project.kinds.some((one) => one.title.toLowerCase() === kind.title.toLowerCase())) throw new Refused(409, `the board has a kind ${kind.title} already`, 'conflict');
        project.kinds.push(kind);
        emit('record.created', { project: id, collection: 'kinds' });
      }
      return { kinds: project.kinds.map((data, at) => ({ id: `${id}-kinds-${at + 1}`, data })) };
    }
    if ((found = path.match(/^\/api\/board\/([^/]+)\/items$/)) && method === 'POST') {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      const card = { id: `${id}-${project.next++}`, title: String(body.title ?? ''), body: body.body ?? '', status: body.status ?? project.columns[0], labels: body.labels ?? [], more: {} };
      for (const [key, value] of Object.entries(body.fields ?? {})) setField(id, project, card, key, value);
      project.items.push(card);
      emit('board.item.created', { id: card.id, project: id });
      return card;
    }
    // How a card is built (argofab-116), as Mythwright 0.5 answers: a card in work has a branch with a commit, one in
    // review a round with its turns; a card in the first columns none.
    if ((found = path.match(/^\/api\/board\/items\/([^/]+)\/(diff|review|cost)$/)) && method === 'GET') {
      const { card } = cardOf(decodeURIComponent(found[1]));
      const begun = !['backlog', 'ready'].includes(card.status);
      if (found[2] === 'diff') return begun ? { card: card.id, worked: { branch: `lane/${card.id}`, commits: [{ commit: 'c0ffee', author: 'tile-forge-worker', email: '', at: 1_765_000_000_000, parents: [], subject: `Begin ${card.title}` }], stat: ' src/canvas.ts | 12 ++++++++++++\n 1 file changed, 12 insertions(+)', patch: '', cut: false } } : { card: card.id, worked: null, said: `\`${card.id}\` has no branch of its own in its project's repository: nothing has been worked on it apart` };
      if (found[2] === 'review') return { card: card.id, column: 'review', stage: 'review', role: 'reviewer', cells: [], says: 'one reviewer, who must approve', pass: 'done', by_hand: 'merge', reviewers: 1, person: card.status === 'review' };
      const turns = begun ? [{ id: `turn-${card.id}`, agent: 'tile-forge-worker', does: 'work', status: 'done', sent: 10, wrote: 20 }] : [];
      return { card: card.id, rounds: begun ? [{ n: 1, turns, spent: { turns: 1, took_ms: 90_000, cost_usd: 0.42 } }] : [], spent: { turns: turns.length, took_ms: begun ? 90_000 : 0, cost_usd: begun ? 0.42 : null, sent: 10, wrote: 20 } };
    }
    if ((found = path.match(/^\/api\/board\/items\/([^/]+)$/))) {
      const { name, project, card } = cardOf(decodeURIComponent(found[1]));
      if (method === 'DELETE') {
        // As Mythwright does, what names it in Waits on goes on naming it: a restore from the Trash puts it back as it was.
        project.items = project.items.filter((one) => one !== card);
        emit('board.item.removed', { id: card.id, project: name });
        return { ok: true };
      }
      if (method === 'PATCH') {
        if (body.status !== undefined) {
          if (!project.columns.includes(body.status)) throw new Refused(400, `the board has no column ${body.status}`);
          card.status = body.status;
          emit('board.item.moved', { id: card.id, project: name, to: body.status });
        }
        for (const key of ['title', 'body', 'labels']) if (body[key] !== undefined) card[key] = body[key];
        for (const [key, value] of Object.entries(body.fields ?? {})) setField(name, project, card, key, value);
        emit('board.item.updated', { id: card.id, project: name });
        return card;
      }
    }
    if ((found = path.match(/^\/api\/collections\/([^/]+)\/(releases|stages)\/records$/))) {
      const id = idOf(decodeURIComponent(found[1]));
      const project = projectOf(id);
      if (method === 'POST') {
        const record = { id: `${id}-${found[2]}-${project[found[2]].length + 1}`, data: { ...body.fields } };
        project[found[2]].push(record);
        emit('record.created', { id: record.id, project: id, collection: found[2] });
        return record;
      }
      return { records: project[found[2]] };
    }
    if ((found = path.match(/^\/api\/records\/([^/]+)\/(history|comments)$/))) {
      const { name, card } = cardOf(decodeURIComponent(found[1]));
      card.comments ??= [];
      if (method === 'POST') {
        if (!String(body.body ?? '').trim()) throw new Refused(400, '`body` is needed');
        card.comments.push({ who: 'Stand-in', body: body.body, ts: Date.now() });
        emit('record.commented', { id: card.id, project: name, collection: 'board', body: body.body });
        return { id: card.id };
      }
      return { history: card.comments.map((one) => ({ topic: 'record.commented', who: one.who, ts: one.ts, data: { body: one.body, id: card.id, project: name } })) };
    }
    if ((found = path.match(/^\/api\/records\/([^/]+)$/)) && method === 'PATCH') {
      const record = recordOf(decodeURIComponent(found[1]));
      Object.assign(record.data, body.fields ?? {});
      return record;
    }
    if (method === 'GET' && path === '/api/packages')
      // An engine starts with none added, as Mythwright does: each is offered until it is picked.
      return ((all) => ({ packages: all.filter((one) => !engine || (state.added ?? []).includes(one.name)), offered: [...all.filter((one) => engine && !(state.added ?? []).includes(one.name)), { name: 'kimi', title: 'Kimi', agent: true, available: false }] }))([{ name: 'claude', title: 'Claude Code', program: 'claude', agent: true, available: true }]);
    if (method === 'POST' && path === '/api/packages') return (state.added = [...(state.added ?? []), body.name]), { name: body.name };
    if (method === 'POST' && path === '/api/parts/workspace') return (state.workspace = true), { application: 'mythwright-application', internal: 'mythwright-internal' };
    // An agent's turns, as Mythwright lists them: one, its brief, for each agent the stand-in knows.
    if ((found = path.match(/^\/api\/agents\/([^/]+)\/turns$/)) && method === 'GET') {
      const agent = state.agents.find((one) => one.name === decodeURIComponent(found[1]));
      if (!agent) throw new Refused(404, `there is no agent called \`${decodeURIComponent(found[1])}\``, 'not_found');
      return { turns: [{ id: `turn_${agent.name}_1`, slot: agent.name, kind: 'chat', status: 'done', prompt: 'The brief, said in the channel', channel: agent.channel ?? null, created: Date.now() }] };
    }
    if (method === 'GET' && path === '/api/agents')
      // Of one it does not start, whether it stands connected (a stream of its own open) as Mythwright says it.
      return { agents: state.agents.map((one) => (one.adapter === 'external' ? { ...one, external: { joined: true, connected: open.get(one.name)?.since ?? null, last_connected: open.has(one.name) ? null : (left.get(one.name) ?? null) } } : one)), adapters: ['builtin', 'claude'] };
    if (method === 'POST' && path === '/api/agent/invite') {
      projectOf(body.project);
      if (body.template && !state.templates[body.template] && body.template !== 'helper') throw new Refused(400, `there is no template \`${body.template}\``, 'not_found');
      state.agents.push({ name: body.name, project: idOf(body.project), adapter: 'external', role: '', active: true, template: body.template ?? null });
      return { agent: { name: body.name }, invitation: `enrol_standin_${body.name}` };
    }
    if (path === '/api/providers/claude/models' && (method === 'GET' || method === 'POST')) {
      if (engine && !(state.added ?? []).includes('claude')) throw new Refused(404, 'nothing called `claude` runs agents here', 'not_found');
      // Each ask of the program is kept, so a check sees how often it was started.
      state.listed = [...(state.listed ?? []), method];
      // A program takes a moment to start and say.
      await new Promise((done) => setTimeout(done, 700));
      return { models: [{ id: 'small-1', label: 'Claude Small 1' }, { id: 'large-2', label: 'Claude Large 2', note: 'the larger' }, ...(method === 'POST' ? [{ id: 'huge-3', label: 'Claude Huge 3' }] : [])] };
    }
    if (method === 'POST' && path === '/api/agents') {
      // One that is there is changed, and what is left unsaid stays as it was.
      const there = state.agents.find((one) => one.name === body.name);
      if (there) return Object.assign(there, body);
      // An agent the factory starts: nothing is started here, the slot is only written down.
      projectOf(body.project);
      if (!['builtin', 'claude'].includes(body.adapter)) throw new Refused(400, `there is no adapter \`${body.adapter}\``);
      if (body.template && !state.templates[body.template]) throw new Refused(400, `there is no template \`${body.template}\``, 'not_found');
      const slot = { name: body.name, project: idOf(body.project), adapter: body.adapter, role: body.role ?? '', active: true, template: body.template ?? null, channel: body.channel ?? null, instructions: body.instructions ?? null };
      state.agents.push(slot);
      return slot;
    }
    if ((found = path.match(/^\/api\/agent\/templates\/([^/]+)$/))) {
      const name = decodeURIComponent(found[1]);
      if (method === 'PUT') {
        if (!/holds\s*=/.test(String(body.text ?? ''))) throw new Refused(400, 'a template says what its agents hold');
        state.templates[name] = String(body.text);
      }
      if (!state.templates[name]) throw new Refused(404, `there is no template \`${name}\``, 'not_found');
      return { template: { name, text: state.templates[name] } };
    }
    if ((found = path.match(/^\/api\/channels\/([^/]+)\/members$/)) && method === 'POST') return { ok: true, actor: body.actor };
    if (method === 'GET' && path === '/api/processes') {
      const project = query.get('project');
      return { instances: Object.entries(state.projects).filter(([id]) => !project || id === project).flatMap(([id, one]) => one.running.map((instance) => ({ id: instance, project: id, parent: null, blueprint: `std/${instance.split('_').pop()}` }))) };
    }
    if ((found = path.match(/^\/api\/processes\/([^/]+)\/apply$/)) && method === 'POST') {
      // Applied again as it was started: a project's setting up gives it what it was asked to start with.
      const [id, one] = Object.entries(state.projects).find(([, each]) => each.running.includes(found[1])) ?? [];
      if (!one) throw new Refused(404, `there is no process ${found[1]}`, 'not_found');
      if (found[1] === `in_${id}_project`) one.setUp = one.asked;
      return { applied: found[1] };
    }
    if ((found = path.match(/^\/api\/processes\/([^/]+)\/stop$/)) && method === 'POST') {
      for (const project of Object.values(state.projects)) project.running = project.running.filter((one) => one !== found[1]);
      return { stopped: found[1] };
    }
    throw new Refused(404, `this stand-in has no \`${method} ${path}\``, 'no_such_route');
  };

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', 'http://here');
    if (url.pathname === '/api/agent/join' && request.method === 'POST') {
      // Let in by its invitation alone, as Mythwright lets one in: its credential answered once.
      const parts = [];
      for await (const part of request) parts.push(part);
      const asked = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}');
      const name = String(asked.invitation ?? '').match(/^enrol_standin_(.+)$/)?.[1];
      const slot = name && state.agents.find((one) => one.name === name && one.adapter === 'external');
      response.writeHead(slot ? 200 : 401, { 'content-type': 'application/json' });
      if (!slot) return response.end(JSON.stringify({ error: { kind: 'unauthenticated', message: 'that invitation lets nobody in' } }));
      const made = `standin_agent_${name}_${tokens.size}`;
      tokens.set(made, `agent:${name}`);
      return response.end(JSON.stringify({ agent: name, token: made, project: slot.project, scopes: [] }));
    }
    if (engine && url.pathname === '/standin/owner') {
      const owner = `standin_owner_${Math.random().toString(36).slice(2)}`;
      tokens.set(owner, 'user:standin');
      return response.end(JSON.stringify({ token: owner }));
    }
    // What a program on this machine is told of its folder, to prove it can read it.
    if (engine && url.pathname === '/api/auth/once/asked') return response.end(JSON.stringify({ nonce: 'n', data: engine.data }));
    const secret = String(request.headers.authorization ?? '').replace(/^Bearer /, '');
    // Whether it answers, and as which version, is said to anybody.
    const who = tokens.get(secret) ?? (url.pathname === '/api/meta' ? 'user:nobody' : undefined);
    if (!who) {
      response.writeHead(401, { 'content-type': 'application/json' });
      return response.end(JSON.stringify({ error: { kind: 'unauthenticated', message: 'sign in first' } }));
    }
    if (url.pathname === '/api/events') {
      response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      response.write(`id: at-${state.seq}\n\n`);
      streams.add(response);
      // An agent the factory does not start is connected while a stream of its own is open, and away once none is.
      const external = who.startsWith('agent:') && state.agents.find((one) => `agent:${one.name}` === who && one.adapter === 'external');
      if (external) {
        const was = open.get(external.name);
        open.set(external.name, { since: was?.since ?? Date.now(), streams: (was?.streams ?? 0) + 1 });
        emit('agent.slot.connected', { name: external.name, project: external.project, since: Date.now() });
      }
      request.on('close', () => {
        streams.delete(response);
        if (!external) return;
        const was = open.get(external.name);
        if (was && was.streams > 1) return open.set(external.name, { ...was, streams: was.streams - 1 });
        open.delete(external.name);
        left.set(external.name, Date.now());
        emit('agent.slot.away', { name: external.name, project: external.project, since: Date.now(), left: Date.now() });
      });
      return;
    }
    let body = {};
    const parts = [];
    for await (const part of request) parts.push(part);
    try {
      // What is attached is sent as it is; everything else is JSON.
      if (parts.length) body = (request.headers['content-type'] ?? '').startsWith('application/json') ? JSON.parse(Buffer.concat(parts).toString('utf8')) : Buffer.concat(parts);
      if (!(request.headers['content-type'] ?? 'application/json').startsWith('application/json') && !url.pathname.endsWith('/attachments')) throw new Refused(415, 'send JSON');
      const key = scoped.get(secret);
      const beyond = key && takes(request.method, url.pathname, body).find((one) => !key.scopes.includes(one));
      if (beyond) throw new Refused(403, `${key.name} is not allowed to do this (needs \`${beyond}\`)`, 'denied');
      const answer = (engine && keyed(request.method, url.pathname, body, secret)) ?? (await route(request.method ?? 'GET', url.pathname, url.searchParams, body, who));
      save();
      // A file's bytes, as they are.
      if (answer && Buffer.isBuffer(answer.raw)) {
        response.writeHead(200, { 'content-type': answer.type ?? 'application/octet-stream' });
        return response.end(answer.raw);
      }
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer));
    } catch (error) {
      const status = error instanceof Refused ? error.status : 500;
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: { kind: error.kind ?? 'internal', message: error.message } }));
    }
  });
  await new Promise((done, failed) => server.once('error', failed).listen(port, '127.0.0.1', done));
  save();
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    state,
    /** What a project has at work, and its work stopped by somebody else: a check's. */
    working: worked?.working,
    hold: worked?.hold,
    /** A credential an agent of that name signs in with, as an external agent's join gives one. */
    agentToken: (name) => {
      const made = `standin_agent_${name}_${tokens.size}`;
      tokens.set(made, `agent:${name}`);
      return made;
    },
    close: () =>
      new Promise((done) => {
        for (const stream of streams) stream.end();
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}
