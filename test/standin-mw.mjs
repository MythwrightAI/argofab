#!/usr/bin/env node
// A stand-in for Mythwright's `mw`, for the checks: the few commands the wizard runs (decision 0019), answering with
// the JSON the real one gives (test/factory.mjs runs the same against a real factory of its own, to keep the two
// alike). Its board is a JSON file, STANDIN_MW_STATE; what happens is appended to that file with .events beside it,
// and `events --follow` prints each line as it comes. Never the person's factory: nothing here reaches one.

import { appendFileSync, existsSync, readFileSync, renameSync, watch, writeFileSync } from 'node:fs';
import { readToml } from '../shared/toml.ts';

const file = process.env.STANDIN_MW_STATE;
if (!file) {
  console.error('error: STANDIN_MW_STATE says where the stand-in keeps its board');
  process.exit(2);
}
const events = `${file}.events`;
const args = process.argv.slice(2).filter((one, at, all) => one !== '--json' && one !== '--url' && all[at - 1] !== '--url');
const state = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { projects: {}, seq: 0 };
if (process.env.STANDIN_MW_DOWN) fail('nothing is answering at http://127.0.0.1:7700; start the daemon with `mw up`');

function fail(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}
// Written whole and put in place, so a command reading at the same moment never reads half of it.
const save = () => {
  writeFileSync(`${file}.${process.pid}`, JSON.stringify(state, null, 2));
  renameSync(`${file}.${process.pid}`, file);
};
const say = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
const emit = (topic, data) => appendFileSync(events, `${JSON.stringify({ topic, data, seq: ++state.seq })}\n`);
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const projectOf = (id) => {
  const project = state.projects[id] ?? state.projects[state.aliases?.[id]];
  if (!project) fail(`there is no project ${id}`);
  return project;
};
const cardOf = (id) => {
  for (const [name, project] of Object.entries(state.projects)) {
    const card = project.items.find((one) => one.id === id);
    if (card) return { name, project, card };
  }
  fail(`there is no card ${id}`);
};
const KINDS = [
  { title: 'Feature', colour: 'purple', description: 'A new capability or request' },
  { title: 'Task', colour: 'blue', description: 'A specific piece of work' },
  { title: 'Bug', colour: 'red', description: "Something isn't working" },
  { title: 'Issue', colour: 'amber', description: 'A problem or question to look into' },
];
const COLOURS = ['grey', 'accent', 'amber', 'green', 'blue', 'red', 'purple', 'rose', 'olive'];
const kindsOf = (name) => (projectOf(name).kinds ??= KINDS.map((one) => ({ ...one })));
const kindId = (name, value) => {
  const at = kindsOf(name).findIndex((one) => one.title.toLowerCase() === String(value).toLowerCase());
  if (at < 0) fail(`\`${value}\` is not a record of \`kinds\`, which is what the \`kind\` of \`board\` names`);
  return `${name}-kinds-${at + 1}`;
};
const releaseId = (name, project, value) => {
  const found = project.releases.find((one) => one.data.title === value || one.id === value);
  if (!found) fail(`\`${value}\` is not a record of \`releases\``);
  return found.id;
};
const ring = (project, card, after) => {
  const by = new Map(project.items.map((one) => [one.id, one.id === card ? after : one.more.after ?? []]));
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
function setField(name, project, card, key, value) {
  if (key === 'title' || key === 'body') card[key] = value;
  else if (key === 'labels') card.labels = value ? value.split(',').map((one) => one.trim()).filter(Boolean) : [];
  else if (key === 'priority') {
    if (value && !['urgent', 'high', 'normal', 'low'].includes(value)) fail(`\`${value}\` is not a priority`);
    if (value) card.more.priority = value;
    else delete card.more.priority;
  } else if (key === 'kind') card.more.kind = kindId(name, value);
  else if (key === 'release') {
    if (value) card.more.release = releaseId(name, project, value);
    else delete card.more.release;
  } else if (key === 'part_of') {
    if (value && !project.items.some((other) => other.id === value)) fail(`\`${value}\` is not a record of \`board\``);
    if (value) card.more.part_of = value;
    else delete card.more.part_of;
  } else if (key === 'after') {
    const after = value ? value.split(',').map((one) => one.trim()) : [];
    for (const one of after) if (!project.items.some((other) => other.id === one)) fail(`\`${one}\` is not a record of \`board\``);
    const circle = ring(project, card.id, after);
    if (circle) fail(`${card.id} cannot wait on what waits on it: ${circle.join(' waits on ')}, and they would each wait on the next for ever. Leave one of them out of what it waits on instead`);
    if (after.length) card.more.after = after;
    else delete card.more.after;
  } else fail(`a card has no field \`${key}\``);
}
const pair = (one) => {
  const at = one.indexOf('=');
  if (at < 0) fail(`\`${one}\` is not field=value`);
  return [one.slice(0, at), one.slice(at + 1)];
};

const [first, second, ...rest] = args;
if (first === 'whoami') say({ account: { name: 'Stand-in', role: 'owner' } });
else if (first === 'project' && second === 'create') {
  const name = rest[0];
  const id = slug(name);
  if (state.projects[id]) fail(`there is a project ${id} already: give another name`);
  state.projects[id] = {
    name,
    columns: ['backlog', 'ready', 'doing', 'review', 'done'],
    items: [],
    releases: [],
    next: 1,
    team: 1,
    stages: [
      { id: `${id}-stages-1`, data: { title: 'work', column: 'ready', does: 'work', role: 'worker', pass: 'review' } },
      { id: `${id}-stages-2`, data: { title: 'review', column: 'review', does: 'review', role: 'reviewer', pass: 'done' } },
    ],
  };
  state.agents ??= [];
  for (const role of ['architect', 'worker']) state.agents.push({ name: `${id}-${role}-1`, project: id, adapter: 'builtin', role, active: true });
  save();
  say({ id, name });
} else if (first === 'project' && second === 'rename') {
  const [id, title, flag, to] = rest;
  const project = projectOf(id);
  project.name = title;
  if (flag === '--id') {
    if (state.projects[to]) fail(`there is a project ${to} already`);
    state.projects[to] = project;
    delete state.projects[id];
    (state.aliases ??= {})[id] = to;
    for (const one of state.agents ?? []) if (one.project === id) one.project = to;
  }
  save();
  say({ id, name: title, ...(flag === '--id' ? { id_change: { to, restarts: true } } : {}) });
} else if (first === 'processes') {
  say({ instances: Object.keys(state.projects).flatMap((id) => (state.projects[id].stopped ? [] : [{ id: `in_${id}_board`, project: id, parent: null }, { id: `in_${id}_fleet`, project: id, parent: null }])), more: false });
} else if (first === 'stop') {
  const id = second.replace(/^in_/, '').replace(/_(board|fleet)$/, '');
  projectOf(id).stopped = (projectOf(id).stopped ?? 0) + 1;
  save();
  say({ stopped: second });
} else if (first === 'project' && second === 'forget') {
  const project = projectOf(rest[0]);
  if (!project.stopped) fail(`${rest[0]} still runs its board and fleet: stop them first`);
  (state.forgotten ??= []).push(rest[0]);
  delete state.projects[rest[0]];
  save();
  say({ ok: true, trash: `trash_${rest[0]}` });
} else if (first === 'board' && second === 'kinds' && rest[0] === 'add') {
  const [, name, title, ...flags] = rest;
  const kind = { title, colour: 'grey', description: '' };
  for (let at = 0; at < flags.length; at += 2) {
    if (flags[at] === '--colour') kind.colour = flags[at + 1];
    else if (flags[at] === '--description') kind.description = flags[at + 1];
    else fail(`board kinds add takes no ${flags[at]}`);
  }
  if (!COLOURS.includes(kind.colour)) fail(`\`${kind.colour}\` is not a \`colour\` of \`kinds\``);
  if (kindsOf(name).some((one) => one.title.toLowerCase() === title.toLowerCase())) fail(`the board has a kind ${title} already`);
  kindsOf(name).push(kind);
  emit('record.created', { project: name, collection: 'kinds' });
  save();
  say({ added: [{ data: kind }] });
} else if (first === 'board' && second === 'kinds') {
  const name = rest[0];
  say({ kinds: kindsOf(name).map((data, at) => ({ id: `${name}-kinds-${at + 1}`, data })) });
} else if (first === 'board' && second === 'add') {
  const [name, title, ...flags] = rest;
  const project = projectOf(name);
  const card = { id: `${name}-${project.next++}`, title, body: '', status: project.columns[0], labels: [], more: {} };
  const after = [];
  for (let at = 0; at < flags.length; at++) {
    const flag = flags[at];
    const value = flags[++at];
    if (flag === '--body') card.body = value;
    else if (flag === '--status') card.status = value;
    else if (flag === '--label') card.labels.push(value);
    else if (flag === '--field') {
      const [key, given] = pair(value);
      if (key === 'after') after.push(given);
      else setField(name, project, card, key, given);
    } else fail(`board add takes no ${flag}`);
  }
  project.items.push(card);
  if (after.length) setField(name, project, card, 'after', after[after.length - 1]);
  emit('board.item.created', { id: card.id, project: name });
  save();
  say(card);
} else if (first === 'board' && second === 'set') {
  const { name, project, card } = cardOf(rest[0]);
  for (const one of rest.slice(1)) setField(name, project, card, ...pair(one));
  emit('board.item.updated', { id: card.id, project: name });
  save();
  say(card);
} else if (first === 'board' && second === 'move') {
  const { name, project, card } = cardOf(rest[0]);
  if (!project.columns.includes(rest[1])) fail(`the board has no column ${rest[1]}`);
  card.status = rest[1];
  emit('board.item.moved', { id: card.id, project: name, to: rest[1] });
  save();
  say(card);
} else if (first === 'board' && second && !rest.length) {
  const project = projectOf(second);
  say({ columns: project.columns, items: project.items, project: second });
} else if (first === 'record' && second === 'list' && rest[1] === 'releases') say({ records: projectOf(rest[0]).releases });
else if (first === 'record' && second === 'list' && rest[1] === 'stages') say({ records: projectOf(rest[0]).stages });
else if (first === 'record' && second === 'set') {
  const stage = Object.values(state.projects).flatMap((one) => one.stages ?? []).find((one) => one.id === rest[0]);
  if (!stage) fail(`there is no record ${rest[0]}`);
  for (const one of rest.slice(1)) {
    const [key, value] = pair(one);
    stage.data[key] = key === 'gives_to' ? value.split(',').filter(Boolean) : /^\d+$/.test(value) ? Number(value) : value;
  }
  save();
  say(stage);
} else if (first === 'settings' && second === 'list') {
  const project = projectOf(rest[0]);
  say({ files: [{ kind: 'team', path: `mythwright/teams/${rest[0]}.toml`, text: `kind = "team"\nname = "${rest[0]}"\nversion = ${project.team}\n` }] });
} else if (first === 'settings' && second === 'apply' && rest[1] === 'team') {
  const project = projectOf(rest[0]);
  const read = readToml(readFileSync(rest[3], 'utf8'), 'team.toml');
  if (Number(read.tables['']?.version) !== project.team) fail(`the file was written from version ${read.tables['']?.version}, and the rows are at version ${project.team}`);
  for (const one of state.agents) if (one.project === rest[0] && one.adapter !== 'external') one.active = false;
  for (const row of read.arrays.agents ?? []) {
    if (!row.adapter) fail(`row ${row.title} says no adapter`);
    for (let at = 1; at <= Number(row.count ?? 1); at++) state.agents.push({ name: `${rest[0]}-${row.title}-${at}`, project: rest[0], adapter: row.adapter, role: row.role, active: true });
  }
  project.team += 1;
  project.applied = read.arrays.agents;
  save();
  say({ applied: true });
} else if (first === 'agent' && second === 'list') say({ agents: state.agents ?? [] });
else if (first === 'agent' && second === 'adapters') say(['builtin', 'claude']);
else if (first === 'package' && second === 'list')
  say({ packages: [{ name: 'claude', title: 'Claude Code', agent: true, available: true }], offered: [{ name: 'kimi', title: 'Kimi', agent: true, available: false }] });
else if (first === 'agent' && second === 'invite') {
  const project = rest[rest.indexOf('--project') + 1];
  projectOf(project);
  state.agents.push({ name: rest[0], project, adapter: 'external', role: '', active: true });
  save();
  say({ agent: { name: rest[0] }, invitation: `enrol_standin_${rest[0]}` });
} else if (first === 'channel' && second === 'add') say({ ok: true });
else if (first === 'help') process.stdout.write('Mythwright (the stand-in): a software factory you run yourself.\n\nprojects\n  project environment <project> <env> add   an environment\n  pipeline set <project> <file>             a pipeline that fills a table\n  design init <project>                     its design library\n  page make <title...> --project P          a page of its library\n');
else if ((first === 'project' && second === 'environment' && rest[2] === 'add') || (first === 'design' && second === 'init') || (first === 'page' && second === 'make') || (first === 'pipeline' && second === 'set')) {
  // What a setup runs: kept, in order, for the checks to read.
  (state.ran ??= []).push(args.join(' '));
  if (first === 'pipeline' && !existsSync(rest[1])) fail(`there is no file ${rest[1]}`);
  save();
  say({ ok: true });
}
else if (first === 'record' && second === 'add' && rest[1] === 'releases') {
  const project = projectOf(rest[0]);
  const [, title] = pair(rest[2]);
  const record = { id: `${rest[0]}-releases-${project.releases.length + 1}`, data: { title } };
  project.releases.push(record);
  emit('record.created', { id: record.id, project: rest[0], collection: 'releases' });
  save();
  say(record);
} else if (first === 'api' && second === 'DELETE' && /^\/api\/board\/items\//.test(rest[0])) {
  const { name, project, card } = cardOf(rest[0].split('/').pop());
  // As Mythwright does, what names it in Waits on goes on naming it: a restore from the Trash puts it back as it was.
  project.items = project.items.filter((one) => one !== card);
  emit('board.item.removed', { id: card.id, project: name });
  save();
  say({ ok: true });
} else if (first === 'events' && second === '--follow') {
  if (!existsSync(events)) writeFileSync(events, '');
  let at = 0;
  const flush = () => {
    const text = readFileSync(events, 'utf8');
    if (text.length > at) process.stdout.write(text.slice(at));
    at = text.length;
  };
  flush();
  watch(events, flush);
} else fail(`the stand-in does not do \`${args.join(' ')}\``);
