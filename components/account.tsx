"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { AnalyticsSettings } from "@/components/consent";
import { InstallButton } from "@/components/install";
import { Form, Page, ShareLink, TextField, Waiting } from "@/components/ui";
import { forgetPerson, personChanged, trackSignUp } from "@/lib/analytics";
import { request, useLive, useSave } from "@/lib/client";
import { MIN_PASSWORD } from "@/lib/options";
import type { Leaving, LoginResult, LooseTrip, Me } from "@/lib/types";

function EmailField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="field">
      <span>Email address</span>
      <input
        type="email"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={254}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={!value}
        required
      />
    </label>
  );
}

/** Can be shown while typing, because there is no "type it again" box. */
function PasswordField(props: { label: string; value: string; onChange: (value: string) => void; isNew?: boolean }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor="password">{props.label}</label>
      <div className="password">
        <input
          id="password"
          type={shown ? "text" : "password"}
          autoComplete={props.isNew ? "new-password" : "current-password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          minLength={props.isNew ? MIN_PASSWORD : undefined}
          maxLength={200}
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          required
        />
        <button type="button" aria-label={shown ? "Hide password" : "Show password"} onClick={() => setShown(!shown)}>
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {props.isNew && <p className="quiet">At least {MIN_PASSWORD} characters.</p>}
    </div>
  );
}

export const LooseTrips = ({ trips }: { trips: LooseTrip[] }) => (
  <ul>{trips.map((t, i) => <li key={i}>{t.name}, joined as {t.memberName}</li>)}</ul>
);

/** "next" is the screen they wanted, such as an invite. */
const withNext = (path: string, next: string) => (next === "/trips" ? path : `${path}?next=${encodeURIComponent(next)}`);

/** Loads who this device remembers, once, so that logging in doesn't change the screen before it moves on. */
function useStart() {
  const { data, error, refresh } = useLive<Me>("/api/me");
  const [me, setMe] = useState<Me | null>(null);
  if (!me && data) setMe(data);
  return { me, waiting: <Waiting error={error} retry={refresh} /> };
}

/** Logs in, then opens "next". If this device has trips outside an account, "clash" asks about them first. */
function useLogIn(next: string) {
  const router = useRouter();
  const [found, setFound] = useState<Extract<LoginResult, { opened: false }> | null>(null);
  const { saving, error, save } = useSave();
  const typed = useRef({ email: "", password: "" });

  async function logIn(email: string, password: string, trips?: "add" | "leave") {
    typed.current = { email, password };
    const result = await request<LoginResult>("/api/session", "POST", { email, password, trips });
    if (!result.opened) return setFound(result);
    personChanged();
    router.replace(next);
  }
  const answer = (trips: "add" | "leave") => save(() => logIn(typed.current.email, typed.current.password, trips));

  const clash: ReactNode = found && (
    <Page title="Add these trips to your account?">
      <p>This device has trips that aren’t in an account:</p>
      <LooseTrips trips={found.trips} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="main" disabled={saving} onClick={() => answer("add")}>Yes, they’re mine</button>
      <p className="quiet">A trip that is already in your account stays as it is there.</p>
      <h2>Someone else’s trips?</h2>
      <p>Save this link for them first. It is their only way back to those trips.</p>
      <ShareLink label="Their personal link" path={`/me/${found.currentKey}`} message="Your private Hollyassist link" />
      <button disabled={saving} onClick={() => answer("leave")}>Log in without them</button>
      <button className="plain" onClick={() => router.replace("/trips")}>Cancel</button>
    </Page>
  );
  return { logIn, clash };
}

function AlreadyIn({ email, next }: { email: string; next: string }) {
  return (
    <Page title="You’re logged in">
      <p>This device is logged in as {email}.</p>
      <a className="button main" href={next}>Continue</a>
    </Page>
  );
}

/** For people who joined trips before accounts existed. */
const Unclaimed = ({ trips }: { trips: { name: string }[] }) =>
  trips.length > 0 && (
    <p className="notice">
      Your trips on this device are safe: {trips.map((t) => t.name).join(", ")}. Create an account to open them.
    </p>
  );

export function LogIn({ next }: { next: string }) {
  const { me, waiting } = useStart();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { saving, error, save } = useSave();
  const { logIn, clash } = useLogIn(next);

  if (!me) return waiting;
  if (me.email) return <AlreadyIn email={me.email} next={next} />;
  if (clash) return clash;
  return (
    <Page title="Log in" brand>
      <Unclaimed trips={me.trips} />
      <Form button="Log in" busy="Logging in…" saving={saving} error={error} onSave={() => save(() => logIn(email, password))}>
        <EmailField value={email} onChange={setEmail} />
        <PasswordField label="Password" value={password} onChange={setPassword} />
      </Form>
      <p><Link className="tap-link" href={withNext("/forgot", next)}>Forgot password?</Link></p>
      <p>New here? <Link className="tap-link" href={withNext("/signup", next)}>Create an account</Link></p>
    </Page>
  );
}

const SENT = "hollyassist-code-sent";
const CODE_MS = 15 * 60 * 1000;

/** Phones can reload the page while someone looks at their email, so this remembers which address has a code. */
function recentlySent(only: string): string {
  try {
    const { email, at } = JSON.parse(sessionStorage.getItem(SENT) ?? "");
    return Date.now() - at < CODE_MS && (!only || email === only) ? email : "";
  } catch {
    return "";
  }
}
function rememberSent(email: string) {
  try {
    if (email) sessionStorage.setItem(SENT, JSON.stringify({ email, at: Date.now() }));
    else sessionStorage.removeItem(SENT);
  } catch {
    // Private browsing can refuse. Everything still works unless the page reloads.
  }
}

/** Step 1: their email address. Step 2: the code they were sent, and a password. */
function EmailSteps(props: {
  title: string;
  intro: ReactNode;
  startEmail: string;
  button: string;
  passwordLabel: string;
  /** Extra fields for step 2. */
  children?: ReactNode;
  onDone: (sent: { email: string; code: string; password: string }) => Promise<void>;
  footer?: ReactNode;
}) {
  const [sentTo, setSentTo] = useState(() => recentlySent(props.startEmail));
  const [email, setEmail] = useState(sentTo || props.startEmail);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const { saving, error, save } = useSave();

  const send = (to: string) =>
    save(async () => {
      setStatus("");
      await request("/api/account/code", "POST", { email: to });
      rememberSent(to);
      if (sentTo) setStatus("New code sent. Use the latest one.");
      setCode("");
      setSentTo(to);
    });
  const finish = () =>
    save(async () => {
      await props.onDone({ email: sentTo, code, password });
      rememberSent("");
    });

  if (!sentTo) {
    return (
      <Page title={props.title} brand>
        {props.intro}
        <Form button="Send code" busy="Sending…" saving={saving} error={error} onSave={() => send(email.trim())}>
          <EmailField value={email} onChange={setEmail} />
          <p className="quiet">We’ll email you a 6-digit code to check that the address is yours.</p>
        </Form>
        {props.footer}
      </Page>
    );
  }
  return (
    <Page title="Check your email">
      <p>We sent a 6-digit code to <b>{sentTo}</b>. It can take a minute. Look in junk or spam too.</p>
      <Form button={props.button} saving={saving} error={error} onSave={finish}>
        <label className="field">
          <span>Code</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\s*(\d\s*){6}"
            title="The 6 digits from the email"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoFocus
            required
          />
        </label>
        {props.children}
        {/* Tells password managers which account the new password is for. */}
        <input className="unseen" type="email" autoComplete="username" value={sentTo} readOnly tabIndex={-1} aria-hidden />
        <PasswordField label={props.passwordLabel} value={password} onChange={setPassword} isNew />
      </Form>
      <p className="quiet" role="status">{status}</p>
      <div className="row">
        <button type="button" disabled={saving} onClick={() => send(sentTo)}>New code</button>
        <button
          type="button"
          disabled={saving}
          onClick={() => {
            rememberSent("");
            setStatus("");
            setSentTo("");
          }}
        >
          Edit email
        </button>
      </div>
      {props.footer}
    </Page>
  );
}

export function SignUp({ next }: { next: string }) {
  const { me, waiting } = useStart();
  const [typedName, setName] = useState<string | null>(null);
  if (!me) return waiting;
  if (me.email) return <AlreadyIn email={me.email} next={next} />;
  const name = typedName ?? me.lastName;
  return (
    <EmailSteps
      title="Create an account"
      intro={me.trips.length ? <Unclaimed trips={me.trips} /> : <p>Your trips will open on any phone or browser when you log in.</p>}
      startEmail=""
      button="Create account"
      passwordLabel="Choose a password"
      onDone={async (sent) => {
        await request("/api/account", "POST", { ...sent, name });
        await trackSignUp(next.startsWith("/join/"));
        // A fresh page, so that nothing loaded for this public page goes with them into the app (P3-R7).
        window.location.assign(next);
      }}
      footer={
        <>
          {/* A plain link, for the same reason as above. */}
          <p>Already have one? <a className="tap-link" href={withNext("/login", next)}>Log in</a></p>
          <p className="quiet">By creating an account you agree to the <a className="tap-link" href="/terms">terms of use</a> and <a className="tap-link" href="/privacy">privacy policy</a>.</p>
        </>
      }
    >
      <TextField label="Your name" value={name} onChange={setName} autoComplete="given-name" />
    </EmailSteps>
  );
}

/** Also used to change a password while logged in. */
export function ForgotPassword({ next }: { next: string }) {
  const { me, waiting } = useStart();
  const { logIn, clash } = useLogIn(next);
  // The code works once, so if only the logging in fails, the next try must not send it again.
  const replaced = useRef(false);
  if (!me) return waiting;
  if (clash) return clash;
  return (
    <EmailSteps
      title={me.email ? "Change password" : "Forgot password"}
      intro={<p>Set a new password. This logs out your other devices.</p>}
      startEmail={me.email ?? ""}
      button="Save new password"
      passwordLabel="New password"
      onDone={async (sent) => {
        if (!replaced.current) await request("/api/account", "PATCH", sent);
        replaced.current = true;
        await logIn(sent.email, sent.password);
      }}
      footer={!me.email && <p><Link className="tap-link" href={withNext("/login", next)}>Back to log in</Link></p>}
    />
  );
}

/** The home screen for anyone who isn't logged in. */
export function Welcome({ me }: { me: Me }) {
  const claiming = me.trips.length > 0;
  return (
    <Page title="Hollyassist" brand>
      <p>Plan a holiday with other families: checklists, shared costs, and who owes whom.</p>
      <Unclaimed trips={me.trips} />
      {claiming && <Link className="button main" href="/signup">Create an account</Link>}
      <Link className={`button ${claiming ? "wide" : "main"}`} href="/login">Log in</Link>
      {!claiming && <Link className="button wide" href="/signup">Create an account</Link>}
      <InstallButton />
      <p className="quiet">You stay logged in on this device.</p>
    </Page>
  );
}

/** On the home screen. */
export function AccountSection({ me, refresh }: { me: Me; refresh: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  return (
    <section>
      <h2>Your account</h2>
      <p>Logged in as {me.email}</p>
      <Link className="button" href="/forgot">Change password</Link>
      {error && <p className="error" role="alert">{error}</p>}
      <button
        className="wide"
        disabled={saving}
        onClick={() =>
          save(async () => {
            await request("/api/session", "DELETE");
            void forgetPerson();
            await refresh();
          })
        }
      >
        Log out
      </button>
      <AnalyticsSettings className="wide" />
      <p><Link className="tap-link" href="/delete-account">Delete account</Link></p>
    </section>
  );
}

export function DeleteAccount() {
  const [done, setDone] = useState(false);
  if (!done) return <ConfirmDelete onDone={() => setDone(true)} />;
  return (
    <Page title="Your account is deleted" brand>
      <p>You’re logged out everywhere. Thank you for using Hollyassist.</p>
      <p className="quiet">You can create a new account at any time. It will start empty.</p>
    </Page>
  );
}

const names = (list: string[]) => new Intl.ListFormat("en-GB").format(list);

/** Says what will happen to this person's own trips, and asks for the password. */
function ConfirmDelete({ onDone }: { onDone: () => void }) {
  const { data, error: failed, refresh } = useLive<Leaving>("/api/account");
  const [password, setPassword] = useState("");
  const { saving, error, save } = useSave();
  if (!data) return <Waiting error={failed} retry={refresh} />;
  const { deleted, kept } = data;
  const owing = kept.filter((t) => t.owing).map((t) => t.name);
  return (
    <Page title="Delete your account" back>
      <p><b>This can’t be undone.</b></p>
      {owing.length > 0 && <p className="notice">Your family still has money to settle on {names(owing)}.</p>}
      <h2>Deleted for good</h2>
      <ul>
        <li>Your login, email address, name and templates</li>
        {deleted.length > 0 && <li>Trips that nobody else has joined: {names(deleted)}</li>}
        {kept.length > 0 && <li>Your private checklist and personal expenses, unless someone else in your family still uses the trip</li>}
      </ul>
      {kept.length > 0 && (
        <>
          <h2>Kept for the others</h2>
          <ul>
            <li>What was shared on {names(kept.map((t) => t.name))}, without your own name, so that everyone’s totals stay right</li>
            {kept.filter((t) => t.organiser).map((t, i) => <li key={i}>{t.organiser} becomes the organiser of {t.name}</li>)}
          </ul>
        </>
      )}
      <Form
        button="Delete my account" busy="Deleting…" danger saving={saving} error={error}
        onSave={() => save(async () => {
          await request("/api/account", "DELETE", { password });
          void forgetPerson();
          onDone();
        })}
      >
        <PasswordField label="Your password" value={password} onChange={setPassword} />
      </Form>
      <p><Link className="tap-link" href={withNext("/forgot", "/delete-account")}>Forgot password?</Link></p>
      <Link className="button wide" href="/trips">Keep my account</Link>
    </Page>
  );
}
