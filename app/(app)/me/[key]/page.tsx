"use client";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { LooseTrips } from "@/components/account";
import { Page, ShareLink, Waiting } from "@/components/ui";
import { personChanged } from "@/lib/analytics";
import { request, RequestError, useSave } from "@/lib/client";
import type { LinkResult } from "@/lib/types";

/** Links from before accounts existed. Opening one leads to signing up with its trips. */
export default function PersonalLink() {
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const [clash, setClash] = useState<Extract<LinkResult, { opened: false }> | null>(null);
  const [loadError, setLoadError] = useState<RequestError | null>(null);
  const { saving, error, save } = useSave();

  const open = useCallback(
    async (agreed: boolean) => {
      const result = await request<LinkResult>("/api/personal-link", "POST", { key, agreed });
      if (!result.opened) return setClash(result);
      personChanged();
      router.replace("/trips");
    },
    [key, router],
  );
  const start = useCallback(() => {
    setLoadError(null);
    open(false).catch(setLoadError);
  }, [open]);
  useEffect(start, [start]);

  if (!clash) return <Waiting error={loadError} retry={start} />;
  return (
    <Page title={clash.email ? "Add these trips to your account?" : "Switch to the trips on this link?"}>
      {clash.email ? <p>You’re logged in as {clash.email}. This link has:</p> : <p>This device has other trips that aren’t in an account:</p>}
      <LooseTrips trips={clash.trips} />
      {clash.currentKey && (
        <>
          <p>First save this link to them. It is the only way back to those trips:</p>
          <ShareLink label="Personal link" path={`/me/${clash.currentKey}`} message="My private Hollyassist link" />
        </>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={saving} onClick={() => save(() => open(true))}>{clash.email ? "Yes, they’re mine" : "Switch"}</button>
      <button className="plain" onClick={() => router.replace("/trips")}>Cancel</button>
    </Page>
  );
}
