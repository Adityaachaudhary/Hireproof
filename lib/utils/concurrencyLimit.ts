/**
 * Minimal concurrency limiter: `const limit = createLimiter(2); await
 * limit(() => doThing())`. Replaces the p-limit package, which pulled in
 * a subpath import (`#async_hooks`) that broke tsx's tsconfig-paths
 * resolver hook under Node 22 in this project's setup (repro'd via
 * `npx tsx` throwing `ERR_INVALID_URL_SCHEME` on any file importing
 * p-limit) — this would have silently broken the mandatory batch CLI.
 * A hand-rolled limiter this small isn't worth a dependency anyway.
 */
export function createLimiter(concurrency: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  const runNext = () => {
    if (active >= concurrency || queue.length === 0) return;
    active += 1;
    const next = queue.shift();
    next?.();
  };

  return function limit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      queue.push(() => {
        fn()
          .then((value) => {
            active -= 1;
            resolve(value);
            runNext();
          })
          .catch((err) => {
            active -= 1;
            reject(err);
            runNext();
          });
      });
      runNext();
    });
  };
}
