/* 타로 — 메이저 아르카나 22장. 날짜·이름에서 결정적으로 뽑아 쓴다(같은 날 같은 결과). */

export interface Arcana {
  index: number;
  name: string;
  kr: string;
  keyword: string;
  upright: string;
  reversed: string;
  bias: number; // 정방향 기준 -1 ~ 1
}

export const MAJOR_ARCANA: Arcana[] = [
  { index: 0, name: "The Fool", kr: "바보", keyword: "새 출발", upright: "빈손으로 뛰어들 때 길이 열립니다. 준비가 끝나기를 기다리면 기회가 지나갑니다.", reversed: "무모한 출발은 뒤처리 비용으로 돌아옵니다. 확인되지 않은 조건은 잡지 마십시오.", bias: 0.4 },
  { index: 1, name: "The Magician", kr: "마법사", keyword: "주도", upright: "가진 것을 도구로 쓰는 날입니다. 먼저 제안한 쪽이 판을 잡습니다.", reversed: "말만 앞서면 신뢰가 깎입니다. 약속은 문서로 남기십시오.", bias: 0.7 },
  { index: 2, name: "The High Priestess", kr: "여사제", keyword: "침묵", upright: "말보다 관찰이 이득입니다. 상대의 속내를 읽고 나서 움직이십시오.", reversed: "숨긴 정보가 발목을 잡습니다. 확인하지 않은 채 넘기지 마십시오.", bias: -0.1 },
  { index: 3, name: "The Empress", kr: "여황제", keyword: "결실", upright: "키워 둔 것이 값을 냅니다. 관계와 실적을 거두는 날입니다.", reversed: "과한 배려가 일의 경계를 무너뜨립니다. 선을 그으십시오.", bias: 0.6 },
  { index: 4, name: "The Emperor", kr: "황제", keyword: "통제", upright: "규칙과 권한을 세우는 날입니다. 결재선을 분명히 하십시오.", reversed: "강압이 반발을 부릅니다. 지시보다 합의가 남습니다.", bias: 0.3 },
  { index: 5, name: "The Hierophant", kr: "교황", keyword: "절차", upright: "검증된 방식이 답입니다. 선례와 규정을 확인하십시오.", reversed: "관행에 얽매이면 기회를 놓칩니다. 예외를 검토하십시오.", bias: 0.0 },
  { index: 6, name: "The Lovers", kr: "연인", keyword: "선택", upright: "사람을 고르는 날입니다. 함께할 사람을 분명히 하십시오.", reversed: "양다리·모호한 약속이 화를 부릅니다. 하나를 정하십시오.", bias: 0.2 },
  { index: 7, name: "The Chariot", kr: "전차", keyword: "추진", upright: "밀어붙이면 통합니다. 다만 방향을 먼저 고정하십시오.", reversed: "속도가 통제를 벗어납니다. 일정을 줄이고 다시 잡으십시오.", bias: 0.65 },
  { index: 8, name: "Strength", kr: "힘", keyword: "절제", upright: "세게 밀지 말고 오래 버티십시오. 인내가 협상력을 만듭니다.", reversed: "감정이 앞서면 판을 잃습니다. 답장을 미루십시오.", bias: 0.3 },
  { index: 9, name: "The Hermit", kr: "은둔자", keyword: "검토", upright: "혼자 들여다볼 때 답이 보입니다. 자료를 다시 읽으십시오.", reversed: "고립이 판단을 흐립니다. 한 사람에게 자문을 구하십시오.", bias: -0.25 },
  { index: 10, name: "Wheel of Fortune", kr: "운명의 수레바퀴", keyword: "전환", upright: "흐름이 바뀌는 날입니다. 올라탈 기회를 놓치지 마십시오.", reversed: "기다린다고 돌아오지 않습니다. 조건을 새로 짜십시오.", bias: 0.35 },
  { index: 11, name: "Justice", kr: "정의", keyword: "계약", upright: "문서와 조건이 승부를 가릅니다. 계약서를 다시 읽으십시오.", reversed: "불리한 조항이 뒤늦게 드러납니다. 서명을 미루십시오.", bias: 0.15 },
  { index: 12, name: "The Hanged Man", kr: "매달린 사람", keyword: "보류", upright: "지금은 멈춰야 이득입니다. 서두르면 손해가 커집니다.", reversed: "미룬 일이 쌓여 발목을 잡습니다. 하나만 끝내십시오.", bias: -0.4 },
  { index: 13, name: "The Death", kr: "죽음", keyword: "정리", upright: "끝낼 것을 끝내야 새 판이 열립니다. 손절이 이득입니다.", reversed: "질질 끄는 관계·계약이 비용을 만듭니다. 마무리하십시오.", bias: -0.15 },
  { index: 14, name: "Temperance", kr: "절제", keyword: "조율", upright: "속도와 조건을 맞추는 날입니다. 중간값에서 합의하십시오.", reversed: "과한 욕심이 균형을 깨뜨립니다. 한 걸음 물러서십시오.", bias: 0.25 },
  { index: 15, name: "The Devil", kr: "악마", keyword: "집착", upright: "조건에 묶여 있다면 이유를 확인하십시오. 손익을 다시 계산할 때입니다.", reversed: "묶여 있던 것이 풀립니다. 다만 대가를 먼저 확인하십시오.", bias: -0.6 },
  { index: 16, name: "The Tower", kr: "탑", keyword: "붕괴", upright: "예고 없이 흔들리는 날입니다. 확정된 것도 재확인하십시오.", reversed: "큰 사고는 피하지만 잔손실이 납니다. 지출을 막으십시오.", bias: -0.8 },
  { index: 17, name: "The Star", kr: "별", keyword: "회복", upright: "막혔던 길이 트입니다. 오래 미뤄 둔 제안을 꺼내십시오.", reversed: "기대만 앞서면 실망이 큽니다. 근거를 확인하십시오.", bias: 0.55 },
  { index: 18, name: "The Moon", kr: "달", keyword: "불확실", upright: "보이지 않는 변수가 있습니다. 확정 전 확인이 필수입니다.", reversed: "오해가 풀립니다. 다만 구두 약속은 남기십시오.", bias: -0.45 },
  { index: 19, name: "The Sun", kr: "태양", keyword: "성과", upright: "드러내면 이깁니다. 발표·보고·영업에 좋은 날입니다.", reversed: "과시가 구설을 부릅니다. 성과는 숫자로만 말하십시오.", bias: 0.85 },
  { index: 20, name: "Judgement", kr: "심판", keyword: "재기", upright: "미뤄 둔 결정을 내릴 때입니다. 결론을 미루지 마십시오.", reversed: "평가를 두려워하면 기회를 놓칩니다. 근거로 말하십시오.", bias: 0.3 },
  { index: 21, name: "The World", kr: "세계", keyword: "완성", upright: "한 주기가 닫힙니다. 마무리와 정산에 집중하십시오.", reversed: "마지막 한 조각이 빠졌습니다. 세부를 확인하십시오.", bias: 0.5 },
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DrawnCard {
  arcana: Arcana;
  reversed: boolean;
  bias: number;
  reading: string;
}

export function drawCard(seedText: string): DrawnCard {
  const rand = mulberry32(hashString(seedText));
  const index = Math.floor(rand() * MAJOR_ARCANA.length);
  const reversed = rand() < 0.42;
  const arcana = MAJOR_ARCANA[index];
  return {
    arcana,
    reversed,
    bias: reversed ? -arcana.bias * 0.8 : arcana.bias,
    reading: reversed ? arcana.reversed : arcana.upright,
  };
}

export function cardLabel(card: DrawnCard): string {
  return `${card.arcana.kr}${card.reversed ? " 역방향" : ""}`;
}
