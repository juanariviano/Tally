"use client";

import { EllipsisVerticalIcon, LinkIcon, PencilIcon, ShieldIcon, UserPlusIcon, UserRoundPlusIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { displayNameSchema, type InviteSummary } from "@tally/core";
import { PageHeader, Panel } from "@/components/layout/page-header";
import { PageTransition } from "@/components/layout/page-transition";
import { ResponsiveSheet } from "@/components/layout/responsive-sheet";
import { EditMemberSheet } from "@/components/members/edit-member-sheet";
import { InviteShareSheet } from "@/components/members/invite-share-sheet";
import { MemberAvatar } from "@/components/members/member-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { useGroup, type Member } from "@/hooks/use-group";
import { formatShortDate, todayIso } from "@/lib/dates";
import { call, toCallError } from "@/lib/firebase/callable";
import { listItem } from "@/lib/motion";

interface CreatedInvite {
  token: string;
  expiresAt: string;
  claimName: string | null;
}

export default function MembersPage() {
  const { groupId, group, members, me, isAdmin } = useGroup();
  const open = group?.status === "open";
  const [editing, setEditing] = useState<Member | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState("");
  const [invite, setInvite] = useState<CreatedInvite | null>(null);
  const [invites, setInvites] = useState<InviteSummary[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const unclaimed = members.filter((m) => m.uid === null).length;

  const [invitesVersion, setInvitesVersion] = useState(0);
  const loadInvites = () => setInvitesVersion((v) => v + 1);

  // Daftar undangan hanya bisa dibaca lewat callable (rules menolak baca langsung).
  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    call("listInvites", { groupId })
      .then((result) => !cancelled && setInvites(result.invites))
      .catch(() => !cancelled && setInvites([]));
    return () => {
      cancelled = true;
    };
  }, [groupId, isAdmin, invitesVersion]);

  async function createInvite(memberId: string | null, claimName: string | null) {
    setBusy(memberId ? `claim-${memberId}` : "invite");
    try {
      const result = await call("createInvite", { groupId, memberId, expiresInDays: memberId ? 3 : 7 });
      setInvite({ token: result.token, expiresAt: result.expiresAt, claimName });
      loadInvites();
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function revoke(inviteId: string) {
    setBusy(`revoke-${inviteId}`);
    try {
      await call("revokeInvite", { groupId, inviteId });
      toast.success("Tautan dicabut");
      loadInvites();
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function addMember() {
    const parsed = displayNameSchema.safeParse(newName);
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Isi nama.");
    setBusy("add");
    try {
      await call("addMember", { groupId, displayName: parsed.data });
      toast.success(`${parsed.data} ditambahkan`);
      setNewName("");
      setAdding(false);
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  async function setRole(member: Member, role: "admin" | "member") {
    setBusy(`role-${member.id}`);
    try {
      await call("updateMember", { groupId, memberId: member.id, role });
      toast.success(role === "admin" ? `${member.displayName} sekarang admin` : `${member.displayName} sekarang anggota biasa`);
    } catch (error) {
      toast.error(toCallError(error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-6">
        <PageHeader
          title="Anggota"
          subtitle={`${members.length} orang${unclaimed ? ` · ${unclaimed} belum bergabung` : ""}`}
          actions={
            isAdmin &&
            open && (
              <>
                <Button variant="secondary" onClick={() => setAdding(true)}>
                  <UserRoundPlusIcon /> Tambah nama
                </Button>
                <Button onClick={() => createInvite(null, null)} disabled={busy === "invite"}>
                  {busy === "invite" ? <Spinner /> : <UserPlusIcon />} Undang
                </Button>
              </>
            )
          }
        />

        <Panel>
          <ul className="-my-2 divide-y divide-rule">
            <AnimatePresence initial={false}>
              {members.map((m) => {
                const isMe = m.id === me?.id;
                const canEdit = isMe || isAdmin;
                return (
                  <motion.li key={m.id} layout variants={listItem} initial="initial" animate="animate" exit="exit" className="flex items-center gap-3 py-3">
                    <MemberAvatar member={m} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[0.9375rem] font-semibold">
                          {m.displayName}
                          {isMe && <span className="font-normal text-muted-foreground"> (kamu)</span>}
                        </span>
                        {m.role === "admin" && <Badge variant="secondary">Admin</Badge>}
                        {m.uid === null && <Badge variant="neutral">Belum bergabung</Badge>}
                      </span>
                      <span className="block truncate text-[0.8125rem] text-muted-foreground">
                        {m.paymentMethods.length
                          ? m.paymentMethods.map((p) => p.provider).join(" · ")
                          : isMe
                            ? "Tambahkan rekening agar teman mudah transfer"
                            : "Belum ada info rekening"}
                      </span>
                    </span>
                    {canEdit && open && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" aria-label={`Aksi untuk ${m.displayName}`}>
                            {busy?.endsWith(m.id) ? <Spinner /> : <EllipsisVerticalIcon />}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-56">
                          <DropdownMenuItem onSelect={() => setEditing(m)}>
                            <PencilIcon /> {isMe ? "Ubah profil grup" : m.uid === null ? "Ubah nama & rekening" : "Ubah nama"}
                          </DropdownMenuItem>
                          {isAdmin && !isMe && (
                            <>
                              {m.role === "member" && (
                                <DropdownMenuItem onSelect={() => createInvite(m.id, m.displayName)}>
                                  <LinkIcon /> {m.uid === null ? "Buat tautan klaim" : "Klaim ulang akun tamu"}
                                </DropdownMenuItem>
                              )}
                              {m.uid !== null && (
                                <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem onSelect={() => setRole(m, m.role === "admin" ? "member" : "admin")}>
                                    <ShieldIcon /> {m.role === "admin" ? "Jadikan anggota biasa" : "Jadikan admin"}
                                  </DropdownMenuItem>
                                </>
                              )}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        </Panel>

        {isAdmin && (
          <Panel title="Tautan undangan">
            {invites === null ? (
              <span className="block h-16 animate-pulse rounded-xl bg-muted" />
            ) : invites.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada tautan. Tekan “Undang” untuk membuat tautan bergabung.</p>
            ) : (
              <ul className="-my-2 divide-y divide-rule">
                {invites.map((inv) => {
                  const used = inv.singleUse && inv.uses > 0;
                  const status = inv.revoked ? (used ? "Terpakai" : "Dicabut") : inv.expired ? "Kedaluwarsa" : "Aktif";
                  return (
                    <li key={inv.inviteId} className="flex items-center gap-3 py-3">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[0.9375rem] font-semibold">
                          {inv.memberName ? `Klaim: ${inv.memberName}` : "Undangan umum"}
                        </span>
                        <span className="block text-[0.8125rem] text-muted-foreground">
                          {inv.uses}× dipakai · berlaku s.d. {formatShortDate(todayIso(new Date(inv.expiresAt)))}
                        </span>
                      </span>
                      <Badge variant={status === "Aktif" ? "positive" : "neutral"}>{status}</Badge>
                      {status === "Aktif" && (
                        <Button size="sm" variant="ghost" onClick={() => revoke(inv.inviteId)} disabled={busy === `revoke-${inv.inviteId}`}>
                          Cabut
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        )}

        {!isAdmin && (
          <p className="text-sm text-muted-foreground">Mau mengajak teman? Minta admin grup membuat tautan undangan.</p>
        )}
      </div>

      {editing && (
        <EditMemberSheet
          key={editing.id}
          groupId={groupId}
          member={editing}
          canEditPayment={editing.id === me?.id || (isAdmin && editing.uid === null)}
          canEditWhatsApp={editing.id === me?.id}
          open
          onOpenChange={(value) => !value && setEditing(null)}
        />
      )}

      {invite && group && (
        <InviteShareSheet
          open
          onOpenChange={(value) => !value && setInvite(null)}
          groupName={group.name}
          token={invite.token}
          expiresAt={invite.expiresAt}
          claimName={invite.claimName}
        />
      )}

      <ResponsiveSheet
        open={adding}
        onOpenChange={setAdding}
        title="Tambah nama teman"
        description="Untuk teman yang belum punya akun. Transaksinya bisa langsung dicatat; nanti dia mengklaim namanya lewat tautan."
      >
        <form
          className="flex flex-col gap-4 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            void addMember();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-member">Nama</Label>
            <Input id="new-member" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="mis. Dewi" autoFocus />
          </div>
          <Button type="submit" disabled={busy === "add" || !newName.trim()}>
            {busy === "add" && <Spinner />} Tambahkan
          </Button>
        </form>
      </ResponsiveSheet>
    </PageTransition>
  );
}
