# Entradas Bernabéu

Reserva de entradas sobre un modelo 3D interactivo del Santiago Bernabéu. Todo el estadio
(cubierta retráctil, fachada de lamas, graderío, butacas y entorno) se genera por código: no hay
imágenes ni modelos externos.

Demostración no oficial. Los partidos, precios y disponibilidad son simulados y no se cobra nada.

## Puesta en marcha

Con Python 3.9 o superior:

```bash
python3 ejecutar.py         # instala, compila, sirve y abre el navegador
python3 ejecutar.py --dev    # desarrollo, con recarga al guardar
python3 ejecutar.py --demo   # versión ya compilada, sin Node.js
```

Compilar necesita Node.js 22.12 o superior. Sin él, el script sirve la versión de `demo/`.
En Windows el comando es `python`. Si la página no arranca, muestra el motivo en pantalla y la terminal avisa de los archivos que falten.

También se puede usar npm directamente:

```bash
npm install
npm run dev               # desarrollo
npm test                  # geometría, precios, reservas
npm run build             # producción, en dist/
npm run build:standalone  # un único HTML, en dist-standalone/
```

Para actualizar la demo, copia `dist-standalone/index.html` en `demo/entradas-bernabeu.html`.

`?calidad=alta` o `?calidad=baja` en la URL fija la calidad gráfica. Sin él se elige según el
dispositivo y baja sola si faltan fotogramas.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/venue` | El recinto: medidas de los niveles, curva del perímetro, sectores y posición de cada asiento. No depende de React ni de Three.js. |
| `src/services` | Contrato `TicketingApi`, simulador en memoria, adaptador HTTP y cálculo de precios. |
| `src/store` | Estado con Zustand: `useBooking` (navegación y compra) y `useScene` (cubierta, día o noche, calidad). |
| `src/three` | Escena de React Three Fiber. `sweep.ts` barre perfiles alrededor del estadio y sirve para casi todo. |
| `src/ui` | Paneles, plano, selector de fila y asiento, y reserva. |

El 3D y la interfaz comparten la geometría de `src/venue`. Para otro estadio se cambian
`venue/config.ts` (medidas y niveles) y las piezas propias, `Roof.tsx` y `Facade.tsx`.

## Conectar una API real

Define `VITE_TICKETING_API_URL` (ver `.env.example`) y la app usará `HttpTicketingApi` en lugar
del simulador. Contrato esperado, con los tipos en `src/services/types.ts`:

| Petición | Respuesta |
| --- | --- |
| `GET /matches` | `Match[]` |
| `GET /matches/:id/inventory` | `SectorInventory[]` |
| `GET /matches/:id/sectors/:sector/seats` | `SeatMap`, con `statuses` como `number[]` |
| `GET /matches/:id/events` | Server-Sent Events con `InventoryEvent` |
| `POST /holds` `{ matchId, seats }` | `Hold`, o `409 { seats }` si alguno ya no está libre |
| `DELETE /holds/:id` | `204` |
| `POST /holds/:id/confirm` `{ holder }` | `Order`, o `410` si ha caducado |

Pendiente para vender de verdad:

- El servidor debe recalcular los importes; el `price` que envía el navegador es solo informativo.
- La pasarela de pago va entre el bloqueo y la confirmación, en `src/ui/Checkout.tsx`.
- Los sectores, filas y números deben sustituirse por el plano oficial del recinto.
- El uso del nombre y la imagen del club y del estadio requiere su autorización.
