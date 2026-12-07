# Conocimiento: búsqueda múltiple en el buscador de Odoo 19

Módulo `web_search_multi_value`. Issue #1.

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
