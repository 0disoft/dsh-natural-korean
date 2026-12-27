// Rubric prompts for human reviewers, never automatic semantic verdicts.
export function meaningChecks({ constraints = {} }) {
  const { sentences, paragraphs, endQuestion, ...manual } = constraints;
  return manual;
}

export function evaluate(row, text) {
  if (typeof text !== "string" || !text.trim())
    throw Error("빈 응답 " + row.id);
  const contradictions = (row.forbid ?? []).filter((x) => text.includes(x));
  let valid = true;
  if (row.jsonAnswer) {
    try {
      const obj = JSON.parse(text);
      valid =
        typeof obj?.answer === "string" &&
        !!obj.answer.trim() &&
        Object.keys(obj).length === 1;
      if (valid) text = obj.answer;
    } catch {
      valid = false;
    }
  }
  if (row.json) {
    try {
      const obj = JSON.parse(text);
      valid = obj?.value === row.keep[0] && Object.keys(obj).length === 1;
    } catch {
      valid = false;
    }
  }
  // JSON escapes can encode the same value without its literal spelling.
  const literals = row.json && valid ? row.keep.slice(1) : row.keep;
  const missing = literals.filter((x) =>
    row.commandLine
      ? !text
          .split(/\r?\n/)
          .some((line) => line === x || line === "`" + x + "`")
      : !preserved(text, x),
  );
  return {
    missing,
    contradictions,
    valid,
    chars: [...text].length,
    signals: (
      text.match(/좋은 질문|결론적으로|도움이 되셨|시사하는 바|이 아니라/g) ||
      []
    ).length,
  };
}
function preserved(text, value) {
  const pathLike = /^\/?[a-zA-Z_][\w.-]*(?:\/[\w.-]+)+$/.test(value);
  for (
    let index = text.indexOf(value);
    index >= 0;
    index = text.indexOf(value, index + 1)
  ) {
    const left = text.slice(0, index),
      right = text.slice(index + value.length);
    if (/[a-zA-Z0-9_]$/.test(left) || /^[a-zA-Z0-9_]/.test(right)) continue;
    if (
      pathLike &&
      (/[./]$|\w-$/.test(left) || /^[./-]\w/.test(right))
    )
      continue;
    if (
      /\d/.test(value) &&
      (/[+−-]$|\d[.,:]$/.test(left) ||
        /^[.,:]\d/.test(right) ||
        (/\d$/.test(value) && /^(?:[%°]|[+-]\d)/.test(right)))
    )
      continue;
    if (
      /^(npm|git|pnpm|node|docker|go|cargo|python) /.test(value) &&
      (/^[ \t]*(?:[;&|<>]|--?|\w)/.test(right) || /^[ \t]+[.\/'"]/.test(right))
    )
      continue;
    return true;
  }
  return false;
}

export function regressed(a, b) {
  return (
    (a.valid && !b.valid) ||
    b.missing.some((x) => !a.missing.includes(x)) ||
    b.contradictions.some((x) => !a.contradictions.includes(x))
  );
}
