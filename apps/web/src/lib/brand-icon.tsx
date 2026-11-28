/**
 * Ikon PNG Tally (dipakai apple-icon, ikon PWA, dan ikon notifikasi) untuk ImageResponse.
 * `maskable`: beri ruang aman 10% agar tidak terpotong masker ikon Android.
 */
export function BrandIcon({ size, maskable = false }: { size: number; maskable?: boolean }) {
  const pad = maskable ? Math.round(size * 0.1) : 0;
  const inner = size - pad * 2;
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: maskable ? "#225a47" : "transparent",
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 32 32">
        <rect width="32" height="32" rx={maskable ? 0 : 9} fill="#225a47" />
        <g stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" fill="none">
          <path d="M9.5 9v14M13.5 9v14M17.5 9v14M21.5 9v14" />
          <path d="M6.5 20.5 25.5 11.5" />
        </g>
      </svg>
    </div>
  );
}
