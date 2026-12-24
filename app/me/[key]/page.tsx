"use client";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Page, ShareLink, Waiting } from "@/components/ui";
import { request, RequestError, useSave } from "@/lib/client";

type Result = { opened: true } | { opened: false; name: string | null; currentName: string; currentKey: string };

export default function PersonalLink() {
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const [clash, setClash] = useState<Extract<Result, { opened: false }> | null>(null);
  const [loadError, setLoadError] = useState<RequestError | null>(null);
  const { saving, error, save } = useSave();

  const open = useCallback(
    async (replace: boolean) => {
      const result = await request<Result>("/api/personal-link", "POST", { key, replace });
      if (result.opened) router.replace("/");
      else setClash(result);
    },
    [key, router],
  );
  const start = useCallback(() => {
    setLoadError(null);
    open(false).catch(setLoadError);
  }, [open]);
  useEffect(start, [start]);

  if (!clash) return <Waiting error={loadError} retry={start} />;
  const name = clash.name ?? "the person on this link";
  return (
    <Page title={`Switch to ${name}?`}>
      <p>This device is being used by {clash.currentName}. Switching shows {name}’s trips here instead.</p>
      <p>First save {clash.currentName}’s personal link, which is the only way back to those trips:</p>
      <ShareLink label="Current personal link" path={`/me/${clash.currentKey}`} message="My private Hollyassist link" />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={saving} onClick={() => save(() => open(true))}>Switch to {name}</button>
      <button className="plain" onClick={() => router.replace("/")}>Keep {clash.currentName}</button>
    </Page>
  );
}
