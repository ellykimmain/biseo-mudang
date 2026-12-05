/* 업종(역할)별 카피 — 판정 문구·택일 라벨·미팅 기준이 역할에 따라 바뀐다. */

import type { IndustryKey, Status } from "./types";

export interface StatusCopy {
  judge: string;
  reason: string;
  action: string;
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
  /** 역할별 핵심 판단 대상 (미팅 브리핑·카드 문구에 사용) */
  focus: string[];
  meetingNote: string;
  copy: Record<Status, StatusCopy>;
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
    focus: ["보고", "승진", "미팅", "이직"],
    meetingNote: "결론을 먼저 말하고, 요청은 한 가지만 담으십시오.",
    copy: {
      good: {
        judge: "보고와 면담, 오늘 올리십시오",
        reason: "{evidence} — 결정권자가 숫자를 받아들일 자리에 있습니다.",
        action: "{slot}에 보고를 올리고, 요청은 한 가지로 좁혀 말하십시오. 답을 재촉하면 하루가 더 걸립니다.",
      },
      hold: {
        judge: "확답을 재촉하지 말고 자료를 다지십시오",
        reason: "{evidence} — 근거가 한 장 모자란 상태입니다.",
        action: "{slot} 사이에 비교표와 일정만 정리해 두고, 승인 요청은 다음 근무일로 넘기십시오.",
      },
      avoid: {
        judge: "이직·서명·지출을 오늘 확정하지 마십시오",
        reason: "{evidence} — 말이 오가면서 조건이 어긋나기 쉬운 날입니다.",
        action: "{slot}에는 내부 문서 정리만 하십시오. 면담·지원·결재 요청은 날을 바꾸십시오.",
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
    focus: ["투자", "계약", "채용", "이사회"],
    meetingNote: "결론부터 짧게, 계약 조건을 먼저 확정하십시오.",
    copy: {
      good: {
        judge: "계약 조건, 오늘 확정하십시오",
        reason: "{evidence} — 상대가 조건을 먼저 열어 둔 날입니다.",
        action: "{slot}에 밸류에이션과 이사회 조항을 서면으로 확정하십시오. 답장은 서두르지 마십시오.",
      },
      hold: {
        judge: "결정을 하루 미루고 조항을 확인하십시오",
        reason: "{evidence} — 확인되지 않은 조항이 남아 있습니다.",
        action: "{slot}에는 수정본만 받아 두고, 서명은 다음 날로 넘기십시오.",
      },
      avoid: {
        judge: "서명과 지출을 피하십시오",
        reason: "{evidence} — 구두 합의가 어긋나기 쉬운 날입니다.",
        action: "{slot}까지 내부 정리와 서류 검토만 하십시오. 신규 약속은 잡지 마십시오.",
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
    focus: ["임대차", "채용", "발주", "정산"],
    meetingNote: "인상 폭을 먼저 확인하고, 서면 합의를 요청하십시오.",
    copy: {
      good: {
        judge: "임대차 조건, 오늘 확정하십시오",
        reason: "{evidence} — 갱신 시점이 다가옵니다. 구두 합의는 남지 않습니다.",
        action: "{slot}에 보증금·기간 조건을 서면으로 요청하십시오. {avoidSlot} 이후에는 현장 점검만 하십시오.",
      },
      hold: {
        judge: "채용 결정을 미루십시오",
        reason: "{evidence} — 지원자 조건이 아직 정리되지 않았습니다.",
        action: "{slot}에 후보 두 명의 근무 조건을 비교표로 정리해 두십시오.",
      },
      avoid: {
        judge: "계약금 지출을 미루십시오",
        reason: "{evidence} — 현금 흐름이 가장 얇은 구간입니다.",
        action: "{slot}에는 발주와 결제를 넘기고 매장 점검만 하십시오.",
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
    focus: ["개원", "인증", "장비", "인력"],
    meetingNote: "예산 상한을 먼저 말하고, 설치일을 확정하십시오.",
    copy: {
      good: {
        judge: "장비 도입, 오늘 결정하십시오",
        reason: "{evidence} — 인증 일정이 앞당겨졌습니다. 견적은 오늘까지 유효합니다.",
        action: "{slot}에 설치일과 A/S 조건을 확정하십시오. 그 뒤에는 진료에 집중하십시오.",
      },
      hold: {
        judge: "프로토콜 변경을 보류하십시오",
        reason: "{evidence} — 인력 배치가 확정되지 않았습니다.",
        action: "{slot}까지 간호·원무 인력표를 먼저 확정하고 다음 주에 다시 보십시오.",
      },
      avoid: {
        judge: "개원·이전 발표를 피하십시오",
        reason: "{evidence} — 대외 공지가 어긋나면 환자 문의가 먼저 흔들립니다.",
        action: "{slot}에는 내부 일정만 정리하고 공지는 다음 주로 미루십시오.",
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
    focus: ["제안", "견적", "계약", "수금"],
    meetingNote: "업무 범위를 먼저 확정하고, 단가는 마지막에 꺼내십시오.",
    copy: {
      good: {
        judge: "견적, 오늘 보내십시오",
        reason: "{evidence} — 상대 예산이 이번 주 확정됩니다. 늦으면 후보에서 빠집니다.",
        action: "{slot}에 제안서와 견적을 한 장으로 정리해 보내십시오. 답은 재촉하지 마십시오.",
      },
      hold: {
        judge: "단가 협상을 미루십시오",
        reason: "{evidence} — 상대가 예산 범위를 아직 열지 않았습니다.",
        action: "{slot}에는 업무 범위 초안만 보내고, 단가는 다음 연락으로 미루십시오.",
      },
      avoid: {
        judge: "신규 계약을 잡지 마십시오",
        reason: "{evidence} — 일정이 겹칩니다. 지금 잡으면 기존 납기에 영향이 갑니다.",
        action: "{slot}에는 기존 건 마감에 집중하고, 신규 문의는 다음 주로 넘기십시오.",
      },
    },
  },
};

export function industryOf(key: IndustryKey): Industry {
  return INDUSTRIES[key] ?? INDUSTRIES.office;
}
