import App from "@/components/App";
import { todayKey } from "@/lib/date";
import { buildDatePreview } from "@/lib/server/date-preview";

/** 첫 화면은 서버에서 오늘 날짜로 계산해 그린다 — 첫 페인트에 이미 '값'이 있다. */
export const dynamic = "force-dynamic";

export default function Page() {
  const preview = buildDatePreview(todayKey());
  return <App preview={preview} />;
}
