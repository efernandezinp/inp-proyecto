import type { Contact, StoredContactPeople } from "@/lib/contacts";

export type ContactFilters = {
  activities: string[];
  statuses: string[];
  sellers: string[];
  provinces: string[];
  sites: string[];
  hasPosnet: boolean;
  hasWhatsapp: boolean;
  hasEmail: boolean;
  enabledBrands: string[];
  lastPurchaseDate: string;
  lastPurchaseWhen: "before" | "after";
};

export const emptyContactFilters = (): ContactFilters => ({
  activities: [], statuses: [], sellers: [], provinces: [], sites: [], hasPosnet: false, hasWhatsapp: false, hasEmail: false,
  enabledBrands: [], lastPurchaseDate: "", lastPurchaseWhen: "before",
});

export const enabledOptions = [
  { field: "habilitado_yamalube", label: "Yamalube" },
  { field: "habilitado_shell", label: "Shell" },
  { field: "habilitado_pirelli", label: "Pirelli" },
  { field: "habilitado_ama", label: "AMA" },
] as const;

export function contactFieldValue(contact: Contact, field: string): string {
  const key = Object.keys(contact.fields).find((name) => name.toLocaleLowerCase() === field);
  return key ? contact.fields[key]?.trim() ?? "" : "";
}

function isPresent(value: string): boolean {
  return !!value.trim() && !/^(?:-|null|n\/a)$/i.test(value.trim());
}

function isYes(value: string): boolean {
  return /^(?:si|sí|s|yes|true|1|x)$/i.test(value.trim());
}

function dateKey(value: string): string | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value);
  const local = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const year = Number(iso?.[1] ?? local?.[3]);
  const month = Number(iso?.[2] ?? local?.[2]);
  const day = Number(iso?.[3] ?? local?.[1]);
  if (!year || !month || !day) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return `${year.toString().padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function matchesContactFilters(contact: Contact, filters: ContactFilters, savedPeople?: StoredContactPeople): boolean {
  const hasAdditional = (channel: "email" | "whatsapp") => {
    const entries = savedPeople?.[channel];
    return Array.isArray(entries) && entries.slice(1).some((entry) => isPresent(entry.value));
  };
  if (filters.activities.length && !filters.activities.includes(contact.group)) return false;
  if (filters.statuses.length && !filters.statuses.includes(contact.status)) return false;
  if (filters.sellers.length && !filters.sellers.includes(contactFieldValue(contact, "vendedor"))) return false;
  if (filters.provinces.length && !filters.provinces.includes(contact.province || contactFieldValue(contact, "provincia"))) return false;
  if (filters.sites.length && !filters.sites.includes(contactFieldValue(contact, "sitio"))) return false;
  if (filters.hasPosnet && !isYes(contactFieldValue(contact, "posee_posnet"))) return false;
  if (filters.hasWhatsapp && !isPresent(contactFieldValue(contact, "whatsapp")) && !hasAdditional("whatsapp")) return false;
  if (filters.hasEmail && !isPresent(contact.email || contactFieldValue(contact, "email")) && !hasAdditional("email")) return false;
  if (filters.enabledBrands.length && !filters.enabledBrands.some((field) => isYes(contactFieldValue(contact, field)))) return false;
  if (filters.lastPurchaseDate) {
    const purchase = dateKey(contactFieldValue(contact, "fecha_ultima_compra"));
    if (!purchase || (filters.lastPurchaseWhen === "before" ? purchase >= filters.lastPurchaseDate : purchase <= filters.lastPurchaseDate)) return false;
  }
  return true;
}
