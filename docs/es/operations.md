# Consultar el trabajo sin iniciar agentes

[Inicio](../../README.es.md) · [Documentación](index.md) · [English](../en/operations.md)

Utiliza el coordinador para entender el siguiente paso. Los comandos siguientes consultan el trabajo registrado; no llaman a ningún modelo. Sustituye las rutas y los identificadores de iniciativa por valores existentes. No inicializan un repositorio ni crean un plan.

## Dónde está cada referencia

Esta página recoge lo que haces a diario. El detalle de cada herramienta está en una página propia; abre la que corresponda a lo que necesitas.

| Página | Léela para |
| --- | --- |
| [Guardas](guards.md) | se ha rechazado un comando, un despacho, un commit o una escritura |
| [Despachar roles](dispatch.md) | delegar un rol, esperarlo o ejecutar varios workers |
| [Revisión](review.md) | preparar una revisión, capturas visuales, misses de revisión o aceptación delegada |
| [Verificación y CI](verification.md) | ejecutar comprobaciones, leer la CI o esperar una ejecución |
| [Integración](integration.md) | la puerta de integración, el flujo de un trabajo o su fusión |
| [Registros](records.md) | escribir o corregir un registro |
| [Estado y consumo](status-and-usage.md) | una instantánea del trabajo o cifras de tokens y coste |
| [Proyectos](projects.md) | varios proyectos, versiones instaladas o encargar una tarea |
| [Avisos de sesión y actualización del índice](session-reminders.md) | la compactación, los avisos de la línea de estado o un índice desfasado |

## Trabajo normal con delegación del host

Las tareas ordinarias nuevas delegan los roles compartidos de isSWF mediante `isswf dispatch` (`node <factory-root>/tools/isswf-dispatch.mjs`) en Pi o Claude Code. Todo worker, revisor, investigador y planificador pasa por esa única vía; los hooks y extensiones del host rechazan un despacho directo con la herramienta `Agent` o `subagent` a un rol de isSWF, una llamada directa a `acpx` y los lanzadores retirados. Consulta la configuración y los límites en [compatibilidad de los hosts](../host-portability.md) y el comando en [despachar roles con isswf dispatch](dispatch.md#despachar-roles-con-isswf-dispatch). Configura el modelo y el esfuerzo en `<directorio de estado>/dispatch-selection.json`, como modelos fijos o como una [elección automática](guards.md#guarda-de-despacho) según el tamaño y el tipo de cada trabajo, no en el archivo de rutas del ejecutor heredado. Si falta la instalación fijada de acpx, hace falta decidir su instalación, no construir otro supervisor.

El coordinador proporciona el alcance, el directorio de trabajo, el presupuesto y las comprobaciones, y verifica el cambio real. Para trabajos largos, ejecuta `isswf dispatch` en segundo plano cuando el shell lo admita; el coordinador comunica el `dispatchId` y el directorio de registro reales de su resultado JSON y consume ese resultado antes de realizar acciones dependientes. La CI prolongada utiliza un aviso de finalización verificado o una única consulta diferida y acotada; nunca un `watch` repetitivo, un bucle de sondeo ni sondeos del modelo. Los resultados duplicados o desfasados requieren reconciliación, no repetir acciones. Esta vía no necesita un ejecutable compilado de la fábrica, un archivo externo de permisos ni un almacén de capacidad; `isswf dispatch` usa la instalación fijada de acpx. Windows y Linux son destinos previstos; informa por separado de las evidencias reales de cada host y plataforma. No reclasifiques encargos interrumpidos del runtime como tareas nuevas para eludir sus reservas. Los comandos siguientes siguen disponibles para consultar el trabajo heredado registrado.

## El flujo de una iniciativa

1. Di al coordinador lo que quieres. Escribe el plan y un brief para cada trabajo, y hace commit de ellos ([registros](records.md)).
2. El coordinador despacha un worker para cada trabajo ([despachar roles](dispatch.md)).
3. Las comprobaciones del proyecto se ejecutan sobre el commit del trabajo ([verificación](verification.md)).
4. El flujo del trabajo decide si hace falta una revisión independiente ([flujo de un trabajo](integration.md#flujo-de-un-trabajo), [revisión](review.md)).
5. Por defecto, cada trabajo aceptado se fusiona en `initiative/<ID>` y la iniciativa abre un único pull request ([integración de un trabajo](integration.md#integración-de-un-trabajo)). Iniciar una iniciativa cubre fusionar su trabajo en la rama base con la CI en verde; iniciar un solo trabajo o una sola funcionalidad no.

Cuando se abre ese pull request, y otra vez al cerrar la iniciativa, el coordinador te dice en pocas líneas qué mirar tú: qué es más difícil de deshacer, cómo se comprobó, qué no se comprobó y qué se decidió sin ti. Las mismas líneas abren la descripción del pull request. El merge no espera tu respuesta cuando tu inicio ya lo cubre, así que di al empezar si quieres aprobarlo tú.

Para ver en qué punto está el trabajo, usa los comandos de [Desde el código fuente](#desde-el-código-fuente) o la [instantánea de iniciativas](status-and-usage.md#instantánea-de-iniciativas).

## Desde el código fuente

Ejecuta desde la raíz del repositorio de isSWF:

```bash
node tools/isswf-status.mjs --project /absolute/project --initiative I0001
node tools/isswf-snapshot.mjs --project /absolute/project
```

El primer comando lee el plan de una iniciativa y sus registros de apoyo. Termina con código 1, con el mismo JSON, cuando el plan no es válido o cambia mientras se lee (`reason: invalid-or-changing-plan`, con `planError` cuando el analizador indica dónde); cualquier otro resultado, incluido `unreadable-or-unsafe-plan`, termina con 0, porque ese resultado puede deberse al entorno (por ejemplo, un proyecto que no es la raíz de Git) y no al plan. El segundo muestra una instantánea JSON de todas las iniciativas abiertas; consulta [instantánea de iniciativas](status-and-usage.md#instantánea-de-iniciativas).

Añade `--next` a `isswf-status` para imprimir solo el trabajo que toca empezar: el primer trabajo pendiente cuyas dependencias estén todas en `completed` (`eligible`), o el motivo de que no haya ninguno (`awaiting-human`, `in-flight`, `blocked`, `waiting-on-dependencies` o `none`) con los trabajos implicados. Solo lee el estado declarado en el plan y no autoriza ninguna ejecución. Las dos formas imprimen también `retrospectivePending`: las iniciativas del mismo directorio de estado cuyos trabajos están todos en `completed` y cuyo `## Decisions` del plan no tiene ninguna de las tres líneas de retrospectiva de la referencia de cierre del coordinador (`Operator <fecha>: retrospective skipped at close.`, `Operator <fecha>: retrospective accepted.` o `Coordinator <fecha>: retrospective skipped at close (no answer).`). El panel de iniciativas las lista bajo las iniciativas no activas con "falta la línea de retrospectiva", la [vista de Pi](installation.md#iniciativas-en-pi) después de las iniciativas y el panel del director bajo su proyecto. El archivo opcional `<state>/retrospective.json`, `{ "schemaVersion": 1, "from": <n> }`, fija el primer número de iniciativa al que se aplica la regla; sin él, o si no tiene esa forma, cuenta toda iniciativa cerrada. La [configuración](../../.agents/skills/isswf-setup/SKILL.md) pide ese número al operador cuando el proyecto tiene iniciativas cerradas y no hay archivo, y lo escribe solo a partir de la respuesta. Las dos formas imprimen también `retrospectiveCutoff`: el valor `from` del archivo, o `null` si no fija ninguno. Con tres o más iniciativas en `retrospectivePending` y sin corte, los paneles terminan el resumen con una pista que nombra el archivo (`· set "from" in .factory/retrospective.json`). Este repositorio fija `103`: las iniciativas anteriores cerraron antes de que el coordinador registrara esa respuesta.

Sin `--initiative` (`node tools/isswf-status.mjs --project /absolute/project`), `isswf-status` lista las propuestas abiertas de todas las iniciativas: los elementos de `## Proposals` que no registran una decisión en las formas que acepta la [puerta de cierre](guards.md#guarda-de-commits-de-planes). El JSON tiene `status` (`observed`; `absent` sin directorio `initiatives/`; `unknown` con `reason: unreadable-or-unsafe-state`), `initiatives` (en orden numérico, solo las que tienen algún elemento abierto, cada una con `initiative`, `path` y `proposals` como `{ line, text }`, donde `line` es la primera línea del elemento en el plan) y `unreadable` (las iniciativas cuyo plan no se puede leer de forma segura). Termina con 0 en todos los casos. El texto de cada elemento es texto del plan copiado tal cual. `--next` sigue necesitando `--initiative`.

## Desde una instalación preparada

Aquí, `RELEASE` representa la ruta absoluta de un paquete ya preparado y de confianza, como la carpeta de una [versión descomprimida](installation.md#descargar-una-versión-publicada). No es una dirección de descarga.

En Windows, utiliza `bin/isswf.exe`. Para una release Node heredada conservada, sigue su guía de instalación y su requisito de Node. Estos comandos no demuestran soporte nativo de mutaciones ni aislamiento fuera de Linux.

```bash
RELEASE/bin/isswf inspect --project /absolute/project
RELEASE/bin/isswf locate --project /absolute/project
RELEASE/bin/isswf exec --project /absolute/project -- isswf-status --initiative I0001
```

`inspect` muestra información de instalación y migración sin modificar el proyecto ni el almacén. Su lista `blockers` incluye los intentos heredados abiertos, cada uno con la versión fijada original con la que hay que reconciliarlo antes de migrar. `locate` verifica y localiza el runtime conservado que se ha seleccionado. `exec` utiliza el runtime fijado para ese proyecto, no necesariamente el paquete global más reciente. Si falta el código conservado o está dañado, la operación se bloquea.

## Cuando una guarda rechaza algo

Lee el rechazo: dice qué se ha rechazado y por qué. Después lee la sección de la guarda y resuelve la condición que nombra, en lugar de reescribir el comando para esquivarla. Una guarda es una regla de proceso, no un entorno aislado.

- [Despacho](guards.md#guarda-de-despacho): no ha empezado la delegación de un rol.
- [Comandos de shell](guards.md#guarda-de-comandos-de-shell): se ha rechazado un comando, por ejemplo una descarga de paquetes o un bucle de espera.
- [Rama](guards.md#guarda-de-ramas) y [ubicación de registros](guards.md#guarda-de-ubicación-de-registros): un worker ha hecho commit o ha escrito fuera de su copia.
- [Commits de planes](guards.md#guarda-de-commits-de-planes): un commit del plan, de un brief o de un registro de cierre.
- [Pushes de registros](guards.md#guarda-de-pushes-de-registros): un push a la rama base.
- [Codegraph](guards.md#guarda-de-codegraph): una consulta a un índice que no puede responderla.
- [Commit de verificación](verification.md#guarda-de-commit-de-verificación): un commit que deja desactualizado el manifiesto de verificación.
- [Puerta de integración](integration.md#puerta-de-integración): una fusión, un push o un pull request sin sello.

## Interpretar el resultado

`awaiting-human` significa que hace falta una decisión concreta, ya sea durante la definición, la configuración, la aceptación o la integración de una PR. El registro debe indicar la pregunta y qué respuesta permite continuar; una pregunta de definición no necesita una entrega previa. `blocked` describe una condición técnica pendiente de resolver, no necesariamente una petición de aprobación. Las notas registradas antes no aplican esas decisiones; el coordinador reconcilia tu instrucción real.

El estado de un plan describe trabajo registrado; no es una señal de actividad ni una consulta reciente a GitHub. Las evidencias ausentes o incoherentes siguen siendo desconocidas. Que un worker termine no demuestra revisión independiente, aceptación del operador, publicación ni merge.

Antes de reintentar un trabajo interrumpido, comprueba la identidad real de sus procesos y los archivos parciales. No liberes reservas, cambies de almacén ni inventes otro identificador para eludir un escritor sin reconciliar. Las herramientas de ejecución necesitan sus propios datos exactos, comprobaciones de modelo y presupuesto y permisos vigentes. Ni el comando de estado ni esta guía los conceden.

Para instalar o recuperar una instalación, consulta [instalación](installation.md). Los registros duraderos se describen en el contrato en inglés de [registros duraderos](../durable-work.md). El ejecutor heredado ya no se distribuye: un intento heredado existente se concilia con su runtime fijado original antes de migrar el proyecto, y ese runtime conserva sus propios contratos. Son contratos de implementación, no una lista de primeros pasos ni un permiso para repetir ejecuciones antiguas.
