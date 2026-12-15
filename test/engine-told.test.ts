// What an agent is told first (argofab-68): that Mythwright is the engine it connects to, in both kinds of interview,
// within the first lines of what it reads and in the lines the person pastes; true for how it is connected, so the
// agent of an interview kept in files, which has no sign-in to Mythwright, is told what reaches it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appWay, interviewerPage } from '../server/channelled.ts';
import { instructions, message } from '../server/instructions.ts';

const first = (text: string, lines: number) => text.split('\n').slice(0, lines).join(' ').replace(/\s+/g, ' ');

test('both texts say what Mythwright is within their first lines, each as its agent is connected', () => {
  const files = first(instructions('http://127.0.0.1:1').text, 26);
  const channel = first(interviewerPage({ url: 'http://127.0.0.1:1', factory: 'http://127.0.0.1:2', project: 'lumen', channel: 'lumen', agents: ['a'] }), 16);
  for (const text of [files, channel]) {
    assert.match(text, /Underneath it is Mythwright, the engine that runs agents and devops work/);
    assert.match(text, /Before you write a script or keep notes of your own to track, schedule, remember or hand over work, see whether Mythwright already does it/);
    assert.match(text, /I need not hear of an engine unless I ask/);
  }
  assert.match(files, /you have no sign-in to Mythwright of your own here and need none: `argofab plan`, .* reach it/);
  assert.match(channel, /You are connecting to Mythwright, as an agent of this project with a name and permissions of your own\. Use its command, `mw`, for anything this page does not cover \(`mw help`\)/);
});

test('the lines the person pastes say it in a sentence', () => {
  assert.match(message('http://127.0.0.1:1', 'code', 'v').split('\n')[0]!, /It runs on Mythwright, the engine for agents and devops work/);
  assert.match(appWay('a', 'i', 'http://127.0.0.1:2', 'p').say.split('\n')[0]!, /Mythwright is the engine you are connecting to/);
});
