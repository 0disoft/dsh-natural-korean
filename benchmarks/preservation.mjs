import { preparePair } from "./rule-pair.mjs";
import { preservation } from "./datasets/preservation.mjs";
export const candidate =
  "요약도 대상별 필수·선택·예외, 부정·조건·증감·비교 방향, 인용 코드 명령 수치 단위 송수신자 소유자 상태명 요청한 대비 유지. 부정·사실·약속 추가 금지. JSON/YAML/CSV만";
export function prepare() {
  return preparePair({
    rule: "preservation",
    candidate,
    split: "preservation",
    limit: preservation.length,
  });
}
if (import.meta.main) console.log(await prepare());
