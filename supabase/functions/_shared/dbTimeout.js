/** Bound a hung Supabase/Auth call so an edge request cannot sit for minutes. */

export const DB_TIMEOUT_MS = 10_000;

export class DbTimeoutError extends Error {
  constructor(message = 'db_timeout') {
    super(message);
    this.name = 'DbTimeoutError';
    this.code = 'db_timeout';
  }
}

export function isDbTimeout(err) {
  return !!err && (err.name === 'DbTimeoutError' || err.code === 'db_timeout');
}

export function withDbTimeout(promise, ms = DB_TIMEOUT_MS) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new DbTimeoutError()), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function wrapBuilder(builder, ms) {
  return new Proxy(builder, {
    get(target, prop, receiver) {
      if (prop === 'then') {
        return (resolve, reject) => withDbTimeout(Promise.resolve(target), ms).then(resolve, reject);
      }
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;
      return (...args) => {
        const result = value.apply(target, args);
        if (result && typeof result === 'object') return wrapBuilder(result, ms);
        return result;
      };
    },
  });
}

/** Proxy supabaseAdmin so from()/rpc() cannot hang past `ms`. */
export function timedAdmin(admin, ms = DB_TIMEOUT_MS) {
  return {
    from(table) {
      return wrapBuilder(admin.from(table), ms);
    },
    // Table-returning RPCs need order and range modifiers before the timeout starts.
    rpcQuery(fn) {
      return wrapBuilder(admin.rpc(fn, {}, { count: 'exact' }), ms);
    },
    rpc(fn, args) {
      return withDbTimeout(admin.rpc(fn, args), ms);
    },
  };
}
