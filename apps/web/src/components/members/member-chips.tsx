"use client";

import { cn } from "cn";
import { CheckIcon } from "lucide-react";
import { motion } from "motion/react";
import type { Member } from "@/hooks/use-group";
import { SPRING_SNAPPY } from "@/lib/motion";
import { MemberAvatar } from "./member-avatar";

/**
 * Chip anggota yang bisa dipilih (toggle). Target sentuh ≥ 44px; status terpilih
 * terlihat dari warna, centang, DAN aria-pressed (tidak hanya warna).
 */
export function MemberChip({
  member,
  selected,
  onToggle,
  label,
  meId,
}: {
  member: Member;
  selected: boolean;
  onToggle: () => void;
  label?: string;
  meId?: string | null;
}) {
  return (
    <motion.button
      type="button"
      aria-pressed={selected}
      onClick={onToggle}
      whileTap={{ scale: 0.95 }}
      transition={SPRING_SNAPPY}
      className={cn(
        "inline-flex h-11 items-center gap-2 rounded-full border pr-3.5 pl-1.5 text-sm font-semibold transition-colors",
        selected ? "border-primary bg-secondary text-secondary-foreground" : "border-border bg-card text-muted-foreground hover:bg-accent/50",
      )}
    >
      <span className="relative">
        <MemberAvatar member={member} size="sm" />
        {selected && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={SPRING_SNAPPY}
            className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card"
          >
            <CheckIcon className="size-2.5" strokeWidth={3.5} />
          </motion.span>
        )}
      </span>
      {label ?? (member.id === meId ? "Kamu" : member.displayName)}
    </motion.button>
  );
}

export function MemberChips({
  members,
  selected,
  onChange,
  meId,
  single = false,
  ariaLabel,
}: {
  members: Member[];
  selected: string[];
  onChange: (ids: string[]) => void;
  meId?: string | null;
  single?: boolean;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {members.map((m) => {
        const isSelected = selected.includes(m.id);
        return (
          <MemberChip
            key={m.id}
            member={m}
            meId={meId}
            selected={isSelected}
            onToggle={() => {
              if (single) onChange([m.id]);
              else onChange(isSelected ? selected.filter((id) => id !== m.id) : [...selected, m.id]);
            }}
          />
        );
      })}
    </div>
  );
}
