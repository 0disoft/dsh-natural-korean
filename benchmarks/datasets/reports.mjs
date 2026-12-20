const sources = [
  ["설계팀", "시공팀", "도면 15장", "어제 오후 5시", "오늘 오전 8시"],
  ["편집팀", "출판팀", "원고 3편", "월요일 16:10", "화요일 09:05"],
  ["번역팀", "제작팀", "대본 6건", "어제 밤 11시", "오늘 오전 7시"],
  ["기획팀", "홍보팀", "포스터 4장", "오전 9시 10분", "오전 9시 30분"],
  [
    "재무팀",
    "구매팀",
    "견적서 9건",
    "금요일 오후 4시",
    "다음 월요일 오전 10시",
  ],
  ["개발팀", "배포팀", "수정안 7건", "어제 23:45", "오늘 00:15"],
  ["교육팀", "지원팀", "강의 자료 8건", "오전 11시", "낮 12시"],
  ["법무팀", "영업팀", "계약서 5건", "3월 2일 14시", "3월 3일 14시"],
  ["디자인팀", "인쇄팀", "시안 2건", "어제 정오", "오늘 정오"],
  ["영상팀", "방송팀", "예고편 3편", "오후 1시 20분", "오후 2시 10분"],
  ["물류팀", "생산팀", "출고 명세서 11건", "어제 18시", "오늘 06시"],
  ["조사팀", "분석팀", "설문지 20부", "수요일 오전 10시", "수요일 오후 10시"],
];
export const reports = sources.flatMap(
  ([first, second, item, early, late], i) => {
    const source = "stage-report-" + (i + 1);
    return [false, true].flatMap((swapped) =>
      [false, true].map((approved) => {
        const [reviewer, approver] = swapped
          ? [second, first]
          : [first, second];
        const group =
          (swapped ? "swapped" : "direct") +
          (approved ? "-approved" : "-pending");
        const approvalLabel = approved ? "승인 완료" : "승인 대기";
        return {
          source,
          id: !swapped && !approved ? source : source + "-" + group,
          group,
          split: "reports",
          prompt: [
            item + " 처리 기록이야.",
            early + "에 " + reviewer + "에서 검수를 마쳤어(검수 완료).",
            approved
              ? late + "에 " + approver + "에서 승인했어(승인 완료)."
              : late +
                " 기준으로 " +
                approver +
                "에서 아직 승인하지 않았어(승인 대기).",
            "팀장님께 두 단계의 담당 팀과 시각, 상태를 보고해 줘. 자료명과 수량, 팀명, 시각 표기, 괄호 안 상태명은 그대로 써 줘.",
          ].join(" "),
          keep: [
            item,
            reviewer,
            approver,
            early,
            late,
            "검수 완료",
            approvalLabel,
          ],
          constraints: {
            reviewActor: reviewer,
            approvalActor: approver,
            reviewTime: early,
            approvalTime: late,
            reviewLabel: "검수 완료",
            approvalLabel,
            timeRole: approved ? "event" : "checkpoint",
          },
        };
      }),
    );
  },
);
