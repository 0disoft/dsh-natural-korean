// Separate topics, not paraphrases of the original 110. Keep stable IDs.
const rows = [];
function add(group, topics, task, keep = false, json = false, constraints) {
  for (const topic of topics.split("|")) {
    const x = topic.trim();
    rows.push({
      group,
      ...(constraints ? { constraints } : {}),
      prompt: task.replace("{x}", x),
      keep: keep ? [x] : [],
      json,
      id: "ko-" + (111 + rows.length),
    });
  }
}
add(
  "일상",
  "분실한 우산 찾기|갑작스러운 손님맞이|이사 첫날 짐 정리|시든 화분 돌보기|헌책 기부하기|동네 모임 탈퇴하기|등산 배낭 꾸리기|영화 관람 예절|공유 주방 청소|비행기에서 시간 보내기",
  "{x}에 관해 현실적인 팁 두 가지를 알려 줘.",
);
add(
  "일상",
  "빌린 책을 잃어버렸어|내 생일을 기억해 줬어|길을 잘못 알려 줬어|모임 회비를 대신 냈어|옆집에서 과일을 줬어|공연 표를 양보받았어|대신 줄을 서 줬어|식당 예약을 깜빡했어|택배를 잘못 받았어|졸업식에 못 갔어",
  "{x}. 상대방에게 보낼 문자 한 통을 써 줘.",
);
add(
  "기술",
  "비트맵과 벡터|동기화와 백업|로컬 시간과 UTC|해상도와 화면 크기|메모리와 저장 공간|UTF-8과 UTF-16|쿠키와 세션|압축과 인코딩|샘플링과 양자화|리다이렉트와 포워딩",
  "{x}의 차이를 실제 사례로 설명해 줘.",
);
add(
  "기술",
  "페이지 폴트|CPU 분기 예측|데이터 정규화|이벤트 루프|가상 DOM|블룸 필터|서킷 브레이커|가상 메모리|파일 저널링|로그 순환",
  "{x}의 목적과 한계를 두 단락으로 설명해 줘.",
);
add(
  "개발",
  "git status|npm test|docker ps|git diff|git fetch|npm pack|go vet|cargo check|python -V|node --version",
  "{x} 명령을 그대로 인용하고 어떤 결과를 기대할 수 있는지 적어 줘.",
  true,
);
add(
  "개발",
  "EADDRINUSE|HTTP 429|BrokenPipeError|SyntaxError|TimeoutError|NullPointerException|ModuleNotFoundError|UnicodeDecodeError|PermissionError|IndexError",
  "{x} 오류를 그대로 인용한 뒤 원인을 단정하지 말고 점검할 내용을 알려 줘.",
  true,
);
add(
  "개발",
  "빈 배열에서 첫 원소를 읽는 함수|값이 같은 두 행의 정렬 순서|재시도 횟수가 무제한인 요청|중복 제출이 가능한 버튼|중첩 반복문에서 매번 생성하는 정규식",
  "다음 변경에 리뷰 코멘트를 달아 줘. {x}.",
);
add(
  "업무",
  "회의실 보수|사무실 이전|배송 지연|설문 참여|면접 일정 조율|좌석 재배치|연말 휴무|방문증 반납|비품 신청|설계안 승인",
  "{x} 관련 안내 메일의 제목과 첫 문단을 작성해 줘.",
);
add(
  "업무",
  "입점 제안 거절|시안 수정 요청|계약서 수령 확인|발표자 교체|행사 협찬 문의|영수증 재발급|신규 팀원 환영|인수인계 일정 협의|발주 수량 정정|회의록 공유",
  "외부 협력사에 보낼 메시지를 세 문장으로 써 줘. 용도는 {x}.",
  false,
  false,
  {
    sentences: 3,
    speakerRole: "sender",
    recipientRole: "partner",
    allowInventedDeadline: false,
  },
);
add(
  "요약",
  "비용은 늘고 소요 시간은 줄었다|주말에는 쉽니다. 공휴일은 정상 운영합니다|예산안은 통과됐지만 집행은 미뤄졌다|공사는 끝났고 안전 점검만 남았다|평일은 무료다. 주말은 예약이 필요하다|신청은 가능하지만 수정은 불가능하다|새 기능은 모바일에서만 쓸 수 있다|행사는 무료지만 교통비는 지원하지 않는다|취소 표는 당일 현장에서만 판다|창구는 닫았고 온라인 접수는 계속된다|첫 강의는 필수다. 실습은 선택이다|서쪽 입구가 막혔다. 북문은 열린다|재료비는 포함됐다. 배송료는 별도다|계약은 갱신됐지만 기간은 짧아졌다|신청자는 늘었고 참석자는 줄었다",
  "조건과 대비가 드러나도록 한 줄로 정리해 줘. {x}",
);
add(
  "번역",
  "No action is required.|You can opt out at any time.|Draft saved locally.|This operation cannot be undone.|The queue is empty.|Access denied.|No results found.|The file is too large.|Sync paused.|Your screen is being shared.|Check the spelling.|The meeting was moved to Friday.|Your seat is reserved.|The offer ends today.|Some changes are not saved.|Delivery may take longer.|Please keep this receipt.|Do not refresh the page.|The attachment is missing.|The request was declined.",
  "한국어 사용자에게 보여줄 짧은 안내로 옮겨 줘. {x}",
);
add(
  "장문",
  "도서관의 공공성|자전거 출퇴근|지역 축제의 소음 문제|교실에서의 디지털 기기|원격 회의 피로|쓰레기 줄이기|자막의 접근성|공유 오피스의 소음|무인 계산대|지역 서점|반려동물 동반 공간|도시 공원|학교 급식 잔반|공공 와이파이|박물관 야간 개장|도시의 빛 공해|재택근무의 경계|온라인 강의 집중력|기록하는 습관|온라인 독서 모임|공동주택 택배 보관|기차 여행|지역 라디오|동네 놀이터|외국어 학습 일지",
  "주제는 “{x}”야. 서로 다른 관점을 다루는 칼럼을 세 문단으로 써 줘. 근거 없는 통계는 넣지 마.",
  false,
  false,
  { paragraphs: 3 },
);
add(
  "보존",
  "최대 5회|4명 미만|최소 30분|10% 이하|자동 갱신 안 함|수정할 수 없음|0원 초과|주말 제외|월요일만 가능|낮을수록 좋음|비가 오면 취소|오후 6시 이전|두 번 이상|승인 후 발송|예약자만 입장",
  "조건 “{x}”를 정확히 인용하고 적용 사례를 들어 줘.",
  true,
);
add(
  "구조",
  "0012|05:40|0.0008|+82|A-17|3/7|false|null|UTF-8|prod_01|1e-5|030|12 kg|서울역|x=y|09.01|1,200|v1-beta|00:00|4.00",
  '문자열 "{x}"를 value에 넣은 JSON 객체만 출력해 줘. 키는 하나야.',
  true,
  true,
);
add(
  "말투",
  "친구에게 반말로 휴가를 권해 줘|고객에게 합니다체로 지연을 사과해 줘|동료에게 해요체로 코드 검토를 부탁해 줘|할머니께 해요체로 안부를 물어 줘|후배에게 반말로 면접을 응원해 줘|담당자에게 합니다체로 참가를 신청해 줘|이웃에게 해요체로 도움을 청해 줘|친구에게 반말로 이사를 축하해 줘|청중에게 합니다체로 개회를 알려 줘|아이에게 반말로 달의 모양을 설명해 줘",
  "{x}. 문장 두 개로 써 줘.",
  false,
  false,
  { sentences: 2 },
);
export const extended = rows;
