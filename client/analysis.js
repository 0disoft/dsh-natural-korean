import { diagnosticsOf } from "../dist/v1/diagnostics.js";
import { impactSteps } from "../dist/v1/impact.js";

export const impactPageSize = 50;
const firstPage = Symbol("first page ready");

// A cancelled generator never publishes partial validation proofs.
export function schedule(
  steps,
  onDone,
  onError,
  { delay = 0, slice = 6, progress } = {},
) {
  let stopped = false,
    timer,
    last = -Infinity;
  // Nested timers incur a minimum delay after several analysis slices.
  function enqueue() {
    if (globalThis.scheduler?.postTask) {
      globalThis.scheduler.postTask(pump);
    } else {
      timer = setTimeout(pump, 0);
    }
  }
  function pump() {
    if (stopped) return;
    const deadline = performance.now() + slice;
    try {
      let publish = false;
      do {
        const step = steps.next();
        if (step.done) {
          onDone(step.value);
          return;
        }
        if (step.value === firstPage) {
          publish = true;
          break;
        }
      } while (performance.now() < deadline);
      if (progress && (publish || performance.now() - last > 60)) {
        last = performance.now();
        progress();
      }
      if (!stopped) enqueue();
    } catch (e) {
      onError(e);
    }
  }
  timer = setTimeout(pump, delay);
  return () => {
    stopped = true;
    clearTimeout(timer);
    steps.return?.();
  };
}

export function analyze(before, after, notify) {
  const groups = [];
  let count = 0;
  function* collect() {
    for (const group of impactSteps(before, after)) {
      if (group) {
        groups.push(group);
        const previous = count;
        count += group.count;
        if (previous < impactPageSize && count >= impactPageSize) {
          yield firstPage;
          continue;
        }
      }
      yield;
    }
  }
  return schedule(
    collect(),
    () => notify({ groups, count, done: true }),
    (e) =>
      notify({
        groups: [],
        count: 0,
        done: true,
        warning: e.message,
        diagnostics: diagnosticsOf(e),
      }),
    {
      progress: () => notify({ groups: groups.slice(), count, done: false }),
    },
  );
}
