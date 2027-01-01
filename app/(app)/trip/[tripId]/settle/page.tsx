import { redirect } from "next/navigation";

/** Settling up is now part of the reports. This keeps saved links working. */
export default async function SettlePage({ params }: { params: Promise<{ tripId: string }> }) {
  redirect(`/trip/${(await params).tripId}/reports`);
}
