# INP Filtros V9

Aplicación web de Intercap/INP con frontend React/Vite. Los contactos y segmentos se cargan desde CSV y se guardan en el navegador.

## Stack

- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- Radix UI
- Lucide React
- Wouter para rutas

## Requisitos

- Node.js 20 o superior
- npm

## Instalacion

```bash
npm install
```

En Windows, si PowerShell bloquea `npm.ps1`, usar:

```bash
npm.cmd install
```

## Desarrollo

1. Ejecutar `npm run dev` (o `npm.cmd run dev` en PowerShell).

La app queda disponible en:

```text
http://localhost:5173
```

Si PowerShell bloquea scripts:

```bash
npm.cmd run dev
```

## Feed de Instagram

La subsolapa **Información útil → Redes Sociales y videos** muestra el widget de Instagram Feed de Elfsight proporcionado para `@intercap_srl`. Para usar otro widget, crear un archivo `.env.local` en la raíz del proyecto con:

```text
VITE_ELFSIGHT_INSTAGRAM_WIDGET_ID=ID_DEL_WIDGET
```

Reiniciar el servidor de desarrollo o volver a generar el build para aplicar el cambio de ID.

## Scripts

- `npm run dev`: inicia el frontend.
- `npm run dev:client`: inicia solo el frontend.
- `npm run dev:backend`: inicia solo el backend.
- `npm run check`: ejecuta el chequeo de TypeScript.
- `npm run build`: genera el build de produccion en `dist/public`.
- `npm run start`: sirve el build con `vite preview`.

## Rutas Principales

- `/`: landing inicial.
- `/home`: inicio principal.
- `/admin`: panel inicial de administracion.
- `/vendedor`: panel inicial de vendedor.
- `/catalogo`: catalogo de productos con filtros, vistas de grilla, lista y lista editable.
- `/producto/:id`: detalle de producto.

## Estructura

```text
frontend/
  index.html
  src/
    App.tsx
    main.tsx
    index.css
    assets/
    components/
      home/
      layout/
      product/
      ui/
    hooks/
    lib/
    pages/
attached_assets/
backend/
  config.mjs
  db.mjs
  server.mjs
  .env.example
scripts/
dist/
```

## Contactos desde TXT

En **Administrador -> Contactos**, usa **Importar TXT/CSV** o la pestaña **Importar** para seleccionar `clientes.txt`. La primera fila contiene los encabezados; el archivo separa las 24 columnas con tabulaciones. `nro_cuenta` es el identificador, `razon_social` el nombre, `nombre_fantasia` la empresa, `actividad` el grupo y `Activo` el estado. Se conservan las 24 columnas originales para filtros, segmentos y exportacion. Los valores `NULL` se interpretan como vacios. Tambien se aceptan archivos CSV separados por punto y coma o coma.

La importacion reemplaza los contactos anteriores solo si el archivo es valido. Los contactos y segmentos se guardan en IndexedDB del navegador; se mantienen al recargar la pagina, pero no se comparten entre navegadores ni dispositivos. Para actualizarlos, importa un TXT nuevo. No hace falta configurar ni iniciar el backend para usar Contactos.

## Catalogo

La vista de catalogo permite:

- Filtrar productos por marca, categoria y atributos.
- Ordenar resultados.
- Cambiar entre vista de grilla, lista y lista editable tipo planilla.
- Mostrar u ocultar columnas de precios.
- Calcular precio al publico con un porcentaje de markup.
- Cargar cantidades en la vista editable con navegacion por teclado.

## Build y Despliegue

Para generar archivos estaticos:

```bash
npm run build
```

El resultado se publica en:

```text
dist/public
```

El proyecto calcula automaticamente el `base` de Vite usando `GITHUB_REPOSITORY` cuando se despliega en GitHub Pages. Tambien se puede forzar con:

```bash
VITE_BASE_PATH=/ruta-base/ npm run build
```

En Windows:

```powershell
$env:VITE_BASE_PATH="/ruta-base/"
npm.cmd run build
```

## Validacion

Antes de entregar cambios, ejecutar:

```bash
npm run check
npm run build
```

Nota: Vite puede advertir que algunos chunks superan 500 kB. Es una advertencia de optimizacion de bundle, no necesariamente un error de compilacion.
