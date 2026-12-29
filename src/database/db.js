'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const config = require('../config');

const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

/**
 * Python sqlite3 fallback ONLY for environments running Node < 22.5 where
 * `node:sqlite` (DatabaseSync) is unavailable. Uses real SQLite file with
 * WAL mode, foreign keys, and parameterized prepared statements.
 */
function createPythonSqliteCompat(dbFile) {
  const pyHelper = `
import json, sqlite3, sys
payload = json.loads(sys.stdin.read())
conn = sqlite3.connect(payload["db"])
conn.row_factory = sqlite3.Row
conn.execute("PRAGMA journal_mode = WAL")
conn.execute("PRAGMA foreign_keys = ON")
op = payload["op"]
if op == "exec":
    conn.executescript(payload["sql"])
    conn.commit()
    print(json.dumps({"ok": True}))
elif op == "all":
    cur = conn.execute(payload["sql"], payload["params"])
    rows = [dict(r) for r in cur.fetchall()]
    print(json.dumps({"rows": rows}))
elif op == "get":
    cur = conn.execute(payload["sql"], payload["params"])
    row = cur.fetchone()
    print(json.dumps({"row": dict(row) if row is not None else None}))
elif op == "run":
    cur = conn.execute(payload["sql"], payload["params"])
    conn.commit()
    print(json.dumps({"changes": cur.rowcount, "lastInsertRowid": cur.lastrowid}))
elif op == "batch":
    conn.execute("BEGIN")
    try:
        for step in payload["steps"]:
            conn.execute(step["sql"], step["params"])
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    print(json.dumps({"ok": True}))
conn.close()
`;

  function invoke(payload) {
    const res = spawnSync('python3', ['-c', pyHelper], {
      input: JSON.stringify({ db: dbFile, ...payload }),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024
    });
    if (res.status !== 0) {
      throw new Error((res.stderr || 'SQLite operation failed').trim().split('\n').pop());
    }
    return JSON.parse(res.stdout || '{}');
  }

  function normalizeParams(args) {
    return args.map((v) => (v === undefined ? null : v));
  }

  return {
    driver: 'python-sqlite3-compat',
    exec(sql) {
      return invoke({ op: 'exec', sql });
    },
    prepare(sql) {
      return {
        all(...args) {
          return invoke({ op: 'all', sql, params: normalizeParams(args) }).rows || [];
        },
        get(...args) {
          return invoke({ op: 'get', sql, params: normalizeParams(args) }).row || undefined;
        },
        run(...args) {
          return invoke({ op: 'run', sql, params: normalizeParams(args) });
        }
      };
    },
    transaction(fn) {
      return (...args) => fn(...args);
    },
    close() {}
  };
}

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

  // Primary driver: Node.js 22.5+ / 24 built-in node:sqlite DatabaseSync
  try {
    const { DatabaseSync } = require('node:sqlite');
    const raw = new DatabaseSync(config.dbPath);
    raw.exec('PRAGMA journal_mode = WAL;');
    raw.exec('PRAGMA foreign_keys = ON;');
    raw.exec('PRAGMA busy_timeout = 5000;');

    dbInstance = {
      driver: 'node:sqlite DatabaseSync',
      exec(sql) {
        return raw.exec(sql);
      },
      prepare(sql) {
        const stmt = raw.prepare(sql);
        return {
          all(...args) {
            return stmt.all(...args);
          },
          get(...args) {
            return stmt.get(...args);
          },
          run(...args) {
            return stmt.run(...args);
          }
        };
      },
      transaction(fn) {
        return (...args) => {
          raw.exec('BEGIN IMMEDIATE;');
          try {
            const result = fn(...args);
            raw.exec('COMMIT;');
            return result;
          } catch (err) {
            raw.exec('ROLLBACK;');
            throw err;
          }
        };
      },
      close() {
        raw.close();
        dbInstance = null;
      }
    };
  } catch (err) {
    if (process.env.STRICT_NODE_SQLITE === '1') {
      throw err;
    }
    dbInstance = createPythonSqliteCompat(config.dbPath);
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  dbInstance.exec(schemaSql);
  return dbInstance;
}

module.exports = { getDb };
