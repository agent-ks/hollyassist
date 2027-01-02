"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DateFields, Defaults, Form, Page, Steppers, Switch, TextField, Waiting } from "@/components/ui";
import { headcountText } from "@/lib/describe";
import { LogIn } from "@/components/account";
import { StayFields, staysToSave } from "@/components/stay-fields";
import { TemplatePicker } from "@/components/templates";
import { CurrencyField } from "@/components/currency";
import { track } from "@/lib/analytics";
import { request, useLive, useSave } from "@/lib/client";
import type { StayDraft } from "@/lib/stays";
import type { Me, Template } from "@/lib/types";

export default function NewTrip() {
  const { data: me, error, refresh } = useLive<Me>("/api/me");
  if (!me) return <Waiting error={error} retry={refresh} />;
  if (!me.email) return <LogIn next="/new" />;
  return <NewTripForm me={me} />;
}

function NewTripForm({ me }: { me: Me }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [dates, setDates] = useState({ startDate: "", endDate: "" });
  const [stays, setStays] = useState<StayDraft[]>([]);
  const [memberName, setMemberName] = useState(me.lastName);
  const [familyName, setFamilyName] = useState(me.lastFamilyName);
  const [currency, setCurrency] = useState("AUD");
  const [people, setPeople] = useState({ adults: 2, children: 0 });
  const { data, refresh } = useLive<{ templates: Template[] }>("/api/templates");
  const [picking, setPicking] = useState(false);
  const [template, setTemplate] = useState<Template | null>(null);
  // What was unticked: the IDs of families, "shared" and "own".
  const [without, setWithout] = useState<string[]>([]);
  const { saving, error, save } = useSave();

  /** Fills in the template's defaults, or the usual ones again. The trip name, dates and stay are left alone. */
  const start = (from: Template | null) => {
    setTemplate(from);
    setWithout([]);
    setFamilyName(from?.own.name ?? me.lastFamilyName);
    setPeople({ adults: from?.own.adults ?? 2, children: from?.own.children ?? 0 });
    setCurrency(from?.currency ?? "AUD");
    setPicking(false);
  };
  const parts: [string, string][] = template ? [
    ...template.others.map((f): [string, string] => [f.id, f.name]),
    ...(template.sharedItems ? [["shared", `Shared checklist (${template.sharedItems})`] as [string, string]] : []),
    ...(template.ownItems ? [["own", `Your family’s checklist (${template.ownItems})`] as [string, string]] : []),
  ] : [];
  const adding = parts.filter(([id]) => !without.includes(id)).map(([, label]) => label);

  const create = () =>
    save(async () => {
      const body = {
        name, ...dates, memberName, familyName, currency, ...people, stays: staysToSave(stays),
        template: template && {
          id: template.id, families: template.others.map((f) => f.id).filter((id) => !without.includes(id)),
          shared: !without.includes("shared"), own: !without.includes("own"),
        },
      };
      const made = await request<{ tripId: string; families: number; firstTrip: boolean; cameByInvite: boolean }>("/api/trips", "POST", body);
      track("trip_created", { families: made.families, first_trip: made.firstTrip, came_by_invite: made.cameByInvite });
      router.replace(`/trip/${made.tripId}`);
    });

  return (
    <Page title="Create a trip" back>
      {template ? (
        <div className="card-head">
          <p>From “{template.name}”</p>
          <button type="button" className="plain" onClick={() => start(null)}>Don’t use it</button>
        </div>
      ) : !!data?.templates.length && (
        <button type="button" className="wide start-from" onClick={() => setPicking(true)}>Start from a template</button>
      )}
      {picking && data && <TemplatePicker templates={data.templates} refresh={refresh} onPick={start} onClose={() => setPicking(false)} />}
      <Form button="Create trip" saving={saving} error={error} onSave={create}>
        <TextField label="Trip name" value={name} onChange={setName} autoFocus />
        <DateFields start={dates.startDate} end={dates.endDate} onChange={(startDate, endDate) => setDates({ startDate, endDate })} />
        <StayFields {...dates} value={stays} onChange={setStays} />
        <div className="pair">
          <TextField label="Your name" value={memberName} onChange={setMemberName} autoComplete="given-name" />
          <TextField label="Family name" value={familyName} onChange={setFamilyName} autoComplete="family-name" />
        </div>
        <Defaults summary={`${currency} · ${headcountText(people)}`}>
          <Steppers value={people} onChange={setPeople} />
          <CurrencyField value={currency} onChange={setCurrency} />
        </Defaults>
        {parts.length > 0 && (
          <Defaults summary={adding.length ? `Adds: ${adding.join(", ")}` : "Adds nothing from the template"}>
            {parts.map(([id, label]) => (
              <Switch key={id} label={label} value={!without.includes(id)} onChange={(on) => setWithout(on ? without.filter((x) => x !== id) : [...without, id])} />
            ))}
          </Defaults>
        )}
      </Form>
    </Page>
  );
}
