"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton() {
  return <Button type="button" variant="outline" className="self-end print:hidden" onClick={() => window.print()}><Printer aria-hidden />Cetak atau simpan PDF</Button>;
}
