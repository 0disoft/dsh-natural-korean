# 참고 자료 관리

매 마이너 버전에서 두 저장소의 HEAD와 references/upstream-lock.json을 비교한다. snflkd/fluent-korean의 output-styles와 epoko77-ai/im-not-ai의 taxonomy, 검증 노트, scan 지침을 검토한다. 새로운 사례를 먼저 평가에 넣고 기존 지침과 비교한 뒤 채택·수정·보류 사유를 docs/decisions/rule-decisions.md에 남긴다. 검토를 마친 뒤에만 기준 커밋을 바꾼다. 두 프로젝트 모두 MIT이며 본문은 독립적으로 작성했다. 코드를 직접 가져오면 원 저작권과 라이선스를 함께 배포한다. 실행 중에는 원격 자료를 읽지 않는다.

v0.19부터 npm run upstream은 변경된 파일을 문서, 문체 규칙, 검증, 라이선스, 기타로 분류한다. 비교 API의 파일 수 제한이나 통신 오류가 있으면 비교 링크로 남은 내용을 확인한다. 일반 빌드와 패키지 검증은 네트워크 상태에 의존하지 않는다. 검토 작업에서 npm run upstream -- --strict를 쓰면 일반 문서 이외의 변경과 확인 실패에 종료 코드 1을 반환한다. 사용자 런타임은 이 스크립트를 호출하지 않는다.

1.19부터 audit-release가 기준 커밋과 비교 상태를 통합 보고서에 남깁니다. 변경이 있으면 docs/decisions/rule-decisions.md에 사례, 검증 근거, 채택 또는 보류 사유를 기록하고 검토한 커밋만 추적 파일에 반영하세요.
