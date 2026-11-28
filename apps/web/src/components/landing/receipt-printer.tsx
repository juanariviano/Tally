"use client";

import { RotateCcwIcon } from "lucide-react";
import { useInView } from "motion/react";
import { useRef, useState, type ReactNode } from "react";

export function ReceiptPrinter({ children }: { children: ReactNode }) {
  const scene = useRef<HTMLElement>(null);
  const inView = useInView(scene, { once: true, amount: 0.25 });
  const [printRun, setPrintRun] = useState(0);

  return (
    <figure ref={scene} className="lunch-receipt-scene" aria-label="Contoh struk makan siang" data-ready={inView || undefined}>
      <div className="lunch-receipt-printer">
        <div className="lunch-receipt-output">
          <div key={printRun} className="lunch-receipt-paper">{children}</div>
        </div>
      </div>
      {inView && (
        <button
          type="button"
          className="lunch-receipt-replay"
          title="Putar ulang animasi cetak"
          onClick={() => setPrintRun((run) => run + 1)}
        >
          <RotateCcwIcon size={15} aria-hidden />
          Putar ulang
        </button>
      )}
    </figure>
  );
}
