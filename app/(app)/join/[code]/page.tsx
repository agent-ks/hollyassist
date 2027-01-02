"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FamilyPicker, Form, Page, Stale, TextField, Waiting } from "@/components/ui";
import { track } from "@/lib/analytics";
import { request, useLive, useSave } from "@/lib/client";
import { dateRange } from "@/lib/dates";
import type { Invite } from "@/lib/types";

export default function Join() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();
  const { data: invite, error: loadError, refresh } = useLive<Invite>(`/api/invites/${code}`);
  // Null until they type, so a remembered name can fill the box.
  const [typedName, setName] = useState<string | null>(null);
  const [picked, setPicked] = useState("");
  const { saving, error, save } = useSave();

  const joined = invite?.tripId;
  useEffect(() => {
    if (joined) router.replace(`/trip/${joined}`);
  }, [joined, router]);
  if (!invite || joined) return <Waiting error={loadError} retry={refresh} />;

  if (!invite.loggedIn || invite.completed) {
    const next = `?next=/join/${code}`;
    return (
      <Page title={invite.name}>
        <p>{dateRange(invite.startDate, invite.endDate)}</p>
        {invite.completed && <p>This trip is complete, so nobody new can join. Ask the organiser to reopen it.</p>}
        {!invite.loggedIn && (
          <>
            <p>{invite.completed ? "Joined before? Log in to see it." : "You’re invited. Create an account to join, or log in if you have one."}</p>
            {!invite.completed && <Link className="button main" href={`/signup${next}`}>Create an account</Link>}
            <Link className="button wide" href={`/login${next}`}>Log in</Link>
          </>
        )}
      </Page>
    );
  }

  const name = typedName ?? invite.lastName;
  const familyId = invite.families.some((f) => f.id === picked) ? picked : "";
  const join = () =>
    save(async () => {
      const { tripId } = await request<{ tripId: string }>(`/api/invites/${code}`, "POST", { name, familyId });
      track("invite_accepted", { families: invite.families.length });
      router.replace(`/trip/${tripId}`);
    });

  return (
    <Page title={invite.name}>
      <p>{dateRange(invite.startDate, invite.endDate)}</p>
      <Stale error={loadError} />
      <Form button="Join trip" saving={saving} error={error} disabled={!familyId} onSave={join}>
        <TextField label="Your name" value={name} onChange={setName} autoFocus autoComplete="given-name" />
        <FamilyPicker families={invite.families} value={familyId} onChange={setPicked} />
        <p className="quiet">Family not listed? Ask the organiser to add it.</p>
      </Form>
    </Page>
  );
}
