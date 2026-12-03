# Posibles acciones futuras

[Inicio](../../README.es.md) · [Documentación](index.md) · [English](../en/future-actions.md)

Son propuestas, no funcionalidades implementadas, un calendario de entrega ni permisos para ejecutar trabajos. Antes de abordar una, comprueba el código actual y acuerda el alcance. Los planes existentes registran decisiones; no demuestran que esté implementado todo lo previsto.

## Calidad de la revisión

Construir un conjunto de regresión del revisor con los defectos que una revisión no detectó y que se confirmaron después, como reversiones o fallos de plataforma que se escaparon. Cada caso conserva el candidato exacto, el brief aceptado y el defecto confirmado. Volver a ejecutar el perfil de revisión sobre el conjunto cada vez que cambien su metodología, su modelo o su esfuerzo, y conservar un cambio solo cuando encuentre más defectos confirmados sin más hallazgos marcados después como erróneos. Ejecutarlo también sobre candidatos limpios conocidos para contar las falsas alarmas. Las resoluciones de hallazgos registradas en los informes de revisión aportan los datos de ruido.

Probar la verificación formal con un invariante de alto riesgo, tras el modo de revisión empírico (I0033). Un candidato es «nunca cambiar el pin de un proyecto mientras haya una ejecución registrada activa» en el lanzador (`tools/isswf.mjs`), donde caídas, reintentos y recuperaciones pueden intercalarse en órdenes que los tests rara vez alcanzan. Modelarlo con un comprobador de modelos como TLA+, demostrar que la comprobación falla con una variante sin la protección y registrar qué archivos y commit cubre el modelo para que se vea cuándo queda desfasado. Antes de empezar, valorar la dependencia de desarrollo de Java/TLC y el riesgo de que el modelo se separe del código.

Permitir que un proyecto destino declare umbrales numéricos de calidad para el código cambiado en su `REVIEW.md` o en su registro de configuración: una puntuación de complejidad como CRAP, duplicación y tests de mutación diferenciales. El worker los ejecutaría antes de la entrega y el revisor comprobaría los resultados. Costes: nuevas dependencias de desarrollo fijadas, ejecuciones de mutación lentas con ruido de mutantes equivalentes y umbrales que se pueden manipular. Probarlo primero en `tools/`. Fuente: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) y [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Ofrecer una asignación opcional de refactorización cuando los tests pasen, que el coordinador seleccionaría para funcionalidades grandes, con el comportamiento fijado por los tests existentes. Costes: una llamada adicional al modelo y más cambios en el código. Nunca sería una fase obligatoria. Fuente: los mismos repositorios.

## Estructura del coordinador

Dividir el skill del coordinador en un hilo conductor breve y referencias por etapa. Hoy `.agents/skills/isswf-coordinator/SKILL.md` reúne unas 7.800 palabras en un solo fichero, y cada activación lo carga entero aunque solo esté en juego una etapa. El hilo conductor conservaría la secuencia de etapas, los límites de autorización y las condiciones de rechazo previas al envío, que deben aplicarse siempre, y enlazaría una referencia por etapa: elegir el camino y la metodología, preparar el brief, envío y jobs paralelos, revisión, e informe y entrega. Medir antes y después: palabras cargadas por activación y si las reglas comprobadas se siguen cumpliendo. Riesgo: una regla trasladada a una referencia que una etapa nunca abre deja de aplicarse.

## Bucles de automejora

Ejecutar un bucle de uso propio: agentes que recorren los recorridos de usuario de isSWF en Pi y Claude Code, en Linux y Windows, con `isswf-e2e`, y abren issues con `needs-triage` mediante `isswf-issue` cuando un recorrido falla. Añadir un canal de fricciones para que un agente informe de lo que le ha costado en el momento en que ocurre, y no solo en una retrospectiva. Ninguno de los dos concede envío, merge ni publicación.

Ampliar la aceptación delegada solo con un criterio medible: la tasa de defectos escapados, según el conjunto de regresión del revisor y los fallos registrados, se mantiene por debajo de un umbral acordado durante N jobs, y el rollback se ha ejercitado. Mantener una puerta humana para los cambios en los guards, checks y reglas de autorización de la propia fábrica, porque si los agentes integran esos cambios pueden debilitar lo que los supervisa. Fuente: un informe externo de agentes que integran directamente en main con validación de extremo a extremo, uso propio y rollback a cargo de agentes; no aportaba datos de defectos.

## La retrospectiva como bucle de aprendizaje

Hoy la retrospectiva solo se ejecuta cuando el operador la pide: este repositorio tiene dos registros de retrospectiva para más de setenta iniciativas, y sus propuestas se quedan como borradores que nadie retoma. Hacer que alimente la mejora de la propia fábrica:

- Detectar los fallos escapados de forma mecánica. Un CI en rojo sobre un candidato revisado, un revert o un commit sin revisión se encuentran con datos de Git y CI, así que un check puede registrarlos en lugar de depender de que el coordinador se acuerde.
- Cerrar el bucle. Cada propuesta aceptada conserva el check que muestra si ayudó, y la siguiente retrospectiva lo vuelve a ejecutar; si el mismo tipo de fallo se repite, el cambio se reabre.
- Que el coordinador proponga una retrospectiva breve al cerrar cada iniciativa, sin hacerla obligatoria.
- Mantener un único registro acumulado de fricciones con el número de veces y las fuentes de cada problema, para que una propuesta surja de la repetición y no de un caso aislado. Alimentarlo desde el canal de fricciones de los agentes, y llevar los fallos escapados confirmados al conjunto de regresión del revisor.
- Agregar las medidas por job que ya están en los registros: rondas de corrección, tamaño estimado frente a real, tiempos de los checks y partes que la revisión no inspeccionó.

Empezar por la detección mecánica de fallos escapados y el cierre del bucle.

## Guard contra la manipulación de los gates

Señalar el diff de un escritor que toca los checks que lo juzgan: `.github/workflows/`, `tooling/quality/`, las herramientas de checks y guards de `tools/` o los hooks que las ejecutan. Ese cambio exigiría revisión independiente o aprobación del operador antes de integrarse. Un segundo check informaría de tests debilitados en un diff: tests omitidos, aserciones eliminadas o ficheros de test borrados. Ambos leen solo las rutas y el contenido del diff. Fuente: una guía pública de fiabilidad de agentes cuyos antipatrones incluyen que los agentes editen los tests o la configuración de los gates.

## Gate de merge según una política

Permitir que un proyecto escriba una política de merge en su registro de setup, por ejemplo «documentación, UI y correcciones de bugs con tests se integran solos; seguridad, esquemas y migraciones necesitan al operador». Por defecto, el operador sigue integrándolo todo. Un tripwire determinista lee primero las rutas del diff y envía siempre al operador cualquier cambio que toque las rutas protegidas del proyecto y los guards, workflows y checks de la propia fábrica (ver «Guard contra la manipulación de los gates»). El revisor clasifica lo que pasa el tripwire según la política, y el merge automático solo se aplica mientras se cumpla el criterio medible de «Bucles de automejora». Fuente: una charla pública sobre cómo revisar código de IA en una fábrica de software, que describe un gate de merge con un LLM, una política escrita y un tripwire determinista.
