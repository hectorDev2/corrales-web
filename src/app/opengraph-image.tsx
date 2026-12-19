import { ImageResponse } from "next/og";

export const alt = "Pollería Corrales Cusco — pollo a la brasa, parrillas y delivery";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#e4002b",
          color: "#ffffff",
        }}
      >
        <div style={{ fontSize: 150, fontWeight: 700 }}>CORRALES</div>
        <div style={{ fontSize: 48, marginTop: 8 }}>Pollo a la brasa · Parrillas · Delivery</div>
        <div style={{ fontSize: 36, marginTop: 40, opacity: 0.9 }}>Cusco · restobar-corrales.com</div>
      </div>
    ),
    size,
  );
}
