# odoo_addons_search_multi_value

Módulos gratuitos (LGPL-3) para mejorar el buscador de Odoo.

Esta rama (`main`) contiene solo documentación. **El código de cada versión de
Odoo está en su propia rama.**

## Versiones

| Odoo | Rama | Estado |
|---|---|---|
| 20.0 | — | Planeada |
| 19.0 | [`19.0`](../../tree/19.0) | Disponible |
| 18.0 | — | Planeada |
| 17.0 | — | Planeada |
| 16.0 | — | Planeada |
| 15.0 | — | Planeada |

## Módulos

| Módulo | Qué hace | Versiones |
|---|---|---|
| `web_search_multi_value` | Busca varios valores separados por comas desde el buscador | [19.0](../../tree/19.0/web_search_multi_value) |

## Cómo usar

Clona la rama de tu versión de Odoo y agrega la carpeta a tu `addons_path`:

```bash
git clone -b 19.0 https://github.com/MaxRetana/odoo_addons_search_multi_value.git
```

## Ramas

| Rama | Contenido |
|---|---|
| `main` | Documentación general publicada |
| `develop` | Cambios de documentación antes de pasar a `main` |
| `X.0` | Código del módulo para esa versión de Odoo |

## Flujo de trabajo

Cada cambio parte de un issue y entra por Pull Request.

- **Código:** la rama sale de la rama de versión y el PR vuelve a ella, con
  título `[19.0][ADD] ...`.
- **Documentación general:** la rama sale de `develop`, y de `develop` pasa a `main`.
- **Correcciones comunes a varias versiones:** se portan con `git cherry-pick`,
  un PR por versión. No se hacen merges entre ramas de versión.
- **Publicaciones:** cada una se marca con un tag igual a la versión del
  manifest, por ejemplo `19.0.1.0.0`.

## Autor

MaxRetana
