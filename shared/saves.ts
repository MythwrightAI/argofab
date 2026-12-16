// What a prototype may offer the person to save (argofab-81, decision 0046): the kinds, in this one place, each by its
// ending with what it is called. A kind not here is refused: what a system would run or open as a page is left out on
// purpose, SVG with it, and so is whatever nobody thought of. Plain values and one pure function.

/** Each ending that may be saved: what it is, in words. */
export const SAVES: Readonly<Record<string, string>> = {
  json: 'a JSON file',
  csv: 'a table (CSV)',
  tsv: 'a table (TSV)',
  txt: 'a text file',
  md: 'a Markdown file',
  toml: 'a TOML file',
  yaml: 'a YAML file',
  wgsl: 'a shader (WGSL)',
  glsl: 'a shader (GLSL)',
  png: 'a picture (PNG)',
  jpg: 'a picture (JPEG)',
  jpeg: 'a picture (JPEG)',
  webp: 'a picture (WebP)',
  gif: 'a picture (GIF)',
  wav: 'a sound (WAV)',
  mp3: 'a sound (MP3)',
  ogg: 'a sound (Ogg)',
  mid: 'a MIDI file',
  mp4: 'a film (MP4)',
  webm: 'a film (WebM)',
  glb: 'a 3D model (GLB)',
  gltf: 'a 3D model (glTF)',
  obj: 'a 3D model (OBJ)',
  stl: 'a 3D model (STL)',
};

/** The largest, in bytes. */
export const MOST_SAVED = 20 * 1024 * 1024;

/** The names Windows keeps for itself, whatever ending they have. */
const KEPT_BY_WINDOWS = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

export type Offer = { name: string; kind: string; size: string } | { refused: string };

export const sizeSaid = (bytes: number) => (bytes < 1024 ? `${bytes} bytes` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`);

/**
 * A name in plain letters, as the person is shown it: an accent let go, any other letter or sign written as "-", several
 * together as one, none at either end, and `export` where nothing is left. One ending is left: a dot before it is
 * written as "-" too ("my-kernel.kernel.txt" is "my-kernel-kernel.txt", and "x.exe.txt" is "x-exe.txt", a text), but in a
 * number ("run-1.2.csv"). What makes a path, and what is not seen, is left as it is, for the checks to refuse.
 */
function plain(given: string): string {
  const name = given
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^A-Za-z0-9 _.\-/\\:\p{Cc}\p{Cf}]/gu, '-')
    .replace(/-{2,}/g, '-');
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return name;
  const [first, ...rest] = name.slice(0, dot).split('.');
  // A dot at its start, or two together, is no ending: left for the checks.
  if (!first || rest.includes('')) return name;
  const stem = rest.reduce((said, part) => `${said}${/^[0-9]+$/.test(part) ? '.' : '-'}${part}`, first);
  return `${stem.replace(/-{2,}/g, '-').replace(/^[- ]+|[- ]+$/g, '') || 'export'}${name.slice(dot)}`;
}

/** An offer of a file as the panel asks of it, or why it is refused: the name made plain, then every check on that. */
export function offerOf(given: unknown, bytes: number): Offer {
  const name = plain(typeof given === 'string' ? given.slice(0, 1_000) : '');
  if (!/^[A-Za-z0-9][A-Za-z0-9 _.-]{0,119}$/.test(name) || /[. ]$|\.\.| {2}/.test(name)) return { refused: 'It offered a file with a name that is no plain file name, so it is not saved.' };
  const [stem, ...parts] = name.split('.');
  const ending = (parts.pop() ?? '').toLowerCase();
  if (!Object.hasOwn(SAVES, ending)) return { refused: `It offered "${name}", which is not a kind a prototype may save.` };
  if (KEPT_BY_WINDOWS.test(stem!.trim())) return { refused: `It offered "${name}", a name some systems keep for themselves, so it is not saved.` };
  if (bytes > MOST_SAVED) return { refused: `It offered "${name}", which is ${sizeSaid(bytes)}; a prototype saves at most ${sizeSaid(MOST_SAVED)}.` };
  return { name, kind: SAVES[ending]!, size: sizeSaid(bytes) };
}
