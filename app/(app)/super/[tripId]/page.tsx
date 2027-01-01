"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Reports } from "@/components/reports";
import { SuperPage } from "@/components/super-admin";
import type { Report } from "@/lib/types";

export default function SuperTripPage() {
  const { tripId } = useParams<{ tripId: string }>();
  return (
    <SuperPage<Report> url={`/api/super/trips/${tripId}`}>
      {(report) => (
        <main>
          <Link className="back" href="/super">‹ All trips</Link>
          <h1>{report.tripName}</h1>
          <Reports report={report} />
        </main>
      )}
    </SuperPage>
  );
}
