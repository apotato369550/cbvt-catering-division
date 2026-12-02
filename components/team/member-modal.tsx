import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Modal,
  Field,
  Button,
  inputClass,
} from "@/components/kitchen-shell";
import { updateTeamMember } from "@/modules/team/actions";
import {
  ROLE_LABELS,
  ROLES,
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
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    if (!member) {
      onSave();
      return;
    }

    setError("");
    startTransition(async () => {
      try {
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
        onClose();
      } catch {
        setError("Could not update the team member. Try again.");
      }
    });
  }

  return (
    <Modal
      title={member ? "Edit team member" : "Add team member"}
      onClose={onClose}
    >
      <form onSubmit={submit} aria-busy={pending}>
        <fieldset
          disabled={pending}
          className="flex min-w-0 flex-col gap-4"
        >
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

          <Button type="submit">
            {pending ? "Saving…" : member ? "Save changes" : "Save member"}
          </Button>
        </fieldset>
      </form>
    </Modal>
  );
}
