// The stand-in factory's channels (test/standin-factory.mjs), for an interview held in one (decision 0030): channels
// made in a project, messages and threads, what is attached to them, and the questions of a message's `decide` blocks
// answered beside it, as Mythwright's own routes answer (`channelled` in its repository: channels.rs, decided.rs).
// Each said as Mythwright says it on its event stream: `channel.message`, `channel.decided`.

// As Mythwright's `mw help decide`: two to its `decide.most`, a hundred where nobody says.
const FEWEST = 2;
const MOST = 100;
const WHO = ['people', 'agents', 'anyone'];

/** A question's id made of its words, as Mythwright makes it: its first eight words of letters and digits. */
const slug = (question) =>
  question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, 8)
    .join('-') || 'decide';

/** Every `decide` block of a message, in order, each with its question, choices and id. */
export function decides(markdown) {
  const lines = markdown.split('\n');
  const found = [];
  let at = 0;
  while (at < lines.length) {
    const open = lines[at].trim().match(/^(`{3,})\s*(\S*)/);
    if (!open) {
      at += 1;
      continue;
    }
    let end = at + 1;
    while (end < lines.length && lines[end].trim() !== open[1]) end += 1;
    if (open[2].toLowerCase() === 'decide') {
      const above = lines.slice(0, at).join('\n').trim().split(/\n\s*\n/).at(-1) ?? '';
      const question = above.replace(/^#+\s*/, '').trim();
      const block = { question, choices: [], groups: [], asks: [], who: 'people', many: false, wrong: null, name: null };
      for (const line of lines.slice(at + 1, end).map((one) => one.trim()).filter(Boolean)) {
        const key = line.match(/^(name|asks|who|many|group)\s*:\s*(.*)$/);
        if (key?.[1] === 'name') block.name = key[2];
        else if (key?.[1] === 'asks') block.asks.push(...key[2].split(',').map((one) => one.trim()).filter(Boolean));
        else if (key?.[1] === 'who') block.who = key[2];
        else if (key?.[1] === 'many') block.many = key[2] === 'yes' || key[2] === '';
        else if (key?.[1] === 'group') {
          block.groups.push({ name: key[2], choices: [] });
          if (!key[2]) block.wrong = 'a `group:` names its heading, such as `group: Colour`';
        } else {
          const choices = line.split('|').map((one) => one.trim()).filter(Boolean);
          block.choices.push(...choices);
          block.groups.at(-1)?.choices.push(...choices);
        }
      }
      if (!WHO.includes(block.who)) block.wrong = `\`who: ${block.who}\` is none of ${WHO.join(', ')}`;
      if (block.choices.length < FEWEST || block.choices.length > MOST) block.wrong = `a \`decide\` block offers ${FEWEST} to ${MOST} choices, split by \`|\`; this one offers ${block.choices.length}. The most is the factory's setting \`decide.most\``;
      const twice = block.choices.find((one, at) => block.choices.indexOf(one) !== at);
      if (twice) block.wrong = `\`${twice}\` is offered twice: each choice is offered once, whatever group it is under`;
      let id = block.name && /^[A-Za-z0-9_-]{1,40}$/.test(block.name) ? block.name : slug(question);
      const taken = found.filter((one) => one.block === id || one.block.startsWith(`${id}-`)).length;
      if (taken) id = `${id}-${taken + 1}`;
      found.push({ block: id, question, choices: block.choices, groups: block.groups, who: block.who, asks: block.asks, many: block.many, wrong: block.wrong });
    }
    at = end + 1;
  }
  return found;
}

/**
 * The routes of channels, for `standinFactory`: answers a request it has a route for, or returns `undefined`.
 * `state` is the factory's, `emit` says an event, `Refused` is its refusal, `who` the actor asking.
 */
/** The reactions of a message or a comment with one of `who`'s put on it or taken back, as Mythwright says them: each
 *  emoji with who put it there, and nothing at all where there is none. */
export function reacted(reactions = [], emoji, who, removed) {
  const by = [...(reactions.find((one) => one.emoji === emoji)?.by ?? []).filter((one) => one.actor !== who), ...(removed ? [] : [{ actor: who, name: who.split(':')[1] }])];
  const now = [...reactions.filter((one) => one.emoji !== emoji), ...(by.length ? [{ emoji, by }] : [])];
  return now.length ? now : undefined;
}

export function channelRoutes({ state, emit, Refused, projectOf, idOf }) {
  state.channels ??= [];
  state.messages ??= [];
  state.decided ??= {};
  state.attachments ??= [];
  let made = 0;
  const channelOf = (id) => {
    const found = state.channels.find((one) => one.id === id);
    if (!found) throw new Refused(404, `there is no channel ${id}`, 'not_found');
    return found;
  };
  const messageOf = (id) => {
    const found = state.messages.find((one) => one.id === id);
    if (!found) throw new Refused(404, `there is no message ${id}`, 'not_found');
    return found;
  };
  const handed = (message) =>
    decides(message.body).map((block) => {
      const history = (state.decided[message.id] ?? []).filter((one) => one.block === block.block).map((one) => ({ nth: one.nth, choice: one.choice, chosen: one.choice ? one.choice.split(' | ') : null, comment: one.comment, by: one.by, who: one.name, at: one.at }));
      const last = history.findLast((one) => one.choice);
      return { ...block, answer: last ? { choice: last.choice, chosen: last.chosen, by: last.by, who: last.who, at: last.at } : null, history };
    });
  const shown = (message) => ({ ...message, replies: state.messages.filter((one) => one.thread === message.id).length, decided: handed(message) });

  return (method, path, query, body, who) => {
    let found;
    if (method === 'GET' && path === '/api/channels') {
      const made = state.channels.map(({ id, name, project }) => ({ id, name, project }));
      return { channels: [...Object.keys(state.projects).filter((id) => !made.some((one) => one.name === id)).map((id) => ({ id: `ch_${id}`, name: id, project: id })), ...made] };
    }
    if (method === 'POST' && path === '/api/channels') {
      const name = String(body.name ?? '').trim();
      if (!name) throw new Refused(400, '`name` is needed');
      if (body.project !== undefined) projectOf(body.project);
      if (state.channels.some((one) => one.name === name)) throw new Refused(409, `there is a channel #${name} already`, 'conflict');
      const channel = { id: `ch_${++made}_${name}`, name, project: body.project ? idOf(body.project) : null, topic: body.topic ?? '', by: who };
      state.channels.push(channel);
      return channel;
    }
    if ((found = path.match(/^\/api\/channels\/([^/]+)\/attachments$/)) && method === 'POST') {
      channelOf(decodeURIComponent(found[1]));
      const attachment = { id: `att_${state.attachments.length + 1}`, name: query.get('name') ?? 'file', size: body.length, by: who };
      state.attachments.push(attachment);
      return attachment;
    }
    if ((found = path.match(/^\/api\/channels\/([^/]+)\/messages$/))) {
      const channel = channelOf(decodeURIComponent(found[1]));
      if (method === 'GET') {
        const thread = query.get('thread');
        if (thread) {
          const root = messageOf(thread);
          return { messages: [root, ...state.messages.filter((one) => one.thread === root.id)].map(shown) };
        }
        let top = state.messages.filter((one) => one.channel === channel.id && !one.thread);
        const before = query.get('before');
        if (before) top = top.slice(0, top.findIndex((one) => one.id === before));
        return { messages: top.slice(-Number(query.get('limit') ?? 100)).map(shown) };
      }
      if (method === 'POST') {
        const attachments = (body.attachments ?? []).map((id) => {
          const kept = state.attachments.find((one) => one.id === id && one.by === who);
          if (!kept) throw new Refused(400, `there is no attachment ${id} of yours to send`);
          return kept;
        });
        if (!attachments.length && !String(body.body ?? '').trim()) throw new Refused(400, '`body` is needed');
        if (body.thread) messageOf(body.thread);
        const message = { id: `msg_${state.messages.length + 1}`, channel: channel.id, author: who, author_name: who.split(':')[1], body: String(body.body ?? ''), thread: body.thread ?? null, reply_to: body.reply_to ?? null, created: Date.now(), attachments };
        state.messages.push(message);
        emit('channel.message', { id: message.id, channel: channel.id, channel_name: channel.name, project: channel.project, author: who, author_kind: who.split(':')[0], body: message.body, thread: message.thread, reply_to: message.reply_to });
        return shown(message);
      }
    }
    if ((found = path.match(/^\/api\/messages\/([^/]+)\/reactions$/)) && method !== 'GET') {
      const message = messageOf(decodeURIComponent(found[1]));
      message.reactions = reacted(message.reactions, body.emoji, who, method === 'DELETE');
      emit('channel.reaction', { id: message.id, channel: message.channel, emoji: body.emoji, did: method === 'DELETE' ? 'removed' : 'added', by: who });
      return { reactions: message.reactions ?? [] };
    }
    if ((found = path.match(/^\/api\/messages\/([^/]+)\/decided$/)) && method === 'GET') {
      const message = messageOf(decodeURIComponent(found[1]));
      return { message: message.id, channel: message.channel, blocks: handed(message) };
    }
    if ((found = path.match(/^\/api\/messages\/([^/]+)\/decide$/)) && method === 'POST') {
      const message = messageOf(decodeURIComponent(found[1]));
      const blocks = decides(message.body);
      const block = blocks.find((one) => one.block === body.block);
      if (!block) throw new Refused(400, blocks.length ? `the message has no \`decide\` block \`${body.block}\`: its blocks are ${blocks.map((one) => `\`${one.block}\``).join(', ')}` : `the message has no \`decide\` block, so \`${body.block}\` is none`);
      if (block.wrong) throw new Refused(400, `\`${block.block}\` cannot be answered as it is written: ${block.wrong}.`);
      const agent = who.startsWith('agent:');
      if (agent && block.who === 'people') throw new Refused(403, `\`${block.block}\` is for people to answer: an agent never answers for a person`, 'forbidden');
      if (!agent && block.who === 'agents') throw new Refused(403, `\`${block.block}\` is for agents to answer`, 'forbidden');
      const asked = body.choice === undefined || body.choice === null ? [] : Array.isArray(body.choice) ? body.choice.map(String) : [String(body.choice)];
      const comment = typeof body.comment === 'string' && body.comment.trim() ? body.comment : null;
      if (!asked.length && !comment) throw new Refused(400, 'Say a `choice`, a `comment`, or both.');
      if (asked.length > 1 && !block.many) throw new Refused(400, `\`${block.block}\` takes one choice`);
      const chosen = asked.map((one) => {
        const word = /^\d+$/.test(one) ? block.choices[Number(one) - 1] : block.choices.find((choice) => choice === one);
        if (!word) throw new Refused(400, `\`${one}\` is none of ${block.choices.map((choice) => `\`${choice}\``).join(', ')}`);
        return word;
      });
      const kept = state.decided[message.id] ?? (state.decided[message.id] = []);
      const nth = kept.filter((one) => one.block === block.block).length + 1;
      const choice = chosen.length ? chosen.join(' | ') : null;
      kept.push({ block: block.block, nth, choice, comment, by: who, name: who.split(':')[1], at: Date.now() });
      const channel = channelOf(message.channel);
      emit('channel.decided', { id: message.id, channel: channel.id, name: channel.name, block: block.block, question: block.question, nth, choice, comment, by: who, by_name: who.split(':')[1], project: channel.project, thread: message.thread });
      return { message: message.id, channel: message.channel, block: handed(message).find((one) => one.block === block.block) };
    }
    return undefined;
  };
}
