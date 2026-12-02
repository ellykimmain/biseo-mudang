import type { Status } from "./types";

export const STATUS_LABEL: Record<Status, string> = {
  good: "권장",
  hold: "보류",
  avoid: "회피",
};

export const STATUS_HEX: Record<Status, string> = {
  good: "#2F6B4F",
  hold: "#8A7A55",
  avoid: "#8C3A32",
};
