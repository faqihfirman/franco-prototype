"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "password" | "select" | "textarea";
  options?: { value: string; label: string }[];
  required?: boolean;
  hint?: string;
};

/** Kisi isian form generik. Nilai berupa string, server action yang mengubah tipe. */
export function FieldInputs({ fields, values, onChange }: { fields: Field[]; values: Record<string, string>; onChange: (name: string, value: string) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((f) => {
        const id = `f-${f.name}`;
        const wide = f.type === "textarea";
        return (
          <div key={f.name} className={wide ? "flex flex-col gap-1.5 sm:col-span-2" : "flex flex-col gap-1.5"}>
            <Label htmlFor={id}>{f.label}{f.required ? <span aria-hidden className="text-danger"> *</span> : null}</Label>
            {f.type === "select" ? (
              <Select value={values[f.name] ?? ""} onValueChange={(v) => onChange(f.name, v ?? "")} items={f.options ?? []}>
                <SelectTrigger id={id} className="w-full"><SelectValue placeholder="Pilih" /></SelectTrigger>
                <SelectContent>
                  {(f.options ?? []).map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : f.type === "textarea" ? (
              <Textarea id={id} value={values[f.name] ?? ""} onChange={(e) => onChange(f.name, e.target.value)} required={f.required} />
            ) : (
              <Input id={id} type={f.type ?? "text"} inputMode={f.type === "number" ? "decimal" : undefined}
                value={values[f.name] ?? ""} onChange={(e) => onChange(f.name, e.target.value)} required={f.required} />
            )}
            {f.hint ? <p className="text-caption">{f.hint}</p> : null}
          </div>
        );
      })}
    </div>
  );
}
