# Control de Gastos (PWA)

Registra gastos, crea categorías y ve el total gastado y el desglose por categoría. Funciona sin internet y se sincroniza al volver la conexión.

## Cómo cumple el proyecto final
| Requisito | Dónde está |
|---|---|
| Manifiesto y Service Worker | `public/manifest.json`, `public/sw.js` |
| Pantallas de carga, inicio y contenido | `public/index.html` |
| Almacenamiento local, remoto y sincronización | `localStorage` en el dispositivo y SQLite en `server.js` (`POST /api/sync`) |
| Caché y modo sin conexión | Service Worker (cache-first del app shell) y AppCache en iOS antiguos |
| Base de datos y consumo de API | SQLite vía API propia, y tipo de cambio MXN a USD de `open.er-api.com` |
| Instalación y actualización | Botón «Instalar», aviso «Actualizar» (cambia `V` en `sw.js` y el `# v` en `app.appcache`) |
| HTTPS | Lo da el hosting; `server.js` redirige HTTP a HTTPS en producción |

## Compatibilidad (incluye iPhone 5)
El iPhone 5 llega como máximo a iOS 10.3, que **no soporta Service Workers ni manifest**. Por eso la app usa mejora progresiva:
- El código es ES5 puro, con `XMLHttpRequest` y `localStorage`, sin librerías ni CSS moderno.
- iOS 10 y anteriores: se usa AppCache para el modo sin conexión y las etiquetas `apple-mobile-web-app-*` para «Añadir a pantalla de inicio».
- iOS 11.3 o superior, Android y escritorio: PWA completa (Service Worker, manifest, instalación).

## Ejecutar en local
    npm install
    npm start        # http://localhost:3000

## Publicar con HTTPS (Render)
1. Sube la carpeta a GitHub.
2. En Render: New, Web Service, conecta el repositorio. Build `npm install`, Start `npm start`, variable `NODE_ENV=production`.
3. Render entrega una URL `https://...onrender.com`. Esa es la URL a entregar.
4. El plan gratuito no conserva el archivo SQLite al reiniciar. Para persistir: disco en `/var/data` y variable `DB_PATH=/var/data/gastos.db`. Aun sin disco, cada dispositivo conserva sus datos y los reenvía al sincronizar.

## Lista de pruebas (documenta capturas de cada una)
- Funcional: agregar, eliminar, crear categoría, verificar total y desglose.
- Instalación: instalar en Android/Chrome y escritorio; en iPhone, «Añadir a pantalla de inicio».
- Conectividad: activar modo avión, registrar gastos, reconectar y verificar que baja «por enviar» a 0.
- Compatibilidad: Chrome, Firefox, Safari y Edge; móvil y escritorio; ancho de 320 px (iPhone 5); iPhone 5 real o emulado.
- Rendimiento y PWA: Lighthouse en Chrome DevTools (PWA, Performance, Accessibility).
- Seguridad: la URL carga por HTTPS, la API rechaza peticiones sin `X-User`, y el HTML escapa los datos.
- Actualización: sube `V` en `sw.js`, vuelve a desplegar y verifica el aviso «Actualizar».

## Entregables
URL pública con HTTPS y repositorio (GitHub y Drive).
