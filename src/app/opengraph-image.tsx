import { ImageResponse } from "next/og";

export const alt = "TokenTrim — LLM API Cost & Savings Calculator";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function HomeOpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "9999px",
              backgroundColor: "#10b981",
            }}
          />
          <span style={{ fontSize: "24px", fontWeight: 600, color: "#94a3b8" }}>
            TokenTrim by Meterline
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ fontSize: "56px", fontWeight: 700, lineHeight: 1.15 }}>
            Cut LLM API spend without guesswork
          </div>
          <div style={{ fontSize: "28px", color: "#cbd5e1", lineHeight: 1.4 }}>
            Deterministic savings across model choice, prompt caching, batch pricing, routing,
            and committed capacity.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {["1. Model Choice", "2. Prompt Caching", "3. Batch API", "4. Meterline"].map(
            (label) => (
              <div
                key={label}
                style={{
                  display: "flex",
                  padding: "12px 20px",
                  borderRadius: "12px",
                  backgroundColor: "#1e293b",
                  border: "1px solid #334155",
                  fontSize: "20px",
                  fontWeight: 600,
                  color: "#e2e8f0",
                }}
              >
                {label}
              </div>
            )
          )}
        </div>
      </div>
    ),
    { ...size }
  );
}
