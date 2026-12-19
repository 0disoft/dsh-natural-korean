// Use an isolated Harness profile with the Korean settings editor open.
export function settingsWorkload(projects, iteration) {
  return {
    schemaVersion: 1,
    defaults: { length: iteration % 2 ? "short" : "long" },
    projects: Object.fromEntries(
      Array.from({ length: projects }, (_, i) => [
        "/p" + i,
        { glossary: [{ term: "Term" + i, translation: "용어" + i }] },
      ]),
    ),
  };
}

export async function measureSettings(editor, samples = 30) {
  if (!Number.isSafeInteger(samples) || samples < 1)
    throw Error("Invalid sample count");
  const reports = [];
  for (const n of [0, 100, 500]) {
    const timings = [];
    for (let i = 0; i < samples + 4; i++) {
      const data = await editor.evaluate(
        (el, { draft, n }) =>
          new Promise((resolve, reject) => {
            const root = el.closest("section");
            const summary = () =>
              [...root.querySelectorAll("summary")].find((s) =>
                s.textContent.includes("변경되는 범위"),
              );
            const prior = summary();
            let first, complete, available;
            const observer = new MutationObserver(() => {
              const node = summary();
              if (!node || node === prior) return;
              const elapsed = performance.now() - start;
              available ??= elapsed;
              const box = node.parentElement;
              if (!box.open) node.click();
              if (
                box.querySelectorAll(":scope > details").length ===
                Math.min(n + 1, 50)
              )
                first ??= elapsed;
              if (
                !node.textContent.includes("계산 중") &&
                node.textContent.includes(" " + (n + 1) + "곳")
              )
                complete ??= elapsed;
              if (first !== undefined && complete !== undefined) {
                observer.disconnect();
                clearTimeout(timer);
                resolve({ available, first, complete });
              }
            });
            const timer = setTimeout(() => {
              observer.disconnect();
              reject(
                Error("Scope benchmark timeout " + summary()?.textContent),
              );
            }, 10000);
            observer.observe(root, {
              childList: true,
              subtree: true,
              characterData: true,
            });
            const start = performance.now();
            Object.getOwnPropertyDescriptor(
              HTMLTextAreaElement.prototype,
              "value",
            ).set.call(el, draft);
            el.dispatchEvent(new Event("input", { bubbles: true }));
          }),
        { draft: JSON.stringify(settingsWorkload(n, i)), n },
      );
      if (i >= 4) timings.push(data);
    }
    const percentile = (key, p) =>
      +timings
        .map((r) => r[key])
        .sort((a, b) => a - b)
        [Math.ceil(p * samples) - 1].toFixed(2);
    const report = {
      n,
      samples,
      median: percentile("first", 0.5),
      available95: percentile("available", 0.95),
      first95: percentile("first", 0.95),
      complete95: percentile("complete", 0.95),
    };
    reports.push(report);
    console.log(JSON.stringify(report));
  }
  return reports;
}

// Time disposal inside the first progress callback, then finish a replacement.
if (import.meta.main) {
  const { analyze } = await import("../client/analysis.js");
  const { validateConfig } = await import("../dist/v1/validation.js");
  const before = validateConfig({ schemaVersion: 1 });
  const large = validateConfig(settingsWorkload(500, 0));
  for (const n of [0, 100, 500]) {
    const replacement = validateConfig(settingsWorkload(n, 1));
    const times = [];
    let peakGroups = 0,
      stale = 0;
    for (let i = 0; i < 104; i++) {
      await new Promise((resolve, reject) => {
        let cancelled = false;
        const cancel = analyze(before, large, (state) => {
          if (cancelled) {
            stale++;
            return;
          }
          if (state.done) return reject(Error("No intermediate update"));
          cancelled = true;
          const start = performance.now();
          cancel();
          if (i >= 4) times.push(performance.now() - start);
          analyze(before, replacement, (next) => {
            peakGroups = Math.max(peakGroups, next.groups.length);
            if (!next.done) return;
            if (next.count !== n + 1)
              return reject(Error("Incomplete replacement"));
            resolve();
          });
        });
      });
    }
    if (stale) throw Error("Stale updates: " + stale);
    console.log(
      JSON.stringify({
        n,
        cancel95: times.sort((a, b) => a - b)[94],
        peakGroups,
        stale,
      }),
    );
  }
}
