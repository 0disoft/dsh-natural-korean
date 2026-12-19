# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

DeepSeek Harness가 한국어로 글을 쓰는 방식을 설정합니다. 채팅에는 대화체, 코드 리뷰에는 간결한 문장, 고객 안내문에는 격식체를 사용하세요. 선택한 설정은 프로젝트별 또는 세션별로 저장됩니다.

Natural Korean은 모델이 응답하기 전에 시스템 프롬프트에 지침을 추가합니다. 코드, 명령어, 인용문, 숫자, 기술 용어를 그대로 유지하도록 모델에 요청합니다. 이 플러그인은 추가적인 모델 호출을 하지 않으며 생성된 답변을 수정하지 않습니다.

## 설치

Node.js 22.18 이상, PATH에 등록된 pnpm, DeepSeek Harness 0.2.2-rc.5 이상이 필요합니다. 플러그인은 상위 버전 제한을 두지 않습니다. 업그레이드하기 전에 이전 패키지와 프로필의 `cordis.patch.yml`을 백업해 두세요.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

패키지 관리자가 새 릴리스를 늦게 반영하는 경우 [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases)에서 아카이브를 다운로드한 뒤 다운로드 디렉터리에서 다음 명령을 실행하세요.

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.42.0.tgz
```

## 문체 선택

1. DeepSeek Harness를 재시작하고 **Plugins → Natural Korean**을 엽니다.
2. **추천 문체**를 선택하고 기본 제공 예시와 비교해 보세요. 인터페이스 언어를 변경해도 한국어 지침과 예시는 그대로 유지됩니다.
3. **설정 적용**을 선택합니다. 새 채팅에서 `/natural-korean`을 실행하면 해당 세션에 적용된 지침을 확인할 수 있습니다.

![DeepSeek Harness의 Natural Korean 설정 화면](docs/images/settings-ko.png)

| 프리셋 | 말투 | 응답 길이 | 문서 유형 |
| --- | --- | --- | --- |
| 자연스러운 기본 | 자동 | 자동 | 일반 |
| 편안한 대화 | 해요체 | 자동 | 일반 |
| 간결한 개발 | 자동 | 간결 | 개발 |
| 전문적인 업무 | 합니다체 | 자동 | 업무 |
| 자연스러운 글쓰기 | 자동 | 상세 | 글쓰기 |

추천 문체는 이 세 가지 기본값만 변경합니다. 사용자 지정 지침, 용어집, 프로젝트별 설정은 그대로 유지됩니다. 저장하지 않은 초안을 버리려면 **다시 불러오기**를 선택하세요. **이전 설정 불러오기**는 마지막으로 저장된 백업을 열어 검토할 수 있게 합니다. 적용하면 새로운 리비전이 생성됩니다.

업데이트 후 **설정 가져오기**에서 이전 JSON 백업을 현재 규칙으로 검토하세요. 제외 항목과 영향 범위를 확인한 뒤 **초안 교체**를 누르세요. **설정 적용**을 눌러야 저장됩니다.

## 프로젝트별 설정

**고급 설정**에서 **프로젝트·세션·프로필 편집**을 엽니다. 프로젝트의 절대 경로를 추가하고 프로필을 선택하거나 개별 규칙을 설정하세요. 예를 들어 `Codex`는 번역하지 않고 유지하고, `Repository`에는 원하는 한국어 용어를 지정할 수 있습니다. 기본값에서는 용어집 전체가 예산에 맞을 때만 적용됩니다. 문체 지침을 유지하려면 **문체 규칙 우선**을, 예산에 맞는 항목만 넣으려면 **중요 용어 우선**을 선택하세요. 저장 전에 생략된 항목 수와 빠진 규칙, 필요한 추가 예산을 확인할 수 있습니다.

어떤 설정이 적용되었는지 확인하려면 채팅에서 다음 명령을 실행하세요.

| 명령어 | 표시 내용 |
| --- | --- |
| `/natural-korean detail` | 선택된 지침과 생략된 지침 |
| `/natural-korean cost` | 규칙별 예상 프롬프트 비용 |
| `/natural-korean sources` | 활성 설정의 출처 |

이 명령은 현재 프롬프트를 다시 구성합니다. 모델이 그 지침을 따랐는지까지는 확인할 수 없습니다.

## 개인정보 및 비용

이 플러그인은 채팅 기록을 수집하지 않습니다. 선택된 지침과 용어집 항목은 호스트 프롬프트를 통해 모델 제공자에게 전달될 수 있습니다. 설정과 백업에 비밀 정보를 넣지 마세요. 지침은 입력 사용량에 포함됩니다.

## 제거

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## 문서

[시작하기 및 문제 해결](docs/getting-started.ko.md) · [구성 및 마이그레이션](docs/migration.ko.md) · [아키텍처](docs/architecture.ko.md) · [검증](docs/verification.ko.md) · [업스트림 프로젝트](docs/upstream.ko.md) · [변경 로그](CHANGELOG.md) · [MIT 라이선스](LICENSE)
