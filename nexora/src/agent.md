# Convenciones y Arquitectura de Frontend (Nexora)

Guía de arquitectura, UX y optimización para agentes de IA y desarrolladores que extiendan el proyecto en **React + TypeScript** sin romper las reglas estructurales ni degradar el rendimiento.

---

## 1. Arquitectura Base (Vertical Slicing + Cebolla + SOLID)

### Verticalidad (Vertical Slicing)

Cada funcionalidad vive aislada en su propia carpeta dentro de `src/features/<feature>/` con sus capas internas (`domain/`, `application/`, `infrastructure/`, `ui/`), sin acoplarse internamente a otros slices.

Ejemplo real en `src/features/tema/`:

- `domain/` → `palette.ts`, `palette-repository.ts` (tipos y contratos puros, sin React ni APIs de navegador).
- `application/` → `get-palettes.ts`, `palette-theme.ts`, `tema-store.ts` (casos de uso y orquestación; solo dependen de `domain/`).
- `infrastructure/` → `api-palette-repository.ts` (adaptadores HTTP, almacenamiento, detección de red/hardware).
- `ui/` → `tema-page.tsx`, `atoms/`, `molecules/`, `organisms/`, `lib/` (única capa que conoce React).

**Comunicación permitida entre slices:** Cuando dos features deban colaborar, compartir tipos, utilidades o hooks transversales mediante `src/shared/` o exportar únicamente a través de un barrel público (`index.ts`), evitando importar rutas internas (`domain/`, `infrastructure/` o `ui/` privados) de otro slice.

### Principios SOLID

- **SRP:** Un caso de uso o componente por responsabilidad.
- **OCP:** Extender variantes, tokens o repositorios sin modificar el núcleo de dominio ni los componentes consumidores.
- **LSP / ISP / DIP:** Repositorios pequeños que implementan interfaces de `domain/` e intercambio por abstracción.

---

## 2. Reglas Obligatorias de Diseño, Tamaño y Código

### 2.1 Sin Header obligatorio en componentes ni páginas

- **No** se debe implementar un componente `Header` por defecto en páginas, vistas, modales ni drawers.
- Solo se incluirá encabezado cuando un requerimiento explícito del usuario lo solicite.

### 2.2 Límite de 250 – 350 líneas + Atomic Design obligatorio

- **Límite estricto:** Ningún componente, vista o archivo de funciones debe superar las **250 – 350 líneas** (objetivo recomendado <= 250 líneas; techo máximo 350 líneas).
- Si un componente supera (o va a superar) ese límite, es **obligatorio** refactorizarlo aplicando **Atomic Design**:
  - `atoms/` → Piezas visuales mínimas e indivisibles (botones, badges, iconos, inputs).
  - `molecules/` → Composición acotada de átomos (cards, modales pequeños, controles compuestos).
  - `organisms/` → Secciones complejas que orquestan moléculas y hooks de `application/`.
- Si un módulo de lógica o función excede el límite, dividirlo en funciones puras pequeñas y archivos separados dentro de `domain/`, `application/` o `infrastructure/`.

### 2.3 Cargas perezosas obligatorias (`async / await`, `React.lazy`, `React.memo`)

Todo componente y función pesada o secundaria debe cumplir obligatoriamente:

1. **`React.memo` con props estables:** Envolver los componentes UI exportados con `memo(...)` y estabilizar callbacks/objetos derivados con `useCallback` y `useMemo` (evitar lambdas inline u objetos literales nuevos en cada render al invocar hijos memoizados).
2. **`React.lazy` + `async / await` + `try / catch`:** Cargar de forma perezosa vistas, pestañas, modales, drawers, overlays y componentes con peso visual (p. ej. animaciones o 3D) mediante `lazy(async () => { try { ... } catch { ... } })` con `<Suspense>` en el punto de renderizado y un fallback legible si falla la carga (evitando pantallas en blanco silenciosas).
3. **Funciones bajo demanda:** Las operaciones de datos, importaciones dinámicas (`import(...)`) y transformaciones costosas deben ejecutarse de forma asíncrona con `async / await` y manejo de errores `try / catch` únicamente cuando el usuario o la vista activa los necesite.

```tsx
const LazyDetalleModal = lazy<ComponentType<DetalleModalProps>>(async () => {
  try {
    const mod = await import('../molecules/DetalleModal');
    return { default: mod.DetalleModal };
  } catch (error) {
    console.error('Error cargando DetalleModal:', error);
    const Fallback: ComponentType<DetalleModalProps> = () => (
      <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger">
        No fue posible cargar esta vista. Recarga la página e inténtalo de nuevo.
      </div>
    );
    return { default: Fallback };
  }
});
```

### 2.4 Componentes Reutilizables para Formularios, Filtros, Endpoints y Feedback

Todo desarrollo o refactorización que incluya formularios, filtros, acciones HTTP o estados de respuesta debe reutilizar estos componentes y utilidades del proyecto:

- **Formularios y filtros:**
  - `RecursosDropdown` (`src/features/recursos/ui/molecules/recursos-dropdown.tsx`) para selectores simples o múltiples conectados a catálogos y filtros.
  - `Input` (`src/shared/ui/Input.tsx`) para entradas de texto, números, contraseñas, iconos, pistas (`hint`) y errores de validación.
- **Consumo de Endpoints y Actions:**
  - Validar siempre el código HTTP de respuesta mediante `src/shared/lib/status-code-validator.ts` (`validateStatusCode`).
  - Balancear la carga y tolerancia a fallos de peticiones mediante `src/features/reservas/infrastructure/api-load-balancer.ts` (`executeBalancedRequest`).
- **Estados de carga por método HTTP:**
  - **Métodos `GET`:** visualizar `Loading` desde `src/shared/loading` (junto con `useDelayVisibility` cuando aplique).
  - **Métodos `POST` y `PUT`:** visualizar `Rocket` (`src/shared/rocket/organisms/Rocket.tsx`) durante el envío o actualización.
- **Sistema de alarmas, advertencia, error o éxito:**
  - Utilizar `PlanetAlert` (`src/shared/alert/organisms/PlanetAlert.tsx`) como componente estándar de retroalimentación visual, aprovechando las `alertProps` generadas por `status-code-validator.ts`.

---

## 3. Optimización de Hardware (GPU / VRAM / RAM) y Ancho de Banda

Todo módulo nuevo o modificado debe consultar el perfil unificado de hardware y red mediante `useDeviceResourceProfile()` (`src/shared/lib/use-device-resource-profile.ts`), que expone `hardware`, `network` y `policy`.

### 3.1 GPU y VRAM

- **Blur condicionado al hardware:** No apilar múltiples `backdrop-blur-*`. Aplicar `backdrop-blur` solo cuando `policy.enableBackdropBlur` sea `true` (y nunca en doble capa fondo + tarjeta).
- **Presupuesto global de animación:** Envolver la raíz de vistas o subárboles interactivos con `<MotionConfig reducedMotion={policy.enableAnimations ? 'user' : 'always'}>` (`motion/react`).
- **Sin bucles infinitos:** Evitar `repeat: Infinity` y `animate-pulse` en listas, tablas o estados hover frecuentes; usar repeticiones finitas en `policy.tier === 'full'` o estilos estáticos (`ring-1`).
- **Efectos pesados y 3D:** En `policy.tier === 'ultra-light'` o `!policy.enableAnimations`, sustituir animaciones pesadas (partículas, escenas 3D, escalado de `#root`) por íconos o vistas estáticas.
- **Listas largas:** Usar `motion` con las variantes centrales de `src/design-tokens/motion.ts` (`fadeUp`, `fadeIn`, `slideIn`, `staggerContainer`, `staggerItem`) solo cuando corresponda al perfil activo, sin envolver contenedores masivos en capas `transform` persistentes.

### 3.2 Memoria RAM

- **Desmontar vistas inactivas:** Renderizar únicamente la pestaña, modal o drawer activo (`vistaActiva === '...'`); **no** retener árboles inactivos en el DOM con `hidden` (`display: none`).
- **Cachés acotadas:** Usar `BoundedTtlCache` (`src/shared/lib/bounded-ttl-cache.ts`) o límites equivalentes (`LRU + TTL`) para evitar crecimiento ilimitado de diccionarios en memoria.
- **Limpieza explícita:** Liberar `setTimeout`, `setInterval`, suscripciones, listeners y `URL.createObjectURL` en el retorno de `useEffect`.

### 3.3 Ancho de banda de red

- **Concurrencia y calidad adaptativa:** Respetar `network.maxConcurrentRequests`, `network.maxConcurrentImages`, `network.imageWidth`, `network.thumbnailWidth` y `network.imageQuality` del `NetworkProfile`.
- **Ahorro de datos y redes lentas:** Cuando `network.saveData`, `network.preferLightweightImages` o `network.tier` sea `'low'` / `'offline'`, evitar descargas de blobs pesados y desactivar precargas automáticas (`network.enableBackgroundMetadata` / `policy.allowPreloadAllBuildings`).
- **Listados progresivos:** Cuando una lista o tabla requiera carga incremental de datos desde red, usar `InfiniteScroll` (`src/shared/ui/InfiniteScroll.tsx`) apoyado en `createInfiniteScrollBalancer` (`src/shared/lib/infinite-scroll-balancer.ts`) para evitar ráfagas de peticiones y ceder el hilo principal entre lotes.

### 3.4 Rendimiento de listas y paneles en React

**Idea central:** No trabajar con lo que el usuario no ve (equivalente web de *bounding volumes*): limitar el trabajo del navegador únicamente a lo que está en pantalla o a lo que realmente cambió.

- **Cuándo aplicar:** Al optimizar rendimiento en React o cuando una vista muestre múltiples ítems (habitaciones por piso, reservas, salidas, folios, facturas, cartera, procesos de limpieza/lavandería/mantenimiento y daños) o al crear una lista nueva que pueda crecer.
- **Regla 0 — Medir antes de optimizar:**
  - Reproducir el escenario con volumen realista (cientos o miles de ítems).
  - Medir con **React DevTools Profiler**, pestaña **Performance** de Chrome y **Lighthouse**, fijando una métrica objetivo (tiempo de render inicial, **INP** o FPS al hacer scroll).
  - Aplicar **una técnica por vez** y volver a medir; si no hay mejora medible, revertir el cambio.
  - **Umbral orientativo (no absoluto):** menos de `~100` ítems sencillos rara vez necesitan virtualización; con varios cientos de ítems o tarjetas pesadas, casi siempre sí.
- **Orden recomendado de técnicas (de menor a mayor complejidad):**
  1. **Traer menos datos:** Paginación o filtros en servidor (`useInfiniteQuery` cuando aplique), campos mínimos en listado y detalle bajo demanda al expandir.
  2. **Evitar renders inútiles:** `key` estable por ID (nunca índice), `React.memo` en filas/tarjetas, props estables con `useCallback`/`useMemo` y estado local para cambios aislados a un solo ítem.
  3. **Actualizar por ID:** En actualizaciones en tiempo real (WebSocket o polling), actualizar solo el registro modificado (p. ej. `setQueryData` o reemplazo por ID) sin recargar toda la lista.
  4. **Filtros y búsqueda fluidos:** `useDeferredValue` o `useTransition` para filtrado local, y *debounce* de `250–300 ms` cuando la búsqueda consulte al servidor.
  5. **`content-visibility: auto`:** Aplicar en secciones largas fuera de pantalla (p. ej. un piso plegado) como optimización CSS de bajo riesgo.
  6. **CSS containment (`contain: layout paint`):** Aplicar en tarjetas que se actualizan con frecuencia para aislar su reflujo y repintado.
  7. **Carga diferida de imágenes y datos:** Usar `loading="lazy"`, `decoding="async"`, `IntersectionObserver` para detalles al entrar en viewport y `React.lazy` + `Suspense` para rutas, drawers y modales pesados.
  8. **Virtualización:** Adoptar virtualización (p. ej. `@tanstack/react-virtual` o carga progresiva con `InfiniteScroll`) para listas muy largas.

---

## 4. Tokens de Diseño, Estética Visual y Mensajes

### Paleta, tipografía y animaciones centralizadas

- **Colores de marca** (`src/design-tokens/colors.ts`): `primary` (`#5a311f`), `secondary` (`#67543e`), `neutral` (`#6d6e76`), `surface` (`#d4c7b7`), `danger` (`#9c3b31`) y `brandDefaults`. Dominan superficies, estructura, tipografía y acciones principales.
- **Colores semánticos operativos** (para estados en recepción, folios y habitaciones): verde (`disponible` / `pagado`), rojo (`ocupada` / `vencida`), ámbar (`aviso` / `por vencer`), azul (`selección` / `información`). El estado nunca depende solo del color: acompañar con punto o ícono más texto.
- **Tipografía** (`src/design-tokens/typography.ts`): `Poppins`, pesos `regular` (400), `medium` (500), `semibold` (600) y `bold` (700).
- **Animaciones** (`src/design-tokens/motion.ts`): importar variantes reutilizables en lugar de duplicar definiciones por módulo.

### Copywriting y alertas de éxito, error y advertencia

- **Componente visual estándar:** Presentar alarmas, advertencias, errores y confirmaciones de éxito mediante `PlanetAlert` (`src/shared/alert/organisms/PlanetAlert.tsx`).
- **Éxito:** Confirmar la acción concreta realizada con el mismo verbo del botón (ej. `"Guardado"`).
- **Error:** No culpar al usuario ni exponer stack traces técnicos; explicar qué ocurrió y el siguiente paso claro (ej. `"El monto supera el saldo de $ X"`), validando respuestas HTTP con `src/shared/lib/status-code-validator.ts`.
- **Advertencia:** Anticipar la consecuencia en tono neutral y ofrecer una acción clara antes de continuar.

---

## 5. UX para Recepción de Hotel (Nexora)

**Regla de oro:** Toda decisión de diseño en módulos operativos (habitaciones, reservas, check-in, check-out, folios, cobros, facturas, constancias, room service y aseo) debe hacer más rápido, claro y menos propenso a errores el trabajo de un recepcionista que atiende de pie, con prisa, a veces en tablet y con poca luz. Si no ayuda a eso, se descarta.

### Principios operativos

1. **Lo urgente primero:** Ordenar por lo que exige acción (`llegan hoy`, `salen hoy`, `saldo pendiente`, `novedades`), no solo por número de habitación.
2. **Una acción principal por vista:** Un solo botón destacado; las acciones secundarias van en contorno, enlace o menú contextual.
3. **El dato clave en grande:** Número de habitación, saldo por cobrar y fecha de salida destacados; lo secundario, pequeño y neutro.
4. **Menos clics:** Preferir chips frente a `<select>` cuando hay pocas opciones, ofrecer valores sugeridos y conservar selecciones al `"Registrar y agregar otra"`.
5. **Pestañas solo cuando separen sub-vistas:** No usar pestañas dentro de drawers o modales simples; emplearlas únicamente en páginas que agrupan módulos solicitados por el usuario (desmontando siempre las inactivas según la sección `3.2`).
6. **Confirmar lo irreversible o financiero:** Check-out, cierre de folio y anulaciones muestran siempre el monto antes de confirmar.
7. **Pocas decoraciones y consistencia visual:** Fondos neutros, superficies planas, bordes de `0.5 px`, radios de `12–16 px` en tarjetas y píldoras en botones/chips; evitar cajas dentro de cajas y datos duplicados.

### Patrones por pantalla y criterios táctiles

- **Lista de habitaciones:** Barra de filtros fija (estado, edificio, piso, tipo) con `"Limpiar"` y contador `"Mostrando X de Y"`; acordeón por piso con badges clicables (`Disponible N`, `Ocupado N`) y buscador interno.
- **Lista de reservas o salidas:** Tarjetas o filas agrupadas por día con chips con contador, buscador por huésped/habitación y botón de acción directa.
- **Drawer o modal de detalle:** Estado en el encabezado junto al número; orden claro: huésped → estadía en línea de tiempo (`entrada → salida` con hora y duración) → pago/saldo → aseo, con la acción principal fija al pie.
- **Formulario de registro:** Pasos numerados (ubicación, tipo, estado, precio), chips para edificio/piso/estado, tarjetas de tipo con tarifa y vista previa en vivo.
- **Folio, cobro, facturas y constancia de salida:** Saldo en grande, desglose (cargos, depósito, pagos), cierre solo con saldo cero; separación clara entre contado y crédito en cartera; constancia de salida imprimible aclarando que no reemplaza la factura.
- **Accesibilidad, botones y formato:** Áreas táctiles mínimas de `36–40 px`, contraste mínimo `4.5:1` en texto secundario, iconos mínimos (o la librería indicada por el usuario, p. ej. Font Awesome) y botones con verbo en español con mayúscula inicial —salvo cuando el usuario pida explícitamente botones *icon-only*, los cuales deben incluir `aria-label` y `title`—. Mostrar zonas horarias explícitas (ej. `America/Bogota`) al formatear fechas UTC.

### Revisión de contratos de API / JSON

Al integrar respuestas JSON del backend, detectar y manejar explícitamente: unidades de dinero mezcladas, enums inconsistentes o con espacios, IDs sin datos expandidos (huésped/habitación), nombres ambiguos (ej. método de pago llamado `"depósito"`), fechas contradictorias o estados incompatibles con el flujo operativo.

### Lista de verificación antes de entregar

- ¿Se ve primero lo que exige acción y hay una sola acción principal clara por vista?
- ¿Los estados tienen ícono/texto además de color y las acciones monetarias confirman el monto?
- ¿Formularios/filtros usan `Input` y `RecursosDropdown`, los endpoints usan `status-code-validator.ts` + `api-load-balancer.ts`, `GET` usa `Loading`, `POST`/`PUT` usan `Rocket` y las alertas usan `PlanetAlert`?
- ¿Los errores indican qué hacer y se respetó el contraste, área táctil y límite de líneas?
- ¿Todos los flujos nuevos usan `useDeviceResourceProfile()`, `memo`, `lazy` y desmontaje limpio?

---

## 6. Verificación del Proyecto

Ejecutar con Node LTS moderno (`>= 20`) los scripts reales definidos en `package.json` y comprobación de tipos:

```bash
npx tsc -b
npm run lint
npm run build
```

> Si existen errores de ESLint heredados en módulos no modificados, validar adicionalmente los archivos propios o modificados con `npx eslint <ruta-archivo>` hasta obtener 0 errores.
