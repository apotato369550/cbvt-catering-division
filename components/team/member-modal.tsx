"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Modal, inputClass } from "@/components/kitchen-shell";
import {
  createTeamMember,
  updateTeamMember,
} from "@/modules/team/actions";
import {
  ROLE_LABELS,
  ROLES,
  type CreatedUser,
  type Role,
  type UserItem,
} from "@/modules/team/types";

type MemberModalProps = {
  onClose: () => void;
  onSave: () => void;
  member?: UserItem | null;
};

export function MemberModal({
  onClose,
  onSave,
  member = null,
}: MemberModalProps) {
  const router = useRouter();
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [role, setRole] = useState<Role>(member?.role ?? "KITCHEN_STAFF");
  const [created, setCreated] = useState<CreatedUser | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function close() {
    if (pending) return;
    setName("");
    setEmail("");
    setRole("KITCHEN_STAFF");
    setCreated(null);
    setError("");
    onClose();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || created) return;

    setError("");
    startTransition(async () => {
      try {
        if (member) {
          const result = await updateTeamMember({
            id: member.id,
            name,
            email,
            role,
          });
          if (!result.ok) {
            setError(result.error);
            return;
          }
          router.refresh();
          onSave();
          return;
        }

        const result = await createTeamMember({ name, email, role });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setCreated(result.data);
        router.refresh();
      } catch {
        setError(
          member
            ? "Could not update the team member. Try again."
            : "Could not add the team member. Try again.",
        );
      }
    });
  }

  return (
    <Modal
      title={
        created
          ? "Team member added"
          : member
            ? "Edit team member"
            : "Add team member"
      }
      onClose={close}
    >
      {created ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm">
            {created.member.name} was added to the team. Share this temporary
            password with them now; it will not be shown again.
          </p>
          <div className="rounded-lg border border-border bg-muted p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Temporary password
            </p>
            <code className="mt-2 block break-all text-sm" role="status">
              {created.temporaryPassword}
            </code>
          </div>
          <Button onClick={close}>Done</Button>
        </div>
      ) : (
        <form onSubmit={submit} aria-busy={pending}>
          <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
            <Field label="Name">
              <input
                className={inputClass}
                placeholder="Full name"
                autoComplete="name"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>

            <Field label="Email">
              <input
                className={inputClass}
                type="email"
                placeholder="name@cbvtkitchen.ph"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <Field label="Role">
              <select
                className={inputClass}
                value={role}
                onChange={(event) => {
                  const selectedRole = ROLES.find(
                    (candidate) => candidate === event.target.value,
                  );
                  if (selectedRole) setRole(selectedRole);
                }}
              >
                {ROLES.map((memberRole) => (
                  <option key={memberRole} value={memberRole}>
                    {ROLE_LABELS[memberRole]}
                  </option>
                ))}
              </select>
            </Field>

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="self-start rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground hover:brightness-95 disabled:opacity-60"
            >
              {pending
                ? member
                  ? "Saving…"
                  : "Adding member…"
                : member
                  ? "Save changes"
                  : "Add team member"}
            </button>
          </fieldset>
        </form>
      )}
    </Modal>
  );
}
