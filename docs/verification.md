# 버전별 검증 기록

## v1.9.0

2026-12-17 Linux x64, Node.js 26.15.0, pnpm 12.29.0 기준입니다.

- 41개 자동 테스트에 이전 버전의 회귀 사례와 v1 설정 검증, 규칙 충돌, 위임 격리, 실행 계획 재현, CLI 백업과 복원 검사가 포함됩니다.
- DSH 0.2.2-rc.5, 0.3.0-rc.2, 0.3.0-rc.3을 격리된 프로필에서 검사했습니다. 설치와 제거, Cordis 등록과 해제, 진단 명령, Chrome의 말투 저장과 이전 설정 복귀가 대상입니다. 0.3 계열의 skillsUrls 스키마 경고가 남아 있습니다.
- npm run transitions는 전체 Git 기록에서 v0.10, v0.19, v1.0~1.8 소스를 각각 빌드하고 대표 프로젝트·대화·규칙 제외 설정을 현재 버전과 비교합니다. 실제 사용자 설정을 가져오지 않습니다. 모든 호스트 조합에서 버전을 교체한 시험은 아닙니다.
- Flash 토크나이저로 사용자 추가 지침이 없는 기본 및 적응형 5,184개 조합을 확인했습니다. 가장 큰 조합은 경량 117, 기본 274, 상세 490토큰이었습니다. 모든 사용자 입력에 대한 과금 상한은 아닙니다.
- 로컬 500개 프로젝트, 2천 회 표본에서 범위 및 계획 조회 p95가 반복 경로 약 0.0022ms, 새 경로 약 0.031ms였습니다. 초기 문서 검증과 네트워크는 제외했습니다.
- Windows·macOS, 실제 하위 에이전트 업무 위임과 모델 품질은 별도 검증이 필요합니다. DeepSeek 요청은 ACCOUNT_SIGN_IN_REQUIRED로 중단됐습니다. 합성 평가 결과는 선호율로 보고하지 않으며 배포 기본값에 반영하지 않았습니다.

## 재현

소스에서 npm ci 후 npm run verify -- 명령에 세 버전의 lib/bin.js 절대 경로를 나란히 전달합니다. 설치 검증은 임시 프로필에서 수행합니다. 웹 검사는 npm run web -- 하네스경로 패키지경로로 실행합니다. Chrome이 필요합니다. 참고 자료는 npm run upstream으로 별도 확인합니다.

토큰 수는 Python tokenizers 0.22.2와 [DeepSeek V4 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/main/tokenizer.json)의 tokenizer.json으로 측정했습니다. SHA-256은 8f9f37ca37fdc4f5fd36d5cf4d3b0e8392edb4e894fd10cc0d70b4957c8633cf입니다.

```sh
node benchmarks/combinations.mjs | python3 benchmarks/token-count.py tokenizer.json
npm run bench
```

문구 변경 뒤 npm run build, python3 benchmarks/token-count.py tokenizer.json --generate, npm test 순으로 비용표를 갱신하세요.

## 모델 비교

300개 기본 질문에 문맥 조건을 네 가지씩 더해 총 1500개 입력을 구성했습니다. 같은 원 질문에서 나온 결과를 독립 표본으로 간주하지 않습니다. 아래 명령은 로그인된 DSH의 headless 프로필에서 모델을 실제로 호출합니다. 요청 횟수와 계정 사용량, 하네스 기록에 유의하세요. 먼저 1건으로 확인할 수 있습니다. NK_VALIDATE_ONLY=1을 설정하면 구성만 확인합니다.

```sh
node benchmarks/run.mjs "$DSH_BIN_JS" base 1500 base.json
node benchmarks/run.mjs "$DSH_BIN_JS" natural 1500 natural.json
node benchmarks/compare.mjs --full natural.json base.json
node benchmarks/blind.mjs natural.json base.json review
node benchmarks/score.mjs review
```

경쟁 플러그인은 FLUENT_ENTRY에 신뢰할 수 있는 dsh-fluent-korean의 index.js 경로를 지정하고 fluent로 실행합니다. 호환성 검증 전에는 비교 결과를 확정하지 않습니다. benchmarks/ablation.mjs는 규칙을 하나씩 제외한 비교용 본문을 생성합니다.

평가자는 review/rows.json만 읽고 의미와 조건, 한국어 자연스러움, 요청 형식을 비교하여 vote에 A, B 또는 tie를 기록합니다. 평가자별로 원본을 복사해서 사용하세요. score.mjs는 첫 파일의 승률을 무승부 포함 전체 표본으로 계산합니다. 자동 검사는 지정 문자열과 JSON 값의 보존 여부만 확인합니다. 의미가 같은지는 사람이 검토해야 합니다.


전체 집합 중 원 질문 240개와 그 변형은 개발용, 60개와 그 변형은 최종 평가용입니다. NK_SPLIT=development 또는 holdout을 지정하면 각각 최대 1200개 또는 300개만 사용합니다. 원 질문에 비슷한 유형과 문장 틀이 있어 완전히 독립적인 표본이라는 의미는 아닙니다.

출력 파일 뒤에 공급자, 모델, 제외할 규칙 ID 순서로 인수를 추가할 수 있습니다. 같은 조건과 경로로 다시 실행하면 완료한 응답을 건너뜁니다. 설정 해시 파일도 함께 유지하세요. 규칙을 제외하면 개발·상세 문체를 사용하므로 대조군에는 NK_DETAIL=1을 지정하세요. 새 규칙을 시험할 때는 해당 문체에 실제 적용되는지 먼저 확인하세요.

node benchmarks/regression.mjs 이전.json 이후.json은 새로 생긴 원문 누락과 형식 오류가 있으면 실패합니다. score.mjs에 평가 폴더 뒤로 평가자별 파일명을 나열하면 평가자별 분야 통계와 전원 일치율을 출력합니다. 승률은 원 질문별 승률의 평균이고 구간은 원 질문 묶음 기준 정규 근사입니다. 작은 표본이나 극단적인 승률에서는 구간을 과신하지 마세요.


## 규칙 변형 실험

node benchmarks/ablation.mjs technical deepseek-flash로 단일·두 규칙 제외와 문구 길이 변형별 설정과 계획을 만듭니다. 각 항목의 config만 파일로 저장하고 NK_CONFIG에 지정하면 해당 설정으로 비교합니다. NK_SPLIT=development로 개발 집합을 사용하세요. benchmarks/effects.mjs는 style, model, results를 담은 JSON을 읽습니다. results의 각 키는 실험 이름이고 값은 planId와 ratings(문항 ID별 0~1 평가값)를 가집니다. 동일한 개발 입력과 계획 ID만 비교합니다. v1.23부터 수동 점수는 평균과 규칙 간 상호작용을 탐색하는 용도로만 사용합니다. 후보 선정에는 아래 블라인드 평가 기록이 필요합니다.

## 1.19 통합 검사

npm run audit-release -- 명령에 세 호스트의 lib/bin.js 경로를 전달합니다. Chrome이 필요합니다. NK_PERF_GATE=1이면 반복 조회 p95 0.01ms, 부분 변경 중앙값 30ms와 규모별 검증 시간 목표를 검사합니다. NK_PYTHON과 NK_TOKENIZER로 Python 실행 파일과 고정 토크나이저 경로를 지정하면 개인 지침을 포함한 10,368개 조합의 실제 토큰을 검사합니다. .local/verification.json에 테스트, 패키지 해시, 호스트, 웹, 성능, 비용, 전환, 참고 프로젝트 결과가 기록됩니다. scripts/versions.json의 기준 커밋은 package.json 버전과 대조합니다. 다음 마이너 버전을 시작할 때 직전 버전의 커밋을 추가하세요.

NK_VALIDATE_ONLY=1은 남은 호출 수와 구성을 확인하며 인증을 보증하지 않습니다. 실제 실행은 먼저 한 건으로 로그인과 응답을 확인하세요. NK_SPLIT=contrast는 별도 반례 12건입니다. 평가용 설정은 범위에 따라 변하지 않는 전역 설정으로 준비하세요. blind.mjs와 regression.mjs는 응답 옆의 .meta.json을 요구합니다. NK_BEFORE와 NK_AFTER를 함께 지정하면 통합 검사에도 원문 및 형식 비교가 포함됩니다. 응답, 설정, 비교 키는 로컬에서 보호하세요.

새 블라인드 평가 폴더에는 protocol.json도 필요합니다. 평가자에게는 rows.json만 전달합니다. vote는 필수이며 criteria의 자연스러움, 의미, 형식, 말투, 기술 용어는 평가할 항목마다 모두 A, B 또는 tie로 채웁니다. score.mjs는 입력 본문과 모델·호스트·데이터셋 및 계획 해시를 검증하고 원 질문 단위로 2천 회 재표집한 구간과 평가자 일치율을 냅니다. 작은 집합의 결과는 참고용입니다. 후보의 최종 반영은 사람이 결정합니다.

## v1.21 변경 분석 성능

npm run bench는 전역 설정, 상위 경로, 단일 세션을 변경하고 첫 50개 및 전체 결과의 계산 시간을 다섯 번 측정해 중앙값을 출력합니다. NK_PERF_GATE=1이면 첫 페이지 100ms, 전역 및 상위 변경 250ms, 세션 변경 30ms 기준을 적용합니다. 웹 검사는 1만 조합 문서를 입력해 요약이 표시되는 프레임까지의 시간과 50ms 이상 장기 작업을 기록하고 101번째 이후 범위로 이동합니다. 브라우저 측정에는 렌더링과 기기 부하가 포함됩니다.

## v1.23 비교 실험과 규칙 선정

저장소에서 npm run build 후 실행합니다. benchmarks/experiment.json은 개발 집합의 원 질문 30개를 분야별로 돌아가며 고릅니다. 모든 비교군이 같은 제공자와 모델, 문항을 사용합니다. 원 질문을 소진한 뒤에만 변형을 추가합니다.

```sh
DSH_BIN_JS="$(readlink -f "$(which dsh)")"
node benchmarks/experiment.mjs "$DSH_BIN_JS" benchmarks/experiment.json .local/dev
```

기본 동작은 사전 검사입니다. 로그인과 과금을 확인한 뒤에만 명령 끝에 --execute를 추가하세요. maxCalls는 이번 실행에서 새로 시작할 문항별 DSH 요청 수를 제한합니다. 내부 재시도나 과금액은 제한하지 않습니다. 같은 명령을 다시 실행하면 저장된 답변을 건너뜁니다. 기존 결과의 설정, 호스트, 계획, 문항이 달라지면 새 폴더가 필요합니다. 한 폴더에서 여러 실행을 동시에 시작하지 마세요.

제품 간 비교는 arms를 다음처럼 바꿀 수 있습니다. entry와 config는 실행 디렉터리 기준이며 신뢰하는 로컬 코드만 지정합니다. 이전 패키지는 해당 버전의 API로 계획을 만듭니다. 외부 비교군에는 score.mjs를 사용합니다.

```json
[
  { "id": "base", "variant": "base" },
  { "id": "fluent", "variant": "fluent", "entry": ".local/fluent/dist/index.js" },
  { "id": "v1193", "variant": "natural", "entry": ".local/v1193/package/dist/index.js" },
  { "id": "current", "variant": "natural" }
]
```

규칙을 비교할 때는 예제 계획의 all과 후보 하나를 사용합니다. 두 응답 파일이 완성되면 다음 명령으로 평가표를 만듭니다.

```sh
node benchmarks/blind.mjs .local/dev/baseline.json .local/dev/compact.json .local/dev-review
```

평가자는 rows.json을 각각 복사해 vote와 naturalness, meaning, format, technical을 모두 채웁니다. tone은 선택입니다. 평가 결과를 평가 폴더에 저장하고 다음 내용을 .local/selection.json으로 작성한 뒤 `node benchmarks/effects.mjs .local/selection.json`을 실행합니다.

```json
{
  "candidate": "grammar:compact",
  "style": "technical",
  "model": "deepseek-flash",
  "development": { "dir": ".local/dev-review", "files": ["one.json", "two.json"] }
}
```

- 후보 승리는 +1, 무승부는 0, 패배는 -1로 계산합니다. 평가자와 변형 질문을 원 질문별로 평균한 뒤 원 질문마다 같은 가중치를 줍니다. 종합과 자연스러움 모두 원 질문 30개 이상, 평균 차이 0.05 이상, 부트스트랩 95% 구간 하한이 0보다 커야 합니다. 여러 후보를 탐색한 결과는 확정적인 통계 증거로 해석하지 마세요.
- 의미·형식·기술 표현에서 한 표라도 후보가 지거나, 보존 문자열·명령어·JSON 검사에서 새 오류가 생기거나, 지침 비용이 증가하면 blocked로 표시합니다. 두 계획의 조립 증거가 없거나 다를 때도 보류합니다.
- needs-holdout이면 후보를 고정하고 같은 계획에서 split을 holdout, limit을 300, maxCalls를 두 비교군 기준 600으로 바꿔 별도 폴더에서 평가합니다. selection.json에 development와 같은 형식으로 holdout을 추가해 다시 실행하세요. 동일 모델·제공자·호스트와 동일 계획 쌍으로 최종 300문항까지 통과한 review 상태도 자동 적용되지 않습니다. 최종 집합을 반복해서 후보 탐색에 쓰지 마세요.
- 임시 관찰 플러그인은 DSH의 system-prompt/assemble 이벤트에서 한국어 섹션의 해시와 관측 가능한 모델 정보를 읽습니다. .assembly.json에 응답 해시와 계획 ID를 함께 기록합니다. 이후의 프롬프트 변경과 제공자에게 실제 전달된 내용은 확인할 수 없습니다. 체크섬은 실수로 파일을 섞거나 변경한 경우를 검출하며 평가자 신원을 인증하지 않습니다.
