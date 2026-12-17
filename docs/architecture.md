# 작동 방식

Cordis가 src/plugin/register.ts의 apply를 호출하면 natural-korean:style 섹션 하나가 등록됩니다. 하네스의 기본 인물 지침 뒤에 배치하며 변수 치환을 끕니다. 플러그인이 해제되면 Cordis가 등록을 정리합니다.

1. src/profiles/scope.ts에서 agent.session.header의 cwd, id, origin을 읽습니다. 세션 정보가 없는 진단 요청에서는 전역 설정을 사용합니다. 범위 설정은 입력 문자열이 바뀔 때만 분석합니다.
2. src/rules/registry.ts에서 모듈을 가져올 때 Markdown 파일을 읽습니다. src/rules/resolver.ts는 필수 규칙을 유지하고 중복을 제거합니다.
3. src/prompt/compiler.ts는 설정값이 바뀔 때 지침을 조합합니다. 플러그인 인스턴스마다 마지막 결과 한 건만 캐시합니다. 자동 말투는 모델이 문맥을 따르게 합니다. 사용자 질문을 가져와 분류하지 않습니다.
4. src/diagnostics/inspect.ts는 최종 assembly.sections와 비교합니다. 지침의 존재를 확인해도 모델이 이를 따를지는 별도로 평가해야 합니다. 예상 토큰은 문자 수에 0.72를 곱한 참고치입니다.

## 문체 원칙

사용자가 요청한 언어와 형식을 존중합니다. 글을 다듬다가 부정이나 수치, 조건을 바꾸면 실패입니다. 기술 용어와 인용은 원문을 보존합니다. 표현의 빈도만으로 규칙을 채택하지 않습니다. 매 마이너 버전에서 [참고 프로젝트 검토 절차](upstream.md)를 따릅니다.
