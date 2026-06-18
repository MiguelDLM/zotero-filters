# Column Filters para Zotero

> Filtros de columna estilo Excel para el árbol de items de Zotero **7 / 8 / 9**.
> Pulsa el botón **Filtros** (junto a la caja de búsqueda), elige una columna y
> filtra tu biblioteca marcando valores o con condiciones como *contiene*,
> *es igual a*, *mayor que*, *entre*…

🇬🇧 [English version](./README.md)

---

## Estado

🚧 **Desarrollo inicial (v0.1.0).** Están listos el esqueleto del proyecto, la
interfaz y la capa de integración con el motor de búsqueda. La API interna exacta
del árbol de items en Zotero 9 aún se está verificando contra un cliente real;
ver [`docs/ZOTERO9-NOTES.md`](./docs/ZOTERO9-NOTES.md).

## Funcionalidades (planeadas / en progreso)

- [x] Esqueleto del proyecto (TypeScript + `zotero-plugin-scaffold`)
- [x] Botón en la barra + panel de filtro por columna (columna / operador / valor)
- [x] Modo "lista de valores" (checklist de valores únicos, estilo Excel)
- [x] Traducción de filtro → condiciones de `Zotero.Search`, combinadas con Y (AND)
- [ ] Icono de embudo inyectado en cada cabecera de columna (best-effort)
- [ ] Persistir filtros por colección
- [ ] Grupos OR dentro de una misma columna para conjuntos arbitrarios
- [ ] Panel de preferencias

## Cómo funciona (resumen)

Zotero construye el árbol de items a partir del objeto de búsqueda de la
*fila del árbol de colecciones* activa. En lugar de pelear con los internals de
la tabla virtualizada, este plugin **envuelve ese objeto de búsqueda** para
añadirle condiciones derivadas de tus filtros y refresca la vista. Al quitar un
filtro se restaura la búsqueda original.

El razonamiento completo está en [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Desarrollo

Requisitos: Node ≥ 18, un binario de Zotero 7/8/9 y un **perfil de desarrollo
dedicado**.

```bash
npm install
cp .env.example .env      # edita las rutas a tu máquina (.env está en .gitignore)
npm start                 # abre Zotero con el plugin cargado + recarga en vivo
npm run build             # genera el .xpi en .scaffold/build
```

> ⚠️ Desarrolla siempre contra un **perfil de Zotero separado**, nunca tu
> biblioteca principal. Créalo con `zotero -P`.

## Instalación (usuarios finales)

Cuando exista una versión: descarga el `.xpi` desde
[Releases](https://github.com/MiguelDLM/Zotero-filter/releases) y en Zotero ve a
**Herramientas → Complementos → ⚙ → Instalar complemento desde archivo…**

## Licencia

[AGPL-3.0-or-later](./LICENSE).
