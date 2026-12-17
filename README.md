# DSH Natural Korean

DeepSeek Harness가 한국어로 답할 때 참고할 문체 지침을 추가합니다. 짧은 질문에는 바로 답하고, 명사를 길게 나열한 문장은 누가 무엇을 했는지 알 수 있게 풀어 쓰도록 안내합니다.

예를 들어 “변경 사항 적용을 위한 재시작 필요”는 “변경 사항을 적용하려면 다시 시작하세요”로 쓸 수 있습니다. 이 예시는 작성 방향을 보여 줍니다. 실제 모델의 답변은 달라질 수 있습니다.

## 설치

Node.js 26.15.0에서 하네스 0.2.2-rc.5, 0.3.0-rc.2, 0.3.0-rc.3을 확인했습니다. 패키지를 받은 폴더에서 다음 명령을 실행하고 하네스를 다시 시작하세요.

```sh
dsh plugin --profile web add ./dsh-natural-korean-0.10.0.tgz
```

설정의 플러그인 목록에서 natural-korean을 찾으세요. 처음에는 기본값을 권합니다. 제거할 때는 `dsh plugin --profile web remove dsh-natural-korean`을 실행하세요.

## 설정

| 옵션 | 사용법 |
|---|---|
| enabled | 끄면 새로 조립하는 지침이 비어 있습니다. 기존 대화 기록까지 지우지는 않습니다. |
| mode | 경량은 핵심과 원문 보존, 기본은 문장과 서식, 상세는 문단 구성까지 다룹니다. |
| tone / length | 자동, 해요체, 합니다체, 반말 중에서 선택합니다. 길이는 자동, 간결하게, 자세하게 중에서 고릅니다. |
| style | 일반, 개발, 업무, 글쓰기 중에서 고릅니다. 개발용은 API와 로그 원문을 보존하도록 안내합니다. |
| format / emoji | 서식은 기본, 최소, 적극적 중에서 선택합니다. 이모지는 자동, 금지, 허용 중에서 고릅니다. |
| extra | 추가 지침은 경량 60자, 기본 160자, 상세 500자까지 반영합니다. 모델에 전달되므로 비밀 정보는 넣지 마세요. |
| disabled | grammar, translationese, discourse, formatting, technical, detail 중 제외할 규칙을 쉼표로 구분합니다. |
| children | 하위 에이전트에 경량, 동일, 끄기 중 하나를 적용합니다. 기본은 경량입니다. |
| reset | 켜면 활성화 여부만 유지하고 기본값을 사용합니다. 끄면 기존 설정으로 돌아갑니다. |

### 프로젝트와 대화마다 다르게 쓰기

scopes 입력란에는 다음과 같은 JSON을 넣습니다. 경로와 대화 ID는 실제 값으로 바꾸세요.

```json
{"projects":{"/work/example":{"style":"개발"}},"sessions":{"session-example":{"tone":"해요체"}}}
```

전역 설정에 가장 가까운 상위 프로젝트 한 곳의 설정을 덮어쓰고, 마지막에 대화 설정을 반영합니다. 지원 키는 tone, length, style, format, emoji, mode, extra입니다. 잘못된 JSON이면 전역 설정으로 돌아갑니다. 특정 대화에만 적용해도 설정값 자체는 직접 지울 때까지 남습니다.

## 적용 여부 확인

소스에서 `npm ci`, `npm test`를 실행한 뒤 `npm run preview`로 기본 지침을 볼 수 있습니다. `npm run preview -- 설정.json /work/example session-example`으로 설정을 바꿔 볼 수도 있습니다. 설정 파일은 최상위 객체이며 scopes는 JSON 문자열입니다.

미리보기는 하네스의 현재 대화에 접근하지 않습니다. 실제 조립 결과가 있으면 모듈의 inspect(settings, header, assembly)로 확인하세요. 다른 플러그인이 전체 시스템 지침을 대체하면 한국어 지침이 빠질 수 있습니다. 상세 내용은 [구조](docs/architecture.md)와 [검증 기록](docs/verification.md)에 정리했습니다.

플러그인 자체는 추가 모델 요청이나 통신을 하지 않으며 대화를 저장하지 않습니다. 하네스는 설정과 대화를 자체 정책에 따라 기록할 수 있습니다.
