import { useState, useMemo, useEffect, useRef } from "react";
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { PRODUCTS, isStockAvailable } from "@/lib/products";
import { ProductCard } from "@/components/product/ProductCard";
import { FilterSidebar } from "@/components/product/FilterSidebar";
import { Button } from "@/components/ui/button";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { LayoutGrid, List, Table2, Download, X, ShoppingCart, Trash2, Search } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { addToCart, removeFromCart, useCart } from "@/lib/cart";

export default function Catalog() {
  const cartItems = useCart();
  const [viewMode, setViewMode] = useState<'grid' | 'list' | 'spreadsheet'>('grid');
  const [sortBy, setSortBy] = useState('relevante');
  const [filters, setFilters] = useState<any>(() =>
    new URLSearchParams(window.location.search).get('ofertas') === 'true'
      ? { state: ['isHot'] }
      : {}
  );
  const showOfferDetails = (filters.state || []).includes('isHot');

  const [itemsPerPage, setItemsPerPage] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const [showPrecioCompra, setShowPrecioCompra] = useState(true);
  const [showPrecioPublico, setShowPrecioPublico] = useState(true);
  const [showStockOnly, setShowStockOnly] = useState(false);
  const [markup, setMarkup] = useState('');
  const [currency, setCurrency] = useState('ARS');
  const [spreadsheetQuantities, setSpreadsheetQuantities] = useState<Record<number, string>>({});
  const [productSearch, setProductSearch] = useState("");
  const [showOnlyCartProducts, setShowOnlyCartProducts] = useState(false);
  const [spreadsheetColumnWidths, setSpreadsheetColumnWidths] = useState<Record<string, number>>({});
  const [spreadsheetScrollbarWidth, setSpreadsheetScrollbarWidth] = useState(0);
  const [spreadsheetScrollbarViewport, setSpreadsheetScrollbarViewport] = useState({ left: 0, width: 0 });
  const columnResizeRef = useRef<{ columnId: string; startX: number; startWidth: number } | null>(null);
  const spreadsheetScrollRef = useRef<HTMLDivElement>(null);
  const bottomSpreadsheetScrollRef = useRef<HTMLDivElement>(null);

  const [motoSearch, setMotoSearch] = useState({
    fabricante: '',
    modelo: '',
    cilindrada: '',
    version: '',
    anio: ''
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, sortBy, productSearch, showOnlyCartProducts, showStockOnly]);

  useEffect(() => {
    const spreadsheetScroll = spreadsheetScrollRef.current;
    if (viewMode !== "spreadsheet" || !spreadsheetScroll) {
      return;
    }

    const updateScrollbar = () => {
      setSpreadsheetScrollbarWidth(Math.max(spreadsheetScroll.scrollWidth, spreadsheetScroll.clientWidth + 1));
      const { left, width } = spreadsheetScroll.getBoundingClientRect();
      setSpreadsheetScrollbarViewport({ left, width });
    };

    updateScrollbar();
    const observer = new ResizeObserver(updateScrollbar);
    observer.observe(spreadsheetScroll);
    window.addEventListener("resize", updateScrollbar);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScrollbar);
    };
  }, [viewMode, spreadsheetColumnWidths, showPrecioCompra, showPrecioPublico]);

  const filteredProducts = useMemo(() => {
    const normalizeSearchText = (value: string) =>
      value
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\u00a0/g, " ")
        .replace(/[^\w./-]+/g, " ")
        .replace(/\s+/g, " ");

    const searchTerms = normalizeSearchText(productSearch)
      .split(" ")
      .filter(Boolean);

    return PRODUCTS.filter(product => {
      if (showStockOnly && !Object.values(product.stock).some((qty) => typeof qty === "number" && isStockAvailable(qty))) return false;
      if (showOnlyCartProducts && !cartItems.some((item) => item.code === product.code)) {
        return false;
      }

      if (searchTerms.length > 0) {
        const searchableText = [
          product.title,
          product.code,
          product.brand,
          product.type,
          product.subtype,
          product.origin,
          product.width,
          product.ratio,
          product.rim
        ]
          .filter((value) => value !== undefined && value !== null)
          .join(" ")
          .replace(/\u00a0/g, " ");

        const normalizedProductText = normalizeSearchText(searchableText);
        if (!searchTerms.every((term) => normalizedProductText.includes(term))) return false;
      }

      const brandFilters = filters.marca || [];
      if (brandFilters.length > 0) {
        if (!brandFilters.some((f: string) => f.toUpperCase() === (product.brand || "").toUpperCase())) return false;
      }
      
      const categoryFilters = filters.categoria || [];
      if (categoryFilters.length > 0) {
        const matchesCategory = categoryFilters.some((cf: string) => {
          const normCf = cf.trim().toLowerCase();
          const pType = (product.type || "").toLowerCase();
          const pTitle = (product.title || "").toLowerCase();
          const pSubtype = (product.subtype || "").toLowerCase();
          
          return pType.includes(normCf) || normCf.includes(pType) ||
                 pTitle.includes(normCf) || pSubtype.includes(normCf) ||
                 (normCf === "cubiertas" && (pType.includes("calle") || pType.includes("off-road") || pTitle.includes("cubierta"))) ||
                 (normCf === "camaras" && (pType.includes("camara") || pTitle.includes("camara")));
        });
        if (!matchesCategory) return false;
      }
      
      const subtypeFilters = filters.subtipo || [];
      if (subtypeFilters.length > 0) {
        const matchesSubtype = subtypeFilters.some((sf: string) => {
          const normSf = sf.trim().toLowerCase();
          const pSub = (product.subtype || "").toLowerCase();
          const pTitle = (product.title || "").toLowerCase();
          return pSub.includes(normSf) || normSf.includes(pSub) || pTitle.includes(normSf);
        });
        if (!matchesSubtype) return false;
      }

      const stateFilters = filters.state || [];
      if (stateFilters.length > 0) {
        const matchesState = stateFilters.some((state: string) => {
          if (state === 'isHot') return product.originalPrice > product.price;
          if (state === 'isNew') return product.isNew === true;
          const stock = product.stock[state as keyof typeof product.stock];
          return typeof stock === "number" && isStockAvailable(stock);
        });
        if (!matchesState) return false;
      }

      // Check for attribute existence and match
      const anchoFilters = filters.attr_ancho || [];
      const relacionFilters = filters.attr_relacion || [];
      const rodadoFilters = filters.attr_rodado || [];

      if (anchoFilters.length > 0) {
        const pVal = String(product.width !== undefined ? product.width : "").trim();
        if (!anchoFilters.some((f: any) => String(f).trim() === pVal)) return false;
      }
      if (relacionFilters.length > 0) {
        const pVal = String(product.ratio !== undefined ? product.ratio : "").trim();
        if (!relacionFilters.some((f: any) => String(f).trim() === pVal)) return false;
      }
      if (rodadoFilters.length > 0) {
        const pVal = String(product.rim !== undefined ? product.rim : "").trim();
        if (!rodadoFilters.some((f: any) => String(f).trim() === pVal)) return false;
      }

      return true;
    }).sort((a, b) => {
      const priceA = a.price || 0;
      const priceB = b.price || 0;
      if (sortBy === 'menor-precio') return priceA - priceB;
      if (sortBy === 'mayor-precio') return priceB - priceA;
      if (sortBy === 'novedades') return (a.isNew ? -1 : 1);
      return 0;
    });
  }, [filters, sortBy, productSearch, showOnlyCartProducts, showStockOnly, cartItems]);

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const hasProducts = filteredProducts.length > 0;
  const firstVisibleProduct = hasProducts ? ((currentPage - 1) * itemsPerPage) + 1 : 0;
  const lastVisibleProduct = hasProducts ? Math.min(currentPage * itemsPerPage, filteredProducts.length) : 0;
  const paginatedProducts = filteredProducts.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleDownload = () => {
    alert('Descargando lista de precios...');
  };

  const clearAllFilters = () => {
    setFilters({});
  };

  const dailyDeals = PRODUCTS.filter(p => p.originalPrice && p.originalPrice > p.price).slice(0, 6);

  const formatPrice = (value: number) => value.toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const markupRate = Number(markup.replace(",", ".")) || 0;
  const getPublicPrice = (price: number) => price * (1 + markupRate / 100);

  const getStockCellClass = (qty: number) => {
    if (qty === 0) return "bg-red-50 text-red-700";
    if (qty <= 3) return "bg-amber-50 text-amber-700";
    return "bg-emerald-50 text-emerald-700";
  };

  const focusQuantityCell = (rowIndex: number) => {
    const nextInput = document.querySelector<HTMLInputElement>(`[data-quantity-row="${rowIndex}"]`);
    nextInput?.focus();
    nextInput?.select();
  };

  const handleQuantityKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, rowIndex: number) => {
    if (event.key === "Enter" || event.key === "ArrowDown") {
      event.preventDefault();
      focusQuantityCell(rowIndex + 1);
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      focusQuantityCell(rowIndex - 1);
    }
  };

  const getSpreadsheetQuantity = (productId: number) => {
    const product = PRODUCTS.find((item) => item.id === productId);
    return spreadsheetQuantities[productId] ?? String(cartItems.find((item) => item.code === product?.code)?.quantity ?? 0);
  };

  const setSpreadsheetQuantity = (productId: number, value: string) => {
    const numericValue = value.replace(/\D/g, "");
    const nextValue = numericValue === "" ? "0" : String(Number(numericValue));

    setSpreadsheetQuantities((current) => ({
      ...current,
      [productId]: nextValue
    }));

  };

  const resetSpreadsheetQuantity = (productId: number) => {
    const product = PRODUCTS.find((item) => item.id === productId);
    if (product) removeFromCart(product.code);
    setSpreadsheetQuantities((current) => ({
      ...current,
      [productId]: "0"
    }));
  };

  const addSpreadsheetProduct = (productId: number) => {
    if (Number(getSpreadsheetQuantity(productId)) <= 0) return;

    const product = PRODUCTS.find((item) => item.id === productId);
    if (product) {
      const existing = cartItems.find((item) => item.code === product.code);
      if (existing) removeFromCart(product.code);
      addToCart(product, Number(getSpreadsheetQuantity(productId)));
    }

  };

  const startColumnResize = (event: ReactPointerEvent<HTMLElement>, columnId: string, currentWidth: number) => {
    event.preventDefault();
    event.stopPropagation();

    columnResizeRef.current = { columnId, startX: event.clientX, startWidth: spreadsheetColumnWidths[columnId] ?? currentWidth };
    const previousCursor = document.body.style.cursor;
    const previousUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const resize = columnResizeRef.current;
      if (!resize) return;
      setSpreadsheetColumnWidths((widths) => ({
        ...widths,
        [resize.columnId]: Math.max(48, resize.startWidth + moveEvent.clientX - resize.startX)
      }));
    };

    const stopColumnResize = () => {
      columnResizeRef.current = null;
      document.body.style.cursor = previousCursor;
      document.body.style.userSelect = previousUserSelect;
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", stopColumnResize);
      window.removeEventListener("pointercancel", stopColumnResize);
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", stopColumnResize);
    window.addEventListener("pointercancel", stopColumnResize);
  };

  const handleSpreadsheetHeaderPointerDown = (event: ReactPointerEvent<HTMLTableSectionElement>) => {
    const header = (event.target as HTMLElement).closest("th");
    if (!header) return;

    const headerBounds = header.getBoundingClientRect();
    const distanceToLeft = event.clientX - headerBounds.left;
    const distanceToRight = headerBounds.right - event.clientX;
    if (Math.min(distanceToLeft, distanceToRight) > 8) return;

    const headerIndex = Array.from(header.parentElement?.children ?? []).indexOf(header);
    const columns = [
      ["row", 34], ["code", 90], ["product", 400], ["presentations", 130],
      ["noa", 46], ["nea", 46], ["bue", 46], ["cuyo", 46],
      ...(showPrecioCompra ? [["finalPrice", 145]] : []),
      ...(showPrecioPublico ? [["publicPrice", 105]] : []),
      ["quantity", 58], ["action", 96], ["subtotal", 120]
    ] as [string, number][];
    const column = columns[distanceToLeft <= distanceToRight ? headerIndex - 1 : headerIndex];
    if (column) startColumnResize(event, column[0], column[1]);
  };

  const handleSpreadsheetBodyPointerDown = (event: ReactPointerEvent<HTMLTableSectionElement>) => {
    const cell = (event.target as HTMLElement).closest("td");
    if (!cell) return;

    const cellBounds = cell.getBoundingClientRect();
    const distanceToLeft = event.clientX - cellBounds.left;
    const distanceToRight = cellBounds.right - event.clientX;
    if (Math.min(distanceToLeft, distanceToRight) > 8) return;

    const columnIndex = Array.from(cell.parentElement?.children ?? []).indexOf(cell);
    const columns = [
      ["row", 34], ["code", 90], ["product", 400], ["presentations", 130],
      ["noa", 46], ["nea", 46], ["bue", 46], ["cuyo", 46],
      ...(showPrecioCompra ? [["finalPrice", 145]] : []),
      ...(showPrecioPublico ? [["publicPrice", 105]] : []),
      ["quantity", 58], ["action", 96], ["subtotal", 120]
    ] as [string, number][];
    const column = columns[distanceToLeft <= distanceToRight ? columnIndex - 1 : columnIndex];
    if (column) startColumnResize(event, column[0], column[1]);
  };

  const handleSpreadsheetColumnDoubleClick = (event: ReactMouseEvent<HTMLTableSectionElement>) => {
    const cell = (event.target as HTMLElement).closest("th, td") as HTMLTableCellElement | null;
    if (!cell || cell.getBoundingClientRect().right - event.clientX > 8) return;

    const columnIndex = Array.from(cell.parentElement?.children ?? []).indexOf(cell);
    const columns = [
      ["row", 34], ["code", 90], ["product", 400], ["presentations", 130],
      ["noa", 46], ["nea", 46], ["bue", 46], ["cuyo", 46],
      ...(showPrecioCompra ? [["finalPrice", 145]] : []),
      ...(showPrecioPublico ? [["publicPrice", 105]] : []),
      ["quantity", 58], ["action", 96], ["subtotal", 120]
    ] as [string, number][];
    const column = columns[columnIndex];
    const table = cell.closest("table");
    if (!column || !table) return;

    event.preventDefault();
    const cells = Array.from(table.querySelectorAll(`tr > :nth-child(${columnIndex + 1})`)) as HTMLTableCellElement[];
    const contentWidth = Math.ceil(Math.max(...cells.map((item) => item.scrollWidth)) + 1);
    setSpreadsheetColumnWidths((widths) => ({
      ...widths,
      [column[0]]: Math.max(widths[column[0]] ?? column[1], contentWidth)
    }));
  };

  return (
    <div className="catalog-page min-h-screen bg-[#f3f3f3] flex flex-col font-sans pt-24">
      <Header />
      
      <div className="flex flex-1 w-full relative min-h-[calc(100vh-64px)]">
        <aside className="catalog-filter-menu hidden w-[240px] shrink-0 self-start overflow-auto bg-[#062448] lg:sticky lg:top-24 lg:block lg:h-[calc(100vh-96px)] custom-scrollbar">
          <FilterSidebar selectedFilters={filters} onFilterChange={setFilters} />
        </aside>

        <main className="min-w-0 flex-1 bg-[#f3f3f3]">
          <div className="catalog-toolbar-menu border-b border-[#dfe4ea] bg-white px-4 py-3">
            <div className="w-full">
              <div className="flex flex-wrap gap-3 items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <button aria-label="Vista en grilla" onClick={() => setViewMode('grid')} className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-[#062448] text-white' : 'text-gray-500 hover:text-[#062448]'}`}>
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button aria-label="Vista en lista" onClick={() => setViewMode('list')} className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-[#062448] text-white' : 'text-gray-500 hover:text-[#062448]'}`}>
                      <List className="w-4 h-4" />
                    </button>
                    <button aria-label="Vista planilla" onClick={() => setViewMode('spreadsheet')} className={`p-1.5 rounded ${viewMode === 'spreadsheet' ? 'bg-[#062448] text-white' : 'text-gray-500 hover:text-[#062448]'}`} title="Vista lista tipo Excel">
                      <Table2 className="w-4 h-4" />
                    </button>
                  </div>
                  <Select value={itemsPerPage.toString()} onValueChange={(v) => { setItemsPerPage(Number(v)); setCurrentPage(1); }}>
                    <SelectTrigger aria-label="Productos por página" className="w-[62px] h-9 border border-slate-200 bg-white text-[#14243d] text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent className="theme-menu-popup bg-intercap-blue-dark border-white/10 text-white font-black text-[10px]">
                      <SelectItem value="20">20</SelectItem><SelectItem value="40">40</SelectItem><SelectItem value="80">80</SelectItem><SelectItem value="120">120</SelectItem>
                    </SelectContent>
                  </Select>
                  <div className="flex items-center gap-2 text-xs text-[#14243d]">
                    <span className="sr-only">Ordenar por</span>
                    <Select value={sortBy} onValueChange={setSortBy}>
                      <SelectTrigger aria-label="Ordenar productos" className="w-[150px] h-9 border border-slate-200 bg-white text-[#14243d] text-xs shadow-sm"><SelectValue /></SelectTrigger>
                      <SelectContent className="theme-menu-popup bg-intercap-blue-dark border-white/10 text-white font-black text-[10px]">
                        <SelectItem value="relevante">Relevancia</SelectItem>
                        <SelectItem value="mas-vendidos">Más vendidos</SelectItem>
                        <SelectItem value="menor-precio">Menor precio</SelectItem>
                        <SelectItem value="mayor-precio">Mayor Precio</SelectItem>
                        <SelectItem value="novedades">Novedades</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[#14243d]">
                      <Checkbox checked={showStockOnly} onCheckedChange={(checked) => setShowStockOnly(!!checked)} className="border-slate-400 data-[state=checked]:bg-intercap-blue-main" />
                      Stock
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={showPrecioCompra}
                        onCheckedChange={(checked) => setShowPrecioCompra(!!checked)}
                        className="border-slate-400 data-[state=checked]:bg-intercap-blue-main"
                      />
                      <span className="whitespace-nowrap text-xs text-[#14243d]">Precio Compra</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer group">
                      <Checkbox
                        checked={showPrecioPublico}
                        onCheckedChange={(checked) => setShowPrecioPublico(!!checked)}
                        className="border-slate-400 data-[state=checked]:bg-intercap-blue-main"
                      />
                      <span className="whitespace-nowrap text-xs text-[#14243d]">Precio Público</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-slate-500">▦</span>
                      <Input aria-label="Porcentaje de recargo" type="text" value={markup} onChange={(e) => setMarkup(e.target.value)} className="h-9 w-[68px] border-none bg-slate-100 pr-5 text-right text-xs text-[#14243d]" placeholder="20" />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-[#14243d]">%</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="sr-only">Moneda</span>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger aria-label="Moneda" className="h-9 w-[100px] border-none bg-slate-100 text-xs font-bold text-[#14243d]"><SelectValue /></SelectTrigger>
                      <SelectContent className="theme-menu-popup bg-intercap-blue-dark border-white/10 text-white font-black text-[10px]">
                        <SelectItem value="ARS">ARS (1.00)</SelectItem><SelectItem value="USD">USD (1460.00)</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="ghost" className="h-9 gap-2 bg-slate-100 px-3 text-xs text-[#14243d] hover:bg-slate-200" onClick={handleDownload}><Download className="w-4 h-4" />Descargar precios</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 pb-10 lg:px-6">
            <div className="mb-4 mt-5 flex flex-wrap items-start justify-between gap-3">
            <div className="catalog-moto-menu min-w-0 flex-1 rounded-lg border border-slate-200 bg-white p-2 shadow-sm">
              <div className="flex w-full flex-wrap items-center gap-2">
                <span className="mr-3 whitespace-nowrap text-xs font-black text-[#14243d] uppercase">BUSCADOR POR MOTO</span>
                <Select value={motoSearch.fabricante} onValueChange={(v) => setMotoSearch({...motoSearch, fabricante: v})}>
                  <SelectTrigger className="w-[140px] h-9 bg-slate-50 text-[#14243d] border-slate-200 text-xs font-medium">
                    <SelectValue placeholder="FABRICANTE" />
                  </SelectTrigger>
                  <SelectContent className="theme-menu-popup bg-white border-slate-200 text-[#14243d]">
                    <SelectItem value="honda">Honda</SelectItem>
                    <SelectItem value="yamaha">Yamaha</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={motoSearch.modelo} onValueChange={(v) => setMotoSearch({...motoSearch, modelo: v})}>
                  <SelectTrigger className="w-[120px] h-9 bg-slate-50 text-[#14243d] border-slate-200 text-xs font-medium">
                    <SelectValue placeholder="MODELO" />
                  </SelectTrigger>
                  <SelectContent className="theme-menu-popup bg-white border-slate-200 text-[#14243d]"><SelectItem value="cbr">CBR</SelectItem></SelectContent>
                </Select>
                <Select value={motoSearch.cilindrada} onValueChange={(v) => setMotoSearch({...motoSearch, cilindrada: v})}>
                  <SelectTrigger className="w-[120px] h-9 bg-slate-50 text-[#14243d] border-slate-200 text-xs font-medium">
                    <SelectValue placeholder="CILINDRADA" />
                  </SelectTrigger>
                  <SelectContent className="theme-menu-popup bg-white border-slate-200 text-[#14243d]"><SelectItem value="125">125cc</SelectItem></SelectContent>
                </Select>
                <Select value={motoSearch.version} onValueChange={(v) => setMotoSearch({...motoSearch, version: v})}>
                  <SelectTrigger className="w-[110px] h-9 bg-slate-50 text-[#14243d] border-slate-200 text-xs font-medium">
                    <SelectValue placeholder="VERSION" />
                  </SelectTrigger>
                  <SelectContent className="theme-menu-popup bg-white border-slate-200 text-[#14243d]"><SelectItem value="std">Standard</SelectItem></SelectContent>
                </Select>
                <Select value={motoSearch.anio} onValueChange={(v) => setMotoSearch({...motoSearch, anio: v})}>
                  <SelectTrigger className="w-[90px] h-9 bg-slate-50 text-[#14243d] border-slate-200 text-xs font-medium">
                    <SelectValue placeholder="AÑO" />
                  </SelectTrigger>
                  <SelectContent className="theme-menu-popup bg-white border-slate-200 text-[#14243d]"><SelectItem value="2024">2024</SelectItem></SelectContent>
                </Select>
                <Button className="catalog-moto-search-button ml-auto h-9 bg-[#0e918f] px-6 text-xs font-black text-white hover:bg-[#0b7776]">
                  <Search className="mr-2 h-4 w-4" /> BUSCAR
                </Button>
                <button className="whitespace-nowrap px-2 text-xs text-[#405674] hover:text-[#14243d]" onClick={() => setMotoSearch({fabricante: '', modelo: '', cilindrada: '', version: '', anio: ''})}>
                  <Trash2 className="mr-1 inline h-3 w-3" /> Borrar todo
                </button>
              </div>
            </div>
              <div className="flex flex-col items-end gap-2">
              <div className="order-2 text-sm text-[#405674]">Mostrando {firstVisibleProduct} - {lastVisibleProduct} de {filteredProducts.length} productos</div>
              <div className="order-1 flex items-center gap-1 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
                <Button size="sm" variant="ghost" className="w-7 h-7 p-0" onClick={() => setCurrentPage(1)} disabled={currentPage === 1 || !hasProducts}>&lt;&lt;</Button>
                <Button size="sm" variant="ghost" className="w-7 h-7 p-0" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1 || !hasProducts}>&lt;</Button>
                <div className="flex items-center gap-1 mx-2">
                  {[1, 2, 3, 4].filter((p) => p <= totalPages).map(p => (
                    <Button key={p} size="sm" className={`w-7 h-7 p-0 text-[10px] font-black ${currentPage === p ? "bg-intercap-blue-main text-white" : "bg-transparent text-intercap-blue-dark hover:bg-gray-100"}`} onClick={() => setCurrentPage(p)}>{p}</Button>
                  ))}
                  {totalPages > 4 && (
                    <>
                      <span className="text-intercap-blue-dark mx-1 text-[10px] font-black">...</span>
                      <Button size="sm" className={`w-7 h-7 p-0 text-[10px] font-black ${currentPage === totalPages ? "bg-intercap-blue-main text-white" : "bg-transparent text-intercap-blue-dark hover:bg-gray-100"}`} onClick={() => setCurrentPage(totalPages)}>{totalPages}</Button>
                    </>
                  )}
                </div>
                <Button size="sm" variant="ghost" className="w-7 h-7 p-0" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || !hasProducts}>&gt;</Button>
                <Button size="sm" variant="ghost" className="w-7 h-7 p-0" onClick={() => setCurrentPage(totalPages)} disabled={currentPage === totalPages || !hasProducts}>&gt;&gt;</Button>
              </div>
              </div>
            </div>
            {Object.keys(filters).some(k => filters[k]?.length > 0) && (
              <div className="flex flex-wrap gap-2 items-center mb-4">
                <span className="text-[10px] font-black text-gray-500 uppercase tracking-tighter mr-2">Filtros Aplicados:</span>
                {Object.entries(filters).map(([key, values]: [string, any]) => values.map((val: string) => (
                  <div key={`${key}-${val}`} className="bg-white border border-gray-200 text-intercap-blue-dark px-3 py-1 rounded-[4px] text-[9px] font-black uppercase flex items-center gap-2 shadow-sm">
                    <span>{val}</span>
                    <button onClick={() => { const newVals = values.filter((v: string) => v !== val); setFilters({ ...filters, [key]: newVals }); }} className="hover:text-red-600"><X className="w-3 h-3" /></button>
                  </div>
                )))}
                <button onClick={clearAllFilters} className="text-intercap-blue-main text-[9px] font-black uppercase hover:underline ml-2">Borrar todo</button>
              </div>
            )}
            {viewMode === 'spreadsheet' ? (
              <div className="bg-white border border-gray-200 rounded-[4px] shadow-sm overflow-hidden">
                <div className="flex flex-col gap-2 border-b border-gray-200 bg-[#f3f6fb] px-3 py-2 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Table2 className="w-4 h-4 text-intercap-blue-main shrink-0" />
                    <span className="text-[10px] font-black text-intercap-blue-dark uppercase tracking-tighter truncate">Vista de lista editable</span>
                  </div>
                  <div className="relative w-full lg:max-w-[420px] lg:flex-1">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <Input
                      type="search"
                      value={productSearch}
                      onChange={(event) => setProductSearch(event.target.value)}
                      placeholder="Buscar por nombre, marca, codigo o medida"
                      className="h-8 rounded-[4px] border-gray-300 bg-white pl-9 pr-8 text-[11px] font-black text-intercap-blue-dark shadow-none placeholder:text-slate-500 focus-visible:ring-2 focus-visible:ring-intercap-blue-main"
                    />
                    {productSearch && (
                      <button
                        type="button"
                        onClick={() => setProductSearch("")}
                        className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-intercap-blue-dark"
                        aria-label="Limpiar busqueda"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col items-stretch gap-2 min-[520px]:flex-row min-[520px]:items-center lg:ml-auto">
                    <label className="flex h-8 items-center justify-center gap-2 rounded-[4px] border border-gray-300 bg-white px-3 text-[10px] font-black uppercase text-intercap-blue-dark">
                      <Checkbox
                        checked={showOnlyCartProducts}
                        onCheckedChange={(checked) => setShowOnlyCartProducts(!!checked)}
                        className="h-4 w-4 border-slate-400 data-[state=checked]:bg-intercap-blue-main data-[state=checked]:border-intercap-blue-main"
                      />
                      Ver Solo Productos agregados
                    </label>
                    <div className="min-w-[140px] text-center min-[520px]:text-right">
                      <div className="text-[8px] font-black uppercase text-slate-400">Carrito activo</div>
                      <button
                        type="button"
                        className="mt-1 inline-flex h-[18px] items-center justify-center rounded-md bg-intercap-blue-main px-4 text-[9px] font-black tracking-tight text-white"
                      >
                        Baterias
                      </button>
                    </div>
                  </div>
                </div>
                <div
                  ref={spreadsheetScrollRef}
                  className="overflow-x-auto custom-scrollbar"
                  onScroll={(event) => {
                    const bottomScroll = bottomSpreadsheetScrollRef.current;
                    if (bottomScroll && bottomScroll.scrollLeft !== event.currentTarget.scrollLeft) {
                      bottomScroll.scrollLeft = event.currentTarget.scrollLeft;
                    }
                  }}
                >
                  <table className="w-full min-w-[1259px] table-fixed border-collapse text-[10px] font-normal [&_*]:!text-[10px] [&_*]:!font-normal [&_span.product-brand]:!font-bold [&_span.product-title]:!font-bold [&_.discount-badge]:!font-black [&_.discount-badge]:!text-[8px] [&_.final-price]:!font-bold [&_.final-price]:!text-[12px] [&_td[data-price]]:!font-bold [&_td[data-subtotal]]:!font-bold [&_th]:!font-bold [&_th]:overflow-hidden [&_th]:text-ellipsis">
                    <colgroup>
                      {[
                        ["row", 34], ["code", 90], ["product", 400], ["presentations", 130],
                        ["noa", 46], ["nea", 46], ["bue", 46], ["cuyo", 46],
                        ...(showPrecioCompra ? [["finalPrice", 145]] : []),
                        ...(showPrecioPublico ? [["publicPrice", 105]] : []),
                        ["quantity", 58], ["action", 96], ["subtotal", 120]
                      ].map(([columnId, defaultWidth]) => (
                        <col key={columnId} style={{ width: spreadsheetColumnWidths[columnId] ?? defaultWidth }} />
                      ))}
                    </colgroup>
                    <thead className="sticky top-0 z-10" onPointerDown={handleSpreadsheetHeaderPointerDown} onDoubleClick={handleSpreadsheetColumnDoubleClick}>
                      <tr className="bg-[#e9eef7] text-[10px] text-slate-600 uppercase">
                        <th className="relative w-[34px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">#<button type="button" aria-label="Ajustar ancho de numero" onPointerDown={(event) => startColumnResize(event, "row", 34)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[90px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Cod.<button type="button" aria-label="Ajustar ancho de codigo" onPointerDown={(event) => startColumnResize(event, "code", 90)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[400px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Producto<button type="button" aria-label="Ajustar ancho de producto" onPointerDown={(event) => startColumnResize(event, "product", 400)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[130px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Presentaciones<button type="button" aria-label="Ajustar ancho de presentaciones" onPointerDown={(event) => startColumnResize(event, "presentations", 130)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[46px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">NOA<button type="button" aria-label="Ajustar ancho de NOA" onPointerDown={(event) => startColumnResize(event, "noa", 46)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[46px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">NEA<button type="button" aria-label="Ajustar ancho de NEA" onPointerDown={(event) => startColumnResize(event, "nea", 46)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[46px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">BUE<button type="button" aria-label="Ajustar ancho de BUE" onPointerDown={(event) => startColumnResize(event, "bue", 46)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[46px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">CUY<button type="button" aria-label="Ajustar ancho de CUY" onPointerDown={(event) => startColumnResize(event, "cuyo", 46)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        {showPrecioCompra && (
                          <th className="relative w-[145px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Precio final<button type="button" aria-label="Ajustar ancho de precio final" onPointerDown={(event) => startColumnResize(event, "finalPrice", 145)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        )}
                        {showPrecioPublico && (
                          <th className="relative w-[105px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Precio publico<button type="button" aria-label="Ajustar ancho de precio publico" onPointerDown={(event) => startColumnResize(event, "publicPrice", 105)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        )}
                        <th className="relative w-[58px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Cant.<button type="button" aria-label="Ajustar ancho de cantidad" onPointerDown={(event) => startColumnResize(event, "quantity", 58)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[96px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Accion<button type="button" aria-label="Ajustar ancho de accion" onPointerDown={(event) => startColumnResize(event, "action", 96)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                        <th className="relative w-[120px] border border-gray-300 px-2 py-2 text-left font-black whitespace-nowrap">Subtotal<button type="button" aria-label="Ajustar ancho de subtotal" onPointerDown={(event) => startColumnResize(event, "subtotal", 120)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none" /></th>
                      </tr>
                    </thead>
                    <tbody onPointerDown={handleSpreadsheetBodyPointerDown} onDoubleClick={handleSpreadsheetColumnDoubleClick}>
                      {paginatedProducts.length === 0 ? (
                        <tr>
                          <td colSpan={11 + (showPrecioCompra ? 1 : 0) + (showPrecioPublico ? 1 : 0)} className="border border-gray-200 px-4 py-8 text-center text-[11px] font-black uppercase text-slate-500">
                            No se encontraron productos
                          </td>
                        </tr>
                      ) : paginatedProducts.map((product, index) => {
                        const publicPrice = getPublicPrice(product.price);
                        const listPrice = product.originalPrice * 1.1;
                        const discountPercent = listPrice > product.price ? Math.round((1 - product.price / listPrice) * 100) : 0;
                        const quantityValue = getSpreadsheetQuantity(product.id);
                        const subtotalPrice = showPrecioPublico ? publicPrice : product.price;
                        const subtotal = Number(quantityValue) * subtotalPrice;
                        const isAdded = cartItems.some((item) => item.code === product.code && item.quantity === Number(quantityValue));

                        return (
                          <tr key={product.id} className="group odd:bg-white even:bg-[#fbfcff] hover:bg-blue-50">
                            <td className="border border-gray-200 bg-[#f8fafc] px-2 py-1.5 text-center font-bold text-slate-500">
                              {((currentPage - 1) * itemsPerPage) + index + 1}
                            </td>
                            <td className="overflow-hidden text-ellipsis whitespace-nowrap border border-gray-200 px-2 py-1.5 font-mono text-[10px] text-slate-700">{product.code}</td>
                            <td className="border border-gray-200 px-2 py-1.5 font-bold text-intercap-blue-dark uppercase">
                              <div className="flex min-w-0 items-center gap-2">
                                <span className="group/photo relative flex h-8 w-8 shrink-0 items-center justify-center">
                                  <img src={product.image} alt={product.title} className="max-h-8 max-w-8 object-contain mix-blend-multiply" />
                                  <span className="pointer-events-none absolute left-10 top-1/2 z-30 hidden h-[250px] w-[250px] -translate-y-1/2 items-center justify-center rounded-[4px] border border-gray-200 bg-white p-4 shadow-xl group-hover/photo:flex">
                                    <img src={product.image} alt="" className="max-h-full max-w-full object-contain mix-blend-multiply" />
                                  </span>
                                </span>
                                <span className="flex min-w-0 flex-col gap-0.5">
                                  <span className="product-brand truncate text-intercap-blue-main">{product.brand}</span>
                                  <span className="product-title truncate">{product.title}</span>
                                </span>
                              </div>
                            </td>
                            <td className="overflow-hidden border border-gray-200 px-2 py-1.5 text-[9px] text-slate-600">
                              <div className="space-y-0.5">
                                <div className="truncate">Botella 1 UNI</div>
                                <div className="truncate">Cajas 10 UNI</div>
                              </div>
                            </td>
                            <td className={`border border-gray-200 px-2 py-1.5 text-center font-black ${getStockCellClass(product.stock.NOA)}`}>{product.stock.NOA}</td>
                            <td className={`border border-gray-200 px-2 py-1.5 text-center font-black ${getStockCellClass(product.stock.NEA)}`}>{product.stock.NEA}</td>
                            <td className={`border border-gray-200 px-2 py-1.5 text-center font-black ${getStockCellClass(product.stock.BUE)}`}>{product.stock.BUE}</td>
                            <td className={`border border-gray-200 px-2 py-1.5 text-center font-black ${getStockCellClass(product.stock.CUYO)}`}>{product.stock.CUYO}</td>
                            {showPrecioCompra && (
                              <td data-price className="border border-gray-200 px-2 py-1.5 text-intercap-blue-main">
                                <div className="flex items-center justify-between gap-1.5 whitespace-nowrap">
                                  {discountPercent > 0 && <span className="discount-badge flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-600 text-white shadow-sm" title={`${discountPercent}% de descuento`}>-{discountPercent}%</span>}
                                  <span className="min-w-0 flex-1 text-right">
                                    <span className="final-price block">${formatPrice(product.price)}</span>
                                    <span className="block text-gray-400 line-through">${formatPrice(listPrice)}</span>
                                  </span>
                                </div>
                              </td>
                            )}
                            {showPrecioPublico && (
                              <td data-price className="overflow-hidden text-ellipsis whitespace-nowrap border border-gray-200 px-2 py-1.5 text-right font-black text-orange-500">
                                ${formatPrice(publicPrice)}
                              </td>
                            )}
                            <td className="border border-gray-200 px-0 py-0">
                              <Input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={quantityValue}
                                onChange={(event) => setSpreadsheetQuantity(product.id, event.target.value)}
                                data-quantity-row={index}
                                onKeyDown={(event) => handleQuantityKeyDown(event, index)}
                                onFocus={(event) => event.currentTarget.select()}
                                className="h-10 w-full rounded-none border-0 bg-transparent px-2 text-center text-[12px] font-black text-intercap-blue-dark shadow-none outline-none ring-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-intercap-blue-main"
                              />
                            </td>
                            <td className="border border-gray-200 px-2 py-1.5">
                              {isAdded ? (
                                <Button
                                  variant="outline"
                                  className="h-8 w-full border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 hover:text-orange-700 text-[10px] font-black uppercase px-2"
                                  onClick={() => resetSpreadsheetQuantity(product.id)}
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                                  Quitar
                                </Button>
                              ) : (
                                <Button
                                  className="h-8 w-full bg-intercap-blue-main hover:bg-intercap-blue-dark text-white text-[10px] font-black px-2 disabled:cursor-not-allowed disabled:opacity-50"
                                  disabled={Number(quantityValue) <= 0}
                                  onClick={() => addSpreadsheetProduct(product.id)}
                                >
                                  <ShoppingCart className="w-3.5 h-3.5 mr-1" />
                                  Agregar
                                </Button>
                              )}
                            </td>
                            <td data-subtotal className="overflow-hidden text-ellipsis whitespace-nowrap border border-gray-200 bg-[#f8fafc] px-2 py-1.5 text-right font-black text-intercap-blue-dark">
                              ${formatPrice(subtotal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div
                  className="fixed bottom-0 z-50 border-t border-slate-300 bg-white/95 pt-1 shadow-[0_-2px_8px_rgba(15,23,42,0.12)] backdrop-blur-sm"
                  style={{ left: spreadsheetScrollbarViewport.left, width: spreadsheetScrollbarViewport.width }}
                >
                  <div
                    ref={bottomSpreadsheetScrollRef}
                    className="h-4 overflow-x-auto custom-scrollbar"
                    onScroll={(event) => {
                      const spreadsheetScroll = spreadsheetScrollRef.current;
                      if (spreadsheetScroll && spreadsheetScroll.scrollLeft !== event.currentTarget.scrollLeft) {
                        spreadsheetScroll.scrollLeft = event.currentTarget.scrollLeft;
                      }
                    }}
                    aria-label="Desplazamiento horizontal de la planilla"
                  >
                    <div className="h-px" style={{ width: spreadsheetScrollbarWidth }} />
                  </div>
                </div>
              </div>
            ) : (
              <div className={`grid gap-5 ${viewMode === 'grid' ? 'catalog-product-grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4' : 'grid-cols-1'}`}>
                {paginatedProducts.map((product) => <ProductCard key={product.id} product={product} viewMode={viewMode} showOfferDetails={showOfferDetails} />)}
              </div>
            )}
            <div className="mt-8"><Footer /></div>
          </div>
        </main>
      </div>
      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 6px; height: 10px; } .custom-scrollbar::-webkit-scrollbar-track { background: rgba(0,0,0,0.05); } .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.2); border-radius: 10px; }`}</style>
    </div>
  );
}
