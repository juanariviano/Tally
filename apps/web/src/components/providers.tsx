"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { OutboxProvider } from "@/hooks/use-outbox";

/**
 * MotionConfig reducedMotion="user": bila pengguna mengaktifkan "kurangi gerakan" di OS,
 * Motion mematikan animasi transform/layout tetapi tetap menjalankan opacity — sesuai
 * prinsip "kurangi, jangan hilangkan makna" (CLAUDE.md §8).
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <OutboxProvider>
          <TooltipProvider delayDuration={300}>
            {children}
            <Toaster />
          </TooltipProvider>
        </OutboxProvider>
      </AuthProvider>
    </MotionConfig>
  );
}
