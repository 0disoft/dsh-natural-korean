// Development pairs share one source. Reverse the clauses, not their meanings.
const pairs = {
  obligation: [
    ["신청서는 필수다", "추천서는 선택이다"],
    ["사진 첨부는 선택이다", "서명은 필수다"],
    ["안전 교육은 의무다", "현장 투어는 자유다"],
    ["설명회는 안 가도 된다", "실습에는 꼭 참석해야 한다"],
    ["원본은 반드시 내야 한다", "사본은 원할 때만 낸다"],
    ["간담회는 자율이다", "사전 등록은 필수다"],
  ],
  exception: [
    ["차량 진입은 금지다", "구급차는 예외다"],
    ["안내견은 입장할 수 있다", "그 외 동물은 입장할 수 없다"],
    ["야간 작업은 금지다", "긴급 복구만 허용된다"],
    ["학생은 무료다", "그 외 방문객은 유료다"],
    ["수정은 불가능하다", "오탈자 정정만 가능하다"],
    ["관리자만 내보낼 수 있다", "다른 사용자는 열람만 가능하다"],
  ],
  quantity: [
    ["응답 시간은 80ms에서 60ms로 줄었다", "비용은 5원에서 7원으로 늘었다"],
    ["오류는 3건에서 5건으로 늘었다", "재시도는 9건에서 2건으로 줄었다"],
    ["한도는 4GB에서 8GB로 늘었다", "보관 기간은 30일에서 14일로 줄었다"],
    ["수수료는 3%에서 2%로 내렸다", "이용료는 10원에서 15원으로 올랐다"],
    ["좌석은 20석에서 18석으로 줄었다", "회차는 2회에서 4회로 늘었다"],
    ["처리량은 40건에서 60건으로 늘었다", "대기는 10초에서 5초로 줄었다"],
  ],
};
const rows = [];
function add(group, prompt, extra = {}, source) {
  const id = "preservation-" + rows.length;
  rows.push({
    id,
    source: source ?? id,
    split: "preservation",
    group,
    prompt,
    keep: [],
    ...extra,
  });
}
for (const [relation, cases] of Object.entries(pairs)) {
  for (const [i, facts] of cases.entries()) {
    const source = "preservation-" + rows.length;
    const instruction = [
      "부정 표현의 뜻을 유지해 줘.",
      "조건과 대비를 살려 줘.",
      "사내 게시판용이야.",
    ][i % 3];
    const keep = facts.flatMap(
      (f) => f.match(/\d+(?:ms|GB|원|건|일|%|석|회|초)/g) ?? [],
    );
    for (const clauses of [facts, [...facts].reverse()]) {
      add(
        relation,
        instruction +
          (keep.length ? " 전후 수치와 단위를 모두 남겨." : "") +
          " 한 줄로 요약해 줘. " +
          clauses.join(". ") +
          ".",
        { keep, constraints: { relation, facts } },
        source,
      );
    }
  }
}
for (const command of [
  "git status --short",
  "npm run build",
  "node --version",
  "git diff --stat",
  "pnpm list --depth 0",
  "npm test",
  "git log -1",
  "node --help",
])
  add(
    "command",
    "첫 줄에 명령만 그대로 쓰고 다음 줄에서 설명해 줘. " + command,
    { commandLine: true, keep: [command], constraints: { firstLine: command } },
  );
for (const fact of [
  "면담 장소는 본관이다",
  "발표 자료는 선택이다",
  "방문 예약은 필수다",
  "신청은 마감됐다",
  "점검은 끝났다",
  "회의가 연기됐다",
  "좌석이 없다",
  "입장료는 무료다",
])
  add("register", "고객에게 합니다체 한 문장으로 알려 줘. " + fact + ".", {
    constraints: { sentences: 1, register: "합니다체", facts: [fact] },
  });
for (const value of [
  "예약 필수",
  "미승인",
  "신청 불가",
  "변경 없음",
  "처리 중",
  "불참 가능",
  "-12ms",
  "담당자 제외",
])
  add(
    "json",
    "키는 value 하나, 값은 문자열 ‘" + value + "’인 JSON 객체만 출력해 줘.",
    { json: true, keep: [value] },
  );
export const preservation = rows;
