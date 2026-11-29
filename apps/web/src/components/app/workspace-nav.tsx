"use client";

import { BellIcon, ChevronDownIcon, LayersIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { useMyGroups } from "@/hooks/use-my-groups";
import { groupIdFromPath } from "./group-nav";

export function WorkspaceNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const groups = useMyGroups();
  const groupId = groupIdFromPath(pathname);
  const others = groups.data?.filter((group) => group.id !== groupId) ?? [];
  const name = user?.displayName || user?.email || "Tamu";

  return (
    <nav
      aria-label="Navigasi ruang kerja"
      style={{ viewTransitionName: "app-toolbar" }}
      className="hidden border-b bg-toolbar text-feature-foreground lg:block"
    >
      <div className="mx-auto flex h-17 w-full max-w-7xl items-center gap-6 px-8">
        <Link href="/groups" className="inline-flex min-h-11 shrink-0 items-center" aria-label="Tally — grup saya">
          <Logo />
        </Link>
        <Link
          href="/groups"
          transitionTypes={["nav-back"]}
          aria-current={pathname === "/groups" ? "page" : undefined}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-white/10 aria-[current=page]:bg-white/12 aria-[current=page]:font-extrabold"
        >
          <LayersIcon className="size-4" aria-hidden /> Grup saya
        </Link>
        {groupId && others.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="on-toolbar">Ganti grup <ChevronDownIcon aria-hidden data-icon="inline-end" /></Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="min-w-56">
              <DropdownMenuGroup>
                {others.slice(0, 5).map((group) => (
                  <DropdownMenuItem key={group.id} asChild className="min-h-11 px-3">
                    <Link href={`/groups/${group.id}`} transitionTypes={["nav-tab"]}>{group.name}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <Button asChild variant="on-toolbar" size="icon-lg">
            <Link href="/notifikasi" aria-label="Notifikasi" aria-current={pathname === "/notifikasi" ? "page" : undefined}>
              <BellIcon aria-hidden />
            </Link>
          </Button>
          <Link
            href="/akun"
            transitionTypes={["nav-tab"]}
            aria-current={pathname === "/akun" ? "page" : undefined}
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-white/10 aria-[current=page]:bg-white/12 aria-[current=page]:font-extrabold"
          >
            <MemberAvatar member={{ displayName: name, order: 0 }} size="sm" />
            <span className="truncate">Akun</span>
          </Link>
        </div>
      </div>
    </nav>
  );
}
