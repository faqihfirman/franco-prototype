import Link from "next/link";
import { requireSession } from "@/app/_fe/session";
import { TableCard, WithData } from "@/app/_fe/page-parts";
import { PageHeader } from "@/components/ds/page-header";
import { buttonVariants } from "@/components/ui/button";
import { listInvoices } from "@/features/billing";
import { InvoiceTable } from "./invoice-table";

export default async function InvoicePage() {
  const s = await requireSession("CLIENT", "MANAGEMENT", "TRANSPORTER");
  const res = await listInvoices({ pageSize: 100 });
  return (
    <>
      <PageHeader
        title="Invoice" subtitle="Tagihan dari pengiriman yang sudah selesai"
        actions={s.role === "MANAGEMENT" ? <Link href="/invoice/baru" className={buttonVariants()}>Buat invoice</Link> : undefined}
      />
      <TableCard><WithData result={res}>{(d) => <InvoiceTable rows={d.rows} showType={s.role === "MANAGEMENT"} />}</WithData></TableCard>
    </>
  );
}
