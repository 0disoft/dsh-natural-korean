export function evaluate(row, text) {
  if (typeof text !== "string" || !text.trim())
    throw Error("빈 응답 " + row.id);
  const missing = row.keep.filter((x) => !text.includes(x));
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
