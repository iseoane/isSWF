# Posibles acciones futuras

[Inicio](../../README.es.md) · [Documentación](index.md) · [English](../en/future-actions.md)

Son propuestas, no funcionalidades implementadas, un calendario de entrega ni permisos para ejecutar trabajos. Antes de abordar una, comprueba el código actual y acuerda el alcance. Los planes existentes registran decisiones; no demuestran que esté implementado todo lo previsto.

## Calidad de la revisión

Detectar defectos escapados y medir frente a ellos los niveles de riesgo es ahora I0108 J017 y J020. Sigue abierto: volver a ejecutar el perfil del revisor sobre los casos confirmados cada vez que cambien su metodología, su modelo o su esfuerzo, y ejecutarlo sobre candidatos limpios conocidos para contar las falsas alarmas.

Probar la verificación formal con un invariante de alto riesgo, tras el modo de revisión empírico (I0033). Un candidato es «nunca cambiar el pin de un proyecto mientras haya una ejecución registrada activa» en el lanzador (`tools/isswf.mjs`), donde caídas, reintentos y recuperaciones pueden intercalarse en órdenes que los tests rara vez alcanzan. Un comprobador de modelos como TLC, el de TLA+, no lee el código: prueba todos los órdenes posibles de los pasos en un modelo pequeño y escrito del diseño, y devuelve la secuencia que rompe una regla. Un piloto acotado sería:

1. Escribir primero las reglas en lenguaje corriente, para que el operador las lea: el pin solo cambia cuando no existe ningún lease ni sigue en ejecución ninguna herramienta iniciada por el lanzador, y una operación nunca elimina el claim de otra.
2. Modelar solo el claim, los leases, el pin y la herramienta iniciada, con dos versiones y unas pocas operaciones `exec`, `migrate`, `rollback` y `recover` simultáneas. Permitir que un lanzador se caiga entre dos pasos cualesquiera. Dos `recover` simultáneos son un buen primer escenario, porque `recover` comprueba el claim existente pero no toma uno propio.
3. Ejecutar el comprobador y después romper el modelo a propósito, por ejemplo quitando la comprobación de inactividad. Si no protesta, el modelo comprueba otra cosa.
4. Reproducir en el lanzador real cualquier secuencia que encuentre, con un test que lo pause o lo detenga en esos pasos. Hasta entonces es una hipótesis sobre el diseño, no un defecto.
5. Trasladar las mismas reglas a tests del código real, por ejemplo con secuencias de operaciones generadas, porque un modelo correcto no demuestra que el código lo siga.

Registrar qué archivos y commit cubre el modelo para que se vea cuándo queda desfasado. Mantener el modelo y su dependencia de Java/TLC solo para desarrollo, fuera del paquete. Parar tras este único invariante y ampliarlo solo si el piloto encuentra un defecto real o un test que falta. Fuente: Addy Osmani, [Testing for coding agents](https://addyo.substack.com/p/testing-for-coding-agents).

Permitir que un proyecto destino declare umbrales numéricos de calidad para el código cambiado en su `REVIEW.md` o en su registro de configuración: una puntuación de complejidad como CRAP, duplicación y tests de mutación diferenciales. El worker los ejecutaría antes de la entrega y el revisor comprobaría los resultados. Costes: nuevas dependencias de desarrollo fijadas, ejecuciones de mutación lentas con ruido de mutantes equivalentes y umbrales que se pueden manipular. Probarlo primero en `tools/`. Fuente: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) y [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Ofrecer una asignación opcional de refactorización cuando los tests pasen, que el coordinador seleccionaría para funcionalidades grandes, con el comportamiento fijado por los tests existentes. Costes: una llamada adicional al modelo y más cambios en el código. Nunca sería una fase obligatoria. Fuente: los mismos repositorios.

## Coste de cada ejecución

Elegir el modelo y el esfuerzo del worker según el tamaño y el tipo del trabajo, en lugar de un valor fijo para cada rol. El brief ya indica los dos, así que bastaría una tabla en `dispatch-selection.json`, sin un modelo que clasifique la tarea. Antes de construirla, comparar las ejecuciones registradas: si los trabajos XS y S hechos con menos esfuerzo o con un modelo más barato pasan la primera revisión tantas veces como ahora. Un tamaño desconocido conserva el valor del rol, y `Override:` sigue mandando. Costes: más combinaciones que aprobar y medir, y un trabajo pequeño pero difícil empieza con menos de lo que necesita. Fuente: [docs/routing.md](https://github.com/infinitary-labs/infinitary-apps/blob/main/docs/routing.md) de Infinitary (a3225fb6), donde el tipo de trabajo fija un nivel mediante reglas, y el nivel fija el modelo y el esfuerzo.

## Carpetas temporales

Borrar las carpetas temporales de isSWF al cerrar una iniciativa, antes de empezar la siguiente. Los tests que terminan ya limpian lo suyo (I0127 J010), pero una ejecución que se mata o llega a su tiempo límite deja sus carpetas, y nada las recoge: el 2026-12-27 ocupaban 1,2 GB de `/tmp`, y un test falló por la cuota. Un comando que el cierre ejecute siempre borraría solo carpetas creadas por isSWF, antiguas y que ningún proceso use, e informaría de lo que ha borrado. Debe funcionar en Linux y Windows y no tocar nunca las carpetas de otros programas o sesiones.

## Trasladado a iniciativas

El guard contra la manipulación de los gates es I0108 J027, el riesgo de merge del revisor y su gate son I0108 J013-J016 (una política de merge escrita por el proyecto en su registro de setup sigue siendo una acción futura) y el formateador del repositorio es I0110.
