# DSH Natural Korean 1.19

DeepSeek Harness가 한국어 답변을 작성하기 전에 문체 지침을 전달합니다. 말투, 글의 종류, 프로젝트별 규칙과 개인 지침을 하나의 문서로 관리합니다. 플러그인 자체는 모델을 추가 호출하거나 대화 원문을 수집하지 않습니다.

## 설치와 첫 설정

기존 사용자는 먼저 이전 설치 파일과 프로필의 cordis.patch.yml을 별도 보관하세요. 하네스에서 사용하는 Node.js와 pnpm이 PATH에 있어야 합니다. 패키지를 받은 폴더에서 실행합니다.

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.19.1.tgz
```

하네스를 다시 시작하고 Plugins에서 dsh-natural-korean을 여세요. 말투와 문서 유형을 고른 뒤 **설정 적용**을 누르세요. 저장할 수 없으면 오류가 난 범위와 규칙을 확인하세요. 대화에서 `/natural-korean`을 실행하면 현재 설정으로 지침을 다시 조립해 봅니다. 실제 모델이 지침을 따랐는지는 이 명령으로 확인할 수 없습니다.

**이전 설정 불러오기**는 직전 문서를 편집기에 불러옵니다. 적용하면 새 리비전이 됩니다. 이전 설정은 호스트 프로필에 한 건 저장되므로 개인 지침이나 백업에는 인증 정보를 넣지 마세요.

## 0.x에서 달라진 점

- 저장 단위는 버전이 있는 JSON 문서입니다. 기존 설정을 읽을 수 있으며 새 문서가 있으면 그 문서를 우선합니다. 기존 파일을 자동으로 덮어쓰지 않습니다.
- 필수 규칙과 필수 지침이 예산에 들어가지 않으면 전체 변경을 거부합니다. 지침의 뒷부분을 자르지 않습니다. 한글 개인 지침은 비용을 보수적으로 계산하므로 예산을 늘려야 할 수 있습니다. 하위 에이전트의 경량 설정도 검사합니다.
- 새 프로젝트는 상위 폴더의 설정을 이어받습니다. 예전 설정을 옮기면 replace로 변환해 기존의 가장 가까운 프로젝트 우선 동작을 유지합니다.
- 기존 CLI의 파일 직접 수정 옵션과 inspect(settings, header, assembly)는 지원을 종료했습니다. 새 명령과 API는 [전환 안내](docs/migration.md)를 참고하세요.

## 고급 설정 예시

```json
{
  "schemaVersion": 1,
  "adaptive": true,
  "budget": {"maxTokens": 340},
  "defaults": {"tone": "polite", "style": "technical"},
  "rules": {"grammar": "require", "discourse": "prefer"},
  "profiles": {"reviewer": {"style": "review", "rules": {"review": "require"}}},
  "projects": {"/work/example": {"use": ["reviewer"], "inheritance": "merge"}},
  "sessions": {"sample": {"length": "short"}},
  "children": "local"
}
```

경로와 대화 ID는 예시입니다. 규칙은 inherit(상속), prefer(선호), require(필수), off(끄기) 중에서 고릅니다. 필수는 시스템 지침에 포함한다는 의미입니다. 사용자가 요청한 언어와 출력 형식을 우선합니다.

[설계와 제약](docs/architecture.md) · [검증 결과](docs/verification.md) · [참고 자료](docs/upstream.md) · [변경 기록](CHANGELOG.md)

제거하려면 `dsh plugin --profile web remove dsh-natural-korean`을 실행하세요.

## 1.10~1.19의 변경

웹의 **프로젝트·세션·프로필 편집**에서 범위를 추가하고 문체와 개인 지침을 설정할 수 있습니다. 연결한 프로필은 위에서부터 적용하고 현재 범위의 직접 설정을 마지막에 적용합니다. **작업 프리셋 연결**에 하네스의 실제 작업 이름을 입력하고 연결할 프로필을 선택하세요. **적용 결과 미리보기**에서 제외 이유와 공유용 설정을 확인한 다음 적용하세요.

필수 규칙을 먼저 배정하고 선호 개인 지침과 명시한 선호 규칙을 일반 선택 규칙보다 먼저 고려합니다. 1.9와 같은 설정도 예산에 따라 선택 결과가 달라질 수 있습니다. Flash 이외의 모델은 비용 기준에서 UTF-8을 선택하고 전체 예산을 바이트에 맞춰 늘리세요. ablation.mjs에서 미지원 모델의 실험 계획을 생성하면 UTF-8 비용 기준을 사용합니다. 일반 설정은 기본 Flash 기준을 유지합니다.

- `/natural-korean`으로 요약을 확인하세요. 뒤에 `detail`, `cost`, `sources`를 붙이면 상세 결과, 규칙 비용, 설정 출처를 각각 표시합니다.
- 실행 기록 검증은 모든 필드를 비교합니다. 이전 규칙 묶음으로 작성한 기록과 백업을 사용하려면 그때 쓰던 패키지가 필요합니다.
- 새 한국어 문구는 실험용입니다. 실모델 평가와 별도 검토 전까지 기본 문구는 유지합니다.
