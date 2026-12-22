import { useState } from "react";
import { Search } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Checkbox } from "@/components/ui/checkbox";
import { ContactFilters, enabledOptions } from "@/lib/contact-filters";

type Props = {
  activities: string[];
  statuses: string[];
  sellers: string[];
  provinces: string[];
  sites: string[];
  filters: ContactFilters;
  onChange: (filters: ContactFilters) => void;
  onClear: () => void;
};

const triggerClass = "bg-intercap-blue-dark px-4 py-4 text-[10px] font-black uppercase tracking-tighter text-intercap-blue-main hover:no-underline border-b border-white/5 [&[data-state=open]>svg]:rotate-180";
const checkboxClass = "h-5 w-5 rounded-full border-white/20 data-[state=checked]:border-intercap-blue-main data-[state=checked]:bg-intercap-blue-main";
const optionClass = "flex cursor-pointer items-center gap-3 text-[10px] font-black uppercase tracking-tighter text-gray-400 hover:text-white";

function toggle(values: string[], value: string, checked: boolean) {
  return checked ? [...values, value] : values.filter((item) => item !== value);
}

export function ContactFilterSidebar({ activities, statuses, sellers, provinces, sites, filters, onChange, onClear }: Props) {
  const [activitySearch, setActivitySearch] = useState("");
  const [sellerSearch, setSellerSearch] = useState("");
  const [provinceSearch, setProvinceSearch] = useState("");
  const [siteSearch, setSiteSearch] = useState("");
  const shownActivities = activities.filter((activity) => activity.toLocaleLowerCase().includes(activitySearch.trim().toLocaleLowerCase()));
  const shownSellers = sellers.filter((seller) => seller.toLocaleLowerCase().includes(sellerSearch.trim().toLocaleLowerCase()));
  const shownProvinces = provinces.filter((province) => province.toLocaleLowerCase().includes(provinceSearch.trim().toLocaleLowerCase()));
  const shownSites = sites.filter((site) => site.toLocaleLowerCase().includes(siteSearch.trim().toLocaleLowerCase()));

  return <aside className="contact-filter-menu w-full shrink-0 overflow-hidden rounded-lg bg-intercap-blue-dark shadow-sm lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:w-[260px] lg:overflow-y-auto" aria-label="Filtros de contactos">
    <div className="flex items-center justify-between border-b border-white/5 p-4">
      <h2 className="text-xs font-black uppercase tracking-tighter text-white">Filtros</h2>
      <button className="text-[9px] font-black uppercase tracking-tighter text-intercap-blue-main hover:underline" onClick={onClear}>Limpiar</button>
    </div>
    <Accordion type="multiple" defaultValue={["actividad", "estado", "vendedor", "provincia", "sitio", "contacto", "habilitados", "ultima-compra"]}>
      <AccordionItem value="actividad" className="border-none">
        <AccordionTrigger className={triggerClass}>Actividad{filters.activities.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.activities.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-3 w-3 text-gray-500" /><input className="h-8 w-full rounded border border-white/10 bg-black/20 pl-8 pr-2 text-xs text-white outline-none placeholder:text-gray-500 focus:border-intercap-blue-main" placeholder="Buscar actividad" value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} /></div>
          <div className="max-h-44 space-y-3 overflow-y-auto pr-1">
            {shownActivities.map((activity) => <label key={activity} className={optionClass}><Checkbox className={checkboxClass} checked={filters.activities.includes(activity)} onCheckedChange={(checked) => onChange({ ...filters, activities: toggle(filters.activities, activity, checked === true) })} /><span className="min-w-0 break-words">{activity}</span></label>)}
            {!shownActivities.length && <p className="text-xs text-gray-400">No hay actividades.</p>}
          </div>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="estado" className="border-none">
        <AccordionTrigger className={triggerClass}>Cliente activo{filters.statuses.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.statuses.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          {statuses.map((status) => <label key={status} className={optionClass}><Checkbox className={checkboxClass} checked={filters.statuses.includes(status)} onCheckedChange={(checked) => onChange({ ...filters, statuses: toggle(filters.statuses, status, checked === true) })} />{status}</label>)}
          {!statuses.length && <p className="text-xs text-gray-400">No hay estados.</p>}
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="vendedor" className="border-none">
        <AccordionTrigger className={triggerClass}>Comercial Asignado{filters.sellers.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.sellers.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-3 w-3 text-gray-500" /><input className="h-8 w-full rounded border border-white/10 bg-black/20 pl-8 pr-2 text-xs text-white outline-none placeholder:text-gray-500 focus:border-intercap-blue-main" placeholder="Buscar vendedor" value={sellerSearch} onChange={(event) => setSellerSearch(event.target.value)} /></div>
          <div className="max-h-44 space-y-3 overflow-y-auto pr-1">
            {shownSellers.map((seller) => <label key={seller} className={optionClass}><Checkbox className={checkboxClass} checked={filters.sellers.includes(seller)} onCheckedChange={(checked) => onChange({ ...filters, sellers: toggle(filters.sellers, seller, checked === true) })} /><span className="min-w-0 break-words">{seller}</span></label>)}
            {!shownSellers.length && <p className="text-xs text-gray-400">No hay vendedores.</p>}
          </div>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="provincia" className="border-none">
        <AccordionTrigger className={triggerClass}>Provincia{filters.provinces.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.provinces.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-3 w-3 text-gray-500" /><input className="h-8 w-full rounded border border-white/10 bg-black/20 pl-8 pr-2 text-xs text-white outline-none placeholder:text-gray-500 focus:border-intercap-blue-main" placeholder="Buscar provincia" value={provinceSearch} onChange={(event) => setProvinceSearch(event.target.value)} /></div>
          <div className="max-h-44 space-y-3 overflow-y-auto pr-1">
            {shownProvinces.map((province) => <label key={province} className={optionClass}><Checkbox className={checkboxClass} checked={filters.provinces.includes(province)} onCheckedChange={(checked) => onChange({ ...filters, provinces: toggle(filters.provinces, province, checked === true) })} /><span className="min-w-0 break-words">{province}</span></label>)}
            {!shownProvinces.length && <p className="text-xs text-gray-400">No hay provincias.</p>}
          </div>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="sitio" className="border-none">
        <AccordionTrigger className={triggerClass}>Sitio{filters.sites.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.sites.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          <div className="relative"><Search className="absolute left-3 top-2.5 h-3 w-3 text-gray-500" /><input className="h-8 w-full rounded border border-white/10 bg-black/20 pl-8 pr-2 text-xs text-white outline-none placeholder:text-gray-500 focus:border-intercap-blue-main" placeholder="Buscar sitio" value={siteSearch} onChange={(event) => setSiteSearch(event.target.value)} /></div>
          <div className="max-h-44 space-y-3 overflow-y-auto pr-1">
            {shownSites.map((site) => <label key={site} className={optionClass}><Checkbox className={checkboxClass} checked={filters.sites.includes(site)} onCheckedChange={(checked) => onChange({ ...filters, sites: toggle(filters.sites, site, checked === true) })} /><span className="min-w-0 break-words">{site}</span></label>)}
            {!shownSites.length && <p className="text-xs text-gray-400">No hay sitios.</p>}
          </div>
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="contacto" className="border-none">
        <AccordionTrigger className={triggerClass}>Datos de contacto</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          {([ ["hasPosnet", "Posee Posnet"], ["hasWhatsapp", "Tiene WhatsApp"], ["hasEmail", "Tiene Email"] ] as const).map(([key, label]) => <label key={key} className={optionClass}><Checkbox className={checkboxClass} checked={filters[key]} onCheckedChange={(checked) => onChange({ ...filters, [key]: checked === true })} />{label}</label>)}
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="habilitados" className="border-none">
        <AccordionTrigger className={triggerClass}>Habilitados{filters.enabledBrands.length > 0 && <span className="ml-2 rounded-full bg-intercap-blue-main px-1.5 text-white">{filters.enabledBrands.length}</span>}</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          {enabledOptions.map(({ field, label }) => <label key={field} className={optionClass}><Checkbox className={checkboxClass} checked={filters.enabledBrands.includes(field)} onCheckedChange={(checked) => onChange({ ...filters, enabledBrands: toggle(filters.enabledBrands, field, checked === true) })} />{label}</label>)}
        </AccordionContent>
      </AccordionItem>
      <AccordionItem value="ultima-compra" className="border-none">
        <AccordionTrigger className={triggerClass}>Última compra</AccordionTrigger>
        <AccordionContent className="space-y-3 bg-white/5 p-4">
          <label className="block text-[10px] font-black uppercase tracking-tighter text-gray-400">Comparar fecha
            <select className="mt-2 w-full rounded border border-white/10 bg-[#1b2948] px-2 py-2 text-xs text-white outline-none focus:border-intercap-blue-main" value={filters.lastPurchaseWhen} onChange={(event) => onChange({ ...filters, lastPurchaseWhen: event.target.value as ContactFilters["lastPurchaseWhen"] })}><option value="before">Antes de</option><option value="after">Después de</option></select>
          </label>
          <label className="block text-[10px] font-black uppercase tracking-tighter text-gray-400">Fecha
            <input type="date" className="mt-2 w-full rounded border border-white/10 bg-[#1b2948] px-2 py-2 text-xs text-white outline-none focus:border-intercap-blue-main [color-scheme:dark]" value={filters.lastPurchaseDate} onChange={(event) => onChange({ ...filters, lastPurchaseDate: event.target.value })} />
          </label>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  </aside>;
}
