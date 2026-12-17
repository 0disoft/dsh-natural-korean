# v0.10.0 검증 기록

2026-12-17 Linux x64, Node.js 26.15.0에서 확인했습니다.

- 로컬 자동 테스트 14개가 통과했습니다. 실제 Cordis의 등록과 해제, 전체 프롬프트 대체, 세션 격리, 설정 복구, 평가 도구의 오류 탐지를 포함합니다.
- DSH 0.2.2-rc.5, 0.3.0-rc.2, 0.3.0-rc.3 각각에서 별도 프로필에 설치하고 설정 스키마, 패키지의 실제 SystemPrompt 조립, 비활성화, 재등록, 제거를 확인했습니다. 0.3 두 버전의 스키마 출력은 skillsUrls 변환 경고와 종료 코드 1을 반환합니다. 검증기는 이 경고를 별도로 처리하고 출력 JSON과 플러그인 항목을 확인합니다. 0.2 웹 프로필 전체 스키마에서는 플러그인 없이도 Loader 오류가 발생했습니다. 웹 설정 화면 조작과 Windows, macOS 실행은 확인하지 못했습니다.
- 사용자 지침이 없는 일반 설정에서 경량 104, 기본 236, 상세 329토큰이었습니다. 기본 설정의 캐시가 채워진 컴파일 함수만 1만 회 측정한 p95는 0.0021ms였습니다. 전체 요청 시간이나 사용자 설정을 포함한 상한이 아닙니다.
- 실제 deepseek-account 요청은 ACCOUNT_SIGN_IN_REQUIRED로 중단됐습니다. 품질, 의미 보존율, 경쟁 제품 대비 선호율과 v1.0 진입 기준은 미검증입니다.

## 재현

소스에서 npm ci 후 npm run verify -- 명령에 세 버전의 lib/bin.js 절대 경로를 나란히 전달합니다. 설치 검증은 임시 프로필에서 수행합니다. 빌드 중 외부 참고 저장소 변경이 감지되면 먼저 검토 기록을 갱신합니다.

토큰 수는 Python tokenizers 0.22.2와 [DeepSeek V4 Flash](https://huggingface.co/deepseek-ai/DeepSeek-V4-Flash/blob/main/tokenizer.json)의 tokenizer.json으로 측정했습니다. SHA-256은 8f9f37ca37fdc4f5fd36d5cf4d3b0e8392edb4e894fd10cc0d70b4957c8633cf입니다.

```sh
node benchmarks/performance.mjs | python3 benchmarks/token-count.py tokenizer.json
```

## 모델 비교

110개 질문에 문맥 조건을 네 가지씩 더해 총 550개 입력을 구성했습니다. 같은 원 질문에서 나온 결과를 독립 표본으로 간주하지 않습니다. 아래 명령은 로그인된 DSH의 headless 프로필에서 모델을 실제로 호출합니다. 요청 횟수와 계정 사용량, 하네스 기록에 유의하세요. 먼저 1건으로 확인할 수 있습니다. NK_VALIDATE_ONLY=1을 설정하면 구성만 확인합니다.

```sh
node benchmarks/run.mjs "$DSH_BIN_JS" base 550 base.json
node benchmarks/run.mjs "$DSH_BIN_JS" natural 550 natural.json
node benchmarks/compare.mjs --full natural.json base.json
node benchmarks/blind.mjs natural.json base.json review
node benchmarks/score.mjs review
```

경쟁 플러그인은 FLUENT_ENTRY에 신뢰할 수 있는 dsh-fluent-korean의 index.js 경로를 지정하고 fluent로 실행합니다. 호환성 검증 전에는 비교 결과를 확정하지 않습니다. benchmarks/ablation.mjs는 규칙을 하나씩 제외한 비교용 본문을 생성합니다.

평가자는 review/rows.json만 읽고 의미와 조건, 한국어 자연스러움, 요청 형식을 비교하여 vote에 A, B 또는 tie를 기록합니다. 평가자별로 원본을 복사해서 사용하세요. score.mjs는 첫 파일의 승률을 무승부 포함 전체 표본으로 계산합니다. 자동 검사는 지정 문자열과 JSON 값의 보존 여부만 확인합니다. 의미가 같은지는 사람이 검토해야 합니다.
