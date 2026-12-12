#!/usr/bin/env node
// A stand-in for Mythwright's `mw`, for the checks: the few commands the wizard runs (decision 0019), answering with
// the JSON the real one gives (test/factory.mjs runs the same against a real factory of its own, to keep the two
// alike). Its board is a JSON file, STANDIN_MW_STATE; what happens is appended to that file with .events beside it,
// and `events --follow` prints each line as it comes. Never the person's factory: nothing here reaches one.

import { appendFileSync, existsSync, readFileSync, watch, writeFileSync } from 'node:fs';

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
const save = () => writeFileSync(file, JSON.stringify(state, null, 2));
const say = (value) => process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
const emit = (topic, data) => appendFileSync(events, `${JSON.stringify({ topic, data, seq: ++state.seq })}\n`);
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const projectOf = (id) => {
  const project = state.projects[id];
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
const KINDS = ['Feature', 'Task', 'Bug', 'Issue'];
const kindId = (name, value) => {
  const at = KINDS.findIndex((one) => one.toLowerCase() === String(value).toLowerCase());
  if (at < 0) fail(`\`${value}\` is not a kind of this board`);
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
  state.projects[id] = { name, columns: ['backlog', 'ready', 'doing', 'review', 'done'], items: [], releases: [], next: 1 };
  save();
  say({ id, name });
} else if (first === 'board' && second === 'kinds') {
  const name = rest[0];
  projectOf(name);
  say({ kinds: KINDS.map((title, at) => ({ id: `${name}-kinds-${at + 1}`, data: { title } })) });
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
