/* 업종(역할)별 카피 — 판정 문구·택일 라벨·미팅 기준이 역할에 따라 바뀐다.
 *
 * 말투는 '집사' — 단정하지 않고 한 발 물러서서 여지를 남긴다.
 * 명령조 어미는 쓰지 않고, "~듯합니다 / ~편이 좋겠습니다 / ~어떨까요?"로 끝맺는다.
 * 토·일요일에는 평일 업무 어휘 대신 weekend 카피로 분기한다.
 */

import type { IndustryKey, Status } from "./types";

export interface StatusCopy {
  judge: string;
  reason: string;
  action: string;
}

export interface LabelSet {
  good: [string, string, string];
  hold: [string, string, string];
  avoid: [string, string, string];
}

export interface Industry {
  key: IndustryKey;
  label: string;
  /** 헤더 모드 알약에 쓰는 짧은 이름 (예: 대표 모드) */
  mode: string;
  /** 오늘 상태 배지에 쓰는 운 이름 (예: 계약운) */
  fortune: string;
  chip: string;
  desc: string;
  field: string;
  /** 택일 타일·후보 슬롯에 쓰는 역할별 행동 라벨 */
  goodLabels: [string, string, string];
  holdLabels: [string, string, string];
  avoidLabels: [string, string, string];
  /** 주말용 라벨 — 평일 업무 어휘 대신 가벼운 말 */
  weekendLabels: LabelSet;
  /** 역할별 핵심 판단 대상 (미팅 브리핑·카드 문구에 사용) */
  focus: string[];
  meetingNote: string;
  copy: Record<Status, StatusCopy>;
  /** 주말(토·일) 카피 */
  weekendCopy: Record<Status, StatusCopy>;
}

export const INDUSTRY_ORDER: IndustryKey[] = ["office", "ceo", "owner", "doctor", "freelancer"];

export const INDUSTRIES: Record<IndustryKey, Industry> = {
  office: {
    key: "office",
    label: "직장인·팀장",
    mode: "직장인 모드",
    fortune: "보고운",
    chip: "직장인",
    desc: "보고 · 승진 · 미팅 · 이직",
    field: "보고·이직",
    goodLabels: ["보고 권장", "미팅 권장", "정리 권장"],
    holdLabels: ["자료 확인", "회의 조율", "일정 비움"],
    avoidLabels: ["내부 정리", "문서 검토", "일정 비움"],
    weekendLabels: {
      good: ["밀린 정리", "가벼운 연락", "산책"],
      hold: ["자료 정리", "집안일", "쉼"],
      avoid: ["휴식", "독서", "일 비움"],
    },
    focus: ["보고", "승진", "미팅", "이직"],
    meetingNote: "결론을 먼저 말씀하시고, 요청은 한 가지만 담아 두시면 좋겠습니다.",
    copy: {
      good: {
        judge: "보고와 면담은 오늘, 올려 두시면 좋겠습니다",
        reason: "{evidence} — 결정권자가 숫자를 받아들일 만한 자리에 있는 듯합니다.",
        action:
          "{slot}에 보고를 올려 두시면 좋겠습니다. 요청은 한 가지로 좁혀 두시면 답도 조금 빨라질 듯합니다.",
      },
      hold: {
        judge: "확답은 내일로 미루시고, 오늘은 숫자만 다져 보시면 어떨까요",
        reason: "{evidence} — 근거가 한 장쯤 모자란 듯합니다.",
        action:
          "{slot} 사이에 비교표와 일정만 정리해 두시고, 승인 요청은 다음 근무일로 넘기셔도 늦지 않습니다.",
      },
      avoid: {
        judge: "이직과 서명은 오늘보다 내일이, 조금 더 편해 보입니다",
        reason: "{evidence} — 말이 오가다 조건이 어긋나기 쉬운 날입니다.",
        action:
          "{slot}에는 내부 문서 정리만 해 두시고, 면담·지원·결재 요청은 날을 바꾸시면 좋겠습니다.",
      },
    },
    weekendCopy: {
      good: {
        judge: "다음 주 일정은 오늘, 미리 가늠해 보시면 좋겠습니다",
        reason: "{evidence} — 주말에 한 번 정리해 두면 다음 주가 한결 가벼워집니다.",
        action:
          "{slot}에 다음 주 할 일을 세 줄로만 적어 두시면 좋겠습니다. 미뤄 둔 연락 하나도 함께 꺼내 보시면 어떨까요?",
      },
      hold: {
        judge: "오늘은 욕심내지 마시고, 한 템포 쉬어가시는 편이 어떨까요",
        reason: "{evidence} — 쉬는 날까지 일을 벌이면 다음 주가 무거워질 수 있습니다.",
        action:
          "{slot}에는 밀린 자료만 조용히 정리해 두시고, 일은 월요일로 넘기셔도 괜찮을 듯합니다.",
      },
      avoid: {
        judge: "무리한 약속은 미루시고, 집에서 정리하시는 편이 나아 보입니다",
        reason: "{evidence} — 주말에 일을 벌이면 다음 주 첫날이 유난히 바빠지기 쉽습니다.",
        action:
          "{slot}에는 휴식이나 가벼운 산책으로 채우시고, 일 이야기는 잠시 내려 두셔도 좋겠습니다.",
      },
    },
  },
  ceo: {
    key: "ceo",
    label: "법인·스타트업 대표",
    mode: "대표 모드",
    fortune: "계약운",
    chip: "법인·대표",
    desc: "투자 · 계약 · 핵심 인력",
    field: "투자·계약",
    goodLabels: ["서명 권장", "협상 권장", "보고 권장"],
    holdLabels: ["조건 확인", "자료 검토", "일정 비움"],
    avoidLabels: ["내부 정리", "서류 검토", "일정 비움"],
    weekendLabels: {
      good: ["주간 계획", "가벼운 만남", "정리"],
      hold: ["생각 정리", "주간 점검", "쉼"],
      avoid: ["휴식", "재충전", "일 비움"],
    },
    focus: ["투자", "계약", "채용", "자금"],
    meetingNote: "결론부터 짧게 말씀하시고, 계약 조건을 먼저 확인해 두시면 좋겠습니다.",
    copy: {
      good: {
        judge: "계약 조건은 오늘, 서면으로 남겨 두시면 좋겠습니다",
        reason: "{evidence} — 상대가 조건을 먼저 열어 둔 날입니다.",
        action:
          "{slot}에 회사 가치와 계약 조항을 서면으로 정리해 두시면 좋겠습니다. 답장은 서두르지 않으셔도 됩니다.",
      },
      hold: {
        judge: "결정은 하루 미루시고, 조항을 한 번 더 보시는 편이 좋겠습니다",
        reason: "{evidence} — 아직 확인되지 않은 조항이 남아 있습니다.",
        action:
          "{slot}에는 수정본만 받아 두시고, 서명은 다음 날로 넘기셔도 괜찮을 듯합니다.",
      },
      avoid: {
        judge: "서명과 지출은 오늘, 잠시 내려 두시는 편이 안전해 보입니다",
        reason: "{evidence} — 구두 합의가 어긋나기 쉬운 날입니다.",
        action:
          "{slot}까지는 내부 정리와 서류 검토에 머무시고, 새 약속은 잡지 않으시는 편이 좋겠습니다.",
      },
    },
    weekendCopy: {
      good: {
        judge: "다음 주 큰 판은 오늘, 가만히 그려 보시면 좋겠습니다",
        reason: "{evidence} — 주말의 조용한 시간이 다음 주 판단을 한결 편하게 해 줍니다.",
        action:
          "{slot}에 다음 주 결정거리를 메모 한 장으로 정리해 두시면 좋겠습니다. 조급해하지 않으셔도 됩니다.",
      },
      hold: {
        judge: "주말에는 결정보다, 생각을 가다듬는 편이 어떨까요",
        reason: "{evidence} — 쉬는 날 내린 큰 결정은 뒤에 흔들리기 쉬운 법입니다.",
        action:
          "{slot}에는 자료만 훑어 두시고, 서명이나 지출은 평일로 넘기시면 좋겠습니다.",
      },
      avoid: {
        judge: "오늘은 일을 벌이지 마시고, 충전에 마음을 쓰시는 편이 좋겠습니다",
        reason: "{evidence} — 몸과 마음이 쉬어야 다음 주 판단도 맑아집니다.",
        action:
          "{slot}에는 가까운 사람과의 시간이나 휴식으로 채우시면 좋겠습니다. 일은 월요일에 다시 보셔도 늦지 않습니다.",
      },
    },
  },
  owner: {
    key: "owner",
    label: "자영업·매장 사장",
    mode: "사장 모드",
    fortune: "장사운",
    chip: "매장 사장",
    desc: "오픈 · 임대차 · 채용",
    field: "임대차·채용",
    goodLabels: ["계약 권장", "면접 권장", "정산 권장"],
    holdLabels: ["조건 확인", "시세 확인", "일정 비움"],
    avoidLabels: ["내부 정리", "서류 검토", "일정 비움"],
    weekendLabels: {
      good: ["매장 점검", "단골 인사", "정리"],
      hold: ["재고 정리", "주간 점검", "쉼"],
      avoid: ["휴식", "가족 시간", "일 비움"],
    },
    focus: ["임대차", "채용", "발주", "정산"],
    meetingNote: "인상 폭을 먼저 확인하시고, 서면 합의를 청해 두시면 좋겠습니다.",
    copy: {
      good: {
        judge: "임대차 조건은 오늘, 서면으로 잡아 두시면 좋겠습니다",
        reason: "{evidence} — 갱신 시점이 다가옵니다. 구두 약속은 남지 않는 법입니다.",
        action:
          "{slot}에 보증금과 기간 조건을 서면으로 청해 두시면 좋겠습니다. {avoidSlot} 이후에는 매장 점검만 하셔도 충분합니다.",
      },
      hold: {
        judge: "채용 결정은 조금 미루시고, 조건표부터 정리해 보시면 어떨까요",
        reason: "{evidence} — 지원자 조건이 아직 가지런하지 않습니다.",
        action:
          "{slot}에 후보 두 분의 근무 조건을 비교표로 정리해 두시면 판단이 한결 수월해집니다.",
      },
      avoid: {
        judge: "계약금은 오늘보다 내일이, 조금 더 안전해 보입니다",
        reason: "{evidence} — 현금 흐름이 가장 얇은 구간입니다.",
        action:
          "{slot}에는 발주와 결제를 잠시 미뤄 두시고, 매장 점검에 마음을 쓰시면 좋겠습니다.",
      },
    },
    weekendCopy: {
      good: {
        judge: "주말 매장은 오늘, 미리 점검해 두시면 좋겠습니다",
        reason: "{evidence} — 한 주 손님의 흐름을 돌아보기 좋은 시간입니다.",
        action:
          "{slot}에 다음 주 발주와 인력 일정을 간단히 적어 두시면 좋겠습니다. 무리한 확장은 다음 주에 다시 보셔도 됩니다.",
      },
      hold: {
        judge: "오늘은 장부보다 몸을, 먼저 돌보시는 편이 어떨까요",
        reason: "{evidence} — 쉬는 날까지 장부를 붙잡으면 다음 주가 더 무거워집니다.",
        action:
          "{slot}에는 매장 점검만 가볍게 하시고, 나머지는 월요일로 넘기셔도 괜찮습니다.",
      },
      avoid: {
        judge: "오늘은 결제와 발주를, 잠시 내려 두시는 편이 좋겠습니다",
        reason: "{evidence} — 주말 결제는 확인이 늦어지기 쉽습니다.",
        action:
          "{slot}에는 휴식이나 가족과의 시간으로 채우시면 좋겠습니다. 발주는 평일에 다시 확인하시면 됩니다.",
      },
    },
  },
  doctor: {
    key: "doctor",
    label: "병원·클리닉 원장",
    mode: "원장 모드",
    fortune: "진료운",
    chip: "병원 원장",
    desc: "개원 · 인증 · 장비 도입",
    field: "개원·장비",
    goodLabels: ["계약 권장", "면담 권장", "점검 권장"],
    holdLabels: ["조건 확인", "인력 검토", "일정 비움"],
    avoidLabels: ["내부 정리", "서류 검토", "일정 비움"],
    weekendLabels: {
      good: ["일정 정리", "주간 계획", "산책"],
      hold: ["서류 정리", "인력 점검", "쉼"],
      avoid: ["휴식", "가족 시간", "일 비움"],
    },
    focus: ["개원", "인증", "장비", "인력"],
    meetingNote: "예산 상한을 먼저 말씀하시고, 설치일을 확인해 두시면 좋겠습니다.",
    copy: {
      good: {
        judge: "장비 도입은 오늘, 결론을 내보셔도 좋을 듯합니다",
        reason: "{evidence} — 인증 일정이 앞당겨졌습니다. 견적도 오늘까지는 유효해 보입니다.",
        action:
          "{slot}에 설치일과 A/S 조건을 정리해 두시면 좋겠습니다. 그 뒤로는 진료에 마음을 쓰시면 됩니다.",
      },
      hold: {
        judge: "진료 방식 변경은 잠시 두시고, 인력표부터 보시면 어떨까요",
        reason: "{evidence} — 인력 배치가 아직 확정되지 않았습니다.",
        action:
          "{slot}까지는 간호·원무 인력표를 먼저 정리해 두시고, 다음 주에 다시 보시는 편이 좋겠습니다.",
      },
      avoid: {
        judge: "개원·이전 공지는 다음 주가, 조금 더 나아 보입니다",
        reason: "{evidence} — 대외 공지가 어긋나면 환자 문의가 먼저 흔들립니다.",
        action:
          "{slot}에는 내부 일정만 조용히 정리해 두시고, 공지는 다음 주로 미루시면 좋겠습니다.",
      },
    },
    weekendCopy: {
      good: {
        judge: "다음 주 진료 일정은 오늘, 미리 그려 보시면 좋겠습니다",
        reason: "{evidence} — 한 주의 환자 흐름을 돌아보기 좋은 날입니다.",
        action:
          "{slot}에 다음 주 인력과 장비 일정을 간단히 적어 두시면 좋겠습니다. 진료 생각은 잠시 내려 두셔도 됩니다.",
      },
      hold: {
        judge: "오늘은 원장님도, 잠시 쉬어가시는 편이 어떨까요",
        reason: "{evidence} — 쉬는 날의 여유가 다음 주 진료를 부드럽게 만듭니다.",
        action:
          "{slot}에는 밀린 서류만 가볍게 정리해 두시고, 나머지는 월요일로 넘기셔도 괜찮습니다.",
      },
      avoid: {
        judge: "개원·이전 이야기는, 다음 주에 다시 꺼내 보시면 좋겠습니다",
        reason: "{evidence} — 주말에 정한 큰일은 확인할 사람이 적습니다.",
        action:
          "{slot}에는 휴식과 가까운 사람과의 시간으로 채우시면 좋겠습니다. 공지는 평일에 다시 보시면 됩니다.",
      },
    },
  },
  freelancer: {
    key: "freelancer",
    label: "프리랜서·영업",
    mode: "프리랜서 모드",
    fortune: "수주운",
    chip: "프리랜서",
    desc: "제안 · 견적 · 계약",
    field: "제안·견적",
    goodLabels: ["발송 권장", "미팅 권장", "청구 권장"],
    holdLabels: ["범위 확인", "자료 검토", "일정 비움"],
    avoidLabels: ["내부 정리", "정산 검토", "일정 비움"],
    weekendLabels: {
      good: ["작업 정리", "가벼운 연락", "산책"],
      hold: ["파일 정리", "납기 점검", "쉼"],
      avoid: ["휴식", "독서", "작업 비움"],
    },
    focus: ["제안", "견적", "계약", "수금"],
    meetingNote: "업무 범위를 먼저 확인하시고, 단가는 마지막에 꺼내시면 좋겠습니다.",
    copy: {
      good: {
        judge: "견적은 오늘 보내 두시는 편이, 자리를 지킬 듯합니다",
        reason: "{evidence} — 상대 예산이 이번 주 안에 정해질 듯합니다. 늦으면 후보에서 빠질 수도 있습니다.",
        action:
          "{slot}에 제안서와 견적을 한 장으로 정리해 보내 두시면 좋겠습니다. 답은 재촉하지 않으셔도 됩니다.",
      },
      hold: {
        judge: "단가 이야기는 조금 미루시고, 업무 범위부터 맞춰 보시면 어떨까요",
        reason: "{evidence} — 상대가 아직 예산의 문을 열지 않았습니다.",
        action:
          "{slot}에는 업무 범위 초안만 보내 두시고, 단가는 다음 연락으로 미루셔도 괜찮습니다.",
      },
      avoid: {
        judge: "새 계약은 오늘 잡지 않으시는 편이, 납기를 지킬 듯합니다",
        reason: "{evidence} — 일정이 겹칩니다. 지금 잡으면 기존 납기에 영향이 갈 수도 있습니다.",
        action:
          "{slot}에는 기존 건 마감에 집중하시고, 새 문의는 다음 주로 넘기셔도 괜찮습니다.",
      },
    },
    weekendCopy: {
      good: {
        judge: "밀린 정리는 오늘, 가볍게 해 두시면 좋겠습니다",
        reason: "{evidence} — 한 주 작업을 되돌아보기 좋은 시간입니다.",
        action:
          "{slot}에 다음 주 납기와 연락할 곳을 한 장으로 적어 두시면 좋겠습니다. 새 일은 월요일에 다시 보셔도 됩니다.",
      },
      hold: {
        judge: "오늘은 작업보다 쉼을, 먼저 챙기시는 편이 어떨까요",
        reason: "{evidence} — 쉬는 날까지 붙잡으면 다음 주 집중이 흐려집니다.",
        action:
          "{slot}에는 작업 파일만 정리해 두시고, 단가·일정 이야기는 월요일로 넘기셔도 괜찮습니다.",
      },
      avoid: {
        judge: "새 일은 오늘 잡지 마시고, 몸을 쉬게 하시는 편이 좋겠습니다",
        reason: "{evidence} — 주말에 잡은 일정은 다음 주 납기를 조이기 쉽습니다.",
        action:
          "{slot}에는 산책이나 휴식으로 채우시고, 문의 답장은 월요일에 천천히 하셔도 늦지 않습니다.",
      },
    },
  },
};

export function industryOf(key: IndustryKey): Industry {
  return INDUSTRIES[key] ?? INDUSTRIES.office;
}

/** 그 날의 상태에 맞는 카피 — 주말이면 weekendCopy 로 분기. */
export function statusCopyOf(industry: Industry, status: Status, weekend: boolean): StatusCopy {
  return weekend ? industry.weekendCopy[status] : industry.copy[status];
}

/** 그 날의 상태에 맞는 슬롯 라벨 세트. */
export function labelsOf(industry: Industry, status: Status, weekend: boolean): [string, string, string] {
  if (weekend) return industry.weekendLabels[status];
  return status === "good" ? industry.goodLabels : status === "hold" ? industry.holdLabels : industry.avoidLabels;
}
