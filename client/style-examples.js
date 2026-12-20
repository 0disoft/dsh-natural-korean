import { question, recommendations } from "./preferences.js";

const outageFacts =
  "오늘 오전 9시부터 일부 고객이 로그인할 수 없어. 복구 시각은 아직 몰라.";
const noticeRequest = "고객에게 알려 줘.";
export const examples = {
  maintenance: {
    question,
    answers: Object.fromEntries(
      Object.entries(recommendations).map(([id, preset]) => [
        id,
        preset.example,
      ]),
    ),
  },
  colleague: {
    question:
      "동료에게 오늘 오후 3시까지 견적서의 수량과 단가를 확인해 달라고 부탁해 줘.",
    answers: {
      natural:
        "오늘 오후 3시까지 견적서에 적힌 수량과 단가를 확인해 주실 수 있을까요?",
      friendly:
        "오늘 오후 3시까지 견적서의 수량과 단가가 맞는지 한번 봐 주실래요?",
      developer:
        "견적서 수량·단가 확인 부탁드려요. 오늘 오후 3시까지 가능할까요?",
      office:
        "오늘 오후 3시까지 견적서의 수량과 단가를 확인해 주시기 바랍니다.",
      writing:
        "견적서에 적힌 수량과 단가가 맞는지 살펴봐 주실 수 있을까요? 오늘 오후 3시까지 확인해 주시면 감사하겠습니다.",
    },
  },
  outage: {
    question: outageFacts + " " + noticeRequest,
    answers: {
      natural:
        "오늘 오전 9시부터 일부 고객님이 로그인하지 못하고 있습니다. 복구 시각은 아직 알 수 없습니다.",
      friendly:
        "오늘 오전 9시부터 일부 고객님이 로그인하지 못하고 계세요. 언제 다시 로그인할 수 있을지는 아직 알기 어려워요.",
      developer: "오늘 오전 9시부터 일부 고객 로그인 불가. 복구 시각은 아직 확인되지 않음.",
      office:
        "오늘 오전 9시부터 일부 고객님께서 로그인하지 못하고 계십니다. 복구 시각은 아직 확인되지 않았습니다. 이용에 불편을 드려 죄송합니다.",
      writing:
        "오늘 오전 9시부터 일부 고객님이 서비스에 로그인하지 못하고 있습니다. 불편을 드려 죄송합니다. 아직은 언제 다시 로그인하실 수 있을지 정확히 말씀드리기 어렵습니다.",
    },
  },
  inspection: {
    question:
      "팀장에게 자막 파일 12개 중 8개는 ‘검수 완료’, 4개는 ‘검수 요청’ 상태라고 보고해 줘. 상태명은 그대로 써 줘.",
    answers: {
      natural:
        "자막 파일 12개 중 8개는 ‘검수 완료’, 4개는 ‘검수 요청’ 상태입니다.",
      friendly:
        "팀장님, 자막 파일 12개 중 8개는 ‘검수 완료’예요. 나머지 4개는 ‘검수 요청’ 상태예요.",
      developer: "자막 파일 12개 중 검수 완료 8개, 검수 요청 4개.",
      office:
        "팀장님, 자막 파일 12개의 검수 현황을 보고드립니다. ‘검수 완료’는 8개, ‘검수 요청’은 4개입니다.",
      writing:
        "팀장님, 자막 파일은 모두 12개입니다. 이 중 8개는 ‘검수 완료’ 상태이고, 나머지 4개는 아직 ‘검수 요청’ 상태입니다.",
    },
  },
};

// Example-only facts. Each switch changes both the source and the notice.
export const noticeFacts = {
  investigation: {
    request: "원인을 조사 중이야.",
    replies: {
      natural: "현재 원인을 조사하고 있습니다.",
      friendly: "지금 원인을 알아보고 있어요.",
      developer: "원인 조사 중.",
      office: "현재 장애 원인을 조사하고 있습니다.",
      writing: "현재 로그인에 문제가 생긴 원인을 조사하고 있습니다.",
    },
  },
  followUp: {
    request: "복구되면 다시 공지할 거야.",
    replies: {
      natural: "복구되면 다시 안내드리겠습니다.",
      friendly: "다시 로그인할 수 있게 되면 알려 드릴게요.",
      developer: "복구 후 재공지 예정.",
      office: "복구가 완료되는 대로 다시 공지하겠습니다.",
      writing: "다시 로그인하실 수 있게 되면 공지로 알려 드리겠습니다.",
    },
  },
};

export function outageExample(preset, selected) {
  const facts = Object.entries(noticeFacts)
    .filter(([id]) => selected[id])
    .map(([, fact]) => fact);
  return {
    question: [outageFacts, ...facts.map((f) => f.request), noticeRequest].join(
      " ",
    ),
    answer: [
      examples.outage.answers[preset],
      ...facts.map((f) => f.replies[preset]),
    ].join(" "),
  };
}
