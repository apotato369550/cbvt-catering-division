"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { KitchenShell, AddButton } from "@/components/kitchen-shell";
import {
  deactivateUser,
  reactivateUser,
} from "@/modules/team/actions";

import { MemberList } from "@/components/team/member-list";
import { TeamSettings } from "@/components/team/team-settings";
import { MemberModal } from "@/components/team/member-modal";
import type { UserItem, WorkspaceSettings } from "@/modules/team/types";

export default function TeamClient({
  members,
  settings,
}: {
  members: UserItem[];
  settings: WorkspaceSettings;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<UserItem | null>(null);
  const [actionError, setActionError] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSaveMember() {
    setSelectedMember(null);
    setOpen(false);
  }

  function handleEditMember(member: UserItem) {
    setSelectedMember(member);
    setOpen(true);
  }

  function handleDeactivateMember(member: UserItem) {
    setActionError("");
    startTransition(async () => {
      const result = await deactivateUser(member.id);
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleReactivateMember(member: UserItem) {
    setActionError("");
    startTransition(async () => {
      const result = await reactivateUser(member.id);
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <KitchenShell
      title="Team & settings"
      eyebrow="Workspace access"
      description="Manage members and kitchen permissions. Admins can add, edit, deactivate, and remove staff."
      action={
        <AddButton onClick={() => setOpen(true)}>Add team member</AddButton>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.3fr_.8fr]">
        <MemberList
          members={members}
          onEdit={handleEditMember}
          onDeactivate={pending ? undefined : handleDeactivateMember}
          onReactivate={pending ? undefined : handleReactivateMember}
          error={actionError}
        />

        <TeamSettings initialSettings={settings} />
      </div>

      {open && (
        <MemberModal
          key={selectedMember?.id ?? "new-member"}
          onClose={() => {
            setOpen(false);
            setSelectedMember(null);
          }}
          onSave={handleSaveMember}
          member={selectedMember}
        />
      )}
    </KitchenShell>
  );
}
