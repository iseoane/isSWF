# Lenguaje de isSWF

[English](GLOSSARY.md)

Términos para conversar sobre el producto, sus trabajos y sus entregas. El mismo lenguaje se aplica a issues, briefs y revisiones. Es vocabulario, no un contrato de ejecución ni una lista de funcionalidades.

## Lenguaje

**Factoría de software**:
isSWF en su conjunto: una factoría asistida por IA donde los agentes ejecutan y las personas deciden. Es un marco de gobierno para el desarrollo de software con agentes que divide el trabajo en encargos pequeños y revisables, elige la verificación según el riesgo y exige evidencias verificables; el operador conserva las decisiones de producto y de integración.
_Avoid_: pipeline, porque implica etapas fijas obligatorias; factoría autónoma, porque implica que el trabajo arranca o se integra sin el operador.

**Operador**:
La persona que define prioridades, autoriza encargos y acepta entregas.
_Avoid_: cliente cuando se habla de quien dirige la factory.

**Coordinador**:
El responsable del contexto del proyecto, la selección de procedimientos y la supervisión de los trabajos delegados.
_Avoid_: jefe, encargado, orquestador como nombres alternativos del mismo rol.

**Director**:
El rol que muestra al operador todos los proyectos de isSWF de la máquina, con sus iniciativas y lo que espera una decisión. Muestra en solo lectura y no concede autoridad; a petición explícita del operador puede encargar una tarea concedida al coordinador de un proyecto, que se ejecuta como su propia sesión sin interfaz, bajo las reglas y guardas de ese proyecto (las ejecuciones reales de I0070/J003 en Windows vieron actuar la guarda de comandos del proyecto en esa sesión en ambos hosts; las demás guardas y hooks no se ejercitaron). Nunca trabaja en un proyecto por sí mismo, y cada proyecto conserva su propio coordinador.
_Avoid_: jefe, encargado u orquestador como nombres alternativos del mismo rol; no es un segundo coordinador.

**Encargo**:
Un objetivo autorizado con alcance y criterios de éxito que puede requerir uno o varios trabajos.

**Trabajo**:
Una unidad acotada de ejecución con brief, dependencias, resultado y comprobaciones propios.
_Avoid_: sesión para nombrar un trabajo.

**Listo para integrar**:
El estado de un trabajo (`ready`) cuya última revisión aprobó y cubre su último intento, y que aún no está integrado. `isswf-status` y el panel de iniciativas lo derivan de los registros del trabajo; nadie lo escribe en un plan.
_Avoid_: hecho o completado para un trabajo sin integrar; en curso para trabajo revisado que solo espera la integración.

**Tamaño de trabajo**:
La clase XS, S, M o L de un trabajo, elegida por el coste de verificar el cambio: XS es un cambio a un archivo de unas 20 líneas que no cambia ningún contrato, permiso ni formato de registro, S un flujo, M dos o tres flujos relacionados o un riesgo especial bien acotado, y L cualquier otro caso. Consulta la [guía de planificación](.agents/roles/references/planning.md#size-units-by-verification-cost), en inglés.
_Avoid_: esfuerzo o complejidad como nombres del tamaño, que lo fija el coste de verificación.

**Slice**:
Una unidad funcional que entrega un comportamiento completo, acotado y verificable por sí mismo. Un trabajo puede abarcar una o varias slices; un encargo puede requerir varios trabajos.
_Avoid_: capa como unidad de entrega de una funcionalidad.

**Brief**:
El contrato de un trabajo: su objetivo, alcance, contexto, restricciones y criterios de éxito.

**Grounding**:
La comprobación del encargo contra el código y las fuentes pertinentes antes de actuar sobre él.
_Avoid_: research cuando se quiere dar por obligatorio un agente investigador adicional.

**Worker**:
Un agente responsable de ejecutar un trabajo dentro de su brief, usando las skills pertinentes.
_Avoid_: implementador cuando el trabajo es investigación u otra tarea sin cambios de código.

**Revisor**:
Un agente con contexto independiente que evalúa un candidato mediante criterios explícitos y devuelve hallazgos o un veredicto.

**Candidato**:
La versión concreta de una entrega sometida a verificación, revisión o aceptación.

**Evidencia**:
Un resultado observado y atribuible a un candidato o contexto concreto que respalda una afirmación.
_Avoid_: PASS sin indicar qué se comprobó.

**Modo de verificación**:
La forma de comprobar un candidato: mecánica, empírica, semántica o combinada. La mecánica (en lenguaje llano, determinista) comprueba el resultado de un procedimiento fijo, como bytes, hashes y enlaces. La empírica observa cada criterio de aceptación ejecutando pruebas o recorridos sobre el candidato exacto, cada uno con capacidad demostrada de fallar. La semántica es el juicio de un revisor sobre lo que la ejecución no puede demostrar. La combinada juzga semánticamente un procedimiento modificado y verifica su resultado de forma mecánica o empírica.
_Avoid_: revisión como sinónimo de todos los modos, porque solo el modo semántico necesita que un revisor lea el cambio.

**Commit RED**:
Un commit que contiene solo una prueba de comportamiento cuyo fallo se debe a que falta el comportamiento solicitado; cuando el brief selecciona TDD, precede a un commit GREEN independiente con la corrección de producción.

**Prueba de propiedades**:
Una prueba que genera muchas entradas a partir de una semilla fija y comprueba que una regla se cumple en todas. Solo prueba las formas que escribe su generador.
_Avoid_: prueba aleatoria, porque la semilla hace que cada ejecución sea igual.

**Cierre técnico**:
La condición de una entrega que cumple el encargo y las comprobaciones requeridas sin hallazgos bloqueantes abiertos.
_Avoid_: terminado cuando todavía falta aceptación o integración.

**Aceptación**:
La decisión del operador de admitir una entrega concreta como cumplimiento del encargo.
_Avoid_: merge como sinónimo de aceptación.

**Bloqueo**:
Una condición identificada que impide avanzar un trabajo hasta que se resuelve.

**Sesión de trabajo**:
Un conjunto de actividades que el operador delimita y cierra explícitamente para revisar sus resultados y pendientes.
_Avoid_: conversación o proceso como sinónimos de sesión de trabajo.

**Retrospectiva**:
El análisis de evidencias de una iniciativa o sesión para proponer mejoras al proyecto o a la factory.

**Comprobación de efecto**:
El comando, la consulta de registro o la observación, con el resultado que indicaría que ayudó, que muestra si una mejora aceptada ayudó; la siguiente retrospectiva la vuelve a ejecutar mientras está abierta.

**Miss**:
Un defecto que pasó la revisión y las comprobaciones locales y se descubrió después, como un fallo de CI en un candidato revisado, una reversión, un commit sin revisión o un falso aprobado.
_Avoid_: fallo como nombre de este defecto registrado, porque también nombra resultados de comprobaciones.

**Entrevista**:
Un intercambio opcional en el que un agente hace al operador una pregunta cada vez, cada una con una respuesta recomendada, hasta que la especificación no deja nada que presuponer, inferir ni decidir. Las respuestas se registran como confirmadas por el operador; los puntos abiertos cuando el operador la detiene se registran como supuestos. Es para trabajos grandes o poco claros, o cuando el operador la pide; no es el mensaje corto de **Before the start**.
_Avoid_: cuestionario cuando sugiera una lista o un número fijo de preguntas.

**Before the start** (antes de empezar):
La sección del plan que conserva lo que el coordinador dijo al operador en un mensaje antes del primer brief de una iniciativa: hasta cuatro preguntas con sus respuestas, las suposiciones, o las palabras del operador de que no quiere preguntas. La guarda de commit rechaza ese brief sin ella y no puede saber si una pregunta es buena ni si falta una suposición.

**Archivo de selección**:
El `dispatch-selection.json` local del proyecto, que registra, con una entrada por host y agente, el modelo y el esfuerzo aprobados para cada agente de rol de isSWF. La guarda de despacho compara una delegación con él; una línea `Override:` en un prompt sustituye una entrada solo para esa llamada. En modo automático, una tabla del mismo archivo da al worker y al revisor de un trabajo su host, modelo y esfuerzo según su tamaño o porque es un trabajo difícil.
_Avoid_: tabla de modelos o archivo de enrutamiento; no contiene un orden de reserva ni es el `models.json` heredado.

**Guarda de despacho**:
La comprobación del host que rechaza una delegación a un agente de rol de isSWF antes de que empiece el hijo cuando incumple las condiciones previas al despacho. Superarla no es una autorización.

**Inventario de proyectos**:
El archivo por usuario, fuera de cualquier repositorio, en el que `isswf-setup` registra cada proyecto de esta máquina que tiene una configuración de isSWF, con su directorio de estado y la versión que registró cada host. `tools/isswf-projects.mjs list` lo lee y lo marca como incompleto: no figuran los proyectos configurados antes de que existiera.
_Avoid_: registro de proyectos o descubrimiento; solo lista lo que la configuración registró y no concede nada.

**Handoff de revisión**:
El archivo con el diff exacto `base..candidate`, su número de bytes y su SHA-256, y el sobre `isswf.handoff/1` que escribe `tools/isswf-handoff.mjs review` para un revisor sin herramientas de evidencia de Git vinculadas. La guarda de despacho los comprueba antes de que empiece un revisor; comprobarlos no concede nada.
_Avoid_: handoff de sesión (otro modo, aún no construido) o el handoff compacto que cierra una unidad funcional.

**Receta de arranque** (*start recipe*):
Sección de `project-setup.md`, aprobada por el operador, que dice cómo arrancar la aplicación del proyecto, saber que está lista, comprobarla y detenerla. Un brief que la incluye cubre solo esos comandos.
_Avoid_: tratar un comando de arranque encontrado en el repositorio como permiso para ejecutarlo.
