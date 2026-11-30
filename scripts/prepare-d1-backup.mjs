import { readFileSync, writeFileSync } from 'node:fs';

const INPUT_PATH = '.wrangler/tmp/remote-backup.sql';
const OUTPUT_PATH = '.wrangler/tmp/remote-backup.prepared.sql';

const TABLE_TIER = {
  d1_migrations: 0,
  admins: 0,
  login_attempts: 0,
  media: 0,
  sections: 0,
  site_visits: 0,
  outbound_clicks: 0,
  sessions: 1,
  admin_logins: 1,
  projects: 1,
  curated_resources: 1,
  project_stages: 2,
  sqlite_sequence: 4,
};

function splitSqlStatements(sql) {
  const statements = [];
  let start = 0;
  let mode = 'code';

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (mode === 'single') {
      if (ch === "'" && next === "'") i++;
      else if (ch === "'") mode = 'code';
    } else if (mode === 'double') {
      if (ch === '"' && next === '"') i++;
      else if (ch === '"') mode = 'code';
    } else if (mode === 'line_comment') {
      if (ch === '\n') mode = 'code';
    } else if (mode === 'block_comment') {
      if (ch === '*' && next === '/') { i++; mode = 'code'; }
    } else if (ch === "'") {
      mode = 'single';
    } else if (ch === '"') {
      mode = 'double';
    } else if (ch === '-' && next === '-') {
      i++;
      mode = 'line_comment';
    } else if (ch === '/' && next === '*') {
      i++;
      mode = 'block_comment';
    } else if (ch === ';') {
      const stmt = sql.slice(start, i + 1).replace(/^(?:\s|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/g, '').trim();
      if (stmt && stmt !== ';') statements.push(stmt);
      start = i + 1;
    }
  }
  return statements;
}

const tableNameFrom = (stmt, pattern) => (stmt.match(pattern)?.[1] ?? '').toLowerCase();
const tierOf = (name) => TABLE_TIER[name] ?? 3;

const rawSql = readFileSync(INPUT_PATH, 'utf8');
const pragmas = [];
const tables = [];
const dmls = [];
const indexes = [];

for (const stmt of splitSqlStatements(rawSql)) {
  if (/^(?:BEGIN(?:\s+TRANSACTION)?|COMMIT)\s*;$/i.test(stmt)) continue;
  if (/^PRAGMA\b/i.test(stmt)) pragmas.push(stmt);
  else if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(stmt)) indexes.push(stmt);
  else if (/^CREATE\s+TABLE\b/i.test(stmt)) {
    const name = tableNameFrom(stmt, /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["`\[]?([a-zA-Z0-9_]+)["`\]]?/i);
    if (name !== 'sqlite_sequence') tables.push({ tier: tierOf(name), stmt });
  } else {
    const name = tableNameFrom(stmt, /^(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|DELETE\s+FROM|UPDATE)\s+["`\[]?([a-zA-Z0-9_]+)["`\]]?/i);
    dmls.push({ tier: tierOf(name), stmt });
  }
}

tables.sort((a, b) => a.tier - b.tier);
dmls.sort((a, b) => a.tier - b.tier);

const output = [...pragmas, ...tables.map((x) => x.stmt), ...dmls.map((x) => x.stmt), ...indexes].join('\n');
writeFileSync(OUTPUT_PATH, `${output}\n`, 'utf8');
console.log(`Prepared ${tables.length} tables, ${dmls.length} data statements, ${indexes.length} indexes.`);