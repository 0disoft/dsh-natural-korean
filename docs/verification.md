# v0.19.0 검증 기록

2026-12-17 Linux x64, Node.js 26.15.0과 pnpm 12.29.0에서 확인했습니다.

- 로컬 자동 테스트 27개가 통과했습니다. 수치 및 명령어 경계, 잘못된 설정 격리, 이전 버전 설정 변환, 평가 재개 조건과 입력 집합 분리를 검사했습니다.
- DSH 0.2.2-rc.5, 0.3.0-rc.2, 0.3.0-rc.3의 격리 프로필에서 패키지 설치와 제거, 명령 등록과 해제, 지침 조립을 확인했습니다. Linux Chrome에서 각 웹 화면의 말투를 해요체로 바꾸고 상세 화면을 다시 열어 확인했습니다. 0.3 계열은 하네스 skillsUrls 변환 경고가 있습니다. 다른 스키마 오류는 실패로 처리합니다.
- 기존 원격 CI의 pnpm 누락을 수정했습니다. 수정 후 Windows와 macOS는 미검증입니다.
- 사용자 추가 지침이 없는 일반 설정은 경량 87, 기본 274, 상세 374토큰입니다. 모드별 864개 프리셋 조합의 최대치는 각각 117, 274, 488토큰입니다. 사용자가 입력한 지침, 전체 모델 요청과는 구분해야 합니다.
- 프로젝트 500개를 등록한 로컬 표본 2,000회에서 범위 조회와 컴파일을 합친 p95는 같은 경로 약 0.0093ms, 다른 경로 약 0.018ms였습니다. 실행 환경에 따라 달라집니다.
- 실제 모델은 ACCOUNT_SIGN_IN_REQUIRED로 중단됐습니다. 합성 답변 1,500쌍으로 평가 도구의 동작만 확인했습니다. 실제 선호율, 의미 보존율, 경쟁 제품 대비 우위, 최적화에 따른 품질 변화는 측정하지 못했습니다.

## 재현

소스에서 npm ci 후 npm run verify -- 명령에 세 버전의 lib/bin.js 절대 경로를 나란히 전달합니다. 설치 검증은 임시 프로필에서 수행합니다. 웹 검사는 npm run web -- 하네스경로 패키지경로로 실행합니다. Chrome이 필요합니다. 참고 자료는 npm run upstream으로 별도 확인합니다.

토큰 수는 Python tokenizers 0.22.2와 [DeepSeek V4 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/main/tokenizer.json)의 tokenizer.json으로 측정했습니다. SHA-256은 8f9f37ca37fdc4f5fd36d5cf4d3b0e8392edb4e894fd10cc0d70b4957c8633cf입니다.

```sh
node benchmarks/combinations.mjs | python3 benchmarks/token-count.py tokenizer.json
node benchmarks/performance.mjs | python3 benchmarks/token-count.py tokenizer.json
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
