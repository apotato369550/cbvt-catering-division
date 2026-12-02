"use client";

import { useState } from "react";

import { KitchenShell, AddButton } from "@/components/kitchen-shell";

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
  const [open, setOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<UserItem | null>(null);

  function handleSaveMember() {
    setSelectedMember(null);
    setOpen(false);
  }

  function handleEditMember(member: UserItem) {
    setSelectedMember(member);
    setOpen(true);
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
        <MemberList members={members} onEdit={handleEditMember} />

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
