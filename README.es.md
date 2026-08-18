# Column Filters para Zotero

[![GitHub Release](https://img.shields.io/github/v/release/MiguelDLM/zotero-filters?style=flat-square&logo=github&color=blue)](https://github.com/MiguelDLM/zotero-filters/releases)
[![GitHub Downloads](https://img.shields.io/github/downloads/MiguelDLM/zotero-filters/total?style=flat-square&logo=github&color=green)](https://github.com/MiguelDLM/zotero-filters/releases)
[![Zotero Compatibility](https://img.shields.io/badge/Zotero-7%20%7C%208%20%7C%209%20%7C%2010-red?style=flat-square)](https://www.zotero.org)
[![License](https://img.shields.io/github/license/MiguelDLM/zotero-filters?style=flat-square&color=orange)](./LICENSE)
[![Author](https://img.shields.io/badge/author-MiguelDLM-blueviolet?style=flat-square)](https://github.com/MiguelDLM)

Filtros de cabecera de columna estilo Excel para el árbol de elementos de Zotero **7 / 8 / 9 / 10**. Filtra tu biblioteca al instante escribiendo consultas directamente dentro de cada cabecera de columna.

🇬🇧 [English version](./README.md)

---

## Captura de pantalla

![Interfaz de Column Filters en Zotero](./example.png)

## Estado

🚧 **Versión 0.1.3.** La funcionalidad principal está lista. Los cuadros de búsqueda se integran en las cabeceras de columna y las consultas filtran los resultados al instante a medida que escribes. Ahora compatible con Zotero 10.

## Características

- **Cuadros de búsqueda estilo Excel**: Integrados directamente debajo del título de cada columna.
- **Filtrado instantáneo**: Filtrado en vivo (debounce de 300 ms) o presiona `Enter` para filtrar inmediatamente.
- **Filtros acumulativos (Y / AND)**: Aplica búsquedas en múltiples columnas a la vez para afinar los resultados.
- **Limpieza sencilla**: Un botón de aspa "×" de color rojo con un efecto de transición suave aparece dentro del cuadro de búsqueda activo para permitir limpiar el filtro de esa columna al instante.
- **Protección del foco**: Mantiene el foco del cursor en el cuadro de búsqueda mientras escribes, evitando que la lista de Zotero salte o te robe el foco del teclado.
- **Desinstalación limpia**: Restaura la altura de las cabeceras y los estilos originales de Zotero al desactivar o desinstalar el complemento.

## Cómo funciona

Zotero construye el árbol de elementos a partir del objeto de búsqueda de la *fila del árbol de colecciones* activa. En lugar de lidiar con el DOM de la tabla virtualizada (que recicla filas al hacer scroll), este complemento envuelve de manera segura el método `getSearchObject()`, limpia la caché de búsqueda de Zotero (`CollectionTreeCache`) y refresca la vista. Esto asegura un filtrado rápido, indexado y compatible con la virtualización.

Para más detalles sobre el diseño, consulta [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Desarrollo

Requisitos: Node ≥ 18, un binario de Zotero 7/8/9 y un **perfil de desarrollo dedicado**.

```bash
npm install
cp .env.example .env      # edita las rutas a tu máquina (.env está en .gitignore)
npm start                 # abre Zotero con el complemento cargado + recarga en vivo
npm run build             # genera el .xpi en .scaffold/build
```

> ⚠️ Desarrolla siempre contra un **perfil de Zotero separado**, nunca tu biblioteca principal. Créalo con `zotero -P`.

## Instalación (usuarios finales)

1. Descarga el archivo `.xpi` desde la página de [Releases](https://github.com/MiguelDLM/zotero-filters/releases).
2. En Zotero, ve a **Herramientas → Complementos**.
3. Haz clic en el icono de engranaje (⚙) en la parte superior derecha y selecciona **Instalar complemento desde archivo…**.
4. Selecciona el archivo `.xpi` descargado y confirma la instalación.

## Licencia

[AGPL-3.0-or-later](./LICENSE).
