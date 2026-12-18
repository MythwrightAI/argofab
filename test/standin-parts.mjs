// The stand-in factory's pages, project files and tables of records (test/standin-factory.mjs), for what an interview
// held in a channel makes the project's (decision 0030, A4): a page made, revised (each revision kept) and its
// `decide` blocks answered; a project's file written and read; a table made by the shipped blueprint `std/table` and
// its columns added; its records added, changed, taken away and commented on. Each answered and said as Mythwright's
// own routes answer and say it (paging's topics.rs and decided.rs, api's files.rs and collab.rs): `topic.revised`,
// `topic.decided`, `project.file.changed`, `record.created|updated|removed|commented`.

import { decides, reacted } from './standin-channels.mjs';

/**
 * The routes, for `standinFactory`: answers a request it has a route for, or returns `undefined`. `state` is the
 * factory's, `emit` says an event, `Refused` is its refusal, `who` the actor asking.
 */
export function partRoutes({ state, emit, Refused, projectOf, idOf }) {
  state.pages ??= [];
  state.files ??= {};
  state.tables ??= {};
  const shown = (page) => ({ id: page.id, number: Number(page.id.split('-').at(-1)), data: { title: page.title, body: page.body, project: page.project }, created: page.revisions[0].at, updated: page.revisions.at(-1).at });
  const pageOf = (id) => {
    const page = state.pages.find((one) => one.id === id);
    if (!page) throw new Refused(404, `there is no page \`${id}\``, 'not_found');
    return page;
  };
  const revise = (page, fields, who) => {
    if (fields.title !== undefined) page.title = String(fields.title);
    if (fields.body !== undefined) page.body = String(fields.body);
    page.revisions.push({ nth: page.revisions.length + 1, title: page.title, body: page.body, by: who, at: Date.now() });
    emit('topic.revised', { record: page.id, title: page.title, project: page.project, nth: page.revisions.length });
  };
  const tableOf = (project, name) => {
    const table = state.tables[`${project}/${name}`];
    if (!table) throw new Refused(404, `project \`${project}\` has no table \`${name}\`: a table is given by a blueprint (\`std/table\`)`, 'not_found');
    return table;
  };
  const recordOf = (id) => Object.values(state.tables).flatMap((table) => table.records).find((one) => one.id === id);

  return (method, path, query, body, who) => {
    let found;
    if (method === 'POST' && path === '/api/pages') {
      if (!body.title) throw new Refused(400, 'a page is called something: say its `title`');
      const page = { id: `@-topics-${state.pages.length + 1}`, title: body.title, body: body.body ?? '', project: body.project ?? null, revisions: [], decided: {} };
      state.pages.push(page);
      page.revisions.push({ nth: 1, title: page.title, body: page.body, by: who, at: Date.now() });
      emit('record.created', { id: page.id, project: 'factory', collection: 'topics' });
      return shown(page);
    }
    if (method === 'GET' && path === '/api/pages') return { pages: state.pages.map(shown) };
    if ((found = path.match(/^\/api\/pages\/([^/]+)(\/revisions|\/decided|\/decide)?$/))) {
      const page = pageOf(decodeURIComponent(found[1]));
      if (!found[2] && method === 'PATCH') {
        if (!body.fields || typeof body.fields !== 'object') throw new Refused(400, '`fields` is needed: what the page says, each field by its name');
        revise(page, body.fields, who);
        return { page: shown(page) };
      }
      if (!found[2]) return { page: shown(page), replies: [] };
      if (found[2] === '/revisions') return { revisions: page.revisions.map((one) => ({ ...one, summary: '', through: null, branch: null, who: one.by })) };
      const blocks = decides(page.body);
      if (found[2] === '/decided') return { page: page.id, blocks: blocks.map((one) => ({ ...one, history: page.decided[one.block] ?? [], answer: (page.decided[one.block] ?? []).findLast((each) => each.choice) ?? null })) };
      const block = blocks.find((one) => one.block === body.block);
      if (!block) throw new Refused(404, `the page has no block \`${body.block}\``, 'not_found');
      if (who.startsWith('agent:') && block.who === 'people') throw new Refused(403, `\`${block.block}\` is for people to answer: an agent never answers for a person`, 'forbidden');
      if (body.choice !== undefined && !block.choices.includes(body.choice)) throw new Refused(400, `\`${body.choice}\` is none of ${block.choices.join(', ')}`);
      const history = (page.decided[block.block] ??= []);
      history.push({ nth: history.length + 1, choice: body.choice ?? null, chosen: body.choice === undefined ? [] : [body.choice], comment: body.comment ?? null, by: who, who, at: Date.now() });
      emit('topic.decided', { record: page.id, title: page.title, project: page.project, block: block.block, question: block.question, choice: body.choice });
      return { page: page.id, block: { ...block, history } };
    }
    if ((found = path.match(/^\/api\/projects\/([^/]+)\/file$/))) {
      const project = idOf(decodeURIComponent(found[1]));
      projectOf(project);
      const where = method === 'PUT' ? String(body.path ?? '') : String(query.get('path') ?? '');
      const key = `${project}/${where}`;
      if (method === 'PUT') {
        if (typeof body.content !== 'string') throw new Refused(400, '`content` is needed');
        const change = key in state.files ? 'modified' : 'added';
        state.files[key] = body.content;
        emit('project.file.changed', { project, path: where, change, size: body.content.length });
        return { path: where };
      }
      if (!(key in state.files)) throw new Refused(404, `project \`${project}\` has no file \`${where}\``, 'not_found');
      return { path: where, content: state.files[key] };
    }
    if (method === 'GET' && path === '/api/collections') {
      const project = query.get('project');
      return { collections: Object.values(state.tables).filter((one) => !project || one.project === project).map((one) => ({ name: one.name, project: one.project, title: one.title, fields: one.fields })) };
    }
    if (method === 'POST' && path === '/api/apply') {
      if (body.blueprint !== 'std/table') throw new Refused(404, `this stand-in applies only std/table, not \`${body.blueprint}\``, 'not_found');
      const project = idOf(body.project);
      projectOf(project);
      const name = String(body.params?.name ?? '');
      if (!name) throw new Refused(400, 'std/table is given its `name`');
      state.tables[`${project}/${name}`] ??= { project, name, title: body.params?.title ?? name, fields: ['title'], records: [] };
      return { blueprint: 'std/table', key: body.key, finished: { status: 'ok' } };
    }
    if ((found = path.match(/^\/api\/collections\/([^/]+)\/([^/]+)\/(fields|records)$/)) && !['releases', 'stages'].includes(found[2])) {
      const project = idOf(decodeURIComponent(found[1]));
      const table = tableOf(project, found[2]);
      if (found[3] === 'fields') {
        const field = String(body.label ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '_');
        if (!field) throw new Refused(400, 'a column is called something: say its `label`');
        if (!table.fields.includes(field)) table.fields.push(field);
        return { table: { name: table.name, fields: table.fields }, field };
      }
      if (method === 'GET') return { records: table.records };
      const unknown = Object.keys(body.fields ?? {}).filter((one) => !table.fields.includes(one));
      if (unknown.length) throw new Refused(400, `table \`${table.name}\` has no column ${unknown.join(', ')}`);
      const now = Date.now();
      const record = { id: `${project}-${table.name}-${table.records.length + 1}`, project, collection: table.name, number: table.records.length + 1, data: { ...body.fields }, created_by: who, edited_by: who, created: now, updated: now, history: [] };
      table.records.push(record);
      emit('record.created', { id: record.id, project, collection: table.name });
      return record;
    }
    if ((found = path.match(/^\/api\/records\/([^/]+)\/attachments$/))) {
      // A page's own pictures, or a row's files: bytes sent as they are, named by the query, kept beside it.
      const page = recordOf(decodeURIComponent(found[1])) ?? pageOf(decodeURIComponent(found[1]));
      page.attached ??= [];
      if (method === 'GET') return { attachments: page.attached.map(({ bytes: _, ...one }) => one) };
      if (!Buffer.isBuffer(body) || !body.length) throw new Refused(400, 'send the file as it is, not empty');
      const name = String(query.get('name') ?? 'file');
      const media = /\.png$/i.test(name) ? 'image/png' : /\.svg$/i.test(name) ? 'image/svg+xml' : 'application/octet-stream';
      const attached = { id: `ratt_${page.id.replace(/[^A-Za-z0-9]+/g, '_')}_${page.attached.length + 1}`, record: page.id, name, media, size: body.length, by: who, bytes: body };
      page.attached.push(attached);
      const { bytes: _, ...shownOne } = attached;
      return shownOne;
    }
    if ((found = path.match(/^\/api\/attachments\/(ratt_[A-Za-z0-9_-]+)$/)) && method === 'GET') {
      const attached = [...state.pages, ...Object.values(state.tables).flatMap((table) => table.records)].flatMap((one) => one.attached ?? []).find((one) => one.id === found[1]);
      if (!attached) throw new Refused(404, `there is no attachment \`${found[1]}\``, 'not_found');
      return { raw: Buffer.from(attached.bytes), type: attached.media };
    }
    if ((found = path.match(/^\/api\/records\/([^/]+)\/comments\/(\d+)\/reactions$/)) && method !== 'GET') {
      const record = recordOf(decodeURIComponent(found[1]));
      const line = record.history.find((one) => one.seq === Number(found[2]));
      line.data.reactions = reacted(line.data.reactions, body.emoji, who, method === 'DELETE');
      emit('comment.reacted', { record: record.id, comment: line.seq, project: record.project, collection: record.collection, emoji: body.emoji, did: method === 'DELETE' ? 'removed' : 'added', by: who });
      return { reactions: line.data.reactions ?? [] };
    }
    if ((found = path.match(/^\/api\/records\/([^/]+)(\/history|\/comments)?$/))) {
      const id = decodeURIComponent(found[1]);
      const page = state.pages.find((one) => one.id === id);
      if (page && !found[2] && method === 'PATCH') {
        revise(page, body.fields ?? {}, who);
        return shown(page);
      }
      const record = recordOf(id);
      if (!record) return undefined;
      if (found[2] === '/history') return { history: record.history };
      if (found[2] === '/comments') {
        if (!String(body.body ?? '').trim()) throw new Refused(400, '`body` is needed');
        const seq = record.history.length + 1;
        record.history.push({ seq, ts: Date.now(), topic: 'record.commented', actor: who, who, data: { body: body.body, by: who } });
        emit('record.commented', { id: record.id, project: record.project, collection: record.collection, body: body.body, by: who });
        const { history: _, ...shownRecord } = record;
        return shownRecord;
      }
      if (method === 'PATCH') {
        Object.assign(record.data, body.fields ?? {});
        record.updated = Date.now();
        record.edited_by = who;
        emit('record.updated', { id: record.id, project: record.project, collection: record.collection, changed: Object.keys(body.fields ?? {}) });
        return record;
      }
      if (method === 'DELETE') {
        const table = state.tables[`${record.project}/${record.collection}`];
        table.records = table.records.filter((one) => one !== record);
        emit('record.removed', { id: record.id, project: record.project, collection: record.collection });
        return { removed: record.id };
      }
      return record;
    }
    return undefined;
  };
}
