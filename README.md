# Visualizador de Avance en Competencias de Egreso

MVP para la Escuela de Diseño Industrial de la Universidad del Bío-Bío, desarrollado en el contexto de Práctica Profesional II. Homepage en español, responsive, con procesamiento local de CSV y vista previa de PDF. Sin frameworks, backend de aplicación ni base de datos.

## Ejecutar localmente

Desde la raíz del repositorio, con Python 3:

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Abrir http://127.0.0.1:8080. Usar HTTP local: los módulos JavaScript no se deben abrir directamente mediante `file://`. No requiere Node, instalación de paquetes ni conexión a CDN para utilizar la aplicación.

## Archivos originales y adaptación

Los tres archivos entregados por el profesor se conservan íntegros, con sus nombres exactos, en `originals/`:

- `spiderweb.html`: base del radar Chart.js. Su lectura manual separaba por comas, tomaba los ejes desde los encabezados y solo consideraba una serie. La adaptación está en `assets/js/csv.js` y `assets/js/chart.js`.
- `example.csv`: seis ejes y una serie, `Value`, con valores `[85, 70, 90, 75, 80, 60]`.
- `Sample2.csv`: los mismos seis ejes y seis series, `Value1` a `Value6`.

Los ejes de ambos archivos son `Performance`, `Reliability`, `Usability`, `Efficiency`, `Maintainability` y `Cost`. Se mantienen los textos del CSV sin traducir ni modificar. La homepage permite descargar ambos originales y seleccionarlos desde el dispositivo. No se generan CSV sustitutos. `spiderweb.html` se conserva como referencia histórica; la entrada del MVP es `index.html`.

## Funcionamiento y validación

**CSV:** Papa Parse interpreta la primera fila como encabezados, la primera columna de las filas restantes como etiquetas de ejes y cada columna restante como una serie independiente. Admite UTF-8 con o sin BOM, LF/CRLF, comillas y separadores coma, punto y coma o tabulación. Los decimales usan punto. Rechaza archivos vacíos, extensión incorrecta, codificación ilegible, comillas mal formadas, encabezados ausentes, nombres de series repetidos, etiquetas vacías, filas con distinta cantidad de columnas y valores vacíos, no numéricos o fuera de 0–100. Límite: 5 MB, 200 ejes y 50 series para acotar el trabajo en el navegador.

El radar mantiene escala fija 0–100, tooltips con valor y leyenda HTML interactiva para ocultar o mostrar series mediante ratón, teclado (Espacio/Enter) y lector de pantalla. Cada botón anuncia su estado mediante `aria-pressed`. Colores y patrones de línea distinguen las series. Una tabla HTML con encabezados permite consultar todos los valores con teclado y lector de pantalla. El usuario puede reemplazar el CSV, volver a elegir el mismo archivo o limpiar el gráfico. Una selección inválida retira los resultados anteriores para evitar confusiones.

**PDF:** selección de un documento a la vez, reemplazo, vista previa en un `iframe`, enlace de apertura y retiro. Valida extensión, MIME cuando está disponible, tamaño no vacío, límite de 20 MB y firma `%PDF-x.x`. Es una comprobación básica de formato, no un análisis estructural completo: el visor del navegador determina si puede representar un PDF dañado, cifrado o incompatible. Si no admite vista previa, se ofrece el enlace de apertura.

Los archivos seleccionados solo se leen en memoria: no hay envíos, almacenamiento web ni persistencia propia. El PDF usa una URL `blob:` que se revoca al reemplazarlo, retirarlo o salir de la página; al volver desde la caché de navegación, su estado se muestra sin documento seleccionado. Los módulos invalidan lecturas pendientes si se selecciona otro archivo o se limpia durante la carga. La opción de guardar del visor o abrir otra pestaña depende del navegador y de las acciones del usuario.

## Arquitectura

```text
index.html                 Homepage semántica y formularios
assets/css/styles.css      Diseño responsive y foco visible
assets/js/app.js           Estado, eventos y ciclo de vida de archivos
assets/js/files.js         Validación compartida y validación PDF
assets/js/csv.js           Lectura y transformación CSV → ejes/series
assets/js/chart.js         Radar Chart.js y tabla accesible
assets/vendor/             Bibliotecas versionadas y licencias MIT
originals/                 Tres archivos del profesor sin modificaciones
tests/data.test.js         Pruebas de valores y validación
tests/browser/app.spec.js  Pruebas de integración, accesibilidad y responsive
```

Dependencias de ejecución incluidas localmente: [Chart.js 4.4.8](https://www.chartjs.org/docs/latest/charts/radar.html) y [Papa Parse 5.5.3](https://www.papaparse.com/docs). No usan la URL sin versión del original. La leyenda se implementa con controles HTML sobre la API de visibilidad de Chart.js ([referencia](https://www.chartjs.org/docs/latest/samples/legend/html.html)). Dependencias solo de pruebas: Playwright 1.61.1 y axe-core/Playwright 4.11.1, fijadas también en `package-lock.json`.

Accesibilidad: enlace para saltar al contenido, landmarks y títulos, etiquetas explícitas, estados de carga y error anunciados, foco visible, tabla alternativa al canvas y respeto de movimiento reducido.

## Pruebas

Verificación realizada: 21 pruebas de datos/validación y 9 pruebas de navegador aprobadas. Los tres originales se compararon byte a byte con los archivos entregados en Descargas. `.gitattributes` impide que Git convierta sus saltos de línea al trabajar en otras plataformas.

Requiere Node.js 22 o superior, npm, Python 3 y Google Chrome:

```bash
npm ci
npm test
npm run test:e2e
```

Playwright inicia y detiene un servidor local en el puerto 8080; ese puerto debe estar libre. Usa `/usr/bin/google-chrome` por defecto. Para otra instalación:

```bash
CHROME_PATH=/ruta/al/chrome npm run test:e2e
```

Cobertura: comparación de todas las etiquetas y valores de los dos CSV originales; delimitadores, BOM y errores; selección, reemplazo y limpieza; leyenda y tooltip reales; PDF generado únicamente durante la prueba, validación y revocación de URLs; ausencia de nuevas solicitudes de red al procesar los archivos y de almacenamiento web; contenido HTML del CSV tratado como texto; reemplazo y limpieza durante lecturas pendientes; anchos 320, 390, 768 y 1440 px sin desbordamiento de página; auditoría automatizada WCAG A/AA con axe. Las pruebas automatizadas no sustituyen una revisión manual con lectores de pantalla ni garantizan soporte de todos los visores PDF.

## Futuro despliegue en Nginx

No se ha realizado ningún despliegue. Para una futura publicación autorizada, copiar `index.html`, `assets/` y `originals/` a una raíz estática, por ejemplo `/var/www/ubb-competencias-egreso`. No publicar `node_modules`, pruebas ni herramientas de desarrollo. Configuración orientativa del bloque `server`:

```nginx
server {
    listen 80;
    server_name competencias.ejemplo.cl; # reemplazar por el dominio real
    root /var/www/ubb-competencias-egreso;
    index index.html;

    include /etc/nginx/mime.types;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy same-origin always;

    location / {
        try_files $uri $uri/ =404;
    }
}
```

Verificar la ruta de `mime.types` de la distribución y que los `.js` se sirvan como JavaScript para que funcionen los módulos. Antes de publicar, validar con `nginx -t`, configurar HTTPS con el dominio real y comprobar selección de archivos, PDF y diseño móvil en el destino. No se necesitan endpoints de carga ni configuración de base de datos. Si se agrega CSP, debe permitir los scripts/estilos locales y la vista de PDF mediante `blob:`; revisar su funcionamiento con el visor integrado del navegador.

## Pendientes fuera del MVP

- Extracción y normalización de información desde PDF.
- Autenticación y perfiles.
- Integración con sistemas académicos y definición institucional del cálculo de competencias.
- Módulo grupal.
- Revisión manual ampliada de accesibilidad y compatibilidad con distintos navegadores/visores PDF.

Los CSV proporcionados se usan para comprobar el gráfico; sus atributos no se presentan como una definición oficial de las competencias de la carrera.
