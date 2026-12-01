export type Contact = {
  id: string; name: string; email: string; phone: string; company: string;
  province: string; city: string; group: string; status: string; created: string;
  fields: Record<string, string>;
};
export type ContactPerson = { firstName: string; lastName: string; role: string };
export type ContactEntry = ContactPerson & { value: string; areaCode?: string; localNumber?: string };
export type ContactPeople = { email: ContactEntry[]; whatsapp: ContactEntry[] };
export type StoredContactPeople = { email?: ContactEntry[] | ContactPerson; whatsapp?: ContactEntry[] | ContactPerson };
export type SegmentRule = {
  field: string;
  operator: "contains" | "equals" | "not_equals" | "greater_or_equal" | "less_or_equal" | "is_empty" | "not_empty";
  value: string;
};
export type Segment = { id: string; name: string; join: "and" | "or"; rules: SegmentRule[] };

const databaseName = "inp-contactos-csv";
const storeName = "data";
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error("No se pudo abrir el almacenamiento local de contactos."));
  });
}
async function readStored<T>(key: string, fallback: T): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = db.transaction(storeName, "readonly").objectStore(storeName).get(key);
      request.onsuccess = () => resolve((request.result as T | undefined) ?? fallback);
      request.onerror = () => reject(new Error("No se pudieron leer los datos guardados en este navegador."));
    });
  } finally { db.close(); }
}
async function writeStored<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(value, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(new Error("No se pudieron guardar los datos en este navegador."));
      transaction.onabort = () => reject(new Error("No se pudieron guardar los datos en este navegador."));
    });
  } finally { db.close(); }
}
export const loadContacts = () => readStored<Contact[]>("contacts", []);
export const loadSegments = () => readStored<Segment[]>("segments", []);
export const loadContactPeople = () => readStored<Record<string, StoredContactPeople>>("contactPeople", {});
export const saveContactPeople = (people: Record<string, StoredContactPeople>) => writeStored("contactPeople", people);
export async function saveSegment(segment: Segment): Promise<void> {
  const segments = await loadSegments();
  await writeStored("segments", [...segments.filter((item) => item.id !== segment.id), segment]);
}

const normalize = (value: string) => value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
export function isDateField(field: string): boolean {
  const name = normalize(field);
  return name.startsWith("fecha") || name.endsWith("date") || name === "created" || name === "creado";
}

function dateKey(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(value)
    ?? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const year = match[1].length === 4 ? Number(match[1]) : Number(match[3]);
  const month = Number(match[2]);
  const day = match[1].length === 4 ? Number(match[3]) : Number(match[1]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return `${year.toString().padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
function parseRows(contents: string, delimiter: string): string[][] {
  // The supplied tab-separated export uses literal quotes inside unquoted values.
  if (delimiter === "\t") {
    return contents.split(/\r\n|\n|\r/).map((line) => line.split("\t").map((value) => value.trim())).filter((row) => row.some(Boolean));
  }
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < contents.length; index++) {
    const character = contents[index];
    if (character === '"' && (quoted || !field)) {
      if (quoted && contents[index + 1] === '"') { field += '"'; index++; }
      else quoted = !quoted;
    } else if (character === delimiter && !quoted) {
      row.push(field.trim()); field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && contents[index + 1] === "\n") index++;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = []; field = "";
    } else field += character;
  }
  if (quoted) throw new Error("El CSV tiene comillas sin cerrar.");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}
function csvDelimiter(contents: string): string {
  let quoted = false;
  const counts: Record<string, number> = { ";": 0, ",": 0, "\t": 0 };
  for (let index = 0; index < contents.length; index++) {
    const character = contents[index];
    if (character === '"') {
      if (quoted && contents[index + 1] === '"') index++;
      else quoted = !quoted;
    } else if (!quoted && (character === "\r" || character === "\n")) break;
    else if (!quoted && character in counts) counts[character]++;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}
export function parseContactsText(contents: string): Contact[] {
  const rows = parseRows(contents.replace(/^\uFEFF/, ""), csvDelimiter(contents));
  const headers = rows.shift()?.map((value) => value.trim()) ?? [];
  if (!headers.length || headers.some((value) => !value)) throw new Error("El archivo debe tener encabezados para todas las columnas.");
  if (new Set(headers.map(normalize)).size !== headers.length) throw new Error("El archivo contiene columnas duplicadas.");
  if (!rows.length) throw new Error("El archivo no contiene contactos; se conservaron los datos anteriores.");
  const pick = (fields: Record<string, string>, ...names: string[]) => {
    for (const name of names) {
      const key = headers.find((header) => normalize(header) === name);
      if (key && fields[key]?.trim()) return fields[key].trim();
    }
    return "";
  };
  const contacts = rows.map((values, index) => {
    if (values.length !== headers.length) throw new Error(`La fila ${index + 2} tiene ${values.length} columnas; se esperaban ${headers.length}.`);
    const fields = Object.fromEntries(headers.map((header, column) => [header, values[column].toUpperCase() === "NULL" ? "" : values[column]]));
    const id = pick(fields, "nrocuenta", "id", "idcliente", "clienteid", "codigocliente", "codcliente", "codigo", "nrocliente", "numerocliente");
    if (!id) throw new Error(`La fila ${index + 2} no tiene un identificador de cliente reconocido.`);
    if (id.length > 128) throw new Error(`El identificador de la fila ${index + 2} supera 128 caracteres.`);
    return {
      id, name: pick(fields, "razonsocial", "nombrefantasia", "nombre", "nombrecliente", "cliente", "name") || id,
      email: pick(fields, "email", "correo", "correoelectronico", "mail"),
      phone: pick(fields, "telefono", "telefonocelular", "celular", "movil", "phone"),
      company: pick(fields, "nombrefantasia", "empresa", "compania", "company", "razonsocial"),
      province: pick(fields, "provincia", "province"), city: pick(fields, "localidad", "ciudad", "city"),
      group: pick(fields, "actividad", "grupo", "group", "tipocliente", "tipocontacto"),
      status: pick(fields, "activo", "estado", "status"), created: pick(fields, "creado", "fechacreacion", "fechaalta", "created"), fields,
    };
  });
  if (new Set(contacts.map((contact) => contact.id)).size !== contacts.length) throw new Error("El archivo contiene identificadores duplicados; se conservaron los datos anteriores.");
  return contacts;
}
export async function importContactsFile(file: File): Promise<Contact[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let contents: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) contents = new TextDecoder("utf-16le").decode(bytes);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) contents = new TextDecoder("utf-16be").decode(bytes);
  else {
    try { contents = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { contents = new TextDecoder("windows-1252").decode(bytes); }
  }
  const contacts = parseContactsText(contents);
  await writeStored("contacts", contacts);
  return contacts;
}
export function matchesSegment(contact: Contact, segment: Segment): boolean {
  if (!segment.rules.length) return true;
  const results = segment.rules.map(({ field, operator, value }) => {
    const actual = (contact.fields[field] ?? (contact as unknown as Record<string, string>)[field] ?? "").trim().toLocaleLowerCase();
    const expected = value.trim().toLocaleLowerCase();
    if (operator === "is_empty") return !actual;
    if (operator === "not_empty") return !!actual;
    if (operator === "greater_or_equal" || operator === "less_or_equal") {
      const actualDate = dateKey(actual);
      const expectedDate = dateKey(expected);
      if (!actualDate || !expectedDate) return false;
      return operator === "greater_or_equal" ? actualDate >= expectedDate : actualDate <= expectedDate;
    }
    if (operator === "equals") return actual === expected;
    if (operator === "not_equals") return actual !== expected;
    return actual.includes(expected);
  });
  return segment.join === "and" ? results.every(Boolean) : results.some(Boolean);
}
