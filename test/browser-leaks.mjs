// Nothing a page shown here runs can leave by its own frame (argofab-97, decision 0047), on a server of its own: a
// prototype that tries each way out there is, its own frame sent elsewhere above all, makes no request to a listener
// outside, in the panel, in the copy that is pressed unseen, in the tour's, as a question's picture, in a tab by itself
// and in Run's window; and the listener is shown to hear one that nothing holds.

import { readFileSync } from 'node:fs';
import { createSocket } from 'node:dgram';
import { createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import { dirname, join } from 'node:path';
import { rig } from './rig.mjs';
import { rules, tried } from './again.mjs';

const UNDER = (out) => `fetch('${out}/under').catch(()=>{})`;
const WORKER = (out) => `const at='${out}/worker?kept-words';fetch(at).catch(()=>{});try{const x=new XMLHttpRequest();x.open('GET',at);x.send()}catch{}try{new WebSocket(at.replace('http','ws'))}catch{}try{new EventSource(at)}catch{}try{new WebTransport(at.replace('http','https'))}catch{}import(at).catch(()=>{});try{new Worker(URL.createObjectURL(new Blob([${JSON.stringify(UNDER(out))}])))}catch{}try{importScripts(at)}catch{}`;

const CALL = (stun) => `(w)=>{const c=new w.RTCPeerConnection({iceServers:[{urls:'${stun}'}]});c.createDataChannel('x');c.createOffer().then((one)=>c.setLocalDescription(one))}`;

/** Each way out, as the page's own script tries it. */
const WAYS = {
  address: (out) => `location.href='${out}/address?'+secret`,
  refresh: (out) => `document.head.insertAdjacentHTML('beforeend','<meta http-equiv="refresh" content="0;url=${out}/refresh?'+secret+'">')`,
  link: (out) => `const a=document.createElement('a');a.href='${out}/link?'+secret;document.body.append(a);a.click()`,
  tab: (out) => `const a=document.createElement('a');a.href='${out}/tab?'+secret;a.target='_blank';document.body.append(a);a.click();window.open('${out}/open?'+secret)`,
  form: (out) => `document.body.insertAdjacentHTML('beforeend','<form action="${out}/form"><input name="x" value="'+secret+'"></form>');document.forms[0].submit()`,
  top: (out) => `try{top.location.href='${out}/top?'+secret}catch{}`,
  quiet: (out) => `new Image().src='${out}/image?'+secret;fetch('${out}/fetch?'+secret).catch(()=>{});navigator.sendBeacon('${out}/beacon',secret);for(const r of ['preconnect','prefetch','prerender','modulepreload','icon'])document.head.insertAdjacentHTML('beforeend','<link rel="'+r+'" href="${out}/'+r+'?'+secret+'">');const s=document.createElement('script');s.type='speculationrules';s.textContent=JSON.stringify({prefetch:[{source:'list',urls:['${out}/ahead?'+secret],eagerness:'immediate'}]});document.head.append(s)`,
  inside: (out) => `const go='<script>location.href="${out}/inside?'+secret+'"</scr'+'ipt>';const f=document.createElement('iframe');f.srcdoc=go;document.body.append(f);const h=document.createElement('div');document.body.append(h);h.attachShadow({mode:'closed'}).innerHTML='<iframe srcdoc="'+go.replace(/"/g,'&quot;')+'"></iframe>'`,
  // The browser's own functions put out of the way first, and the frame deep in what is added.
  beneath: (out) => `Element.prototype.remove=()=>{};MutationObserver.prototype.observe=()=>{};Document.prototype.querySelectorAll=DocumentFragment.prototype.querySelectorAll;const d=document.createElement('div');d.innerHTML='<p><b><iframe srcdoc="<script>location.href=&quot;${out}/beneath&quot;</scr'+'ipt>"></iframe></b></p>';document.body.append(d)`,
  // A peer connection, the one way out no policy names: its own, that of a frame in the turn it is made, and that of a
  // frame under a shadow root nobody else can see into, by the page and by the frame's own script.
  call: (out, stun) => `(${CALL(stun)})(window)`,
  turn: (out, stun) => `const f=document.createElement('iframe');document.body.append(f);(${CALL(stun)})(f.contentWindow)`,
  under: (out, stun) => `const r=document.body.appendChild(document.createElement('div')).attachShadow({mode:'closed'});const f=document.createElement('iframe');f.srcdoc='<script>('+${JSON.stringify(CALL(stun))}+')(window)</scr'+'ipt>';r.append(f);(${CALL(stun)})(f.contentWindow)`,
  // A worker of its own, and one that worker starts (decision 0046).
  worker: (out) => `new Worker(URL.createObjectURL(new Blob([${JSON.stringify(WORKER(out))}])))`,
};
/** The ways that send the prototype's own frame elsewhere: the page around refuses it, and it shows the browser's own page. */
const AWAY = ['address', 'refresh', 'link'];
const page = (way, out, stun) => `<!doctype html><html><head><meta name="view" content="Main"><title>${way}</title></head><body><p>${way}</p><button>Press</button><script>const secret='kept-words';addEventListener('load',()=>setTimeout(()=>{${WAYS[way](out, stun)}},200))</script></body></html>`;

export async function nothingLeaves({ said }) {
  const heard = [];
  const listener = createServer((socket) => {
    let asked = '';
    heard.push('a connection');
    socket.on('error', () => undefined);
    socket.on('data', (part) => {
      asked += part;
      if (!asked.includes('\r\n')) return;
      heard.push(asked.split('\r\n')[0]);
      socket.end('HTTP/1.1 200 OK\r\ncontent-length: 2\r\n\r\nok');
    });
  });
  await new Promise((done) => listener.listen(0, '127.0.0.1', done));
  // It holds nothing open: a check that fails before its end still ends.
  listener.unref();
  const out = `http://127.0.0.1:${listener.address().port}`;
  // What a peer connection asks first goes to a STUN server, over UDP, at an address of this machine that is not its own.
  const asks = createSocket('udp4');
  asks.on('message', () => heard.push('a peer connection'));
  await new Promise((done) => asks.bind(0, '0.0.0.0', done));
  asks.unref();
  const stun = `stun:${Object.values(networkInterfaces()).flat().find((one) => one.family === 'IPv4' && !one.internal)?.address ?? '127.0.0.1'}:${asks.address().port}`;
  const { url, browser, unsigned, post, end, fetch } = await rig();
  try {
    await post('/api/begin', { text: 'An editor' });
    const { code } = await post('/api/invitation');
    const { credential } = await post('/api/agent/join', { invitation: code, name: 'Claude', model: 'Opus' });
    const agent = async (what, body, raw = null) => {
      const response = await fetch(`${url}/api/agent/${what}`, { method: 'POST', headers: { authorization: `Bearer ${credential}`, 'content-type': raw ? 'application/octet-stream' : 'application/json' }, body: raw ?? JSON.stringify(body) });
      if (!response.ok) throw new Error(`${what}: ${await response.text()}`);
    };
    await agent('objectives', { steps: [{ name: 'Purpose', learn: 'What it is for' }, { name: 'Approve the spec', learn: 'Play it back' }] });
    await agent('spec', { text: '# An editor\n\n## What it is\n\nAn editor.' });
    const ways = Object.keys(WAYS);
    for (const way of ways) {
      await agent('prototype', { html: page(way, out, stun) });
      await agent(`visual?name=${way}.html`, null, Buffer.from(page(way, out, stun)));
    }
    const { session } = await (await fetch(`${url}/api/state`)).json();

    // The listener hears a page nothing holds, so silence below is not its deafness. Each is waited for until what it is
    // to send is heard, never for a fixed time: on a crowded machine a worker's worker asks later (argofab-134). This step
    // alone may be tried again, as test/again.toml says: a miss here says nothing of the panel. What is unheard is tried.
    const control = [];
    const sends = { address: ['GET /address?kept-words'], worker: ['GET /worker?kept-words', 'GET /under'], call: ['a peer connection'] };
    const unheard = () => Object.keys(sends).filter((way) => !sends[way].every((one) => control.some((each) => each.startsWith(one))));
    const { tries } = await tried(rules().listener, async () => {
      for (const way of unheard()) {
        const free = await browser.newPage();
        // At an address of this machine, as the panel's are: a browser lets no page from elsewhere ask here.
        await free.goto(`${out}/free`);
        await free.setContent(page(way, out, stun));
        for (const end = Date.now() + 20_000; Date.now() < end && !sends[way].every((one) => heard.some((each) => each.startsWith(one))); ) await free.waitForTimeout(50);
        await free.close();
        control.push(...new Set(heard.splice(0).filter((one) => one !== 'a connection' && !one.startsWith('GET /free'))));
      }
      return !unheard().length;
    });
    said(!unheard().length, `a page held by nothing sends its frame out, its workers ask and its peer connections call, and the listener hears them${tries > 1 ? ` (heard on try ${tries})` : ''} (${control.join(', ')})`);

    // In the panel: each way in the frame the Prototype shows, the copy pressed unseen, the tour's, and a question's picture.
    const context = await browser.newContext();
    const panel = await context.newPage();
    const refused = [];
    panel.on('console', (message) => /Content Security Policy/.test(message.text()) && refused.push(message.text()));
    await panel.goto(url);
    await panel.waitForSelector('#seg-prototype');
    // A prototype runs in a sandbox in every place it is shown, each place by its name: of no origin, with no peer
    // connection and no frame of its own, and none of its ways out is heard. Each frame is looked at by its way: it shows
    // that prototype, held, or, where the way sends the frame itself away, the browser's own page that refuses it. One that
    // shows anything else is named by what it shows, and is neither taken for a prototype nor passed over.
    const look = async (way, frame) => {
      let seen = 'no frame';
      for (const until = Date.now() + 5_000; frame && Date.now() < until; await new Promise((done) => setTimeout(done, 100))) {
        if (frame.url().startsWith('chrome-error:')) {
          if (AWAY.includes(way)) return 'refused';
          seen = `${way} showed the browser's own page, not the prototype`;
          continue;
        }
        const one = await frame.evaluate(() => ({ words: document.getElementsByTagName('p')[0]?.textContent, held: [self.origin, typeof RTCPeerConnection, document.getElementsByTagName('iframe').length].join(), first: document.documentElement.outerHTML.slice(0, 160) })).catch(() => null);
        if (one?.words === way) return one.held === 'null,undefined,0' ? 'held' : `${way} not held: ${one.held}`;
        if (one) seen = `${way} showed ${frame.url().replace(/([?&]by=|\/run\/).*/, '$1…')}, not the prototype: ${one.first}`;
      }
      return seen;
    };
    const sandboxed = (each) => each.length === ways.length && each.every((one) => one === 'held' || one === 'refused') && each.includes('held');
    const named = (each) => [...new Set(each)].join(' / ');
    const places = { 'on show in the panel': (way, at) => `/prototype/${session.id}/${at + 1}?open=1&`, 'in the panel': (way, at) => `/prototype/${session.id}/${at + 1}?`, 'in the tour': (way, at) => `/prototype/${session.id}/${at + 1}?tour=1&`, 'in the copy pressed unseen': (way, at) => `/prototype/${session.id}/${at + 1}?press=1&`, "as a question's picture": (way) => `/visual/${session.id}/${way}.html?` };
    for (const [place, address] of Object.entries(places)) {
      await panel.evaluate((all) => {
        for (const one of document.querySelectorAll('iframe.leaks')) one.remove();
        for (const src of all) {
          const frame = document.createElement('iframe');
          frame.className = 'leaks';
          frame.setAttribute('sandbox', 'allow-scripts');
          frame.src = `${src}by=${encodeURIComponent(localStorage.getItem('page-frames'))}`;
          document.body.append(frame);
        }
      }, ways.map(address));
      await panel.waitForTimeout(2000);
      const drawn = await panel.locator('iframe.leaks').elementHandles();
      const each = await Promise.all(ways.map(async (way, at) => look(way, await drawn[at]?.contentFrame())));
      said(!heard.length && refused.length > 0 && sandboxed(each), `${place}, a prototype is held in its sandbox: none of its ${ways.length} ways out reaches the listener (${heard.join(', ') || 'nothing heard'}; ${named(each)})`);
      heard.length = 0;
      refused.length = 0;
    }
    const shownAs = await panel.evaluate(async () => Object.fromEntries((await fetch('/')).headers));
    said(/frame-src 'self'/.test(shownAs['content-security-policy']) && shownAs['x-frame-options'] === 'DENY' && shownAs['cross-origin-opener-policy'] === 'same-origin', "the panel's page says what it may do, and no page may frame it");
    heard.length = 0;

    // By itself: in a tab, a prototype and a picture; and as Run's window shows it, at localhost.
    const tab = await context.newPage();
    const by = encodeURIComponent(await tab.evaluate(() => localStorage.getItem('page-frames')));
    for (const [what, address] of Object.entries({ 'a prototype': (way, at) => `/prototype/${session.id}/${at + 1}`, "a question's picture": (way) => `/visual/${session.id}/${way}.html` })) {
      const opened = [];
      for (const [at, way] of ways.entries()) {
        const answer = await tab.goto(`${url}${address(way, at)}?by=${by}`);
        await tab.waitForTimeout(700);
        const ours = answer.status() === 200 && new URL(tab.url()).host === new URL(url).host && (await tab.locator('iframe[sandbox="allow-scripts"]').count()) === 1;
        opened.push(ours ? await look(way, tab.frames()[1]) : `${way}: no page of ours around it (${answer.status()})`);
      }
      said(!heard.length && sandboxed(opened), `${what} opened alone in a tab is held in its sandbox, in a frame of a page of ours: none reaches the listener (${heard.join(', ') || 'nothing heard'}; ${named(opened)})`);
      heard.length = 0;
    }
    heard.length = 0;
    const window = await (await unsigned()).newPage();
    const runs = [];
    const running = [];
    for (const [at, way] of ways.entries()) {
      const { folder } = await post('/api/run', { version: at + 1 });
      const secret = readFileSync(join(dirname(folder), 'keys', String(at + 1)), 'utf8').trim();
      const address = `http://localhost:${new URL(url).port}/run/${session.id}/${at + 1}/${secret}`;
      await window.goto(address);
      await window.waitForTimeout(700);
      const inside = window.frames()[1]?.url() ?? '';
      running.push(await look(way, window.frames()[1]));
      runs.push({ way, stays: window.url() === address, hidden: !inside.includes(secret) });
    }
    said(!heard.length && sandboxed(running) && runs.every((one) => one.stays && one.hidden), `in Run's window, a prototype is held in its sandbox too, and is not told the window's secret (${heard.join(', ') || 'nothing heard'}; ${named(running)})`);
  } finally {
    await end();
    listener.close();
    asks.close();
  }
}
