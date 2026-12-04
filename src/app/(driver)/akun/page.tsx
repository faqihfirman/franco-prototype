import { LogOut } from "lucide-react";
import { requireSession } from "@/app/_fe/session";
import { DriverShell } from "@/components/shell/driver-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AchievementCard } from "@/components/ds/achievement-card";
import { driverSummary } from "@/features/delivery";
import { logoutAction } from "@/features/identity/actions";

export default async function AkunPage() {
  const s = await requireSession("DRIVER");
  const summary = await driverSummary();
  return (
    <DriverShell title="Akun" activeTab="akun">
      <Card className="gap-1 p-4"><p className="text-h2">{s.name}</p><p className="text-caption">{s.username}, Driver</p></Card>
      {summary.ok ? <AchievementCard data={summary.data} compact /> : null}
      <form action={logoutAction}><Button type="submit" variant="outline" className="w-full border-danger-border text-danger hover:bg-danger-bg hover:text-danger"><LogOut aria-hidden />Keluar</Button></form>
    </DriverShell>
  );
}
