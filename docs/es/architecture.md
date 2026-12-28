# Dónde está cada cosa

[Inicio](../../README.es.md) · [Documentación](index.md) · [English](../en/architecture.md)

Esta guía describe la estructura actual del código, no una arquitectura propuesta. Para comprobar qué está implementado, empieza por el código y las pruebas. Un plan, una demostración antigua o una respuesta satisfactoria de un modelo no demuestran el comportamiento actual.

## Instrucciones e integraciones

Las instrucciones compartidas están en `.agents/skills/` y `.agents/roles/`. Las referencias de los roles explican cómo investigar, implementar, comprobar y revisar trabajos. Se utilizan cuando corresponden, no como una secuencia obligatoria.

El flujo normal de desarrollo delega todos los roles compartidos de isSWF mediante `isswf dispatch` (`tools/isswf-dispatch.mjs`) sobre la instalación fijada de acpx en Windows y Linux, para Pi y Claude Code. Los hooks y extensiones de guarda del host refuerzan esa única vía al rechazar un despacho directo de rol con la herramienta `Agent` o `subagent`, `acpx` directo y los lanzadores retirados. isSWF aporta la metodología, no un supervisor de procesos ni un aislamiento equivalente entre hosts. Los perfiles de Pi están en `.agents/hosts/pi/agents/`; los de Claude están en `.agents/hosts/claude/agents/`. Consulta la configuración y los límites de verificación observados en [compatibilidad de los hosts](../host-portability.md).

Pi descubre las skills declaradas en `package.json`. Las carpetas `skills/` y `.claude-plugin/` adaptan las instrucciones compartidas a Claude Code. No deben mantener otra copia de la metodología. Un archivo de rol describe responsabilidades; no es un agente en ejecución ni un permiso para ejecutar.

## Herramientas ejecutables

Estas herramientas empaquetan la fábrica, gestionan la instalación de un proyecto y leen o preparan sus registros. No son requisitos de las tareas nuevas con delegación del host, que las ejecuta el propio host. Las herramientas del ejecutor heredado ya no se distribuyen; un proyecto con intentos heredados los concilia con su runtime fijado original antes de migrar, y la protección de migración del lanzador carga los módulos de efectos y recuperación de ese runtime.

| Área | Código |
| --- | --- |
| Preparar y verificar un paquete | `tools/build-release.mjs`, `tools/bun-release.mjs`, `tools/release-source.mjs`, `tools/factory-package.mjs` |
| Inicializar, seleccionar, actualizar y recuperar la instalación de un proyecto | `tools/isswf.mjs`, `tools/project-state.mjs`, `tools/state-migration.mjs` |
| Preparar planes y recibir issues | `tools/isswf-plan.mjs`, `tools/isswf-plan-core.mjs`, `tools/isswf-plan-edit.mjs`, `tools/isswf-plan-edit-core.mjs`, `tools/isswf-intake.mjs` |
| Crear registros de intento y de revisión | `tools/isswf-record-new.mjs`, `tools/isswf-record-new-core.mjs` |
| Registrar los proyectos con una configuración de isSWF | `tools/isswf-projects.mjs` |
| Encargar una tarea concedida al coordinador de un proyecto, informar de sus sesiones y pasar los mensajes del operador a una en curso | `tools/isswf-director.mjs`, `tools/isswf-director-mailbox-core.mjs`, `tools/isswf-director-mailbox-claude-hook.mjs`, `tools/isswf-director-mailbox-pi-extension.mjs` |
| Delegar un rol en Claude o Pi mediante la vía fijada de acpx | `tools/isswf-dispatch.mjs`, `tools/isswf-dispatch-core.mjs`, `tools/isswf-claude-acp-wrapper.mjs`, `tools/isswf-dispatch-guard-core.mjs` |
| Ejecutar las comprobaciones de verificación aprobadas e imprimir la tabla de comprobaciones | `tools/isswf-verify.mjs` |
| Dar al revisor el diff exacto y comprobar que todo commit está revisado | `tools/isswf-handoff.mjs`, `tools/isswf-review-prepare.mjs`, `tools/isswf-handoff-core.mjs`, `tools/isswf-dispatch-guard-core.mjs`, `tools/check-quality.mjs` |
| Leer registros | `tools/isswf-status.mjs`, `tools/isswf-proposals-core.mjs`, `tools/isswf-snapshot.mjs`, `tools/isswf-snapshot-core.mjs`, `tools/isswf-record-check.mjs`, `tools/isswf-record-check-core.mjs`, `tools/isswf-record-guard-core.mjs`, `tools/isswf-record-guard-pi-extension.mjs`, `tools/isswf-run-usage-core.mjs`, `tools/isswf-run-waste.mjs`, `tools/isswf-run-waste-core.mjs`, `tools/isswf-prices.mjs`, `tools/isswf-response.mjs` |
| Rechazar un despacho directo de rol y validar una tarea de rol despachada | `tools/isswf-dispatch-guard-core.mjs`, `tools/isswf-dispatch-guard-pi-extension.mjs`, `hooks/register.tsx` |
| Comprobar que Engram y Codegraph instalados están configurados para el host elegido y escribir la identidad de proyecto de Engram | `tools/isswf-memory-check-core.mjs`, `tools/isswf-memory-check.mjs` |
| Reconstruir un índice de Codegraph desactualizado del checkout primario al activar el coordinador | `tools/isswf-codegraph-refresh.mjs` |
| Leer una vez el estado del CI de un pull request para su cabeza exacta | `tools/isswf-ci-state-core.mjs`, `tools/isswf-ci-state.mjs` |
| Esperar a registros de dispatch y archivos de resultado de nivel dentro de un tiempo límite | `tools/isswf-wait-core.mjs`, `tools/isswf-wait.mjs` |
| Borrar las carpetas temporales antiguas que dejaron las ejecuciones interrumpidas | `tools/isswf-temp-clean.mjs` |
| Decir qué flujo sigue un trabajo y cuál es su siguiente paso | `tools/isswf-flow.mjs`, `tools/isswf-flow-core.mjs` |
| Integrar un trabajo revisado y derivar el estado de su ciclo de entrega | `tools/isswf-delivery-core.mjs`, `tools/isswf-integrate.mjs` |
| Rechazar un comando de shell que espera al CI, adquiere paquetes o usa una vía de delegación retirada | `tools/isswf-command-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-claude-guard-hook.mjs`, `hooks/register.tsx` |
| Conservar la asignación del coordinador durante una compactación | `tools/isswf-compaction-core.mjs`, `tools/isswf-compaction-pi-extension.mjs`, `hooks/register.tsx` |
| Mostrar un resumen compacto de iniciativas bajo el editor de Pi | `tools/isswf-initiatives-pi-extension.mjs`, `tools/isswf-snapshot-core.mjs` |
| Mostrar cada proyecto inventariado en un panel del director en ambos hosts | `tools/isswf-director-pane-core.mjs`, `hooks/register.tsx`, `tools/isswf-initiatives-pi-extension.mjs` |
| Avisar al terminar un turno de un trabajo en curso con brief confirmado y sin lanzamiento | `tools/isswf-undispatched-core.mjs`, `tools/isswf-compaction-pi-extension.mjs`, `hooks/register.tsx` |
| Rechazar un `git commit` en una rama que la sesión no seleccionó | `tools/isswf-branch-guard-core.mjs`, `tools/isswf-command-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `tools/isswf-claude-guard-hook.mjs`, `hooks/register.tsx` |
| Rechazar una exploración de Codegraph en un worktree enlazado | `tools/isswf-codegraph-guard-core.mjs`, `tools/isswf-command-guard-pi-extension.mjs`, `hooks/register.tsx` |

Estas herramientas tienen contratos distintos. No des por hecho que los comandos, modelos compatibles, recuperación o permisos de un rol se aplican a otro.

El compilador de releases integra las entradas de herramientas en un ejecutable Bun y proporciona a cada módulo su identidad original y las rutas de la raíz del paquete. Los archivos fuente se conservan como procedencia verificada. El desarrollo fuente sigue ejecutándose con Node.js.

## Registros del proyecto y datos privados

Los repositorios nuevos utilizan `.isswf/`. Los existentes pueden seguir utilizando `.factory/` hasta una migración explícita. `tools/project-state.mjs` selecciona la carpeta de estado y rechaza que coexistan ambas de forma ambigua. No renombres referencias históricas para que parezcan registros nuevos.

Los planes, briefs y revisiones describen el trabajo. La referencia de instalación selecciona su runtime. Los recibos Bun de formato 2 separan la identidad portable del código y motor del hash del artefacto nativo verificado localmente. Las identidades y almacenes de formato 1 siguen siendo válidos. Los almacenes privados conservan los registros de ejecución y el código exacto de las versiones separados de los archivos compartidos del proyecto. Un estado guardado no demuestra que haya un proceso vivo.

En el repositorio de desarrollo, `.factory/templates/` contiene plantillas de registros que se distribuyen mediante listas explícitas de archivos. Sus iniciativas son registros del proyecto, no contenido del paquete.

## Pruebas y documentación

`tests/` contiene las comprobaciones JavaScript portables y las pruebas históricas. `tooling/quality/` contiene las herramientas de análisis estático, con versiones fijadas y exclusivas del desarrollo. `.github/workflows/quality.yml` ejecuta las comprobaciones portables, el lint y la detección de código sin utilizar. Las pruebas temporales y copias privadas van en `tooling/.local/`, excluida de Git, no en el paquete instalado.

[Desarrollo](development.md) explica cómo ejecutar las comprobaciones. [El glosario](../../GLOSSARY.es.md) define los términos del producto.
