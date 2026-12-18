import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#F6F7F9",
        card: "#FFFFFF",
        ink: "#111111",
        muted: "#767676",
        faint: "#A9ADB3",
        line: "#EEF0F2",
        green: "#00704A",
        "green-deep": "#005C3C",
        "green-soft": "#E9F4EF",
        amber: "#D99A00",
        "amber-soft": "#FBF3E2",
        red: "#D14343",
        "red-soft": "#FCECEC",
        night: "#0D0D0D",
      },
      fontFamily: {
        sans: [
          "Pretendard Variable",
          "Pretendard",
          "-apple-system",
          "BlinkMacSystemFont",
          "Apple SD Gothic Neo",
          "Noto Sans KR",
          "Segoe UI",
          "sans-serif",
        ],
      },
      boxShadow: {
        card: "0 4px 20px rgba(0,0,0,0.04)",
        lift: "0 12px 32px rgba(0,0,0,0.08)",
        tab: "0 -6px 24px rgba(17,17,17,0.045)",
      },
      borderRadius: {
        card: "28px",
      },
    },
  },
  plugins: [],
};

export default config;
