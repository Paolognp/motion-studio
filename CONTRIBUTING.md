# Contribuir a Motion Studio

## Preparar el entorno

Usa Node.js 22.12 o posterior y npm 10 o posterior. Para reproducir el entorno de la entrega, usa Node.js 24.24.0 y npm 11.21.3. Instala FFmpeg y FFprobe nativos para las verificaciones independientes de archivos exportados. Crea una rama de trabajo e instala las versiones fijadas en el proyecto.

```sh
git switch -c mejora/descripcion-breve
npm ci
npm run dev
```

## Proponer un cambio

- Explica la operación y el resultado observable que quieres mejorar. Para un defecto, incluye navegador, sistema, pasos, formato, dimensiones, frecuencia y punto exacto donde aparece.
- Usa material sintético reproducible o recursos propios con licencia de redistribución. Evita adjuntar proyectos privados, registros con rutas personales, credenciales o grabaciones de terceros.
- Mantén los cálculos de tiempo, audio y composición en `src/core`. Reserva `src/ui` para la interacción y `src/app` para la sesión. Consulta la [arquitectura](docs/ARCHITECTURE.md).
- Añade textos de interfaz en español e inglés. Verifica el foco, el acceso por teclado, los temas claro y oscuro y que escribir en un campo no active atajos.
- Si cambias el modelo, actualiza tipos, valores iniciales, validación y [especificación del archivo](docs/PROJECT_FORMAT.md). Los cambios incompatibles necesitan versión, migración y pruebas de lectura de copias anteriores.
- Si agregas un efecto o una transición, prueba el monitor y el archivo final con una muestra que haga visible la diferencia. Para cambios de audio, mide la señal, los canales y la duración. Para edición temporal, cubre ambos extremos, pistas bloqueadas y operaciones inválidas.

## Verificar antes de enviar

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
node tests/rendering/canvas.mjs
```

En Linux puedes instalar las bibliotecas del sistema que requiere Playwright mediante `npx playwright install --with-deps chromium`. El servidor de pruebas publica la compilación en `/motion-studio/`. Comprueba que las rutas funcionen allí, incluidas las de trabajadores, fuentes e iconos. Sigue la [guía de pruebas](docs/TESTING.md) y separa resultados medidos de objetivos pendientes.

En cambios de dependencias incluye `package-lock.json`, revisa licencias y regenera los avisos con `node scripts/notices.mjs`. Al modificar FFmpeg, comprueba además sus fuentes y huellas. **Cada compilación destinada a redistribución requiere ejecutar `node scripts/ffmpeg-sources.mjs` después de `npm run build`**. Conserva los archivos generados en el artefacto de publicación. Consulta [despliegue](docs/DEPLOYMENT.md).

## Solicitud de incorporación

Describe el problema, el cambio y las limitaciones conocidas. Indica qué pruebas ejecutaste, en qué navegadores y con qué resultados. Agrega capturas de la interfaz o evidencia de salida cuando ayuden a revisar el cambio. Actualiza las guías afectadas y el [historial de cambios](CHANGELOG.md).

Revisa `git diff` y `git status` antes de subir la rama. Excluye `node_modules`, `dist`, archivos temporales y datos personales. El flujo de solicitudes de incorporación verifica la aplicación. La publicación está reservada a la rama principal configurada para Pages.
