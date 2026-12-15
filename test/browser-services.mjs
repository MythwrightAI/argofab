// The services the person named, a card each (argofab-77), on a server of its own: one with its icon drawn as a picture,
// one with its first letter, one whose name means two things, one the agent does not know. Things are ticked, a word
// added, one taken away and one added, and Done sends it as the question's answer.

import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { rig, settled, until } from './rig.mjs';

const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" onload="parent.document.title=\'run\'"><rect width="24" height="24" fill="#2e7d4f"/><path d="M6 8h12M6 12h12M6 16h12" stroke="#fff" stroke-width="2"/></svg>';
const SERVICES = [
  { name: 'Google Sheets', line: 'Your run times, where you can chart them.', does: ['Keep each solved kernel as a row', 'A chart of your run times', 'A sheet a week of what you learned'], needs: 'your own OAuth client id', leaves: 'the numbers of each run', icon: 'visual:sheets.svg' },
  { name: 'Notion', line: 'Notes you keep beside the lessons.', does: ['Notes beside each lesson', 'A page a lesson, with its kernel'], needs: 'an integration key', leaves: 'the notes you write' },
  { name: 'my calendar', line: 'A time for each lesson.', does: ['A lesson a day, at a time you choose', 'A reminder before an interview'], which: ['Google Calendar', 'Outlook'], needs: 'a sign-in of yours', leaves: 'the lessons and their times' },
  { name: 'Zorbly', line: '', does: [], trouble: "I don't know this one, so I won't guess what it can do. Say what you use it for, or take it away." },
];

export async function servicesAsked({ said, shots }) {
  mkdirSync(shots, { recursive: true });
  const { url, browser, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'A workspace to learn how GPUs work' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body, raw = null) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: body || raw ? 'POST' : 'GET', headers: { authorization: `Bearer ${credential}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' }, ...(raw ? { body: raw } : body ? { body: JSON.stringify(body) } : {}) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
      return response.json();
    };
    await agent('wait?timeout=0');
    await agent('objectives', { steps: [{ name: 'Extensions', learn: 'What it connects to' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('visual?name=sheets.svg', null, Buffer.from(ICON));
    await agent('ask', { question: 'What should each of these do?', services: SERVICES });
    const page = await browser.newPage({ viewport: { width: 1255, height: 870 } });
    await page.goto(url);
    const card = (name) => `.pane:not([hidden]) .slide.stage .service[aria-label="${name}"]`;
    await page.waitForSelector(card('Zorbly'));
    await page.waitForFunction(() => document.querySelector('.service-icon img')?.naturalWidth > 0, null, { timeout: 10_000 }).catch(() => undefined);
    await settled(page);
    await page.screenshot({ path: join(shots, '20-services.png') });
    const seen = await page.evaluate(() => {
      const pane = document.querySelector('.pane:not([hidden])');
      const slide = pane.querySelector('.slides-track > [data-place="here"]');
      const field = pane.querySelector('.slides-foot .mg-composer-row').getBoundingClientRect();
      return { cards: [...pane.querySelectorAll('.service')].map((one) => ({ name: one.ariaLabel, icon: one.querySelector('.service-icon img') ? 'picture' : one.querySelector('.service-icon').textContent, ticks: one.querySelectorAll('.option').length, ticked: one.querySelectorAll('[aria-checked="true"]').length })), title: document.title, ends: slide.getBoundingClientRect().bottom <= field.top, across: slide.scrollWidth <= slide.clientWidth };
    });
    said(JSON.stringify(seen.cards) === JSON.stringify([{ name: 'Google Sheets', icon: 'picture', ticks: 3, ticked: 0 }, { name: 'Notion', icon: 'N', ticks: 2, ticked: 0 }, { name: 'My calendar', icon: 'M', ticks: 4, ticked: 0 }, { name: 'Zorbly', icon: 'Z', ticks: 0, ticked: 0 }]) && !/run/.test(seen.title) && seen.ends && seen.across, `a card for each service named, in order, nothing ticked, an icon only where one was sent, drawn as a picture that runs nothing (${JSON.stringify(seen)})`);

    const tick = (name, text) => page.click(`${card(name)} .option:has-text("${text}")`);
    await tick('Google Sheets', 'Keep each solved');
    await tick('Google Sheets', 'A chart of');
    await tick('My calendar', 'Google Calendar');
    await tick('My calendar', 'Outlook');
    await tick('My calendar', 'A lesson a day');
    await page.fill(`${card('Google Sheets')} input`, '1 sheet a week');
    await page.click(`${card('Zorbly')} button:has-text("Remove")`);
    await page.fill('.services-foot input', 'Trello');
    await page.keyboard.press('Enter');
    const which = await page.locator(`${card('My calendar')} [role="radio"][aria-checked="true"]`).allTextContents();
    await settled(page);
    await page.screenshot({ path: join(shots, '20-services-chosen.png') });
    await page.click('.services-foot button:has-text("Done")');
    const answer = await until(page, async () => (await window.panelState()).session.state.questions[0]?.answer, null, { timeout: 10_000 });
    said(which.length === 1 && /Outlook/.test(which[0]) && answer.chosen.join(' | ') === 'Google Sheets: Keep each solved kernel as a row | Google Sheets: A chart of your run times | My calendar is Outlook | My calendar: A lesson a day, at a time you choose' && answer.text === 'Google Sheets: 1 sheet a week\nLeave out Zorbly.\nAlso connect Trello.', `Done sends what was ticked, one meaning of a name, the words on a card, the one taken away and the one added (${JSON.stringify(answer)})`);
  } finally {
    await end();
  }
}
