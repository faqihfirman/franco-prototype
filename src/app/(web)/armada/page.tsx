import { requireSession } from "@/app/_fe/session";
import { ErrorState } from "@/app/_fe/page-parts";
import { fleetOverview } from "@/features/delivery";
import { LiveMap } from "./live-map";

export default async function ArmadaPage() {
  await requireSession("MANAGEMENT", "TRANSPORTER");
  const res = await fleetOverview();
  if (!res.ok) return <ErrorState message={res.error.message} />;
  return <LiveMap initial={res.data} generatedAt={new Date().toISOString()} />;
}
