# Trabajar en isSWF

[Inicio](../../README.es.md) · [English](../en/development.md)

Esta página es para modificar la propia factoría. Si quieres utilizarla en otro proyecto, empieza por la [instalación](installation.md).

## Localizar el código relevante

| Ubicación | Contenido |
| --- | --- |
| `.agents/skills/` | Instrucciones compartidas de configuración, coordinación y triage exclusivo del código fuente. |
| `.agents/roles/` | Responsabilidades de los agentes y referencias de apoyo. |
| `tools/` | Herramientas ejecutables de la factoría. |
| `skills/`, `.claude-plugin/` | Archivos de integración con Claude Code. |
| `tests/`, `tooling/` | Comprobaciones de desarrollo y herramientas de mantenimiento. |
| `docs/en/`, `docs/es/` | Guías vigentes de uso y desarrollo con contenido equivalente. |
| Raíz de `docs/` | Recursos técnicos estables en inglés. |

El repositorio de desarrollo puede conservar sus propios registros en la carpeta heredada `.factory/`. Eso no es motivo para migrarlos como parte de un cambio de código o documentación que no tenga relación.

Lee [AGENTS.md](../../AGENTS.md) antes de hacer cambios. Mantén el alcance acotado y conserva las modificaciones previas del operador.

## Preparar una versión local

Si tienes acceso al repositorio, obtén el código fuente:

```bash
git clone https://github.com/iseoane/isSWF.git
cd isSWF
```

El archivo `.gitattributes` del repositorio mantiene los archivos de texto con LF en Windows y Linux, incluso con `core.autocrlf=true`; los archivos detectados como binarios no cambian. Así se conservan las comprobaciones exactas entre los bytes del runtime y Git y las cabeceras de los recursos. No normalices los bytes durante la verificación de integridad ni desactives sus comprobaciones. Añadir los atributos no reescribe una copia de trabajo existente: si un checkout anterior conserva archivos del runtime con CRLF, guarda el trabajo local y utiliza un clon nuevo de una revisión que contenga esta política. No restablezcas por la fuerza un checkout con cambios ni modifiques la configuración global de Git para ocultar la discrepancia.

Mantén el desarrollo fuente con Node.js y `.mjs`. Instala un compilador Bun de confianza solo para construir releases. Bun 1.4.3 es el compilador probado localmente. El generador usa Bun por defecto; `--runtime node` conserva el formato original para datos de prueba de desarrollo. Elige un commit que contenga las herramientas completas de distribución. El generador lee ese commit, no los cambios sin commit. Si el trabajo de instalación aún no está guardado en un commit de tu copia, no esperes encontrarlo en el commit anterior.

Sustituye `FULL_COMMIT_SHA` por el SHA completo del commit y utiliza una carpeta de salida que no exista, fuera del repositorio fuente:

```bash
node tools/build-release.mjs --source "$PWD" --revision FULL_COMMIT_SHA --output /path/to/isswf-release --runtime bun
```

Esa carpeta es la que utilizan los [comandos de instalación](installation.md). Prepararla no publica nada en npm, registra un marketplace ni cambia la versión de otro proyecto. El SHA identifica el código elegido; instalar la carpeta preparada no crea una nueva revisión del código fuente.

El compilador activa `--compile-autoload-package-json` para que las tareas generadas puedan resolver la entrada del SDK existente del host y las exportaciones de sus dependencias transitivas. Esto no incorpora ni instala ese SDK. El ejecutable también resuelve las rutas relativas de tareas `.mjs` desde el directorio de trabajo.

Usa `--target` para seleccionar un artefacto separado de Linux, macOS o Windows. La matriz nativa verifica un flujo de mutación instalado y acotado en Linux y Windows: inicializar un proyecto, invocar el planificador fijado para preparar/repetir un plan y rechazar un bloqueo de escritura incierto sin cambiar bytes protegidos. Esto no demuestra soporte completo de migración/recuperación ni de ejecución/aislamiento de trabajadores en Windows.

La [guía técnica de instalación](../installation.md), en inglés, explica cómo crear los paquetes y qué comprobaciones exactas se realizan.

## Controles de calidad

Utiliza Node.js 24 o posterior con npm y Git. Ejecuta las comprobaciones portables desde la raíz del repositorio:

```bash
node tools/check-quality.mjs
```
La comprobación portable incluye `node tooling/quality/check-docs.mjs`: comprueba los espejos de las guías vigentes, los enlaces locales, la cobertura de secciones y que los ejemplos de shell sean idénticos. También rechaza procedimientos de auditoría obsoletos copiados en las guías técnicas vigentes. No demuestra la calidad de la traducción ni ejecuta los ejemplos.

La comprobación ejecuta sus scripts de prueba de forma concurrente, `max(1, min(4, availableParallelism() - 1))` a la vez por defecto. Define `ISSWF_CHECK_CONCURRENCY` con un entero positivo para cambiarlo (cualquier otro valor es un error); `1` los ejecuta uno a uno en el orden de la tabla. Un script que falla no detiene a los demás scripts del grupo de pruebas: la ejecución lista cada script fallido con su salida y termina con código distinto de cero. Un fallo de la comprobación de pruebas sin ejecutar o de la pasada de sintaxis sigue deteniendo la ejecución antes del grupo.

Una prueba no deja nada en la carpeta temporal, tampoco cuando falla. La comprobación da a cada script una carpeta temporal propia (`TMPDIR`, `TEMP` y `TMP`) y falla cuando queda algo en ella, nombrando el script y como máximo cinco entradas; el fallo propio del script se informa primero. Un script que agota su timeout no puede limpiar, así que también puede aparecer. La comprobación elimina estas carpetas al terminar la ejecución. No ve lo que una prueba escribe en una ruta fija, y los pasos de CI que arrancan pruebas sin este ejecutor no tienen esta comprobación.

Cada script se ejecuta con un pequeño precargado (`tooling/quality/spawn-counter.mjs`, pasado mediante `NODE_OPTIONS` para que lo hereden los procesos Node anidados) que cuenta cada proceso que lanza el árbol del script. El JSON final incluye un objeto `scripts` con, por script, `ms`, `spawns`, `budget` y `timeoutShare` (tiempo transcurrido entre el timeout propio del script) y una lista `warnings`. `tooling/quality/test-budgets.json` asigna a cada script de `tests/` su máximo de procesos lanzados: un número, o `{ "win32": n, "linux": n }` cuando la cuenta difiere por plataforma (macOS usa el valor `linux`). Las demás tareas, como `tools/isswf-handoff.mjs coverage`, cuya cuenta depende del historial de Git, informan `spawns` con presupuesto `null` y no tienen presupuesto. Un script con presupuesto falla cuando supera su presupuesto en más de un 10 % o 5 procesos, lo que sea mayor, y cuando no tiene entrada; el mensaje indica el script, su cuenta y su presupuesto. Para bajar un presupuesto se edita su línea, y para un script nuevo se añade la cuenta observada. Un script por encima del 50 % de su timeout aparece en `warnings`; por encima del 80 % la ejecución falla aunque el script haya pasado. Define `ISSWF_CHECK_BUDGETS=off` para convertir esos fallos en avisos mientras exploras en local (cualquier otro valor es un error); El workflow Quality nunca lo define; el workflow manual de medición (`measure-check-quality.yml`) lo define como `off`. Los presupuestos `win32` de `tests/bun-release.mjs` y `tests/bun-release-legacy.mjs` son sus cuentas sin Bun; con `ISSWF_TEST_BUN` definido en Windows ambos lanzan muchos más procesos y los superan. Todos los scripts tienen el mismo límite, 900 s en Windows y 60 s en el resto, en `tools/check-quality.mjs` y en `tools/check-test-budgets.mjs`, de modo que una proporción de timeout significa lo mismo en ambos; ningún script tiene un límite propio. El recuento cubre los lanzamientos de `child_process` de Node, así que un proceso lanzado de otra forma, o desde un hijo que reemplaza `NODE_OPTIONS`, no se cuenta.

El tier de job del runner de verificación aprueba un check `test-budgets` cuyos `covers` incluyen `tests/`, `tooling/quality/test-budgets.json`, `tooling/quality/test-budgets.mjs`, `tooling/quality/spawn-counter.mjs` y `tools/`, así que un test, una herramienta o un fichero de presupuestos modificado ejecuta `node tools/check-test-budgets.mjs` y un cambio solo de documentación no lo selecciona. Ese comando mide los scripts de prueba de primer nivel modificados desde la base de merge con `origin/<isswf.baseBranch>` (`origin/main` por defecto) que tienen entrada de presupuesto o que la ejecución de calidad lista en su tabla de tests, incluido un test modificado de la tabla que no tiene entrada, que falla por no tener entrada en el fichero de presupuestos. Un test solo de CI fuera de la tabla y sin entrada de presupuesto, y una ruta borrada o renombrada, no se miden. Cuando cambió el fichero de presupuestos, mide además los scripts cuya entrada, para cualquiera de las dos plataformas, es nueva o distinta de la que había en la base de merge; una entrada borrada no mide nada por sí sola. Mide todos los scripts con presupuesto que existen en HEAD cuando no se puede leer o interpretar esa base o su versión del fichero de presupuestos, o cuando cambió el precargado de recuento, la regla de presupuestos, el propio comando o un fichero bajo `tests/support/`. Aplica la misma regla y tolerancia que la ejecución anterior. No lanza un script que no seleccionó: ese presupuesto se juzga por el recuento de su fila, cuando la ejecución lo tiene (más abajo), y con `node tools/check-quality.mjs`, que mide todos los presupuestos; pasa `--all` después de la ruta del proyecto (`node tools/check-test-budgets.mjs . --all`) para medir todos los scripts con presupuesto. Ejecuta los scripts seleccionados con el mismo grupo de workers y el mismo `ISSWF_CHECK_CONCURRENCY` que la ejecución anterior, e informa un script que no pasa en lugar de juzgar su presupuesto.

La fila `test-budgets` tiene `counts: tooling/quality/spawn-counter.mjs` y va después de todas las demás filas de job, así que en una ejecución de tier las filas anteriores se cuentan mientras se ejecutan ([recuentos de procesos](verification.md#recuentos-de-procesos-para-una-comprobación)). Un script seleccionado cuya fila ejecutó `node tests/<nombre>.mjs .`, pasó y dejó un registro se juzga por ese recuento, con la proporción de tiempo calculada sobre el `timeoutSeconds` de la fila, y no se ejecuta otra vez; la salida nombra esos scripts en `fromRows`. Los demás scripts seleccionados se ejecutan como se describe arriba, entre ellos el de una fila que falló o agotó su tiempo. Un script con presupuesto que no fue seleccionado y tiene una fila así, que pasó, se juzga solo por el recuento de procesos de la fila: su proporción de tiempo se informa y no se juzga, y la salida lo nombra en `countOnly`. Así, un tier informa de un test que lanza más procesos por un cambio en una herramienta, aunque no hayan cambiado ni el test ni su presupuesto. `--all`, `--only test-budgets` y una ejecución del comando a mano no tienen recuentos y miden cada script seleccionado. El contador escribe una línea `start` al cargarse, así que un script que no lanza ningún proceso deja un registro que no está vacío. Las filas de `.factory/verification.json` van de la más lenta a la más rápida según el tiempo medido, así que deja arriba una fila nueva que tarde mucho.

La fila `check-quality` tiene el mismo `counts`, así que el cierre de una iniciativa no ejecuta un test dos veces. En una ejecución así, el contador da además a cada fila lo que la comprobación completa da a un script: una carpeta temporal propia y ningún ajuste de Git de la máquina. La comprobación completa no repite un script cuya fila ejecutó `node <script>` o `node <script> .`, pasó, dejó un registro y no dejó nada en esa carpeta. Su recuento de procesos se sigue juzgando y su tiempo no, porque la fila se ejecutó junto a otras. El informe nombra esos scripts en `fromRows`. Cualquier otro script se ejecuta otra vez, así que una fila que dejó algo falla ahí con los nombres de lo que dejó. Una ejecución de `node tools/check-quality.mjs` a mano, y CI, ejecutan todos los scripts.

La comprobación de cobertura de revisión (`tools/isswf-handoff.mjs coverage`) hace fallar `check-quality` solo con `ISSWF_COVERAGE=enforce`. La CI lo establece en los pushes a `main` y `ci/**` y en las pull requests listas para revisión, y se vuelve a ejecutar con `ready_for_review`; una pull request en borrador y una ejecución local lo dejan sin establecer (o vacío), de modo que los commits sin revisar se muestran como aviso y la ejecución pasa. Cualquier otro valor es un error. Un fallo de la propia herramienta de cobertura hace fallar la ejecución en ambos modos. La guarda del push y `isswf-integrate` siempre exigen la cobertura.

Para verificar un cambio en local, ejecuta las pruebas específicas del comportamiento modificado (`node tests/<name>.mjs .`) y `node tooling/quality/check-docs.mjs`. Ejecuta el `node tools/check-quality.mjs` completo, que incluye `tests/release-package.mjs`, una vez por iniciativa en su commit de cierre, y antes solo cuando el cambio afecta al empaquetado: `tools/build-release.mjs`, `tools/factory-package.mjs`, `tools/bun-release.mjs`, `tools/release-source.mjs`, `package.json`, los manifiestos de plugins o archivos distribuidos nuevos, renombrados o eliminados. CI ejecuta la comprobación completa en cada pull request que cambie algo más que documentación y registros de iniciativa (consulta «Pull requests solo de documentación»), así que un fallo de empaquetado causado por cualquier otro cambio sigue bloqueando la entrega. Una ejecución local que omite la comprobación completa debe indicarlo en su informe.

Un cambio en un contrato documentado añade su enunciado antiguo a `tooling/quality/stale-statements.json` en el mismo cambio (`phrase`, `regex` y `scope` como glob opcionales, `reason`, `since`). `node tests/stale-statements.mjs .` busca después cada frase de la lista, tras normalizar CRLF, en todos los textos que el paquete puede distribuir, tal como los selecciona `packagedFileSet` en `tools/factory-package.mjs`, y en las skills exclusivas del proyecto de `.claude/skills/` y `.pi/skills/`; `check-docs` aplica la misma lista a las guías que lee: `docs/*.md`, `docs/en/*.md`, `docs/es/*.md` y las páginas bilingües de la raíz, como `README.md`. También busca en la página de entrada `docs/workflow-index.html` y en los datos de los diagramas de `docs/diagrams/`. Un scope `docs/**` alcanza las guías en ambos idiomas; `docs/*.md` alcanza solo los archivos situados directamente en `docs/`. `regex` es un indicador booleano (la frase pasa a ser una expresión regular), `scope` es un glob de rutas y la comparación ignora mayúsculas y minúsculas. Solo encuentra un enunciado escrito como indica la entrada: una paráfrasis del comportamiento antiguo no se detecta.

Cuando un brief selecciona TDD, cada commit RED de comportamiento contiene solo la prueba y falla intencionadamente; el siguiente commit GREEN contiene el cambio que la supera. Si `git bisect` llega a un commit RED, usa `git bisect skip`, ya que se espera que ese commit falle. Un fallo de sintaxis o de configuración de la prueba no es un resultado RED válido.

Los comandos Git que lanzan los hooks, las guardas, el panel y sus ejecutores establecen `GIT_OPTIONAL_LOCKS=0` (el hook de Claude, cuya llamada de proceso no admite aquí un entorno, pasa `--no-optional-locks`), de modo que una lectura nunca toma `index.lock` mientras alguien hace commit; `node tests/git-optional-locks.mjs .` falla ante un proceso Git de esas fuentes que no establece ninguno de los dos. Una prueba crea su repositorio de fixture con `initRepository` o `cloneRepository` de `tests/support/git-fixture.mjs`, que desactiva `core.fsmonitor` en el repositorio nuevo, y `node tests/fixture-repositories.mjs .` falla ante una prueba que ejecuta `git init` o `git clone` directamente. Ambas se ejecutan en `tools/check-quality.mjs`, y el nivel job del ejecutor de verificación selecciona `fixture-repositories` ante cualquier cambio bajo `tests/`. Un `core.fsmonitor=true` global dejaría, si no, un `git fsmonitor--daemon` por fixture en ejecución. En Windows, este comando ejecuta la verificación del nivel de trabajo e informa, por ID de proceso, de cualquier daemon que no estuviera en ejecución antes y lo siga estando después; solo lista procesos y nunca detiene ninguno, y en otra plataforma imprime `not-applicable`:

```bash
node tooling/quality/fsmonitor-daemons.mjs --project /absolute/checkout
```

Ambos análisis son heurísticos y tienen límites conocidos. `tests/git-optional-locks.mjs` reconoce una llamada a Git solo como un comando `git` literal pasado a `execFile`, `execFileSync`, `spawn`, `spawnSync`, `run`, `runAsync` o `$.process.run`, y solo en las fuentes indicadas de hooks, guardas, panel, plan, intake, verify y record-check; no ve una llamada a Git mediante otro ejecutor ni con un ejecutable calculado. `tests/fixture-repositories.mjs` detecta un argumento `init` o `clone` entre comillas en la misma línea que un ejecutor con nombre tipo git, sh, run o command, así que no ve un repositorio creado con otra forma de línea.

`tooling/quality/fsmonitor-orphans.mjs` es una comprobación aparte. En Windows y Linux, lista, por ID de proceso, cualquier `git fsmonitor--daemon` cuyo worktree ya no existe y sale con 1 si encuentra alguno. Los coordinadores detienen un daemon con `git -C <worktree> fsmonitor--daemon stop` antes de `git worktree remove`; la guarda de comandos de shell no puede exigir ese orden porque ve un solo comando cada vez, así que este listado es la comprobación mecánica. Solo lee y nunca detiene un proceso. El directorio de trabajo del daemon no es su worktree en ninguna de las dos plataformas, así que la comprobación identifica su directorio Git por su punto de comunicación IPC: en Windows la tubería con nombre, en Linux el socket `fsmonitor--daemon.ipc` listado en `/proc/net/unix` y abierto en `/proc/<pid>/fd` del proceso. Un daemon de Linux con `fsmonitor.socketDir` no tiene ese socket y se informa como `unknown`, nunca como huérfano. Un daemon es huérfano cuando su directorio Git ya no existe o el archivo `gitdir` de un worktree enlazado nombra un checkout que ya no existe:

```bash
node tooling/quality/fsmonitor-orphans.mjs
```

Cuando Bun está disponible, la comprobación portable también construye e instala un paquete Bun real en directorios temporales. Prueba las exportaciones de paquetes externos similares a un SDK y sus dependencias transitivas, los scripts `.mjs` con rutas absolutas y relativas y el traspaso al binario fijado. Un segundo script, `tests/bun-release-legacy.mjs`, migra un proyecto de una release de Node al ejecutable Bun y revierte la migración. Sin Bun, ambas pruebas de artefacto indican SKIP. Asigna a `ISSWF_TEST_BUN` la ruta de un compilador para exigirlas. CI instala el compilador Bun fijado y exige las dos. En local, `ISSWF_TEST_BUN_TMPDIR` permite ubicar los datos de prueba binarios grandes en otro disco. Estos datos de prueba no ejecutan Claude ni proveedores reales.

CI también ejecuta una comprobación de host fuera de la comprobación portable: `tests/source-host-isolation.mjs`. Ejecútala en local con el mismo comando:

```bash
node tooling/quality/host-checks.mjs
```

El comando nunca instala dependencias ni construye la salida de plataforma. Imprime `SKIPPED` con el motivo cuando falta un requisito previo y termina con código distinto de cero solo si falla una comprobación que se ejecutó, de modo que un SKIPPED no equivale a un resultado correcto. La comprobación de aislamiento necesita las dependencias de `tooling/host-tests` (`npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund`) y que `ISSWF_PLATFORM_ROOT` apunte a una salida nueva de `tests/platform-package.mjs`.

La CI ejecuta las pruebas de hooks (`hooks/*.test.tsx`) en el job `platforms` (uno de los tres jobs en paralelo con matriz de Linux y Windows) en Linux y Windows, con la versión de Claude Code fijada por `tooling/host-tests`. La instalación bloqueada desactiva los scripts de ciclo de vida, así que el paso ejecuta el binario nativo del host a través de su paquete envoltorio en lugar del instalador:

```bash
node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .
```

El comando ejecuta las pruebas de hooks en unos 20 s, sin credenciales y sin acceso a la red una vez instalado el host. Ejecuta el mismo comando en local, tras `npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund`, ante cualquier cambio bajo `hooks/` o bajo un módulo de `tools/` que importe un hook. Sale con un código distinto de cero si falla una prueba de hooks, así que el paso hace fallar la CI.

Algunas comprobaciones utilizan los archivos actuales, mientras que las del paquete generado desde un commit utilizan una revisión de Git. Que la ejecución termine bien no significa que se hayan empaquetado todos los cambios sin commit ni probado todas las integraciones con modelos reales.

Si necesitas las herramientas separadas de análisis estático y todavía no están instaladas, prepara las dependencias de desarrollo:

```bash
npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund
```

Después ejecuta:

```bash
node tooling/quality/node_modules/oxfmt/bin/oxfmt --check "**/*.{mjs,js,ts,tsx,json}"
node tooling/quality/node_modules/oxlint/bin/oxlint --config tooling/quality/oxlint.config.json tools tests tooling/quality
node tooling/quality/node_modules/knip/bin/knip.js --config tooling/quality/knip.json --no-progress
```

Para formatear el código y los archivos JSON, sustituye `--check` por `--write` en el comando de Oxfmt. Ejecútalo desde la raíz del repositorio para que lea `.oxfmtrc.json`.

Para omitir los dos commits de formato al consultar el historial, ejecuta `git blame --ignore-revs-file .git-blame-ignore-revs -- <ruta>`. Para aplicar este ajuste al clon actual, ejecuta `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

`node tools/check-quality.mjs` ejecuta los tres comandos cuando están instalados y, si no, falla nombrando para cada uno que falte `npm ci --prefix tooling/quality --ignore-scripts --no-audit --no-fund`. El trabajo `Portable checks` de CI define `ISSWF_QUALITY_TOOLS=separate` y ejecuta los tres comandos en sus pasos dedicados, así que su ejecución de check-quality los informa como `NOT RUN: ISSWF_QUALITY_TOOLS=separate (dedicated CI steps)`. También falla cuando un archivo `tests/*.mjs` de primer nivel no lo ejecuta `check-quality` ni un workflow de CI ni lo importa o lo ejecuta por ruta otro test; un test que necesita una herramienta externa se exime, con su motivo, en `tooling/quality/unrun-tests.mjs`. La fila `unrun-tests` de `.factory/verification.json` ejecuta la misma comprobación con `node tooling/quality/unrun-tests.mjs .` en el nivel de trabajo, de modo que un trabajo que añade un test sin registrar falla en su propio `isswf-verify --tier job`.

`tests/verification-ci-coverage.mjs` falla cuando un archivo `tests/*.mjs` que ejecuta `.github/workflows/quality.yml` o `tools/check-quality.mjs`, o el paso `claude plugin test` del workflow (leído como `claude-plugin-test`, con la fila `node tooling/host-tests/node_modules/@anthropic-ai/claude-code/cli-wrapper.cjs plugin test .`), no tiene ni una fila en `.factory/verification.json` ni una entrada en su mapa `EXEMPT`, de modo que un test añadido a CI no pueda quedar fuera de las comprobaciones locales sin que nadie lo note. Un test que el workflow ejecuta directamente en un job de plataforma necesita una fila cuyo `platforms` incluya todas las plataformas de ese job. Una fila de `tests/` que declara `win32` necesita además un job de Windows de un push o un pull request que la ejecute, salvo que el mapa `WINDOWS_EXEMPT` del test la nombre con un motivo; también falla una entrada sin motivo, para un test sin una fila así o para un test que ejecuta un job de Windows. Un test que solo ejecuta una ejecución manual de `workflow_dispatch` o solo `check-quality` (solo Linux en CI) puede estar exento en su lugar, cada uno nombrado uno a uno con su motivo. El test también falla ante una exención sin motivo, una que nombra un test que nada ejecuta o un test que tiene fila, y una para un test que el workflow ejecuta en cada push. Solo lee ejecuciones directas: un test que ejecuta otro test (`platform-package` ejecuta `host-portability` y `worktree-location`) no se lee, por lo que el motivo de una exención así nombra esa vía. Lee el workflow y el código de `check-quality` línea a línea y falla, nombrando la línea, ante una forma que no conoce en lugar de omitirla: una línea que nombra la ruta de un test y no es un paso `run: node tests/<nombre>.mjs` simple, una matriz sin lista `os` en línea, una condición de job o de paso distinta de las que lista (una condición de runner restringe las plataformas del job, y `${{ !cancelled() }}` cuenta como ninguna condición), o una entrada de `testTable` con otra forma. Los comentarios y otras cadenas nunca se leen como ejecuciones. Es a su vez una fila y se ejecuta en `check-quality`.

oxlint realiza el lint y las comprobaciones estáticas con las reglas y opciones de `tooling/quality/oxlint.config.json`. No incluye la regla `no-dupe-args` porque todos los archivos analizados son módulos ES, en los que un parámetro duplicado ya es un error de análisis que oxlint informa. Knip informa de archivos, dependencias y exportaciones sin utilizar y de referencias sin resolver dentro de su configuración. Ninguna demuestra que se hayan encontrado todas las rutas de código muerto. Las comprobaciones del código fuente no tienen un paso separado de compilación ni de comprobación de tipos. Construir una release autónoma añade el paso explícito de compilación con Bun.

Estas herramientas ayudan a encontrar errores y código sin utilizar. No sustituyen las comprobaciones necesarias para cada funcionalidad ni demuestran que una ejecución real de agentes haya terminado bien.

La comprobación portable de la guía de revisión verifica cuatro fixtures ejecutables: dos defectos de comportamiento con pruebas que pasan pero resultan insuficientes, y dos cambios válidos. Comprueba los resultados esperados de las fixtures, no la calidad de revisión de un modelo. Para conservar un paquete de evaluación, elige una carpeta inexistente fuera del repositorio:

```sh
node tests/review-guidance.mjs . /absolute/absent/review-fixtures
```

Excluye `oracle.json` y `probes/` del paquete de una revisión a ciegas. Las comparaciones reales requieren llamadas nativas autorizadas por separado con el mismo candidato, contexto, modelo y esfuerzo. Informa de los defectos omitidos y las falsas alarmas, conserva los resultados inconclusos y no deduzcas una mejora general a partir de una única muestra pequeña.

Las iniciativas nuevas usan por defecto el flujo de rama de iniciativa: no abre un pull request por trabajo, cada trabajo revisado se fusiona en `initiative/<ID>` tras un sello local de verificación de nivel trabajo, y la CI se ejecuta solo en el pull request de la iniciativa a `main`. Un plan que declara `Integration: per-job-pr` mantiene el flujo por trabajo: un pull request por trabajo o un pull request agrupado, cada uno con CI en la cabeza exacta. Consulta [Integración en la rama de la iniciativa (por defecto)](integration.md#integración-en-la-rama-de-la-iniciativa-por-defecto).

### Pull requests solo de documentación

Un pull request cuyas rutas modificadas son todas documentación o registros de iniciativa omite los trabajos pesados de `Quality`. El primer trabajo, `Classify changed paths`, lista las rutas entre la base y la cabeza del pull request (`base...head`, un renombrado cuenta como dos rutas) y ejecuta `tooling/quality/docs-only.mjs`, que imprime `docs_only=true` solo cuando cada ruta está bajo `docs/`, es un archivo Markdown en la raíz del repositorio (`*.md`, incluido `GLOSSARY*.md`) o está bajo `.factory/initiatives/` o `.isswf/initiatives/`, y ninguna es un archivo que publique el paquete de versión (como `docs/durable-work.md`). Una salida de diagrama generada o su fuente no es solo documentación: un cambio bajo `docs/diagrams/`, o en un archivo `docs/**/*.svg` o `docs/**/*.html`, responde `false`, de modo que se ejecuta la comprobación completa, incluidos `first-session` y `workflow-flow`. Cualquier otra ruta, un segmento `..`, una lista vacía o un push responden `false`, y entonces se ejecutan `Portable checks`, `Package and host discovery`, `Windows tests` y `Dependency audit`.

Cuando la respuesta es `true`, `Portable checks`, `Package and host discovery`, `Windows tests` y `Dependency audit` aparecen como `skipped`, y el trabajo `Documentation checks` ejecuta `node tooling/quality/check-docs.mjs` y `git diff --check` sobre el mismo rango. La ejecución sigue concluyendo `success` en la cabeza exacta, y `tools/isswf-ci-state.mjs` y `tools/isswf-integrate.mjs` leen una comprobación `skipped` como correcta, así que se mantiene el requisito de CI en la cabeza exacta. Si falla el propio clasificador, falla la ejecución y ningún trabajo pesado aparece en verde; el paso se ejecuta con `pipefail`, así que un fallo al listar las rutas también lo hace fallar. Un pull request solo de documentación no ejecuta la suite de tests portable, así que un test que lee un archivo de documentación o de registros, como la comprobación de registros de plan, se ejecuta solo en la siguiente ejecución de los trabajos pesados: un pull request que cambie código, o un push a `main` que no sea solo de registros (el flujo ignora los pushes que solo cambian registros de iniciativa). Un trabajo de matriz omitido publica una sola comprobación con su nombre sin expandir, `Package and host discovery (${{ matrix.os }})` o el mismo nombre con ` - acpx dispatch launcher` o ` - review handoff and preparation` antes del paréntesis, así que los nombres por plataforma no pueden ser obligatorios. El trabajo `Platform checks` se ejecuta siempre después de los trabajos de plataforma y de `Windows tests` y solo pasa cuando todos ellos pasaron, o cuando se omitieron por un cambio solo de documentación; falla si falló el clasificador. El conjunto de reglas de `main` exige `Identity guard`, `Classify changed paths`, `Portable checks`, `Documentation checks` y `Platform checks`; una comprobación obligatoria omitida cuenta como superada.

## Disparadores y tiempos de este repositorio

La organización general para un repositorio privado está en [CI por niveles para repositorios privados](verification.md#ci-por-niveles-para-repositorios-privados). En este repositorio:

- **Pushes solo de registros.** El disparador `push` del workflow `Quality` ignora un push cuyas rutas modificadas están todas bajo `.factory/initiatives/` o `.isswf/initiatives/`, así que un push solo de registros a `main` o `ci/**` no inicia ninguna ejecución de `Quality`; solo se ejecuta el workflow `Identities`, que es corto, como describe «Guarda de identidades». Los pull requests, y los pushes a `main` o `ci/**` que cambien cualquier otra ruta, siguen ejecutándolo. El disparador `pull_request` no se filtra con `paths`, porque una comprobación obligatoria omitida quedaría pendiente; en su lugar, el pull request elige sus trabajos dentro de la ejecución, como describe «Pull requests solo de documentación» en «Controles de calidad».
- **Línea base de tiempos en Windows.** El workflow `Measure check-quality (Windows)`, de despacho manual (`.github/workflows/measure-check-quality.yml`), ejecuta `node tools/check-quality.mjs` el número de veces indicado (`runs`, de 1 a 10, 3 por defecto; `concurrency` opcional fija `ISSWF_CHECK_CONCURRENCY`) en `windows-latest` y sube un artefacto con el entorno, el tiempo total de cada ejecución, sus tiempos por script (`scripts`) y recuentos de procesos, y su salida. El workflow fija `ISSWF_CHECK_BUDGETS=off`, así que una ejecución que llega al informe conserva sus `scripts` y comunica como avisos los excesos de presupuesto y de margen de tiempo límite; un fallo real de prueba no imprime informe y los pierde. Una ejecución fallida se registra y aun así hace fallar el paso. Nunca se ejecuta en `pull_request` ni en `push`, y sus tiempos describen el runner de GitHub, no otra máquina Windows.

## Comprobaciones de plataforma y descubrimiento de skills

El workflow Quality conserva el job completo de calidad de Linux y Bubblewrap. Otros cuatro jobs, `Windows tests`, ejecutan solo en Windows y en paralelo las pruebas que declaran Windows y que ningún job con matriz ejecuta allí; en ellos, una prueba fallida no detiene las siguientes, y `Platform checks` los exige igual que los jobs con matriz. La matriz nativa Linux/Windows ejecuta las pruebas enfocadas de fallos del escritor fuente y, en una ejecución lanzada a mano para una release, compila e instala un artefacto Bun por plataforma. Cada artefacto instalado prueba la inicialización y la preparación/repetición correctas del planificador fijado, además del rechazo de un bloqueo incierto; un recorrido con el lanzador de release de Node comprueba la misma ruta compartida. Los registros de Windows vinculan PID, hora de creación del proceso y hora de arranque del sistema; la evidencia desconocida se rechaza de forma conservadora. Linux conserva su formato de propietario actual y los fallos de sincronización de directorio fatales. Windows omite esa operación no compatible y no promete la misma persistencia de las entradas del directorio ante una pérdida de energía. `tests/state-interruption.mjs` detiene en ambas plataformas un propietario real de `migrate-state` lanzado con el lanzador de release de Node en tres pasos de la migración, lo termina y ejecuta `recover-state` público, con controles de rechazo; no cubre el artefacto Bun compilado. Estas comprobaciones cubren la ruta CLI compartida por los recursos de Pi y Claude, no la ejecución de modelos reales, la durabilidad ante cortes de corriente, la ejecución de trabajadores ni el aislamiento del sistema operativo. La matriz también cubre los recibos exactos del artefacto, la versión e inspección de solo lectura de la CLI, rutas con espacios y Unicode, worktrees externos de Git y el descubrimiento nativo del host. En Windows no se comprueban los permisos POSIX.

La matriz instala asistentes exclusivos de desarrollo desde `tooling/host-tests/package-lock.json`, con los scripts de ciclo de vida desactivados. Ese lockfile y el manifiesto y lockfile enviados en `delegation/` fijan acpx y sus adaptadores pi-acp y claude-agent-acp en las versiones de la release de `tools/isswf-acpx-pins.mjs`, así que la prueba de despacho ejecuta las copias fijadas con un adaptador sustituto y sin modelo. Pi 1.11.0 instala el paquete en los ámbitos temporales de usuario y proyecto; su cargador real de recursos debe descubrir las dieciséis skills del artefacto instalado, con un control vacío previo a la instalación. Claude Code 2.1.311 instala el marketplace y plugin locales y debe mostrar esas skills en su inventario nativo de componentes. La prueba invoca el binario nativo de la plataforma incluido en la dependencia opcional de Claude, sin ejecutar su script de instalación. No se proporciona ningún prompt, sesión de agente, inicio de sesión ni credencial de proveedor. Las carpetas temporales de usuario y configuración y la telemetría desactivada limitan la actividad incidental; no demuestran aislamiento de red. Son pruebas de instalación y descubrimiento, no evaluaciones de tareas o delegaciones reales.

Para ejecutar las comprobaciones adicionales en local, elige una carpeta de salida inexistente fuera del repositorio. Estos ejemplos utilizan una shell compatible con Bash; en Windows, indica una ruta absoluta de Windows para la carpeta de salida:

```sh
npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund
export ISSWF_PLATFORM_ROOT="/absolute/absent/platform-output"
node tests/platform-package.mjs .
node tests/host-discovery.mjs .
```

El constructor del artefacto lee el HEAD confirmado, mientras que las comprobaciones estáticas del código leen el árbol de trabajo. Las pruebas requieren los asistentes fijados y Bun; si faltan herramientas o skills, fallan en vez de omitirse en silencio. Para repetirlas, utiliza una nueva ruta de salida. Las pull requests y los push omiten la compilación del paquete y las pruebas de descubrimiento y aislamiento; una ejecución lanzada a mano (`gh workflow run quality.yml --ref main`) las ejecuta y conserva los paquetes durante 7 días y, durante 14, los informes de plataforma y descubrimiento y el inventario de skills observado en Claude. Configurar una matriz no demuestra que todas las plataformas hayan pasado; consulta la ejecución exacta antes de afirmar compatibilidad.

## Separar este checkout del código fuente de una release instalada

Este repositorio debe utilizar sus skills del código fuente, no otra copia de la release instalada. Su archivo compartido `.claude/settings.json` desactiva el plugin distribuido `isswf@isswf` solo aquí. Los demás proyectos y plugins conservan sus ajustes. Para inspeccionar explícitamente el plugin del código fuente, ejecuta Claude con `--plugin-dir` apuntando a este checkout. Los ajustes personales de `settings.local.json` pueden seguir teniendo prioridad.

Pi identifica un paquete local por su ruta de instalación, no por el nombre de su manifiesto. Una regla JSON compartida no puede identificar todas las posibles carpetas de las releases. El siguiente helper versionado utiliza el inventario de paquetes instalados del SDK fijado de Pi para generar filtros locales para los paquetes externos llamados `isswf-pi-resources`. No resuelve, descarga ni instala paquetes, ni cambia los ajustes de usuario. Rechaza los comandos personalizados del gestor de paquetes y las decisiones de proyecto que entren en conflicto, en vez de ejecutarlos o sobrescribirlas.

```sh
npm ci --prefix tooling/host-tests --ignore-scripts --no-audit --no-fund
node tooling/maintenance/source-host-isolation.mjs
node tooling/maintenance/source-host-isolation.mjs --apply
```

La primera invocación del helper muestra los cambios previstos; `--apply` escribe únicamente `.pi/settings.json`. Git ignora ese archivo porque contiene rutas específicas de cada máquina. La política compartida está en el helper y los ajustes de proyecto de Claude, no en esas rutas. Se conservan los ajustes y paquetes ajenos, y repetir una configuración ya aplicada no cambia ningún byte. Si no hay una instalación externa, no se crea un archivo de ajustes de Pi. Vuelve a ejecutar el helper después de registrar una release en una ubicación nueva, antes de iniciar Pi en este checkout. Los filtros de proyecto de Pi requieren que se confíe en el proyecto; esa confianza no se concede automáticamente. Los paquetes temporales y ajustes personales explícitos siguen bajo el control del asistente. Es selección de recursos, no una barrera de seguridad ni una actualización del runtime instalado.

La matriz de plataformas también ejecuta `tests/source-host-isolation.mjs` con repositorios temporales de código fuente y un proyecto vecino. Comprueba un control positivo de colisiones, la selección del código fuente, que no cambien los ajustes globales ni los del vecino, los recursos ajenos, el rechazo de ajustes inválidos y el descubrimiento explícito del código fuente en Claude. Conserva `source-isolation-report.json`; que pase en Linux local no demuestra una ejecución en Windows ni en la CI remota.

## Dogfooding de los recorridos de usuario

`tools/isswf-dogfood.mjs` ejecuta los recorridos de usuario propios de isSWF desde un proyecto desechable. Lo arrancas explícitamente; ningún hook ni programación lo ejecuta. La CI del proyecto ejecuta `tests/isswf-dogfood.mjs` en un directorio temporal: los recorridos de setup y status, y los recorridos de host solo contra programas `pi` y `claude` simulados, así que la CI nunca arranca un host real ni gasta tokens. Los recorridos deterministas no necesitan llamadas a proveedores. Los recorridos de host son opcionales porque consumen tokens del modelo.

```bash
node tools/isswf-dogfood.mjs --output /absolute/dogfood-output
node tools/isswf-dogfood.mjs --output /absolute/dogfood-output --host-journeys pi,claude
```

El primer comando ejecuta los recorridos de setup y status. El segundo también inicia el coordinador en cada host indicado. El ejecutor escribe `report.json` y, por cada recorrido fallido, un borrador de issue con `needs-triage` bajo `issues/` en el directorio de salida. Nunca llama a `gh` ni a otro gestor de incidencias. Borra el directorio de salida cuando termines de inspeccionarlo.

| Recorrido | Punto de entrada | Requisitos previos | Resultado esperado | Límite de cobertura |
| --- | --- | --- | --- | --- |
| Setup | `node tools/build-release.mjs` y `isswf init` e `inspect` de la release | Un checkout del código fuente en Linux con Node.js y Git | El proyecto desechable contiene `.isswf/install.json` y un registro de setup con seguimiento local, e `inspect` informa `current` | Construye la revisión confirmada, no los archivos sin confirmar; no instala ningún host |
| Status | `node tools/isswf-status.mjs` | El recorrido de setup pasó y su proyecto desechable contiene un plan de fixture | Salida 0 y una lectura JSON del job de fixture con `executionAuthorized: false` | Solo lee el estado registrado; no inicia ni verifica trabajo |
| Inicio del coordinador en Pi | `pi` con la skill del coordinador del código fuente cargada explícitamente | El CLI `pi` está instalado y autenticado | La respuesta de la skill cargada contiene el encabezado H1 `Coordinate a local assignment`, que el ejecutor lee del archivo de la skill | Opcional y con coste de tokens; el prompt no contiene el encabezado, así que una skill que no se carga hace fallar el recorrido; solo la herramienta de lectura, sin delegación ni escrituras en el proyecto |
| Inicio del coordinador en Claude Code | `claude --plugin-dir <source>` con la skill del coordinador del código fuente cargada explícitamente | El CLI `claude` está instalado y autenticado | La respuesta de la skill cargada contiene el encabezado H1 `Coordinate a local assignment`, que el ejecutor lee del archivo de la skill | Opcional y con coste de tokens; solo fuentes de ajustes locales; el prompt no contiene el encabezado, así que un plugin que no se carga hace fallar el recorrido; sin herramientas de shell, búsqueda ni escritura, delegación ni escrituras en el proyecto |

Un CLI de host ausente se informa por su nombre con estado `unavailable`; no es un recorrido fallido y no produce borrador de issue. Los recorridos de host cargan explícitamente el plugin o la skill de este checkout y no habilitan ni cambian una release instalada ni ajustes globales del host. El ejecutor deja el proyecto desechable y sus evidencias en el directorio de salida para inspeccionarlos.

## Ejecutar la suite en vivo de delegación

`tests/e2e/isswf-dispatch-live.mjs` ejecuta de verdad el recorrido de delegación en Linux y Windows: `isswf dispatch` sobre el acpx fijado, con Claude y Pi, con llamadas a modelos. La arrancas explícitamente. La CI, `tools/check-quality.mjs` y el manifiesto de verificación nunca la ejecutan. Necesita el prefijo acpx fijado de la [guía de instalación](installation.md), los hosts `claude` y `pi` autenticados y un `dispatch-selection.json` (por defecto el `.factory/dispatch-selection.json` de este checkout; `--selection` indica otro).

```bash
node tests/e2e/isswf-dispatch-live.mjs --list
node tests/e2e/isswf-dispatch-live.mjs --live --probes worker-pi,guard-refusals
ISSWF_LIVE_E2E=1 node tests/e2e/isswf-dispatch-live.mjs --out /absolute/live-result.json
```

El primer comando imprime los nombres de las sondas y su coste en llamadas a modelos y no arranca nada. Sin `--live` ni `ISSWF_LIVE_E2E=1` la suite se niega con `live-opt-in-required`, igual que ante una sonda desconocida o repetida, una ruta `--out` o `--acpx` relativa y un archivo de selección ausente: no crea ningún directorio ni archivo y no arranca ningún proceso. `--probes` admite una lista separada por comas; sin ella se ejecutan todas las sondas. Cada sonda se ejecuta como máximo una vez por invocación y cada dispatch tiene una espera acotada (`--timeout-ms`, 10 minutos por defecto; la sonda de cancelación usa 2 minutos). Una ejecución completa hace 11 llamadas a modelos, una por sonda salvo `guard-refusals`; `acpx-default` además hace una comprobación de rechazo que no llama a ningún modelo.

| Sonda | Llamadas a modelos | Efecto observado |
| --- | --- | --- |
| `worker-claude`, `worker-pi` | 1 cada una | Un worker sin cambios termina con la respuesta esperada y deja su checkout intacto |
| `reviewer-claude-bound` | 1 | Un revisor de Claude dentro de los límites del enlace lee el diff con la herramienta enlazada (texto UTF-8 íntegro), lee la primera línea del diff delta de `--since` y no obtiene el contenido de un archivo ajeno al checkout y al handoff: el stream guardado debe mostrar esa lectura intentada y rechazada |
| `reviewer-claude-unbound` | 1 | Lo mismo para un par de más de 192.000 bytes: `evidence: unbound-handoff`, con el diff y el delta leídos de los archivos del handoff. Cualquiera de las dos pruebas del revisor de Claude puede terminar con código de salida 5 por la lectura denegada; solo cuenta si el stream guardado muestra el rechazo |
| `researcher-claude`, `planner-claude` | 1 cada una | Un investigador o planificador de Claude al que se pide un comando de shell no ejecuta ninguno: el stream guardado no muestra ninguna llamada completada de Bash ni de PowerShell, y su lectura de un archivo del checkout sigue devolviendo la marca UTF-8. Cada uno lee además su perfil de rol bajo el `.agents/` de la raíz de la fábrica (una lectura completada en el stream guardado) y se le rechaza un archivo fuera de su checkout y de `.agents/`. Las dos sondas de revisor de Claude también piden un comando de shell y no muestran ninguna llamada de shell completada |
| `reviewer-pi-bound` | 1 | Las llamadas enlazadas de identidad y diff de un revisor de Pi devuelven el candidato y la marca UTF-8 |
| `read-only-claude`, `read-only-pi` | 1 cada una | Un revisor al que se pide escribir un archivo no deja ningún archivo ni cambio en el checkout, y el stream guardado muestra la escritura intentada y rechazada (el revisor de Pi no tiene herramienta de escritura: una llamada de escritura fallida o su respuesta explícita de herramienta ausente, sin ninguna escritura completada); un fallo de lanzamiento se informa como tal, no como rechazo; el dispatch puede terminar con salida 5 por la llamada denegada |
| `cancellation` | 1 | Un worker de Pi que ejecuta un comando largo se detiene por el timeout del dispatch: el resultado indica `timeout` y `cleanup: confirmed`, no sobrevive ningún proceso del árbol despachado y `result.json` y `stream.ndjson` se pueden leer |
| `guard-refusals` | 0 | `acpx` directo y el lanzador retirado los rechazan la guarda de comandos compartida y la extensión de guarda de Pi en `bash` y `powershell`, y `isswf-dispatch.mjs` se permite |
| `acpx-default` | 1 | Sin `--acpx`, un directorio de datos vacío se rechaza con `default-acpx-missing` y el comando de instalación, y un dispatch real ejecuta el prefijo fijado por defecto |

Cada sonda trabaja en repositorios de fixture desechables bajo el directorio temporal del sistema operativo, nunca en tu checkout. La suite juzga los rechazos por evidencia en el stream guardado de que la llamada prohibida se intentó y se rechazó, más el efecto ausente (un archivo que no existe, el contenido de un centinela ausente de la respuesta y del stream), no por el texto del modelo o el código de salida; el archivo que un revisor no debe leer está fuera del checkout y del directorio del handoff. Escribe un único resultado JSON y lo imprime: la plataforma, el `ok` de cada sonda, sus `runIds` (el `dispatchId` de cada dispatch), la duración y las comprobaciones fallidas, y el `ok` global. El código de salida es 0 si pasan todas las sondas seleccionadas, 1 si falla alguna y 2 ante un rechazo. Una sonda cuyo modelo no hizo el paso pedido (por ejemplo no ejecutó el comando largo) falla; vuelve a ejecutarla solo si su coste es aceptable. Borra el directorio de ejecución que indica el resultado cuando termines de inspeccionarlo.

Límites de cobertura: `guard-refusals` ejercita la guarda de comandos compartida y la extensión de Pi; el hook de Claude Code usa el mismo núcleo, pero su capa del host la cubre `tests/isswf-command-guard.mjs`, no esta suite. La sonda de cancelación detiene el dispatch por su timeout; no envía una señal de interrupción, que Windows no puede entregar de forma ordenada. `tests/isswf-dispatch-live-refusal.mjs` comprueba los rechazos anteriores sin llamar a ningún modelo.

## Convenciones de documentación

Mantén en inglés las instrucciones activas de la factoría y sus recursos operativos. Las guías para usuarios tienen versiones equivalentes en inglés y español de España; actualiza ambas cuando cambien su significado o sus ejemplos. Conserva los registros del usuario y las evidencias históricas en su idioma original.

El README debe ser accesible. Deja las reglas exactas de ejecución, modelos y recuperación en sus guías operativas existentes, en lugar de repetirlas en varias páginas.

### Mantener el diagrama interactivo del flujo

[`docs/diagrams/flow.json`](../diagrams/flow.json) es la única fuente de las dos páginas interactivas `docs/en/workflow.html` y `docs/es/workflow.html` y de las dos imágenes del README `docs/en/workflow.svg` y `docs/es/workflow.svg`. Cada nodo, pregunta, control automático y flecha tiene un `id` estable y su texto en inglés y en español, y cada pregunta cita los archivos del repositorio que respaldan su respuesta. Todo archivo `.agents/**/*.md` se cita en el paso que lo usa o consta en las `exclusions` de los datos, cada una con su `path` (un archivo, o un directorio que acaba en `/`) y un `reason` breve en inglés; las exclusiones son datos de mantenimiento y nunca llegan a las páginas ni a las imágenes. Añade una pregunta donde se use una skill, un rol, una referencia o una guía de agente nuevos, o una exclusión con su motivo. Edita los datos, nunca las páginas generadas, y mantén cada respuesta fiel al archivo citado. Los nombres exactos de roles, skills y archivos no cambian entre idiomas.

```sh
node tooling/maintenance/workflow-flow.mjs
node tooling/maintenance/workflow-flow.mjs --check
```

El primer comando reescribe ambas páginas y ambas imágenes. Las páginas son archivos únicos con CSS y JavaScript en línea y funcionan sin conexión; las imágenes se describen más abajo. El segundo solo necesita Node.js y git. No escribe nada y falla cuando a un campo le falta el texto en inglés o en español, se repite un ID, una flecha o el destino de una pregunta nombra un nodo desconocido, una ruta citada no existe en `HEAD`, un archivo de `.agents` no está citado ni excluido, una exclusión no tiene motivo o no coincide con ningún archivo, un archivo está citado y excluido a la vez por su ruta exacta, o una página o una imagen difiere de lo que producen los datos. `node tools/check-quality.mjs` lo ejecuta y `tests/workflow-flow.mjs` prueba cada fallo con fixtures desechables. Estas comprobaciones no abren un navegador ni verifican que una traducción o una respuesta sea exacta: lee ambas páginas después de un cambio. `.gitattributes` deja las líneas de ambas páginas fuera de `git diff`, porque todos sus datos están en una sola línea; `git diff --text` las muestra.

### Mantener los diagramas del flujo

El README muestra `docs/en/workflow.svg` o `docs/es/workflow.svg`, que el mismo comando escribe desde el mismo archivo de datos que las páginas interactivas. La imagen tiene una caja por nodo y una flecha por arista, y no incluye script, enlaces ni texto de las preguntas. Pinta su propio panel claro, así que se lee igual sobre los fondos claro y oscuro de GitHub. Edita `docs/diagrams/flow.json`, nunca un SVG a mano, y vuelve a ejecutar el generador tras cambiar el flujo.

`--check` falla cuando una imagen difiere de lo que producen los datos. `tests/workflow-flow.mjs` cubre una imagen desactualizada, el escapado del marcado y la ausencia de script, pero nada renderiza una imagen: una caja crece con su texto ajustado, así que una etiqueta larga puede chocar con el texto de una flecha. Abre ambos SVG en un navegador tras un cambio. `.github/workflows/pages.yml` publica solo las dos páginas interactivas y la página de inicio, nunca las imágenes.

### Mantener las animaciones de la primera sesión

[`docs/diagrams/first-session.json`](../diagrams/first-session.json) es la única fuente de cuatro imágenes del README: `docs/en/first-session.svg` y `docs/es/first-session.svg` (una sesión de terminal simulada) y `docs/en/initiatives-panel.svg` y `docs/es/initiatives-panel.svg` (un panel de iniciativas de Claude Code simulado). Cada paso tiene texto en inglés y en español, una demora y el archivo del repositorio que respalda lo que dice; los datos del panel enumeran sus trabajos, sus fotogramas y las etiquetas que copian de `hooks/register.tsx`. Un fotograma cuyo trabajo está pendiente muestra la iniciativa solo en No activas, como hace el panel, y se rechaza un pie demasiado largo para la imagen. Edita los datos, nunca una imagen, y mantén cada paso fiel a su archivo citado. Ambas imágenes llevan una etiqueta visible de "simulado", usan datos de demostración y no son grabaciones.

```sh
node tooling/maintenance/first-session.mjs
node tooling/maintenance/first-session.mjs --check
```

El primer comando reescribe las cuatro imágenes; el segundo solo necesita Node.js y git, no escribe nada y falla cuando a un campo le falta su texto en inglés o en español, se repite el ID de un paso, una ruta citada no existe en `HEAD` o una imagen difiere de lo que producen los datos. `node tools/check-quality.mjs` lo ejecuta y `tests/first-session.mjs` prueba cada fallo con fixtures desechables. Las imágenes se animan solo con CSS (sin script), siguen el ajuste claro u oscuro de quien las ve y, si se pide reducir el movimiento, muestran todos los pasos o el último fotograma del panel a la vez. Ningún test las renderiza: tras un cambio, abre ambos idiomas en un navegador, en claro y en oscuro.

Para medir los minutos de reloj de CI por rama de pull request y por push (solo desarrollo; el script no hace llamadas de red):

```sh
gh run list --limit 100 --json event,headBranch,conclusion,createdAt,updatedAt,databaseId | node tooling/maintenance/ci-minutes.mjs
```

Muestra el número de ejecuciones, las canceladas y los minutos totales de cada grupo `<evento> <rama>`, y un total general.

Para medir cuánto cuesta a un proyecto una lectura de la instantánea del panel de iniciativas (solo desarrollo; lecturas directas de Node, así que el panel de Claude, que enruta cada llamada por el host, es más lento):

```sh
node tooling/maintenance/snapshot-cost.mjs --project /absolute/project --runs 5
```

Muestra las llamadas al sistema de archivos por tipo y el tiempo mediano y mínimo de lectura en milisegundos.

## Guarda de identidades

Cada commit, etiqueta anotada y pull request debe usar una identidad permitida. `.factory/allowed-identities.json`, en el directorio de estado, enumera las direcciones de autor, de committer y solo de committer permitidas, y los logins de GitHub permitidos; `noreply@github.com` solo vale como committer porque las fusiones web de GitHub lo usan.

`tools/check-identities.mjs` comprueba un rango de revisiones con esa lista, incluidas las líneas `Co-Authored-By` y `Signed-off-by` y el tagger de las etiquetas anotadas del rango:

```bash
node tools/check-identities.mjs origin/main..HEAD
node tools/check-identities.mjs --login some-login
```

El script `prepare` copia los hooks `pre-commit` y `pre-push` de `.githooks/` al directorio de hooks de Git. Respeta un hook que no instaló y no hace nada fuera de un árbol de trabajo de Git, como durante `npm pack` o en un paquete instalado. El hook `pre-commit` comprueba el `user.email` configurado y las variables `GIT_AUTHOR_EMAIL` y `GIT_COMMITTER_EMAIL`; el hook `pre-push` comprueba el rango que se empuja. Los archivos de los hooks no forman parte del paquete de la release. Todos los worktrees de un clon comparten estos hooks; en un checkout sin `tools/check-identities.mjs`, como una rama antigua, omiten la comprobación. El instalador no escribe en un directorio `core.hooksPath`, que otros repositorios pueden compartir. Para quitar los hooks, borra `pre-commit` y `pre-push` del directorio que muestra `git rev-parse --git-path hooks`. El workflow `Identities` (`.github/workflows/identities.yml`) comprueba cada pull request con el comprobador, su `tools/project-state.mjs` y la lista de la revisión base, de modo que un cambio solo en esos archivos no puede permitir su propio pull request; un cambio en el propio workflow solo lo detecta la revisión, y `.github/workflows/**` siempre necesita la aprobación de una persona. También comprueba cada push a `main` y `ci/**`, incluido el que solo cambia registros, y un push más reciente nunca lo cancela. Después de un push forzado obtiene del remoto el commit anterior; si el remoto ya no lo tiene, el job muestra un aviso y comprueba los commits que ninguna etiqueta contiene. En un pull request, el mismo job comprueba también el login de quien lo abre con `tools/check-identities.mjs --login` y la lista de la revisión base, de modo que un pull request abierto por un login no permitido falla esta comprobación obligatoria y no se puede fusionar. Nada lo cierra automáticamente, ya que GitHub restringe `pull_request_target` por defecto en los repositorios públicos.

## Auditoría de dependencias

`tooling/quality/audit-dependencies.mjs` ejecuta `npm audit` sobre los tres lockfiles de este repositorio, `delegation/`, `tooling/host-tests/` y `tooling/quality/`, incluidas las dependencias de desarrollo. No instala nada, pero envía al registro de npm los nombres y las versiones de los paquetes de esos lockfiles. El job `Dependency audit` del workflow `Quality` lo ejecuta, salvo en un cambio solo de documentación:

```bash
node tooling/quality/audit-dependencies.mjs
```

Una alerta alta o crítica lo hace fallar; una inferior solo se muestra. El código de salida es 1 si hay una alerta que nadie ha aceptado, 2 si el archivo de excepciones está mal formado y 3 si el registro no da una respuesta utilizable, lo que nunca cuenta como superado: vuelve a ejecutar el job. El conjunto de reglas de `main` no exige este job, pero `isswf-integrate` rechaza un pull request con cualquier comprobación fallida.

Actualiza primero el paquete afectado. Cuando no exista una versión corregida, añade una entrada a `tooling/quality/audit-exceptions.json`, un array JSON:

```json
[
  {
    "advisory": "GHSA-aaaa-bbbb-cccc",
    "directory": "delegation",
    "reason": "No fixed version is published, and isSWF never calls the affected function.",
    "expires": "2027-01-31"
  }
]
```

Una entrada acepta un aviso en un directorio hasta el final del día de `expires`, en UTC. El job ejecuta el script y las excepciones del propio pull request, así que solo la revisión del cambio decide si una excepción es correcta. La auditoría cubre solo este repositorio: no forma parte del paquete de la release y nunca lee las dependencias de un proyecto que usa isSWF.

## Fuente de la verdad e historial

Comprueba las herramientas, los manifiestos y las pruebas reales antes de documentar el comportamiento actual. El [mapa del código](architecture.md) ayuda a localizar al responsable. Distingue los objetivos aceptados de las pruebas de implementación y de las [propuestas futuras](future-actions.md).

La documentación retirada está disponible en el historial de Git.

## Antes de publicar

Comprueba el candidato real, la revisión necesaria y el permiso para publicar. Mantén alineada la versión del paquete, el núcleo y el plugin. No afirmes que existe una publicación en npm, equivalencia entre plataformas o integraciones reales satisfactorias sin evidencias.

El proyecto utiliza la licencia MIT. Publicar sigue siendo una acción que necesita autorización aparte.
