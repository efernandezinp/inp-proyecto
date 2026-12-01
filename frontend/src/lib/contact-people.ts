import type { Contact, ContactEntry, ContactPeople, StoredContactPeople } from "@/lib/contacts";

export const emptyContactEntry = (): ContactEntry => ({ value: "", firstName: "", lastName: "", role: "" });
export const emptyContactPeople = (): ContactPeople => ({ email: [emptyContactEntry()], whatsapp: [emptyContactEntry()] });

export function normalizeContactPeople(stored: StoredContactPeople | undefined, contact: Contact): ContactPeople {
  const sourceValue = (channel: keyof ContactPeople) => {
    const field = Object.entries(contact.fields).find(([key]) => key.toLocaleLowerCase() === channel);
    return field?.[1] ?? (channel === "email" ? contact.email : "");
  };
  const entriesFor = (channel: keyof ContactPeople): ContactEntry[] => {
    const saved = stored?.[channel];
    const entries = Array.isArray(saved) ? saved : saved ? [saved] : [];
    const primary = entries[0] ?? emptyContactEntry();
    return [
      { value: sourceValue(channel), firstName: primary.firstName ?? "", lastName: primary.lastName ?? "", role: primary.role ?? "" },
      ...entries.slice(1).map((entry) => ({
        value: "value" in entry && typeof entry.value === "string" ? entry.value : "",
        firstName: entry.firstName ?? "", lastName: entry.lastName ?? "", role: entry.role ?? "",
        ...("areaCode" in entry && typeof entry.areaCode === "string" ? { areaCode: entry.areaCode } : {}),
        ...("localNumber" in entry && typeof entry.localNumber === "string" ? { localNumber: entry.localNumber } : {}),
      })),
    ];
  };
  return { email: entriesFor("email"), whatsapp: entriesFor("whatsapp") };
}

export function trimContactPeople(people: ContactPeople): ContactPeople {
  const trimEntries = (entries: ContactEntry[]) => entries.map((entry) => ({
    value: entry.value.trim(), firstName: entry.firstName.trim(), lastName: entry.lastName.trim(), role: entry.role.trim(),
    ...(entry.areaCode !== undefined ? { areaCode: entry.areaCode.trim() } : {}),
    ...(entry.localNumber !== undefined ? { localNumber: entry.localNumber.trim() } : {}),
  }));
  return { email: trimEntries(people.email), whatsapp: trimEntries(people.whatsapp) };
}

export function contactPeopleSearchValues(stored: StoredContactPeople | undefined): string[] {
  return (["email", "whatsapp"] as const).flatMap((channel) => {
    const entries = stored?.[channel];
    if (!entries) return [];
    return (Array.isArray(entries) ? entries : [entries]).flatMap((entry) => [
      "value" in entry && typeof entry.value === "string" ? entry.value : "",
      entry.firstName, entry.lastName, entry.role,
    ]);
  });
}
