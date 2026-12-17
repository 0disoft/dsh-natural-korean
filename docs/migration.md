# v1 이전과 복구

## 안전하게 옮기기

1. 사용하던 패키지와 전체 하네스 프로필의 백업을 보관합니다. 아래 도구에는 플러그인 설정만 담은 JSON을 전달합니다. 하네스 전체 YAML은 입력할 수 없습니다.
2. 패키지의 natural-korean 명령 또는 소스 빌드 뒤 node dist/diagnostics/cli.js를 사용합니다. --out 파일이 있으면 덮어쓰지 않습니다. 생략하면 표준 출력에 표시합니다.
3. 새 문서의 프로젝트별 결과와 미인식 ID(unmapped)를 확인하세요. 실제 프로필에는 웹의 설정 문서 (JSON)에 붙여 넣고 적용해야 합니다. CLI가 실행 중인 하네스를 수정하지 않습니다.

```sh
natural-korean migrate old.json --out next.json
natural-korean validate next.json
natural-korean preview next.json --cwd /work/example --session sample
natural-korean export-profile next.json --cwd /work/example --out profile.json
natural-korean archive next.json --out backup.json
natural-korean receipt next.json --out plan.json
natural-korean replay next.json --with plan.json
natural-korean diff next.json --with edited.json
natural-korean restore backup.json --with edited.json --out restored.json
natural-korean compat next.json --target 1.0 --out compatible.json
```

preview는 개인 지침을 포함할 수 있습니다. export-profile은 개인 지침과 경로를 기본 제외하고 고급 설정의 profiles 안에 넣을 단일 항목을 출력합니다. receipt는 본문을 포함하지 않지만 해시와 일부 메타데이터를 포함합니다. replay에는 같은 설정과 같은 범위, 같은 규칙 묶음이 필요합니다.

v0의 rule_*가 true이면 prefer, false이면 off입니다. disabled 목록이 우선합니다. children의 동일은 local이며 부모 위임으로 자동 변경되지 않습니다. extra는 필수 지침으로 변환됩니다. 예산 초과 시 원본을 그대로 보존하고 별도 사본에서 지침을 정리하거나 v1 문서의 budget.maxTokens를 조정하세요. 구문이 잘못된 scopes와 잘못된 필드는 먼저 고쳐야 합니다.

## 복귀

- 직전 설정은 웹에서 불러올 수 있습니다. 이전 문서가 없거나 다른 규칙 묶음이면 해당 백업과 이전 패키지를 사용하세요.
- archive는 설정 전체와 규칙 묶음의 식별자 및 체크섬을 보관합니다. 실행 파일은 포함하지 않습니다. restore는 같은 묶음에서만 작동하며 --with 현재.json을 지정하면 두 리비전보다 큰 번호로 복구합니다. 체크섬은 우발적인 변경을 확인하며 전자서명이 아닙니다.
- compat는 대상 버전이 읽지 못하는 새 기능을 발견하면 중단합니다. 과거 버전의 실행 결과가 완전히 같다고 보장하지 않습니다. 0.x로 돌아가려면 v1에서 새로 지정한 옵션을 억지로 변환하지 않고 원래 패키지와 원본 설정을 함께 복원하세요.

## 공개 API

```js
import { validateConfig, resolveProfile, compilePlan, renderPrompt, inspect } from 'dsh-natural-korean'
const config = validateConfig({schemaVersion: 1})
const profile = resolveProfile(config, {cwd: '/work', id: 'sample'})
const plan = compilePlan(profile)
const text = renderPrompt(plan)
const report = inspect(plan)
```

parseConfig는 형식과 경로를 검사합니다. validateConfig는 알려진 범위 조합과 하위 설정을 검사합니다. 사용하지 않는 프로필은 참조와 충돌을 검사하고 구체적 비용은 해당 프로필을 사용하는 범위에서 확인합니다. inspect의 두 번째 인수로 실제 조립 결과를 제공하면 preview, assembled, mismatch, disabled, invalid를 구분합니다. delivery는 요청 전송을 관측할 근거가 없어 unknown으로 남습니다. 패키지의 ./schema.json은 입력 구조용이며 경로·예산·의존 관계는 런타임 검증도 필요합니다.

## 작업 연결과 공유

```sh
natural-korean bind-task next.json --task reviewer --profile reviewer --out bound.json
natural-korean preview bound.json --task reviewer --origin subagent
natural-korean share-preview bound.json --task reviewer
natural-korean unbind-task bound.json --task reviewer --out unbound.json
natural-korean check-archive backup.json --with next.json
```

미리보기에는 실행 중인 부모의 메모리가 없으므로 현재 범위만 해석합니다. check-archive의 compatible과 reason을 확인한 뒤 restore를 실행하세요. contextual 실험 문구는 1.14 이상에서만 읽을 수 있습니다.

## v1.20 변경 진단

`natural-korean impact next.json --with edited.json`과 공개 함수 `impactDetails(before, after)`는 등록한 전체 범위를 확인합니다. effects의 main과 subagent는 각각 기본 실행과 하위 실행입니다. output은 조립할 문구가 바뀌고, settings는 설정이나 출처만 바뀌며, potential은 현재 적용되지 않는 변경입니다. conditional은 부모 세션에 따라 결과가 달라질 수 있다는 뜻입니다. 실제 모델 전달 여부는 확인하지 않습니다. 기존 impact는 잠재 변경만 있는 범위를 제외합니다.

`natural-korean diff next.json --with edited.json --cwd /work/example`은 선택한 범위만 비교합니다. 각 changes 항목의 kinds에서 added, removed, content, cost, source, order, variant, reason을 확인할 수 있습니다. 변경된 개인 지침의 ID는 표시되므로 공유 전에 확인하세요. 문구와 항목별 해시는 비교 결과에 포함하지 않습니다.

sources는 현재 유효한 출처만 담고 trace는 상속 해제 시 clear: 뒤에 해제한 범위를 기록합니다. 실행 기록 형식과 설정 스키마는 유지됩니다.

### v1.24

기존 설정과 백업의 규칙 묶음 ID는 유지됩니다. experiment.variants에서 nuance를 지정한 백업은 실험 문구와 비용까지 포함한 별도 묶음으로 기록합니다. v1.23 이하에서 해당 문구를 해석할 수 없으므로 호환성 검사가 변환을 거부합니다. 실험 전 백업을 복원한 뒤 이전 버전으로 돌아가세요.
