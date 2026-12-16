// What the panel shows that runs: a prototype and a question's visual, each a page of no origin of its own, with the
// few lines the panel adds to it as it is served (what is at a point, that it loaded, its palette).

import type { ServerResponse } from 'node:http';
import { extname } from 'node:path';
import { brand } from '../shared/brand.ts';
import { servedPalette } from '../shared/palette.ts';
import { ALONG, EMPTY_STORAGE, ENGINE, OFFERS, QUIET } from './given.ts';
import { ENGINE_POLICY, FRAMED_HEADERS, locked, RUN_HEADERS } from './policies.ts';

/** What a visual is served as. */
export const VISUAL_TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

/**
 * What the panel adds to a prototype it serves: a few lines that answer the panel's "what is at x, y" (a postMessage)
 * with the element there (its role, label and text, and a short path) and the view the prototype says it shows
 * (its head's `<meta name="view">`, or as agents were told before argofab-53 its body's data-view, the address's hash, or
 * its title); what lies in an area (`argofab:in`, argofab-46: the elements wholly or mostly inside it, the largest
 * first, none inside another, at most twelve); and, in a template's prototype, opens and marks the panel the hash
 * names (`prototype#inspector` beside a question). Nothing else: no network, nothing kept.
 */
const HELPER = `<script>(()=>{const roles={BUTTON:'button',A:'link',INPUT:'input',SELECT:'select',TEXTAREA:'textbox',IMG:'image',H1:'heading',H2:'heading',H3:'heading',LI:'item',CANVAS:'canvas'};const say=(e)=>{if(!e)return null;const label=e.getAttribute('aria-label')||e.getAttribute('alt')||e.getAttribute('title')||'';const text=(e.innerText||e.textContent||'').trim().replace(/\\s+/g,' ').slice(0,80);const path=[];for(let n=e;n&&n!==document.body&&path.length<4;n=n.parentElement)path.unshift(n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(n.classList.length?'.'+[...n.classList].slice(0,2).join('.'):''));return{role:e.getAttribute('role')||roles[e.tagName]||e.tagName.toLowerCase(),label:label.slice(0,80),text,path:path.join(' > ')}};addEventListener('message',(m)=>{const q=m.data;if(!q||q.type!=='argofab:at')return;parent.postMessage({type:'argofab:at',id:q.id,spot:say(document.elementFromPoint(q.x*innerWidth,q.y*innerHeight)),view:(document.querySelector('meta[name="view"]')||{}).content||(document.body&&document.body.dataset.view)||location.hash.slice(1)||document.title||''},'*')});addEventListener('message',(m)=>{const q=m.data;if(!q||q.type!=='argofab:in')return;const W=innerWidth,H=innerHeight,l=q.x*W,t=q.y*H,r=(q.x+q.w)*W,b=(q.y+q.h)*H,found=[];for(const e of document.body?document.body.querySelectorAll('*'):[]){const x=e.getBoundingClientRect(),a=x.width*x.height;if(!a||a>0.9*W*H)continue;const o=Math.max(0,Math.min(x.right,r)-Math.max(x.left,l))*Math.max(0,Math.min(x.bottom,b)-Math.max(x.top,t));if(o>=a/2)found.push([a,e])}found.sort((one,two)=>two[0]-one[0]);const kept=[];for(const [,e] of found){if(kept.some((k)=>k.contains(e)))continue;kept.push(e);if(kept.length>=12)break}parent.postMessage({type:'argofab:in',id:q.id,inside:kept.map(say)},'*')});addEventListener('load',()=>{const h=decodeURIComponent(location.hash.slice(1)),t=window.moonglassTemplate;if(!h||!t||!t.app||!t.app.views.get(h))return;t.app.openView(h);requestAnimationFrame(()=>{const v=document.querySelector('[data-view="'+CSS.escape(h)+'"]'),g=v&&v.closest('.mg-group');if(g){g.style.outline='2px solid var(--mg-accent,#e8a33d)';g.style.outlineOffset='-2px';g.dataset.shown='1'}})})})();</script>`;

/**
 * What can be tried, gone to (argofab-81): the panel names a selector of the page, or several with `>>` between them, and
 * the helper presses each but the last and shows that one, outlined for a moment; it answers whether it is there.
 */
const GOES = `<script>addEventListener('message',async(m)=>{const q=m.data;if(!q||q.type!=='argofab:go')return;const say=(there)=>parent.postMessage({type:'argofab:go',id:q.id,there},'*');const find=async(s)=>{for(let n=0;n<10;n++){let e=null;try{e=document.querySelector(s)}catch{return null}if(e&&e.getClientRects().length)return e;await new Promise((d)=>setTimeout(d,60))}return null};const steps=String(q.at||'').split('>>').map((s)=>s.trim()).filter(Boolean);for(const s of steps.slice(0,-1)){const e=await find(s);if(!e)return say(false);e.click()}const e=steps.length?await find(steps[steps.length-1]):null;if(!e)return say(false);e.scrollIntoView({block:'nearest',inline:'nearest'});const was=[e.style.outline,e.style.outlineOffset];e.style.outline='2px solid #8ab4f8';e.style.outlineOffset='2px';setTimeout(()=>{e.style.outline=was[0];e.style.outlineOffset=was[1]},1800);say(true)})</script>`;

/**
 * Added to a copy of the prototype no one sees (argofab-81): each control that can be pressed is, once, and what nothing
 * comes of is told to the panel. Something came of it where the page's tree, its scroll, its keyboard or a canvas
 * changed, or it asked or opened anything. Where a page changes by itself a dead control may pass; none is named that
 * is not dead. A control that opens the page again ends it there, with what was found by then: pressed again and again it
 * would never end. A page that is not being drawn (its window in the background) says nothing at all.
 */
const PRESSES = `<script>addEventListener('load',()=>setTimeout(async()=>{const drawn=()=>new Promise((d)=>{let ok=false;requestAnimationFrame(()=>requestAnimationFrame(()=>{ok=true;setTimeout(()=>d(true),70)}));setTimeout(()=>ok||d(false),1500)});let came=false;const yes=()=>{came=true};for(const n of ['alert','open','print'])window[n]=()=>{yes();return null};window.confirm=()=>{yes();return true};window.prompt=()=>{yes();return ''};new MutationObserver(yes).observe(document,{childList:true,subtree:true,attributes:true,characterData:true});for(const e of ['scroll','play','fullscreenchange','toggle','change','input','submit','argofab:offered','argofab:asked'])addEventListener(e,yes,true);const marks=()=>[...document.querySelectorAll('canvas')].slice(0,4).map((c)=>{try{return c.width+'x'+c.height+c.toDataURL('image/png').slice(-400)}catch{return ''}}).join();const path=(e)=>{const p=[];for(let n=e;n&&n!==document.body&&p.length<4;n=n.parentElement)p.unshift(n.tagName.toLowerCase()+(n.id?'#'+n.id:'')+(n.classList.length?'.'+[...n.classList].slice(0,2).join('.'):''));return p.join(' > ')};const pressable='button,[role=button],[role=tab],[role=menuitem],[role=switch],a';const on=(e)=>e.matches('[aria-selected=true],[aria-pressed=true],[aria-current]:not([aria-current=false]),[aria-checked=true][role=radio]');const seen=new Set(),dead=[];const until=Date.now()+20000;let pressed=0;const tell=()=>parent.postMessage({type:'argofab:pressed',pressed,dead},'*');addEventListener('beforeunload',tell);for(;;){const e=[...document.querySelectorAll(pressable)].find((one)=>!seen.has(one)&&one.getClientRects().length&&!one.disabled&&one.getAttribute('aria-disabled')!=='true'&&!one.closest('[inert]'));if(!e||seen.size>=120||Date.now()>until)break;seen.add(e);if(on(e))continue;const label=(e.getAttribute('aria-label')||e.innerText||e.title||'').trim().slice(0,80),where=path(e);await 0;came=false;const was=marks(),focus=document.activeElement;pressed+=1;try{e.click()}catch{yes()}if(!(await drawn()))return;if(!came&&document.activeElement===focus&&marks()===was)dead.push({label,path:where})}removeEventListener('beforeunload',tell);tell()},900))</script>`;

/**
 * A prototype with the helper added at its end, and moon glass's page's side of the palette, in the brand's word, where
 * it says one (decision 0040; one made from a moon glass template before its line was written is given it here).
 */
export function withHelper(html: string): string {
  const said = servedPalette(html, brand.id);
  const at = said.toLowerCase().lastIndexOf('</body>');
  const added = HELPER + GOES + SHOWN + BLANK;
  return at < 0 ? said + added : said.slice(0, at) + added + said.slice(at);
}

/**
 * The line a page drawn in the panel's frame says once it has loaded (card argofab-18): a frame of no origin cannot be
 * read from the panel, so a frame that loads and never says it holds the browser's own error page (a connection reset
 * between the window and the server, as through WSL's forwarding), and the panel says so and tries again. It carries
 * its kind and whether the page is a whole editor from a moon glass template (argofab-23: the panel then draws it at a
 * screen's size, scaled whole into its box, whatever the agent named the file), and nothing else.
 */
const SHOWN = `<script>addEventListener('load',()=>parent.postMessage({type:'argofab:shown',screen:!!window.moonglassTemplate},'*'))</script>`;

/**
 * The line a question's visual says it loaded with (argofab-41): with its natural size, so the panel scales it whole into
 * its box, never scrolled and never cut, and its own scrolling turned off, so no scrollbar is drawn in it. Said again
 * as its window changes size (a frame not shown yet loads with no room, and measures only once it is shown), and as
 * the page itself grows: one that draws its result after it has loaded was cut at the size it had (argofab-72). A part
 * as tall as the window that holds more than it shows (a page laid out to the window's height) counts with all it
 * holds, since nothing in a picture is scrolled to.
 */
export const SHOWN_SIZED = `<script>(()=>{let last='',later=0;const size=()=>{const d=document.documentElement,b=document.body,H=innerHeight,W=innerWidth;d.style.overflow='hidden';if(b)b.style.overflow='hidden';let h=d.scrollHeight;if(b&&H)for(const e of [...b.querySelectorAll('*')].slice(0,3000)){const more=e.scrollHeight-e.clientHeight;if(more<2||e.clientHeight<H*0.8)continue;const r=e.getBoundingClientRect(),o=getComputedStyle(e).overflowY;if(r.bottom<H*0.9)continue;if(o==='hidden'||o==='clip'||((o==='auto'||o==='scroll')&&r.width>=W*0.9))h=Math.max(h,Math.ceil(r.top+e.scrollHeight+(H-r.bottom>0?H-r.bottom:0)))}return[d.scrollWidth,h,W,H]};const say=(always)=>{const[w,h,W,H]=size(),now=[w,h,W,H].join();if(!always&&now===last)return;last=now;parent.postMessage({type:'argofab:shown',screen:!!window.moonglassTemplate,width:w,height:h,room:[W,H]},'*')};const soon=()=>{if(!later)later=setTimeout(()=>{later=0;say(false)},200)};addEventListener('load',()=>{say(true);if(!document.body)return;new MutationObserver(soon).observe(document.body,{childList:true,subtree:true,characterData:true});if(window.ResizeObserver)new ResizeObserver(soon).observe(document.body)});addEventListener('resize',()=>say(true))})()</script>`;

/** Said once a prototype has had time to draw and shows nothing at all: it may not get on with what an earlier version
 *  kept, and Start over is then offered over it (decision 0046). */
const BLANK = `<script>addEventListener('load',()=>setTimeout(()=>{const b=document.body;if(!b)return;const seen=[...b.querySelectorAll('*')].some((e)=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2||e.matches('script,style'))return false;const s=getComputedStyle(e);return e.matches('canvas,svg,img,video,input,button,select,textarea')||s.backgroundImage!=='none'||!/^rgba\\(0, 0, 0, 0\\)$|^transparent$/.test(s.backgroundColor)||[...e.childNodes].some((n)=>n.nodeType===3&&n.data.trim())});if(!seen&&!b.innerText.trim())parent.postMessage({type:'argofab:blank'},'*')},1500))</script>`;

/** A visual as it is served: an HTML page or an SVG (both drawn in a frame) with the line that says it loaded, the only
 *  script of an SVG that runs (`nonce`). */
export function withShown(name: string, bytes: Buffer, whole = false, nonce = ''): Buffer {
  const kind = extname(name).toLowerCase();
  if (kind === '.svg') {
    const text = bytes.toString('utf8');
    const at = text.toLowerCase().lastIndexOf('</svg>');
    // In an SVG the script is its own element, its words those of the HTML line (nothing in them to escape).
    const line = `<script nonce="${nonce}">(()=>{const say=()=>{const d=document.documentElement,b=d.getBoundingClientRect();parent.postMessage({type:'argofab:shown',width:Math.max(d.scrollWidth||0,b.width),height:Math.max(d.scrollHeight||0,b.height),room:[innerWidth,innerHeight]},'*')};addEventListener('load',say);addEventListener('resize',say)})()</script>`;
    return at < 0 ? bytes : Buffer.from(text.slice(0, at) + line + text.slice(at));
  }
  if (kind !== '.html' && kind !== '.htm') return bytes;
  // A page that says its palette is given moon glass's page's side of it, as a prototype is (decision 0040).
  const text = servedPalette(bytes.toString('utf8'), brand.id);
  const at = text.toLowerCase().lastIndexOf('</body>');
  const line = whole ? SHOWN : SHOWN_SIZED;
  return Buffer.from(locked(at < 0 ? text + line : text.slice(0, at) + line + text.slice(at)));
}

/**
 * A prototype, served so that it is a page of no origin of its own, as it is in the panel's frame: sandboxed to run
 * its scripts and nothing more, and held to what it carries itself. It cannot fetch anything, reach the panel or its
 * API, or be framed by another page; opened alone in a tab, it is held the same. The one on show is given the storage
 * of its work (kept.ts) and may run an engine of its own; any other has a storage that begins empty and tells nobody.
 */
export function prototype(response: ServerResponse, html: string, { storage, pressed = false, runs = false }: { storage?: string; pressed?: boolean; runs?: boolean } = {}): void {
  response.writeHead(200, {
    ...(runs ? RUN_HEADERS : storage ? { ...FRAMED_HEADERS, 'content-security-policy': ENGINE_POLICY } : FRAMED_HEADERS),
    'content-type': 'text/html; charset=utf-8',
  });
  response.end(locked(withHelper(html) + (pressed ? PRESSES : ''), (storage ? storage + ENGINE : EMPTY_STORAGE) + OFFERS + (storage && !runs ? ALONG : '') + (pressed ? QUIET : '')));
}
