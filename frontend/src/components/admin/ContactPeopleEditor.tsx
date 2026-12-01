import { Plus, Trash2 } from "lucide-react";
import type { ContactEntry, ContactPeople } from "@/lib/contacts";

type Channel = keyof ContactPeople;
type Props = {
  people: ContactPeople;
  onChange: (channel: Channel, index: number, field: keyof ContactEntry, value: string) => void;
  onAdd: (channel: Channel) => void;
  onRemove: (channel: Channel, index: number) => void;
};

const inputClass = "mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600";

export function ContactPeopleEditor({ people, onChange, onAdd, onRemove }: Props) {
  return <div className="grid gap-3">
    {(["email", "whatsapp"] as const).map((channel) => {
      const label = channel === "email" ? "Email" : "WhatsApp";
      return <div key={channel} className="min-w-0 rounded-md border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#063772]">{label}</h3>
          <button type="button" className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-[#0051bc] hover:bg-blue-50" onClick={() => onAdd(channel)}><Plus className="h-3.5 w-3.5" />Agregar {label}</button>
        </div>
        <div className="divide-y divide-slate-100">
          {people[channel].map((entry, index) => <div key={index} className="grid min-w-0 items-end gap-3 py-3 md:grid-cols-2 xl:grid-cols-[minmax(430px,1.5fr)_repeat(3,minmax(130px,1fr))_40px]">
            <div className="min-w-0">
              {index === 0 ? <><div className="text-xs font-semibold text-slate-500">{label}</div><div className="break-words py-2 text-sm">{entry.value || "-"}</div></> : channel === "whatsapp" && entry.areaCode !== undefined ? <div className="grid min-w-0 grid-cols-[auto_100px_minmax(0,1fr)] gap-2">
                <div className="min-w-0"><div className="text-xs font-medium text-slate-600">Prefijo</div><div className="mt-1 flex h-10 items-center rounded-md border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-[#063772]">549</div></div>
                <label className="min-w-0 text-xs font-medium text-slate-600">Área (sin 0)<input inputMode="numeric" pattern="[0-9]*" className={inputClass} value={entry.areaCode} onChange={(event) => onChange(channel, index, "areaCode", event.target.value)} aria-label={`Código de área sin 0 del WhatsApp adicional ${index}`} /></label>
                <label className="min-w-0 text-xs font-medium text-slate-600">Número (sin 15)<input inputMode="numeric" pattern="[0-9]*" className={inputClass} value={entry.localNumber ?? ""} onChange={(event) => onChange(channel, index, "localNumber", event.target.value)} aria-label={`Número sin 15 del WhatsApp adicional ${index}`} /></label>
              </div> : <label className="block text-xs font-medium text-slate-600">{label}<input type={channel === "email" ? "email" : "tel"} className={inputClass} value={entry.value} onChange={(event) => onChange(channel, index, "value", event.target.value)} aria-label={`${label} adicional ${index}`} /></label>}
            </div>
            {([ ["firstName", "Nombre"], ["lastName", "Apellido"], ["role", "Rol"] ] as const).map(([field, fieldLabel]) => <label key={field} className="block min-w-0 text-xs font-medium text-slate-600">{fieldLabel}<input className={inputClass} value={entry[field]} onChange={(event) => onChange(channel, index, field, event.target.value)} aria-label={`${fieldLabel} del ${label} ${index + 1}`} /></label>)}
            {index > 0 ? <button type="button" className="flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 text-slate-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700" onClick={() => onRemove(channel, index)} aria-label={`Eliminar ${label} adicional ${index}`}><Trash2 className="h-4 w-4" /></button> : <span aria-hidden="true" />}
          </div>)}
        </div>
      </div>;
    })}
  </div>;
}
