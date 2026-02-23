import initSqlJs from 'sql.js';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dataDir = join(__dirname, '../../data');
const dbPath = process.env.DB_PATH || join(dataDir, 'ewallet.sqlite');

function positionalToNamed(sql, params) {
  let i = 0;
  const named = {};
  const newSql = sql.replace(/\?/g, () => {
    i++;
    named['$' + i] = params[i - 1];
    return '$' + i;
  });
  return { sql: newSql, params: named };
}

let _db = null;
let _wrapped = null;
let _inTransaction = false;

function wrapDb(db) {
  function save() {
    if (_inTransaction) return;
    try {
      if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
      const data = db.export();
      writeFileSync(dbPath, Buffer.from(data));
    } catch (e) {
      console.error('Failed to persist database:', e.message);
    }
  }

  return {
    prepare(sql) {
      return {
        run(...args) {
          const { sql: s, params } = positionalToNamed(sql, args);
          db.run(s, params);
          save();
          const res = db.exec('SELECT last_insert_rowid() AS id');
          const id = res[0]?.values?.[0]?.[0];
          const numId = id != null && !Number.isNaN(Number(id)) ? Number(id) : undefined;
          return { lastInsertRowid: numId };
        },
        get(...args) {
          const { sql: s, params } = positionalToNamed(sql, args);
          const stmt = db.prepare(s);
          stmt.bind(params);
          const row = stmt.step() ? stmt.getAsObject() : null;
          stmt.free();
          return row;
        },
        all(...args) {
          const { sql: s, params } = positionalToNamed(sql, args);
          const stmt = db.prepare(s);
          stmt.bind(params);
          const rows = [];
          while (stmt.step()) rows.push(stmt.getAsObject());
          stmt.free();
          return rows;
        },
      };
    },
    exec(sql) {
      db.run(sql);
    },
    transaction(fn) {
      _inTransaction = true;
      db.run('BEGIN TRANSACTION');
      try {
        fn();
        db.run('COMMIT');
        _inTransaction = false;
        save();
      } catch (e) {
        _inTransaction = false;
        db.run('ROLLBACK');
        throw e;
      }
    },
  };
}

export async function initDatabase() {
  const SQL = await initSqlJs();
  if (existsSync(dbPath)) {
    const buf = readFileSync(dbPath);
    _db = new SQL.Database(buf);
  } else {
    _db = new SQL.Database();
  }
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf8');
  _db.run(schema);
  _wrapped = wrapDb(_db);
  return _wrapped;
}

export function getDb() {
  if (!_wrapped) throw new Error('Database not initialized. Call await initDatabase() first.');
  return _wrapped;
}
