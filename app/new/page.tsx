"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DateFields, Defaults, Form, Page, Steppers, TextField, Waiting } from "@/components/ui";
import { headcountText } from "@/lib/describe";
import { LogIn } from "@/components/account";
import { StayFields, staysToSave } from "@/components/stay-fields";
import { CurrencyField } from "@/components/currency";
import { request, useLive, useSave } from "@/lib/client";
import type { StayDraft } from "@/lib/stays";
import type { Me } from "@/lib/types";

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
  const { saving, error, save } = useSave();

  const create = () =>
    save(async () => {
      const body = { name, ...dates, memberName, familyName, currency, ...people, stays: staysToSave(stays) };
      const { tripId } = await request<{ tripId: string }>("/api/trips", "POST", body);
      router.replace(`/trip/${tripId}`);
    });

  return (
    <Page title="Create a trip" back>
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
      </Form>
    </Page>
  );
}
