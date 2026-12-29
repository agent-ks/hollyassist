"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Form, Page, ShareLink, TextField, Waiting } from "@/components/ui";
import { request, useLive, useSave } from "@/lib/client";
import { MIN_PASSWORD } from "@/lib/options";
import type { LoginResult, Me } from "@/lib/types";

function LoginField({ value, onChange, autoFocus }: { value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <label className="field">
      <span>Mobile number or email</span>
      <input
        type="text"
        inputMode="email"
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={254}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoFocus={autoFocus}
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

/** "next" is the invite they came from, if any. */
const withNext = (path: string, next: string) => (next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`);

export function LogIn({ next }: { next: string }) {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [clash, setClash] = useState<Extract<LoginResult, { opened: false }> | null>(null);
  const { saving, error, save } = useSave();
  const open = (trips?: "add" | "leave") =>
    save(async () => {
      const result = await request<LoginResult>("/api/session", "POST", { login, password, trips });
      if (result.opened) router.replace(next);
      else setClash(result);
    });

  if (clash) {
    return (
      <Page title="Add these trips to your account?">
        <p>This device has trips that aren’t in an account:</p>
        <ul>{clash.trips.map((t, i) => <li key={i}>{t.name}, joined as {t.memberName}</li>)}</ul>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="main" disabled={saving} onClick={() => open("add")}>Yes, they’re mine</button>
        <p className="quiet">A trip that is already in your account stays as it is there.</p>
        <h2>Someone else’s trips?</h2>
        <p>Save this link for them first. It is their only way back to those trips.</p>
        <ShareLink label="Their personal link" path={`/me/${clash.currentKey}`} message="Your private Hollyassist link" />
        <button disabled={saving} onClick={() => open("leave")}>Log in without them</button>
        <button className="plain" onClick={() => router.replace("/")}>Cancel</button>
      </Page>
    );
  }
  return (
    <Page title="Log in">
      <Form button="Log in" busy="Logging in…" saving={saving} error={error} onSave={() => open()}>
        <LoginField value={login} onChange={setLogin} autoFocus />
        <PasswordField label="Password" value={password} onChange={setPassword} />
      </Form>
      <p>New here? <Link className="tap-link" href={withNext("/signup", next)}>Create an account</Link></p>
      <p className="quiet">
        Forgot your password? Open your personal link, or a device where you are still logged in. Then choose “Change
        login or password”.
      </p>
    </Page>
  );
}

export function SignUp({ next }: { next: string }) {
  const { data: me, error, refresh } = useLive<Me>("/api/me");
  if (!me) return <Waiting error={error} retry={refresh} />;
  if (me.login) {
    return (
      <Page title="You’re logged in">
        <p>This device is logged in as {me.login}. To create another account, log out first.</p>
        <Link className="button main" href={next}>Continue</Link>
      </Page>
    );
  }
  return <SignUpForm me={me} next={next} />;
}

function SignUpForm({ me, next }: { me: Me; next: string }) {
  const router = useRouter();
  const [name, setName] = useState(me.lastName);
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const { saving, error, save } = useSave();
  const create = () =>
    save(async () => {
      await request("/api/account", "POST", { name, login, password });
      router.replace(next);
    });
  return (
    <Page title="Create an account">
      <p>Your trips will open on any phone or browser when you log in.</p>
      {me.trips.length > 0 && (
        <p className="notice">Trips already on this device will be in this account: {me.trips.map((t) => t.name).join(", ")}.</p>
      )}
      <Form button="Create account" saving={saving} error={error} onSave={create}>
        <TextField label="Your name" value={name} onChange={setName} autoFocus={!name} autoComplete="given-name" />
        <LoginField value={login} onChange={setLogin} autoFocus={!!name} />
        <PasswordField label="Password" value={password} onChange={setPassword} isNew />
      </Form>
      <p>Already have one? <Link className="tap-link" href={withNext("/login", next)}>Log in</Link></p>
    </Page>
  );
}

export function ChangeLogin() {
  const { data: me, error, refresh } = useLive<Me>("/api/me");
  if (!me) return <Waiting error={error} retry={refresh} />;
  if (!me.login) {
    return <Page title="Log in first" back><Link className="button main" href="/login">Log in</Link></Page>;
  }
  return <ChangeForm was={me.login} />;
}

function ChangeForm({ was }: { was: string }) {
  const router = useRouter();
  const [login, setLogin] = useState(was);
  const [password, setPassword] = useState("");
  const { saving, error, save } = useSave();
  const change = () =>
    save(async () => {
      await request("/api/account", "PATCH", { login, password });
      router.replace("/");
    });
  return (
    <Page title="Change login or password" back>
      <Form button="Save" saving={saving} error={error} onSave={change}>
        <LoginField value={login} onChange={setLogin} />
        <PasswordField label="New password" value={password} onChange={setPassword} isNew />
        <p className="quiet">This logs out your other devices, and your old personal link stops working.</p>
      </Form>
    </Page>
  );
}

/** On the home screen. */
export function AccountSection({ me, refresh }: { me: Me; refresh: () => Promise<void> }) {
  const { saving, error, save } = useSave();
  if (!me.login) {
    return (
      <section>
        <h2>Keep your trips</h2>
        <p className="quiet">With an account, your trips open on any phone, even if this browser forgets you.</p>
        <Link className="button" href="/signup">Create an account</Link>
        <Link className="button" href="/login">Log in</Link>
      </section>
    );
  }
  return (
    <section>
      <h2>Your account</h2>
      <p className="login-name">Logged in as {me.login}</p>
      <Link className="button" href="/account">Change login or password</Link>
      {error && <p className="error" role="alert">{error}</p>}
      <button
        className="wide"
        disabled={saving}
        onClick={() =>
          save(async () => {
            await request("/api/session", "DELETE");
            await refresh();
          })
        }
      >
        Log out
      </button>
    </section>
  );
}
