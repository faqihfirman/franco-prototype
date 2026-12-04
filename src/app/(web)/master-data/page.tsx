import { redirect } from "next/navigation";
import { requireSession } from "@/app/_fe/session";

export default async function MasterDataIndex() {
  await requireSession("MANAGEMENT");
  redirect("/master-data/sku");
}
