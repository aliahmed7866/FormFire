// The business layer uses Node SQLite's small synchronous statement interface.
// This adapter preserves that interface and uses Cloudflare's atomic transactions.
export function durableDatabase(storage: DurableObjectStorage) {
  const sql = storage.sql;
  return {
    exec(query: string) {
      sql.exec(query).toArray();
    },
    prepare(query: string) {
      return {
        get(...args: any[]) {
          return sql.exec(query, ...args).toArray()[0];
        },
        all(...args: any[]) {
          return sql.exec(query, ...args).toArray();
        },
        run(...args: any[]) {
          sql.exec(query, ...args).toArray();
          return sql
            .exec('SELECT changes() AS changes, last_insert_rowid() AS lastInsertRowid')
            .one();
        },
      };
    },
    transactionSync(fn: () => any) {
      return storage.transactionSync(fn);
    },
    close() {},
  };
}
