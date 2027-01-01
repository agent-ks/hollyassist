"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export class RequestError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

export const request = <T>(url: string, method = "GET", body?: unknown) =>
  send<T>(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });

/** Sends a photo. Allowed longer, because it is much larger. */
export const upload = (url: string, photo: Blob) =>
  send(url, { method: "PUT", headers: { "Content-Type": photo.type }, body: photo, signal: AbortSignal.timeout(60000) });

/** A file from the server, with the name it gave. */
export async function fetchFile(url: string): Promise<File> {
  let res: Response;
  let data: Blob;
  try {
    res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(30000) });
    data = await res.blob();
  } catch {
    throw new RequestError("Can’t connect. Check your signal and try again.");
  }
  if (!res.ok) {
    const { error } = await data.text().then(JSON.parse).catch(() => ({}));
    throw new RequestError(error ?? "Something went wrong. Please try again.", res.status);
  }
  const name = res.headers.get("content-disposition")?.match(/filename\*=UTF-8''(.+)/)?.[1];
  return new File([data], name ? decodeURIComponent(name) : "file", { type: data.type });
}

async function send<T>(url: string, options: RequestInit & { method: string }): Promise<T> {
  const { method } = options;
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(url, { cache: "no-store", ...options });
    data = await res.json();
  } catch {
    throw new RequestError(
      method === "GET"
        ? "Can’t connect. Check your signal."
        : "Not saved. Check your signal and try again. What you entered is still here.",
    );
  }
  if (res.status === 401 && method === "GET" && !url.startsWith("/api/super")) {
    window.location.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
  }
  if (!res.ok) {
    throw new RequestError((data as { error?: string })?.error ?? "Something went wrong. Please try again.", res.status);
  }
  return data as T;
}

const REFRESH_MS = 15000;

/** Loads data, then refreshes it every 15 seconds and whenever the app is looked at again. */
export function useLive<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++latest.current;
    try {
      const fresh = await request<T>(url);
      // A slow, older answer must not overwrite a newer one.
      if (turn === latest.current) {
        setData(fresh);
        setError(null);
      }
    } catch (e) {
      if (turn === latest.current) setError(e as RequestError);
    }
  }, [url]);

  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();
    const timer = setInterval(whenVisible, REFRESH_MS);
    window.addEventListener("focus", whenVisible);
    document.addEventListener("visibilitychange", whenVisible);
    return () => {
      latest.current++;
      clearInterval(timer);
      window.removeEventListener("focus", whenVisible);
      document.removeEventListener("visibilitychange", whenVisible);
    };
  }, [refresh]);

  return { data, error, refresh };
}

/** Runs one save at a time. On failure it shows why and leaves the form alone. */
export function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const busy = useRef(false);

  async function save(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { saving, error, save };
}

/** Or an iPad, which says it is a Mac, but Macs have no touch screen. */
export const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
