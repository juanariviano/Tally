import type { ReactNode } from "react";
import { EntryFrame } from "@/components/layout/entry-frame";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <EntryFrame>{children}</EntryFrame>;
}
