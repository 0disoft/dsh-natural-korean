export function evaluate(row, text) {
  if (typeof text !== "string" || !text.trim())
    throw Error("빈 응답 " + row.id);
  const missing = row.keep.filter((x) => !preserved(text, x));
  let valid = true;
  if (row.json) {
    try {
      const obj = JSON.parse(text);
      valid = obj?.value === row.keep[0] && Object.keys(obj).length === 1;
    } catch {
      valid = false;
    }
  }
  return {
    missing,
    valid,
    chars: [...text].length,
    signals: (
      text.match(/좋은 질문|결론적으로|도움이 되셨|시사하는 바|이 아니라/g) ||
      []
    ).length,
  };
}
function preserved(text, value) {
  for (
    let index = text.indexOf(value);
    index >= 0;
    index = text.indexOf(value, index + 1)
  ) {
    const left = text.slice(0, index),
      right = text.slice(index + value.length);
    if (/[a-zA-Z0-9_]$/.test(left) || /^[a-zA-Z0-9_]/.test(right)) continue;
    if (
      /\d/.test(value) &&
      (/[+−-]$|\d[.,:]$/.test(left) ||
        /^[.,:]\d/.test(right) ||
        (/\d$/.test(value) && /^(?:[%°]|[+-]\d)/.test(right)))
    )
      continue;
    if (
      /^(npm|git|pnpm|node) /.test(value) &&
      /^[ \t]*(?:[;&|<>]|--?|\w)/.test(right)
    )
      continue;
    return true;
  }
  return false;
}
