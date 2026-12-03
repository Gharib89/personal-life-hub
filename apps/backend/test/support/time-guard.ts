// Finds system-time reads that ADR 0012 forbids outside the Clock adapters.
// A small tokenizer classifies every character as code, string text or comment.
// JS reads (Date.now() ...) are looked for in code only; SQL reads (now() ...) are
// looked for in string text only, since SQL lives in query strings. So a forbidden
// call that only appears in a comment, or a method named now() in code, is not flagged.
// Known limit: a regex literal containing a quote can confuse the tokenizer.

export type Finding = { rule: string; line: number };

type Mode = 'code' | 'string' | 'comment';

function scanTs(source: string): { code: string; strings: string } {
  let code = '';
  let strings = '';
  const emit = (ch: string, mode: Mode) => {
    const keep = ch === '\n';
    code += mode === 'code' || keep ? ch : ' ';
    strings += mode === 'string' || keep ? ch : ' ';
  };
  const templateDepths: number[] = [];
  let braceDepth = 0;
  let i = 0;
  const at = (n: number) => source.charAt(n);

  // Reads template text from i (just after a backtick or the `}` closing an interpolation).
  const templateText = () => {
    while (i < source.length) {
      if (at(i) === '\\') {
        emit(at(i), 'string');
        emit(at(i + 1), 'string');
        i += 2;
      } else if (at(i) === '`') {
        emit('`', 'code');
        i++;
        return;
      } else if (at(i) === '$' && at(i + 1) === '{') {
        emit('$', 'code');
        emit('{', 'code');
        i += 2;
        templateDepths.push(braceDepth);
        return;
      } else {
        emit(at(i), 'string');
        i++;
      }
    }
  };

  while (i < source.length) {
    const c = at(i);
    if (c === '/' && at(i + 1) === '/') {
      while (i < source.length && at(i) !== '\n') emit(at(i++), 'comment');
    } else if (c === '/' && at(i + 1) === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      while (i < stop) emit(at(i++), 'comment');
    } else if (c === "'" || c === '"') {
      emit(c, 'code');
      i++;
      while (i < source.length && at(i) !== c && at(i) !== '\n') {
        if (at(i) === '\\') emit(at(i++), 'string');
        emit(at(i++), 'string');
      }
      if (i < source.length) emit(at(i++), 'code');
    } else if (c === '`') {
      emit(c, 'code');
      i++;
      templateText();
    } else if (c === '}' && templateDepths.at(-1) === braceDepth) {
      templateDepths.pop();
      emit(c, 'code');
      i++;
      templateText();
    } else {
      if (c === '{') braceDepth++;
      if (c === '}') braceDepth--;
      emit(c, 'code');
      i++;
    }
  }
  return { code, strings };
}

function stripSqlComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/--[^\n]*/g, (m) => ' '.repeat(m.length));
}

const jsRules: [string, RegExp][] = [
  ['Date.now()', /(?<![\w$])Date\s*\.\s*now\s*\(/],
  // `new Date;` is valid JS; only `new Date(<argument>)` is allowed.
  ['new Date()', /new\s+Date(?![\w$])(?!\s*\(\s*[^\s)])/],
  ['Date()', /(?<![\w$.])Date\s*\(\s*\)/],
  ['Temporal.Now', /(?<![\w$])Temporal\s*\.\s*Now\b/],
];

const sqlRules: [string, RegExp][] = [
  // `Date.now()` quoted in a message is not SQL; `pg_catalog.now()` still is.
  ['now()', /(?<![\w$.])now\s*\(|pg_catalog\s*\.\s*now\s*\(/i],
  ['CURRENT_DATE', /(?<![\w$])current_date(?![\w$])/i],
  ['CURRENT_TIMESTAMP', /(?<![\w$])current_timestamp(?![\w$])/i],
  ['CURRENT_TIME', /(?<![\w$])current_time(?![\w$])/i],
  ['LOCALTIME', /(?<![\w$])localtime(?![\w$])/i],
  ['LOCALTIMESTAMP', /(?<![\w$])localtimestamp(?![\w$])/i],
  // Special date/time input strings in a time position: 'now'::timestamptz, timestamp 'now',
  // timestamp with time zone 'now', cast('now' as ...), default 'now'. The quotes may be
  // backslash-escaped, as SQL inside a single-quoted TS string is. A bare 'now' text value
  // (values ('now')) reads no time and is not flagged.
  [
    "'now' literal",
    /(?<![\w$])(?:timestamptz|timestamp|timetz|time|date)(?:\s+with(?:out)?\s+time\s+zone)?\s+\\?'(?:now|today|tomorrow|yesterday)\\?'|\\?'(?:now|today|tomorrow|yesterday)\\?'\s*::|(?<![\w$])cast\s*\(\s*\\?'(?:now|today|tomorrow|yesterday)\\?'\s+as(?![\w$])|(?<![\w$])default\s+\\?'(?:now|today|tomorrow|yesterday)\\?'/i,
  ],
  ['clock_timestamp()', /(?<![\w$])(clock|statement|transaction)_timestamp\s*\(/i],
];

function lineOf(text: string, index: number): number {
  return text.slice(0, index).split('\n').length;
}

function run(rules: [string, RegExp][], text: string, out: Finding[]) {
  for (const [rule, re] of rules) {
    const m = re.exec(text);
    if (m) out.push({ rule, line: lineOf(text, m.index) });
  }
}

export function findTimeReadsInTs(source: string): Finding[] {
  const { code, strings } = scanTs(source);
  const out: Finding[] = [];
  run(jsRules, code, out);
  run(sqlRules, strings, out);
  return out;
}

export function findTimeReadsInSql(source: string): Finding[] {
  const out: Finding[] = [];
  run(sqlRules, stripSqlComments(source), out);
  return out;
}
