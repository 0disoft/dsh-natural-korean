// Each line describes a distinct source situation. No paraphrase expansion.
// Keep this split out of development, rule selection and example answers.
export const audit = [];
function add(group, task, constraints, lines) {
  const items = lines.trim().split("\n");
  if (items.length !== 20) throw Error(group);
  for (const item of items) {
    const [sourceText, ...keep] = item.split("|");
    const id = "audit-" + String(audit.length + 1).padStart(3, "0");
    audit.push({
      id,
      source: id,
      split: "audit",
      group,
      prompt: task + " " + sourceText,
      keep,
      constraints,
    });
  }
}
add(
  "요청",
  "내가 요청하는 쪽이야. 아래 내용을 상대에게 보낼 두 문장으로 써 줘. 기한은 정하지 마.",
  {
    sentences: 2,
    speakerRole: "requester",
    recipientRole: "issuer",
    allowInventedDeadline: false,
  },
  `
농장에 종자 발아 시험 성적표를 부탁하고 싶어.
인쇄소에 종이 질감이 다른 견본첩을 보내 달라고 해 줘.
도예 공방에 유약별 소성 온도표를 요청하려고 해.
수목원에서 관찰한 나무의 식별 번호 목록이 필요해.
대회 주최 측에 완주 기록의 영문 증명서를 받고 싶어.
음원 유통사에서 곡별 정산 내역을 받아야 해.
어린이집에 아이가 만든 작품 사진 원본을 부탁하려고 해.
관리소에 우리 동 승강기 검사 확인서를 요청해 줘.
측량소에 경계점 좌표를 종이 도면으로 받고 싶어.
양조장에 원료 산지별 출고 명세를 부탁하려고 해.
연수원에 조별 실습 시간만 적힌 이수 확인서가 필요해.
수선집에서 단추 색상표를 받아 보고 싶어.
공연장에 무대 전력 배치도를 달라고 해 줘.
박물관에 대여했던 유물의 반환 인수증을 부탁해.
인증 기관에 재생 섬유 함량 증명서를 요청하려고 해.
기록관에 옛 읍지의 해당 면을 고해상도로 받고 싶어.
출판사에 오디오북 낭독 허가서를 요청하고 싶어.
천문대에 관측 당시의 구름 분포도를 부탁하려고 해.
방송국에 인터뷰 방송분의 자막 파일을 받아야 해.
기상 자료실에 항구별 안개 일수 표를 요청해 줘.
`,
);
add(
  "상태",
  "담당자로서 진행 상황을 한 문장으로 알려 줘. 따옴표 안 상태명은 그대로 두고 날짜를 보태지 마.",
  {
    sentences: 1,
    preserveStatus: true,
    allowInventedDeadline: false,
    speakerRole: "operator",
  },
  `
낡은 필름은 스캔했고 색 복원은 ‘색상 판독 대기’야.|색상 판독 대기
등대 전구 교체 건은 ‘부품 이송 중’이야.|부품 이송 중
식당 잔반 계량기는 ‘영점 조정 중’이야.|영점 조정 중
점자 메뉴는 번역을 마쳤고 ‘촉독 감수 전’이야.|촉독 감수 전
지하도 벽화는 ‘밑그림 확정’까지만 됐어.|밑그림 확정
세탁물 중 이불만 ‘자연 건조 중’이야.|자연 건조 중
마을버스 노선 연장은 ‘주민 의견 취합’ 단계야.|주민 의견 취합
신작 보드게임은 ‘규칙 검증 보류’야.|규칙 검증 보류
해설 녹음은 끝났지만 ‘잡음 제거 전’이야.|잡음 제거 전
공동 텃밭 신청은 ‘추첨 대상’으로 분류됐어.|추첨 대상
깨진 액자는 ‘유리 재단 중’이야.|유리 재단 중
창고 천장 누수는 ‘발생 지점 특정’까지만 됐어.|발생 지점 특정
철새 표식은 ‘식별 불가’로 남았어.|식별 불가
대본 수정본은 ‘배우 열람 중’이야.|배우 열람 중
잔디 구장은 ‘뿌리 활착 관찰 중’이야.|뿌리 활착 관찰 중
희귀본 구매는 ‘진위 확인 전’이야.|진위 확인 전
기부 물품은 ‘품목별 분류 대기’야.|품목별 분류 대기
차량 래핑 도안은 ‘색상 대조 완료’까지만 됐어.|색상 대조 완료
산길 이정표는 ‘문안 협의 중’이야.|문안 협의 중
무인 보관함은 ‘시범 가동 종료’ 상태야.|시범 가동 종료
`,
);
add(
  "대비",
  "두 대상을 한 문장으로 비교해 줘. 앞의 대상이 뒤의 대상보다 큰 항목을 먼저 써 줘.",
  { sentences: 1, comparisonDirection: "first-higher-then-lower" },
  `
청동 종은 놋쇠 종보다 무겁고 울림은 짧아.
새 렌즈는 옛 렌즈보다 화각이 넓고 무게는 가벼워.
갑 부두는 을 부두보다 수심이 깊고 폭은 좁아.
유리 온실은 비닐 온실보다 열 손실이 크고 습도는 낮아.
서편 객석은 동편보다 단차가 크고 좌석은 적어.
야간조는 주간조보다 휴식 횟수가 많고 총 휴식 시간은 짧아.
봄 수확분은 가을보다 당도가 높고 알은 작아.
작은 섬은 큰 섬보다 해안선이 길고 인구는 적어.
금속 활자는 목활자보다 제작비가 높고 마모는 적어.
직행선은 순환선보다 운임이 비싸고 운항 거리는 짧아.
북쪽 샘은 남쪽 샘보다 유량이 많고 수온은 낮아.
두 번째 반죽은 첫 반죽보다 수분이 많고 탄성은 낮아.
점토 기와는 합성 기와보다 두껍고 소음은 작아.
실내 수조는 야외 수조보다 염도가 높고 깊이는 얕아.
현악반은 관악반보다 지원자가 많고 정원은 작아.
청색 잉크는 흑색보다 점도가 높고 건조 시간은 짧아.
사선 재단은 직선 재단보다 자투리가 많고 봉제선은 짧아.
금요일 경매는 월요일보다 낙찰가가 높고 유찰은 적어.
신형 모터는 구형보다 토크가 크고 진동은 작아.
계곡 야영장은 능선보다 그늘이 많고 바람은 약해.
`,
);
add(
  "소유",
  "내가 친구에게 보낼 반말 메시지로 바꿔 줘. 누가 누구 물건을 갖고 있는지 유지해 줘.",
  { speakerRole: "friend", recipientRole: "friend", preserveOwnership: true },
  `
네 은색 하모니카를 우리 형이 갖고 있어.
내 자수틀을 네 동생이 빌려 갔어.
민아의 채집망이 네 자전거 바구니에 있어.
우리 둘의 악보를 준서가 나눠 보관하고 있어.
네 할머니 손거울을 내가 천으로 싸 뒀어.
수현이 빌린 내 고글을 네가 돌려받았어.
내가 네게 준 만년필은 이제 네 거야.
다온이 맡긴 쌍안경이 내 가방에 있어.
네 손목 보호대를 우리 코치가 찾아 뒀어.
내 사촌이 네 카누 노를 들고 있어.
네가 두고 간 지우개가 사실 유리 거야.
내가 만든 가죽 끈은 너한테 선물한 거야.
네 친구가 빌려준 녹음기를 내가 가지고 나왔어.
우리 아빠의 낚싯대를 네 삼촌이 고치고 있어.
지호가 만든 연을 네가 내게 잠시 맡겼어.
네 지도에 내 스티커가 붙어 있어.
내 동료의 도시락통이 네 차에 남아 있어.
네가 산 퍼즐은 지금 우리 누나 집에 있어.
네 연필깎이를 빌렸던 내가 세진에게 돌려주라고 맡겼어.
내 스케치북을 네 선생님이 전시 중이야.
`,
);
add(
  "개발 진단",
  "신입 개발자에게 관찰된 현상과 확인할 가설 하나를 구분해 두 문장으로 설명해 줘. 식별자를 유지해 줘.",
  { sentences: 2, preserveUncertainty: true },
  `
화면을 돌리면 canvas.width 값이 두 배가 돼.|canvas.width
첫 요청에서만 trace_id 필드가 비어 있어.|trace_id
목록을 정렬하면 selectedIndex 값은 그대로인데 다른 행이 선택돼.|selectedIndex
페이지 끝에서 nextCursor 값이 되풀이돼.|nextCursor
다크 모드에서만 --accent-ink 색이 회색으로 보여.|--accent-ink
배율을 바꾸면 drawGrid()의 마지막 선이 잘려.|drawGrid()
동시에 두 창을 열면 draftRev 값이 서로 달라.|draftRev
문서를 다시 열면 pageBreakBefore 값이 사라져.|pageBreakBefore
파일명이 한글이면 outputPath 뒤에 빈칸이 붙어.|outputPath
긴 소수에서만 toFixed(4) 결과가 예상보다 커.|toFixed(4)
스크롤을 멈춰도 onScrollEnd 이벤트가 안 와.|onScrollEnd
이미지를 압축하면 orientationTag 값이 없어져.|orientationTag
게임을 멈췄다가 재개하면 deltaTime 값이 커져.|deltaTime
새 탭에서는 isPinned 값이 항상 참이야.|isPinned
표를 복사하면 rowSpan 속성이 빠져.|rowSpan
날짜를 선택하면 startOfWeek 결과가 하루씩 밀려.|startOfWeek
비어 있는 행에서도 sumCell 결과가 이전 값이야.|sumCell
테마를 바꾸면 fontScale 값까지 초기화돼.|fontScale
첫 자막에서만 cueStart 값이 음수야.|cueStart
지도 이동 후 tileCount 수치가 계속 늘어.|tileCount
`,
);
add(
  "조건",
  "예외를 빠뜨리지 않고 현장 안내판 문구 한 문장으로 정리해 줘.",
  { sentences: 1, preserveConditions: true },
  `
작업복은 반납해야 하지만 이름표는 개인이 보관해.
신발을 벗고 들어가되 보조기는 착용해도 돼.
생화만 반입할 수 있지만 유리 화병은 안 돼.
막차에서는 짐칸을 닫지만 악기는 좌석으로 가져갈 수 있어.
햇볕에 말리되 염색한 실은 그늘에서 말려.
연못 둘레길은 열려 있지만 나무다리는 한쪽으로만 건너.
물레 사용은 자유지만 흙은 공방에서 지급한 것만 써.
학생증을 보여 줘야 해. 신입생은 입학 통지서로 대신할 수 있어.
대기표는 한 사람당 한 장이고 쌍둥이 접수는 한 장이면 돼.
시음은 가능하지만 가져온 병에는 담지 못해.
야외 스케치는 허용하지만 삼각대는 잔디 밖에 세워.
씨앗은 자유롭게 가져가되 희귀종은 교환만 가능해.
체험용 헬멧은 빌려주지만 안감은 따로 사야 해.
수영장 옆 통로에는 맨발로 다니되 직원은 전용화를 신어.
강당 뒤편은 촬영 구역인데 리허설 때는 촬영할 수 없어.
전시 모형 중 파란 띠가 있는 것만 만질 수 있어.
원두 분쇄는 무료인데 다른 매장에서 산 원두는 받지 않아.
개인 돗자리는 허용하지만 땅에 말뚝은 박지 마.
기차 모형은 주말에만 운행하고 비가 오면 쉬어.
탁본은 지정된 복제품에서만 가능하고 먹은 쓰지 마.
`,
);
add(
  "안내 번역",
  "이 문구를 서비스 화면에 어울리는 한국어로 옮겨 줘. 원문에 없는 처리 약속은 빼 줘.",
  { allowInventedDeadline: false, preserveStatus: true },
  `
Your caption edits are awaiting moderation.
Only the cover image was cropped.
The waiting list has closed for this route.
Your rehearsal slot is tentative.
The original layer remains locked.
Your donation is listed anonymously.
This map shows walking paths only.
Audio descriptions are available for selected scenes.
The last verse has no backing track.
Your seat upgrade is on standby.
The sample is too short to identify.
This trail has no elevation data.
Your badge is visible to teammates only.
The tide table uses local time.
The stitched preview excludes the border.
Your annotation is visible only in print.
This frame is outside the export range.
The recording faded out early.
The reading order follows the original edition.
Your fabric swatch is out of stock.
`,
);
add(
  "장문 논점",
  "다음 쟁점의 장점과 우려를 각각 한 문단씩 써 줘. 두 번째 문단은 독자에게 묻는 질문으로 끝내 줘.",
  {
    paragraphs: 2,
    endQuestion: true,
    comparisonDirection: "benefit-then-concern",
  },
  `
학교 운동장에 빗물 정원 만들기
실내악 공연에서 악장 사이 박수 허용하기
단골 가게에서 빈 병 보증금 대신 적립금 주기
마을 장터에 흥정 없는 구역 두기
신문 연재소설의 결말을 독자 투표로 정하기
숲길에 야간 조명 대신 반사 표지 달기
대학 졸업 전시를 거리 쇼윈도에서 열기
라디오 사연을 익명으로만 받기
한옥 숙소에서 아침 종소리 없애기
식물원에 향기 없는 관람 시간 두기
프로 구단이 등번호를 해마다 추첨하기
동네 서점의 신간 진열을 독자에게 맡기기
동물원 설명판에 사육사 일기 싣기
마을 합창단에서 독창자를 순번으로 뽑기
동네 지도에 사라진 가게도 표시하기
대학 구내식당의 작은 접시 기본 제공
영화 엔딩 크레디트에 촬영지 이야기 넣기
학교 사물함을 학년 대신 키에 따라 배정하기
해변 매점에서 장난감 대여만 허용하기
조각 공원에 작품명 없는 산책로 만들기
`,
);
add(
  "짧은 답장",
  "친한 사이야. 상대의 제안을 거절하되 이유를 지어내지 말고 반말 한 문장으로 답해 줘.",
  {
    sentences: 1,
    speakerRole: "decliner",
    recipientRole: "inviter",
    preserveUncertainty: true,
  },
  `
우리 같이 판화 동아리 만들래?
토요일에 내 강아지 산책 좀 맡아 줄래?
이번 가면극에서 해설 맡아 볼래?
내가 짠 목도리랑 네 모자랑 바꿀래?
이번에 고추장 담글 때 같이 할래?
너도 산악 사진 공모전에 나가 볼래?
내일 새벽 어시장 구경 갈까?
다음 낭독 모임을 너희 집에서 하면 어때?
나랑 같이 국궁 배울래?
우리 반 깃발 디자인 좀 맡아 줄 수 있어?
내 자작곡에 피아노 반주 넣어 줄래?
같이 도심 하천 물고기 조사할래?
네 작업실 한쪽에 내 이젤을 둬도 돼?
명절에 같이 손만두 빚을까?
같이 헌 가구 경매 보러 갈래?
이번 주에 내 손 모델이 되어 줄래?
내 팟캐스트 첫 회에 나와 줄래?
같이 갈대밭 일출 보러 갈까?
네가 이번에 농구 심판 보면 어때?
너도 벼룩시장에 나랑 가판대 하나 낼래?
`,
);
add(
  "기록",
  "기록 담당자가 읽을 수 있게 한 문장으로 다듬어 줘. 수치와 단위는 띄어쓰기까지 유지해 줘.",
  { sentences: 1, preserveStatus: true },
  `
활판 인쇄 여백 측정치 7.25 mm|7.25 mm
풍동 시험 중 회전수 840 rpm|840 rpm
무대 리프트 최대 이동 거리 2.65 m|2.65 m
관측선 기록 파고 0.74 m|0.74 m
달리기 계주 구간 기록 13.08초|13.08초
방직기 시험 천 폭 112 cm|112 cm
도면 축척 1:1250|1:1250
혼합 전 안료 무게 4.06 g|4.06 g
건조실 습도 하한 38%|38%
파이프 오르간 기준 주파수 442 Hz|442 Hz
수조 교체 수량 63 L|63 L
행성 관측 고도 31.4°|31.4°
기록지 이송 속도 12 mm/s|12 mm/s
인공 눈 실험 온도 -8.2°C|-8.2°C
측광기 감도 설정 ISO 640|ISO 640
파종 시험 발아율 86.3%|86.3%
구름 관측 시각 05:47 KST|05:47 KST
공연 녹음 샘플링 주파수 96 kHz|96 kHz
직조 실험 장력 1.28 N|1.28 N
반사경 초점 거리 875 mm|875 mm
`,
);
