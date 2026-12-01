import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Pencil, Plus, Search, Upload, X } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { ContactFilterSidebar } from "@/components/admin/ContactFilterSidebar";
import { ContactPeopleEditor } from "@/components/admin/ContactPeopleEditor";
import { Contact, ContactEntry, ContactPeople, StoredContactPeople, Segment, SegmentRule, importContactsFile, isDateField, loadContactPeople, loadContacts, loadSegments, matchesSegment, saveContactPeople, saveSegment } from "@/lib/contacts";
import { ContactFilters, contactFieldValue, emptyContactFilters, matchesContactFilters } from "@/lib/contact-filters";
import { contactPeopleSearchValues, emptyContactEntry, emptyContactPeople, normalizeContactPeople, trimContactPeople } from "@/lib/contact-people";

type Tab = "Todos" | "Grupos" | "Segmentos" | "Importar";
const operatorLabels: Record<SegmentRule["operator"], string> = {
  contains: "Contiene", equals: "Igual a", not_equals: "Distinto de", greater_or_equal: "Mayor o igual", less_or_equal: "Menor o igual", is_empty: "Está vacío", not_empty: "Tiene valor",
};
const dateOperators: SegmentRule["operator"][] = ["equals", "not_equals", "greater_or_equal", "less_or_equal", "is_empty", "not_empty"];
const emptyRule = (field = ""): SegmentRule => ({ field, operator: "equals", value: "" });
const card = "rounded-lg border border-slate-200 bg-white shadow-sm";
const button = "inline-flex items-center justify-center gap-2 rounded-md bg-[#0051bc] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003e94]";
const secondary = "inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-[#063772] hover:bg-slate-50";
const input = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-600";
const contactFieldGroups = [
  { title: "Datos comerciales", fields: [
    ["nombre_fantasia", "Nombre de fantasía"],
    ["responsable_cuenta", "Responsable de cuenta"], ["actividad", "Actividad"], ["vendedor", "Vendedor"],
    ["telefono", "Teléfono"],
  ] },
  { title: "Contacto", fields: [
    ["email", "Email"], ["whatsapp", "WhatsApp"],
  ] },
  { title: "Dirección", fields: [
    ["direccion", "Calle"], ["nro", "Número"], ["codigo_postal", "Código postal"],
    ["localidad", "Localidad"], ["provincia", "Provincia"], ["pais", "País"], ["sitio", "Sitio"],
  ] },
  { title: "Condiciones", fields: [
    ["Activo", "Activo"], ["posee_posnet", "Posee Posnet"], ["condicion_iva", "Condición de IVA"],
    ["habilitado_yamalube", "Habilitado Yamalube"], ["habilitado_shell", "Habilitado Shell"],
    ["habilitado_pirelli", "Habilitado Pirelli"], ["habilitado_ama", "Habilitado AMA"],
    ["fecha_ultima_compra", "Última compra"],
  ] },
] as const;

function contactDetailGroups(fields: Record<string, string>) {
  const entries = Object.entries(fields);
  const used = new Set<string>();
  const groups: { title: string; fields: { key: string; label: string; value: string }[] }[] = contactFieldGroups.map((group) => ({
    title: group.title,
    fields: group.fields.flatMap(([key, label]) => {
      const entry = entries.find(([field]) => field.toLocaleLowerCase() === key.toLocaleLowerCase());
      if (!entry) return group.title === "Contacto" ? [{ key, label, value: "" }] : [];
      used.add(entry[0]);
      return [{ key: entry[0], label, value: entry[1] }];
    }),
  })).filter((group) => group.fields.length);
  const headerFields = new Set(["nro_cuenta", "razon_social"]);
  const otherFields = entries.filter(([key]) => !used.has(key) && !headerFields.has(key.toLocaleLowerCase())).map(([key, value]) => ({ key, label: key, value }));
  if (otherFields.length) groups.push({ title: "Otros datos", fields: otherFields });
  return groups;
}

function initials(name: string) { return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase(); }

export default function AdminContacts() {
  const [tab, setTab] = useState<Tab>("Todos");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");
  const [contactFilters, setContactFilters] = useState<ContactFilters>(emptyContactFilters);
  const [selected, setSelected] = useState<Contact | null>(null);
  const [peopleById, setPeopleById] = useState<Record<string, StoredContactPeople>>({});
  const [peopleDraft, setPeopleDraft] = useState<ContactPeople>(emptyContactPeople);
  const [peopleSaving, setPeopleSaving] = useState(false);
  const [peopleMessage, setPeopleMessage] = useState("");
  const [activeSegment, setActiveSegment] = useState<Segment | null>(null);
  const [segmentDraft, setSegmentDraft] = useState<Segment | null>(null);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    Promise.all([loadContacts(), loadSegments(), loadContactPeople()]).then(([loadedContacts, loadedSegments, loadedPeople]) => {
      setContacts(loadedContacts); setSegments(loadedSegments); setPeopleById(loadedPeople); setLoading(false);
    }).catch((error) => { setMessage(error instanceof Error ? error.message : "No se pudieron cargar los contactos guardados."); setLoading(false); });
  }, []);

  const groups = useMemo(() => Array.from(new Set(contacts.map((item) => item.group).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [contacts]);
  const statuses = useMemo(() => Array.from(new Set(contacts.map((item) => item.status).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [contacts]);
  const sellers = useMemo(() => Array.from(new Set(contacts.map((item) => contactFieldValue(item, "vendedor")).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [contacts]);
  const provinces = useMemo(() => Array.from(new Set(contacts.map((item) => item.province || contactFieldValue(item, "provincia")).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [contacts]);
  const sites = useMemo(() => Array.from(new Set(contacts.map((item) => contactFieldValue(item, "sitio")).filter(Boolean))).sort((a, b) => a.localeCompare(b)), [contacts]);
  const filtered = useMemo(() => contacts.filter((item) => {
    const term = query.trim().toLocaleLowerCase();
    return (!term || [item.name, ...Object.values(item.fields), ...contactPeopleSearchValues(peopleById[item.id])].some((value) => value.toLocaleLowerCase().includes(term)))
      && matchesContactFilters(item, contactFilters, peopleById[item.id])
      && (!activeSegment || matchesSegment(item, activeSegment));
  }), [contacts, query, contactFilters, activeSegment, peopleById]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visible = filtered.slice(Math.min(page, pageCount - 1) * pageSize, (Math.min(page, pageCount - 1) + 1) * pageSize);
  const grouped = useMemo(() => groups.map((name) => ({ name, count: contacts.filter((item) => item.group === name).length })), [groups, contacts]);
  const columns = useMemo(() => Array.from(new Set(contacts.flatMap((item) => Object.keys(item.fields)))), [contacts]);

  async function handleImport(file?: File) {
    if (!file) return;
    setBusy(true); setMessage("");
    try {
      const imported = await importContactsFile(file);
      setContacts(imported); setSelected(null); setPage(0); setTab("Todos");
      setMessage(`Se importaron ${imported.length.toLocaleString("es-AR")} contactos desde ${file.name}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "No se pudo importar el archivo TXT/CSV.");
    } finally {
      setBusy(false);
      if (importInputRef.current) importInputRef.current.value = "";
    }
  }
  function openContact(contact: Contact) {
    setSelected(contact);
    setPeopleDraft(normalizeContactPeople(peopleById[contact.id], contact));
    setPeopleMessage("");
  }
  function updateContactPerson(channel: keyof ContactPeople, index: number, field: keyof ContactEntry, value: string) {
    setPeopleDraft((previous) => ({ ...previous, [channel]: previous[channel].map((entry, position) => {
      if (position !== index) return entry;
      if (channel === "whatsapp" && (field === "areaCode" || field === "localNumber")) {
        const updated = { ...entry, [field]: value.replace(/\D/g, "") };
        return { ...updated, value: `549${updated.areaCode ?? ""}${updated.localNumber ?? ""}` };
      }
      return { ...entry, [field]: value };
    }) }));
    setPeopleMessage("");
  }
  function addContactPerson(channel: keyof ContactPeople) {
    setPeopleDraft((previous) => ({ ...previous, [channel]: [...previous[channel], channel === "whatsapp" ? { ...emptyContactEntry(), value: "549", areaCode: "", localNumber: "" } : emptyContactEntry()] }));
    setPeopleMessage("");
  }
  function removeContactPerson(channel: keyof ContactPeople, index: number) {
    if (index === 0) return;
    setPeopleDraft((previous) => ({ ...previous, [channel]: previous[channel].filter((_, position) => position !== index) }));
    setPeopleMessage("");
  }
  async function commitContactPeople() {
    if (!selected) return;
    setPeopleSaving(true);
    setPeopleMessage("");
    try {
      const cleaned = trimContactPeople(peopleDraft);
      if (cleaned.email.slice(1).some((entry) => !entry.value) || cleaned.whatsapp.slice(1).some((entry) => !entry.value || entry.value === "549")) {
        setPeopleMessage("Completá el Email o WhatsApp de cada contacto adicional.");
        return;
      }
      if (cleaned.whatsapp.slice(1).some((entry) => entry.areaCode !== undefined && (!/^[1-9]\d{1,3}$/.test(entry.areaCode) || !/^\d{6,8}$/.test(entry.localNumber ?? "") || entry.localNumber?.startsWith("15") || `${entry.areaCode}${entry.localNumber}`.length !== 10))) {
        setPeopleMessage("Ingresá el código de área sin 0 y el número sin 15 (10 dígitos en total, sin el 549).");
        return;
      }
      const updated = { ...peopleById, [selected.id]: cleaned };
      await saveContactPeople(updated);
      setPeopleById(updated);
      setPeopleDraft(cleaned);
      setPeopleMessage("Datos de contacto guardados.");
    } catch (error) {
      setPeopleMessage(error instanceof Error ? error.message : "No se pudieron guardar los datos de contacto.");
    } finally {
      setPeopleSaving(false);
    }
  }
  function startSegment(segment?: Segment) {
    setSegmentDraft(segment ? structuredClone(segment) : { id: crypto.randomUUID(), name: "", join: "and", rules: [emptyRule(columns[0])] });
    setTab("Segmentos");
  }
  async function commitSegment() {
    if (!segmentDraft?.name.trim() || !segmentDraft.rules.length || segmentDraft.rules.some((rule) => !["is_empty", "not_empty"].includes(rule.operator) && !rule.value.trim())) {
      setMessage("Completá el nombre y los valores de todos los filtros."); return;
    }
    await saveSegment(segmentDraft);
    setSegments((previous) => [...previous.filter((item) => item.id !== segmentDraft.id), segmentDraft]);
    setActiveSegment(segmentDraft); setSegmentDraft(null); setTab("Todos"); setPage(0);
    setMessage("Segmento guardado y aplicado.");
  }
  function updateRule(index: number, change: Partial<SegmentRule>) {
    setSegmentDraft((previous) => previous && ({ ...previous, rules: previous.rules.map((rule, position) => position === index ? { ...rule, ...change } : rule) }));
  }
  function updateRuleField(index: number, rule: SegmentRule, field: string) {
    const dateField = isDateField(field);
    const operator = dateField
      ? (dateOperators.includes(rule.operator) ? rule.operator : "equals")
      : (["greater_or_equal", "less_or_equal"].includes(rule.operator) ? "equals" : rule.operator);
    updateRule(index, { field, operator, value: dateField === isDateField(rule.field) ? rule.value : "" });
  }
  function exportFiltered() {
    const headers = columns.some((column) => /^(id|nrocuenta)$/i.test(column.replace(/[^a-z0-9]/gi, ""))) ? columns : ["ID", ...columns];
    const escape = (value: string) => `"${(/^[=+\-@\t]/.test(value) ? "'" : "") + value.replaceAll('"', '""')}"`;
    const rows = filtered.map((item) => headers.map((column) => item.fields[column] ?? (column === "ID" ? item.id : "")).map(escape).join(";"));
    const url = URL.createObjectURL(new Blob(["\uFEFF", headers.map(escape).join(";"), "\r\n", rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "contactos.csv"; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="min-h-screen bg-[#f3f5fa] pt-24 text-[#112550]">
    <Header mode="admin" />
    <div className="flex"><AdminSidebar /><main className="min-w-0 flex-1">
      <div className="space-y-5 p-5 md:p-8"><input ref={importInputRef} type="file" accept=".txt,.tsv,.csv,text/plain,text/tab-separated-values,text/csv" className="hidden" aria-label="Seleccionar archivo TXT o CSV de contactos" onChange={(event) => void handleImport(event.target.files?.[0])} />
        {message && <div role="status" className="flex items-center justify-between rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">{message}<button aria-label="Cerrar aviso" onClick={() => setMessage("")}><X className="h-4 w-4" /></button></div>}
        {tab === "Segmentos" && <button className={secondary} onClick={() => { setSegmentDraft(null); setTab("Todos"); }}><ArrowLeft className="h-4 w-4" />Volver a contactos</button>}
        {loading ? <div className={`${card} p-8`}>Cargando contactos...</div> : selected && tab === "Todos" ? <>
          <div className={`${card} p-5`}>
            <div className="mb-6 flex items-center gap-3"><button className={secondary} onClick={() => setSelected(null)} aria-label="Volver a contactos"><ArrowLeft className="h-4 w-4" /></button><div><h1 className="text-xl font-semibold">{selected.name}</h1><p className="text-sm text-slate-500">ID: {selected.id}</p></div></div>
            <div className="grid gap-4">
              {contactDetailGroups(selected.fields).map((group) => <section key={group.title} className="rounded-lg border border-slate-200 bg-slate-50/50 p-4" aria-label={group.title}>
                <h2 className="mb-4 border-b border-slate-200 pb-3 font-semibold text-[#063772]">{group.title}</h2>
                {group.title === "Contacto" ? <ContactPeopleEditor people={peopleDraft} onChange={updateContactPerson} onAdd={addContactPerson} onRemove={removeContactPerson} /> : <dl className="grid gap-x-4 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
                  {group.fields.map(({ key, label, value }) => <div key={key} className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="break-words text-sm">{value || "-"}</dd></div>)}
                </dl>}
                {group.title === "Contacto" && <div className="mt-4 flex flex-wrap items-center gap-3"><button className={button} disabled={peopleSaving} onClick={() => void commitContactPeople()}>{peopleSaving ? "Guardando..." : "Guardar datos de contacto"}</button>{peopleMessage && <span role="status" className="text-sm text-slate-600">{peopleMessage}</span>}</div>}
              </section>)}
            </div>
          </div>
        </> : tab === "Todos" ? <>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
            <ContactFilterSidebar activities={groups} statuses={statuses} sellers={sellers} provinces={provinces} sites={sites} filters={contactFilters} onChange={(filters) => { setContactFilters(filters); setPage(0); }} onClear={() => { setQuery(""); setContactFilters(emptyContactFilters()); setActiveSegment(null); setPage(0); }} />
            <div className={`${card} min-w-0 flex-1`}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5"><div><h1 className="text-xl font-semibold">Contactos · Todos ({filtered.length.toLocaleString("es-AR")})</h1><p className="text-sm text-slate-500">{activeSegment ? `Segmento: ${activeSegment.name}` : "Directorio de contactos"}</p></div><div className="flex gap-2"><button className={secondary} onClick={exportFiltered} disabled={!filtered.length}><Download className="h-4 w-4" />Exportar</button><button className={button} disabled={busy} onClick={() => importInputRef.current?.click()}><Upload className="h-4 w-4" />{busy ? "Importando..." : "Importar TXT/CSV"}</button></div></div>
            <div className="p-4"><div className="relative max-w-sm"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className={`${input} pl-9`} placeholder="Buscar por nombre, email, teléfono o empresa" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></div></div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-[#f2f4f9] text-[#0051bc]"><tr>
                  <th className="px-5 py-4">Nro Cuenta</th>
                  <th className="px-5 py-4">Razón Social</th>
                  <th className="px-5 py-4">Nombre Fantasía</th>
                  <th className="px-5 py-4">Whatsapp</th>
                  <th className="px-5 py-4">Email</th>
                </tr></thead>
                <tbody>{visible.map((item) => <tr key={item.id} className="border-t border-slate-200 hover:bg-blue-50/50">
                  <td className="px-5 py-3">{item.fields.nro_cuenta || item.id}</td>
                  <td className="max-w-72 px-5 py-3"><button className="text-left font-medium text-[#0051bc] hover:underline" onClick={() => openContact(item)}>{item.fields.razon_social || item.name}</button></td>
                  <td className="max-w-72 truncate px-5 py-3" title={item.fields.nombre_fantasia || ""}>{item.fields.nombre_fantasia || "-"}</td>
                  <td className="px-5 py-3">{item.fields.whatsapp || "-"}</td>
                  <td className="max-w-72 truncate px-5 py-3" title={item.fields.email || item.email}>{item.fields.email || item.email || "-"}</td>
                </tr>)}</tbody>
              </table>
              {!visible.length && <div className="p-10 text-center text-sm text-slate-500">{contacts.length ? "No hay contactos que coincidan con los filtros." : "Importá un TXT/CSV para cargar contactos."}</div>}
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 p-4 text-sm"><span>Mostrar filas:</span><select className="rounded border border-slate-300 p-1" value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(0); }}>{[10, 25, 50, 100].map((size) => <option key={size}>{size}</option>)}</select><span>{Math.min(page + 1, pageCount)} de {pageCount}</span><button aria-label="Página anterior" disabled={page === 0} onClick={() => setPage(page - 1)} className={secondary}><ChevronLeft className="h-4 w-4" /></button><button aria-label="Página siguiente" disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)} className={secondary}><ChevronRight className="h-4 w-4" /></button></div>
            </div>
          </div>
        </> : tab === "Grupos" ? <div className={card}><div className="border-b border-slate-200 p-5"><h1 className="text-xl font-semibold">Grupos ({groups.length})</h1><p className="text-sm text-slate-500">Agrupados por el grupo o tipo de cliente del archivo. Selecciona uno para ver sus contactos.</p></div><div className="divide-y divide-slate-200">{grouped.map(({ name, count }) => <button key={name} onClick={() => { setContactFilters((previous) => ({ ...previous, activities: [name] })); setTab("Todos"); setPage(0); }} className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-blue-50"><span>{name}</span><span className="font-semibold text-[#0051bc]">{count.toLocaleString("es-AR")} contactos</span></button>)}{!groups.length && <p className="p-8 text-sm text-slate-500">Importá contactos para ver los grupos.</p>}</div></div> : tab === "Segmentos" ? segmentDraft ? <div className={`${card} p-5`}><div className="mb-5 flex items-center gap-3"><button className={secondary} onClick={() => setSegmentDraft(null)} aria-label="Volver a segmentos"><ArrowLeft className="h-4 w-4" /></button><h1 className="text-xl font-semibold">{segments.some((item) => item.id === segmentDraft.id) ? "Editar segmento" : "Crear segmento"}</h1></div><label className="mb-5 block max-w-lg text-sm font-medium">Nombre del segmento<input className={`${input} mt-1`} value={segmentDraft.name} onChange={(event) => setSegmentDraft({ ...segmentDraft, name: event.target.value })} placeholder="Ej. Clientes de Buenos Aires" /></label><div className="mb-4 flex items-center gap-2 text-sm">Combinar filtros con <select className="rounded border border-slate-300 px-2 py-1" value={segmentDraft.join} onChange={(event) => setSegmentDraft({ ...segmentDraft, join: event.target.value as Segment["join"] })}><option value="and">Y (todos)</option><option value="or">O (cualquiera)</option></select></div><div className="space-y-3">{segmentDraft.rules.map((rule, index) => <div key={index} className="flex flex-wrap items-end gap-2 rounded-md bg-slate-50 p-3"><label className="text-xs">Campo<select className={`${input} mt-1`} value={rule.field} onChange={(event) => updateRuleField(index, rule, event.target.value)}>{Array.from(new Set([...columns, ...segmentDraft.rules.map((item) => item.field).filter(Boolean)])).map((field) => <option key={field} value={field}>{field}</option>)}</select></label><label className="text-xs">Condición<select className={`${input} mt-1`} value={rule.operator} onChange={(event) => updateRule(index, { operator: event.target.value as SegmentRule["operator"] })}>{Object.entries(operatorLabels).filter(([key]) => isDateField(rule.field) ? dateOperators.includes(key as SegmentRule["operator"]) : !["greater_or_equal", "less_or_equal"].includes(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{!["is_empty", "not_empty"].includes(rule.operator) && <label className="min-w-44 flex-1 text-xs">Valor<input type={isDateField(rule.field) ? "date" : "text"} className={`${input} mt-1`} value={rule.value} onChange={(event) => updateRule(index, { value: event.target.value })} placeholder={isDateField(rule.field) ? undefined : "Escribir un valor"} /></label>}<button className={secondary} disabled={segmentDraft.rules.length === 1} onClick={() => setSegmentDraft({ ...segmentDraft, rules: segmentDraft.rules.filter((_, position) => position !== index) })} aria-label="Eliminar filtro"><X className="h-4 w-4" /></button></div>)}</div><div className="mt-5 flex flex-wrap items-center justify-between gap-3"><button className={secondary} onClick={() => setSegmentDraft({ ...segmentDraft, rules: [...segmentDraft.rules, emptyRule(columns[0])] })}><Plus className="h-4 w-4" />Agregar filtro</button><div className="flex items-center gap-3"><span className="text-sm text-slate-500">{contacts.filter((item) => matchesSegment(item, segmentDraft)).length.toLocaleString("es-AR")} contactos encontrados</span><button className={button} onClick={commitSegment}>Guardar segmento</button></div></div></div> : <div className={card}><div className="flex items-center justify-between border-b border-slate-200 p-5"><div><h1 className="text-xl font-semibold">Segmentos ({segments.length})</h1><p className="text-sm text-slate-500">Filtros guardados para encontrar grupos de contactos.</p></div><button className={button} onClick={() => startSegment()}><Plus className="h-4 w-4" />Crear segmento</button></div><div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-[#f2f4f9] text-[#0051bc]"><tr><th className="px-5 py-4">Nombre</th><th className="px-5 py-4">Filtros</th><th className="px-5 py-4">Contactos</th><th className="px-5 py-4">Acciones</th></tr></thead><tbody>{segments.map((segment) => <tr key={segment.id} className="border-t border-slate-200"><td className="px-5 py-4 font-medium">{segment.name}</td><td className="px-5 py-4">{segment.rules.length}</td><td className="px-5 py-4">{contacts.filter((item) => matchesSegment(item, segment)).length.toLocaleString("es-AR")}</td><td className="flex gap-2 px-5 py-3"><button className={secondary} onClick={() => { setActiveSegment(segment); setTab("Todos"); setPage(0); }}>Ver contactos</button><button className={secondary} onClick={() => startSegment(segment)}><Pencil className="h-4 w-4" />Editar</button></td></tr>)}</tbody></table>{!segments.length && <p className="p-8 text-sm text-slate-500">Todavía no hay segmentos. Creá uno para guardar filtros.</p>}</div></div> : <div className={`${card} max-w-3xl p-6`}><h1 className="text-xl font-semibold">Importar contactos desde TXT/CSV</h1><p className="mt-2 text-sm text-slate-500">Selecciona un TXT/CSV exportado de la misma fuente de datos. Debe incluir encabezados y una columna de identificador, por ejemplo nro_cuenta. Se conservan todas las columnas para la tabla y los segmentos.</p><p className="mt-2 text-sm text-slate-500">La importación reemplaza los contactos guardados en este navegador.</p><button className={`${button} mt-5`} disabled={busy} onClick={() => importInputRef.current?.click()}><Upload className="h-4 w-4" />{busy ? "Importando..." : "Seleccionar TXT/CSV"}</button></div>
        }
      </div>
    </main></div>
  </div>;
}
