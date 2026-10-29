import { cn } from "cn";
import { initials, memberStyle } from "@/lib/member-colors";

interface AvatarMember {
  displayName: string;
  order: number;
  uid?: string | null;
}

const SIZES = {
  xs: "size-6 text-[0.625rem]",
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-12 text-base",
} as const;

/**
 * Inisial di atas warna identitas anggota. Nama yang belum diklaim (belum punya akun)
 * diberi garis putus-putus — tanda bahwa orangnya belum bergabung.
 */
export function MemberAvatar({
  member,
  size = "md",
  className,
}: {
  member: AvatarMember;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const unclaimed = member.uid === null;
  return (
    <span
      aria-hidden
      style={memberStyle(member.order)}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight select-none",
        unclaimed && "outline-2 outline-offset-[-2px] outline-current/40 outline-dashed",
        SIZES[size],
        className,
      )}
    >
      {initials(member.displayName)}
    </span>
  );
}

/** Tumpukan avatar untuk kartu grup. */
export function AvatarStack({ members, max = 4 }: { members: AvatarMember[]; max?: number }) {
  const shown = members.slice(0, max);
  const rest = members.length - shown.length;
  return (
    <span className="flex items-center -space-x-2">
      {shown.map((m) => (
        <MemberAvatar key={`${m.order}-${m.displayName}`} member={m} size="sm" className="ring-2 ring-card" />
      ))}
      {rest > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground ring-2 ring-card">
          +{rest}
        </span>
      )}
    </span>
  );
}
