import { EntryFrame } from "@/components/layout/entry-frame";
import { JoinInvite } from "./join-invite";

export const metadata = {
  title: "Undangan grup",
  robots: { index: false, follow: false },
};

export default function JoinPage() {
  return <EntryFrame><JoinInvite /></EntryFrame>;
}
