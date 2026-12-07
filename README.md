# odoo_addons_search_multi_value

Módulos gratuitos (LGPL-3) para mejorar el buscador de Odoo.

Esta rama (`main`) contiene solo documentación. **El código de cada versión de
Odoo está en su propia rama.**

## Versiones

| Odoo | Rama | Estado |
|---|---|---|
| 20.0 | [`20.0`](../../tree/20.0) | Disponible |
| 19.0 | [`19.0`](../../tree/19.0) | Disponible |
| 18.0 | [`18.0`](../../tree/18.0) | Disponible |
| 17.0 | [`17.0`](../../tree/17.0) | Disponible |
| 16.0 | [`16.0`](../../tree/16.0) | Disponible |
| 15.0 | [`15.0`](../../tree/15.0) | Disponible |

## Módulos

| Módulo | Qué hace | Versiones |
|---|---|---|
| `web_search_multi_value` | Busca varios valores separados por comas desde el buscador | [20.0](../../tree/20.0/web_search_multi_value), [19.0](../../tree/19.0/web_search_multi_value), [18.0](../../tree/18.0/web_search_multi_value), [17.0](../../tree/17.0/web_search_multi_value), [16.0](../../tree/16.0/web_search_multi_value), [15.0](../../tree/15.0/web_search_multi_value) |

## Cómo usar

Clona la rama de tu versión de Odoo y agrega la carpeta a tu `addons_path` (cambia `19.0` por tu versión):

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
