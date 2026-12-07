# Conocimiento: búsqueda múltiple en el buscador de Odoo 15

Módulo `web_search_multi_value`. Issues #1 y #25.

## El problema

Al pegar `ana,luis,eva` en el buscador, Odoo busca ese texto completo
(`name ilike 'ana,luis,eva'`) y no encuentra nada.

## Cómo funciona el buscador nativo

Todo vive en `addons/web/static/src/search/`.

| Pieza | Papel |
|---|---|
| `SearchBar` (`search_bar/search_bar.js`) | Pinta las sugerencias. `selectItem()` se ejecuta al elegir una |
| `SearchModel` (`search_model.js`) | Guarda la consulta. `addAutoCompletionValues()` agrega un valor a un campo |
| `_getFieldDomain()` | Une con **OR** todos los valores de un mismo campo y aplica `filter_domain` |

La clave: **Odoo ya sabe buscar "a o b o c"** si cada valor se agrega por
separado. No hace falta construir dominios ni tocar el servidor.

## La solución

1. `split_search_terms.js`: separa el texto por comas.
2. `search_bar_patch.js`: `patch()` sobre `SearchBar.selectItem`. Si el texto
   tiene comas y el campo es de texto o relacional, agrega cada valor. En
   cualquier otro caso llama a `super`.
3. `search_model_patch.js`: agrega los valores con `blockNotification` para que
   la vista se recargue una sola vez y no una por valor.

El módulo es solo JavaScript: no crea modelos, permisos ni tablas.

## Decisiones

| Decisión | Motivo |
|---|---|
| Unir con "o" usando el filtro nativo | Respeta `filter_domain`, operador y favoritos |
| No separar números ni fechas | En `1,234` la coma es parte del número |
| No separar al elegir un registro de la lista desplegable | Ese valor ya es exacto y puede llevar comas |
| Comillas dobles solo si envuelven todo el valor | Así `12" pipe` no se rompe |

## Aprendizajes

- `Domain.or([a, b, c])` produce `["|", a, "|", b, c]`, no `["|", "|", a, b, c]`.
  Son equivalentes, pero importa al escribir pruebas.
- El `<input>` del navegador elimina los saltos de línea al pegar, por eso una
  columna de Excel no se puede separar sin interceptar el evento `paste`.
- Las pruebas QUnit del módulo se lanzan desde un `HttpCase` con
  `/web/tests?filter=web_search_multi_value`.

## Diferencias de Odoo 15 con 19

- **Dos buscadores.** En Odoo 15 solo las vistas gráfico y pivote usan el
  buscador nuevo (`@web/search`). Lista, kanban y formulario siguen con el
  antiguo (`web/static/src/legacy/js/control_panel`). Por eso el módulo parchea
  los dos: `static/src/search/` y `static/src/legacy/`. Las pruebas del buscador
  nuevo pasaban, pero en Contactos (vista de lista) no funcionaba hasta probarlo
  en el navegador.
- En el buscador antiguo se parchea `_selectSource` y el modelo recibe
  `addMultipleAutoCompletionValues`, un solo `dispatch` para que la vista se
  recargue una vez.
- OWL 1: `patch()` pide un nombre y se llama al original con `this._super`.
- Los elementos de la lista no traen el tipo de campo: se obtiene del elemento
  de búsqueda.
- No hay desplegable aparte: basta con `resetState()`.
- Los archivos JavaScript necesitan la cabecera `/** @odoo-module **/`.
- Pruebas con QUnit en `web.qunit_suite_tests`, no con Hoot.
- En macOS hay que arrancar con `--limit-memory-hard=0`.

Para las mejoras de la versión 1.1.0:

- **Buscador nuevo** (gráfico y pivote): igual que 16. Los eventos se añaden en
  `mounted()` y se quitan en `willUnmount()` (no hay `useEffect`), la raíz es
  `this.el`, `items` no es reactivo (hay que llamar a `render()` tras añadir los
  elementos) y la fecha se convierte con `{ timezone }` en el parser.
- **Buscador antiguo** (lista, kanban, formulario): se parchea `_filterSources`
  (añade una fuente para listas de números, fechas, opciones y "All fields"),
  `_selectSource` (plan de valores, `=` exacto, aviso) y, en el modelo,
  `get()` con tres propiedades nuevas (`allFieldsFilterId`, `autoCompleteValues`,
  `autoCompleteValueDomain`), `addAutoCompletionValues` (guarda `exact`),
  `_getFacets` (cantidad de valores) y `_getAutoCompletionFilterDomain` (todos los
  campos). El filtro "All fields" es un filtro `invisible`, como en el nuevo.
- El aviso de valores no encontrados cuenta con el ORM del modelo: el buscador
  antiguo no conoce el dominio de la acción, así que en lista, kanban y formulario
  no se tiene en cuenta (en gráfico y pivote sí).
- El ORM de 15 no tiene `searchCount`: se llama `orm.call(model, "search_count")`.
- `_t()` no admite marcadores con nombre: se usa `sprintf(_t("... %(x)s"), {x})`.
- La notificación no es fija (`sticky`) y las pruebas QUnit usan
  `makeFakeNotificationService`; el modelo antiguo avisa con
  `env.services.notification.notify`.

## Cómo probar

```bash
W=~/odev/worktrees/15.0/odoo
~/odev/virtualenvs/15.0/bin/python $W/odoo-bin -d wsmv_test \
  --addons-path=$W/addons,$W/odoo/addons,$PWD \
  -i web_search_multi_value --test-enable \
  --test-tags /web_search_multi_value --stop-after-init
```

Prueba manual: instalar Contactos, escribir dos o tres nombres separados por
comas y presionar Enter.

## Mejoras de la investigación (issue #25, versión 1.1.0)

Salen de `Investigación módulos de búsqueda con varios valores en Odoo`.

| Mejora | Cómo está hecha |
|---|---|
| Pegar desde Excel o Sheets | `search_bar_patch.js` escucha `paste` en el `<input>`; si el texto tiene saltos de línea o tabuladores, lo convierte en `a, b, "c, d"` con `normalizePastedText` y dispara un evento `input` para que Odoo lo procese |
| Valores no encontrados | `multi_value_report.js` hace un `search_count` (límite 1) por valor, con el dominio del campo y el `domain` de la acción, y muestra una notificación. Máximo 50 valores |
| Coincidencia exacta | Un `=` antes del valor usa el operador `=`. Se guarda `exact: true` en el valor y la etiqueta lleva el `=`. En campos con `filter_domain` no se aplica: el `=` queda como texto |
| Más separadores | `,` `;` salto de línea y tabulador, con comillas dobles. `split_search_terms.js` recibe la lista de separadores |
| Números, fechas y selecciones | Solo se separan por `;` y tabulador (separadores "fuertes"). Odoo no ofrecía el campo si el texto no era un número, por eso se parcha `getItems`. En selecciones cada texto se busca por etiqueta (igual, y si no hay, parecida) |
| Todos los campos | `getAllFieldsSearchItemId` crea un ítem oculto (`invisible: "True"`) con los ids de los campos de texto de la vista. `_getFieldDomain` lo une con "o" respetando el `filter_domain` de cada campo. El desplegable lo ofrece solo con varios valores |
| Cantidad y edición | `_getFacets` añade "(N valores)" al título. Doble clic en los valores devuelve la lista al buscador con `joinSearchTerms` |

### Decisiones

| Decisión | Motivo |
|---|---|
| El salto de línea solo llega por pegado | El `<input>` del navegador lo elimina al escribir; por eso se intercepta `paste` |
| No contar contra los otros filtros activos | "No encontrado" significa que no existe en la lista de la vista, no que otro filtro lo oculta |
| Un ítem oculto en vez de un facet propio | Reutiliza la mecánica nativa de facetas, favoritos y dominios |

### Aprendizajes

- Los ítems de `getItems` solo existen si el texto se puede interpretar en el tipo del campo; para listas de números hubo que devolver un ítem propio.
- `Hoot` no puede escribir `\n` con `editSearch` (el input lo borra): se prueba con tabuladores y con un evento `paste` real.
- En las pruebas, `mockService("notification", ...)` permite comprobar el aviso sin montar el contenedor de notificaciones.

## Camino a la OCA

El repositorio de destino natural es [OCA/web](https://github.com/OCA/web),
rama `15.0`.

Ya cumplido: nombre con prefijo `web_`, versión `15.0.1.0.0`, licencia LGPL-3,
código y textos en inglés, fragmentos en `readme/`, icono, `maintainers`,
`development_status` y pruebas.

Pendiente al preparar el Pull Request:

1. Revisar que no exista ya un módulo equivalente en OCA/web ni un PR abierto.
2. Firmar el [CLA de la OCA](https://odoo-community.org/page/cla).
3. En el manifest, poner `"author": "MaxRetana, Odoo Community Association (OCA)"`
   y `"website": "https://github.com/OCA/web"`.
4. Borrar `README.md` y `README.rst` del módulo: en la OCA el `README.rst` se
   genera automáticamente desde `readme/`.
5. Correr el `pre-commit` de OCA/web y corregir lo que marque.
6. Hacer un solo commit: `[ADD] web_search_multi_value`.

## Siguientes versiones

- Portar estas mejoras a 15, 16, 17, 18 y 20 (épico #27).
- Buscar cada valor al desplegar un campo relacional.
- CI en GitHub Actions (issue #26).
