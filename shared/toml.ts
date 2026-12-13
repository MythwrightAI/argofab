// A small reader of the TOML the agent writes for the wizard (a plan, a team): `[table]` and `[[array]]` headers, and
// `key = value` where a value is a "string" (with \" \\ \n \t), a number, true or false, or an array of strings on one
// line or over several. Comments and blank lines are skipped. Anything else is a sentence saying which line. Pure.

export type Value = string | number | boolean | string[];
export type Row = Record<string, Value>;

export interface Read {
  /** `[name]` tables. */
  tables: Record<string, Row>;
  /** `[[name]]` arrays of tables, in order. */
  arrays: Record<string, Row[]>;
}

const STRING = /^"((?:[^"\\]|\\.)*)"/;
const unescape = (raw: string) => raw.replace(/\\(.)/g, (_, one: string) => ({ n: '\n', t: '\t' })[one] ?? one);

function value(raw: string, where: string): Value {
  const text = raw.trim();
  const string = text.match(STRING);
  if (string && string[0].length === text.length) return unescape(string[1]!);
  if (/^-?\d+(\.\d+)?$/.test(text)) return Number(text);
  if (text === 'true' || text === 'false') return text === 'true';
  if (text.startsWith('[') && text.endsWith(']')) {
    const items: string[] = [];
    let rest = text.slice(1, -1).trim();
    while (rest) {
      const one = rest.match(STRING);
      if (!one) throw new Error(`${where}: an array holds "strings", separated by commas`);
      items.push(unescape(one[1]!));
      rest = rest.slice(one[0].length).trim().replace(/^,/, '').trim();
    }
    return items;
  }
  throw new Error(`${where}: a value is a "string", a number, true or false, or an array of "strings"`);
}

/** The lines of a text, an array written over several lines joined into its first (blank lines kept, so the
 *  numbers a problem names stay those of the file). */
function joined(text: string): string[] {
  const lines = text.split('\n');
  for (let at = 0; at < lines.length; at++) {
    const opens = lines[at]!.match(/^\s*[A-Za-z0-9_.-]+\s*=\s*\[(?:[^"\]]|"(?:[^"\\]|\\.)*")*$/);
    if (!opens) continue;
    for (let next = at + 1; next < lines.length; next++) {
      const part = lines[next]!.trim();
      lines[next] = '';
      if (part.startsWith('#')) continue;
      lines[at] += ` ${part}`;
      if (part.endsWith(']')) break;
    }
  }
  return lines;
}

export function readToml(text: string, file = 'the file'): Read {
  const read: Read = { tables: {}, arrays: {} };
  let row: Row | null = null;
  joined(text).forEach((line, index) => {
    const where = `${file}, line ${index + 1}`;
    const bare = line.trim();
    if (!bare || bare.startsWith('#')) return;
    const array = bare.match(/^\[\[\s*([A-Za-z0-9_.-]+)\s*\]\]$/);
    if (array) {
      row = {};
      (read.arrays[array[1]!] ??= []).push(row);
      return;
    }
    const table = bare.match(/^\[\s*([A-Za-z0-9_.-]+)\s*\]$/);
    if (table) {
      row = read.tables[table[1]!] ??= {};
      return;
    }
    const pair = bare.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+?)\s*(#[^"\]]*)?$/);
    if (!pair) throw new Error(`${where}: expected [table], [[array]] or key = value`);
    if (!row) row = read.tables[''] ??= {};
    row[pair[1]!] = value(pair[2]!, where);
  });
  return read;
}

/** A value written back as TOML. */
export function tomlValue(value: Value): string {
  const quote = (text: string) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t')}"`;
  if (Array.isArray(value)) return `[${value.map(quote).join(', ')}]`;
  return typeof value === 'string' ? quote(value) : String(value);
}
