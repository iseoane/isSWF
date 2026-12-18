# Posibles acciones futuras

[Inicio](../../README.es.md) · [Documentación](index.md) · [English](../en/future-actions.md)

Son propuestas, no funcionalidades implementadas, un calendario de entrega ni permisos para ejecutar trabajos. Antes de abordar una, comprueba el código actual y acuerda el alcance. Los planes existentes registran decisiones; no demuestran que esté implementado todo lo previsto.

## Calidad de la revisión

Detectar defectos escapados y medir frente a ellos los niveles de riesgo es ahora I0108 J017 y J020. Sigue abierto: volver a ejecutar el perfil del revisor sobre los casos confirmados cada vez que cambien su metodología, su modelo o su esfuerzo, y ejecutarlo sobre candidatos limpios conocidos para contar las falsas alarmas.

Probar la verificación formal con un invariante de alto riesgo, tras el modo de revisión empírico (I0033). Un candidato es «nunca cambiar el pin de un proyecto mientras haya una ejecución registrada activa» en el lanzador (`tools/isswf.mjs`), donde caídas, reintentos y recuperaciones pueden intercalarse en órdenes que los tests rara vez alcanzan. Modelarlo con un comprobador de modelos como TLA+, demostrar que la comprobación falla con una variante sin la protección y registrar qué archivos y commit cubre el modelo para que se vea cuándo queda desfasado. Antes de empezar, valorar la dependencia de desarrollo de Java/TLC y el riesgo de que el modelo se separe del código.

Permitir que un proyecto destino declare umbrales numéricos de calidad para el código cambiado en su `REVIEW.md` o en su registro de configuración: una puntuación de complejidad como CRAP, duplicación y tests de mutación diferenciales. El worker los ejecutaría antes de la entrega y el revisor comprobaría los resultados. Costes: nuevas dependencias de desarrollo fijadas, ejecuciones de mutación lentas con ruido de mutantes equivalentes y umbrales que se pueden manipular. Probarlo primero en `tools/`. Fuente: [unclebob/ub-mode](https://github.com/unclebob/ub-mode) (3da62bf3) y [unclebob/swarm-forge](https://github.com/unclebob/swarm-forge) (f4f5fbca).

Ofrecer una asignación opcional de refactorización cuando los tests pasen, que el coordinador seleccionaría para funcionalidades grandes, con el comportamiento fijado por los tests existentes. Costes: una llamada adicional al modelo y más cambios en el código. Nunca sería una fase obligatoria. Fuente: los mismos repositorios.

## Trasladado a iniciativas

El guard contra la manipulación de los gates es I0108 J027, el riesgo de merge del revisor y su gate son I0108 J013-J016 (una política de merge escrita por el proyecto en su registro de setup sigue siendo una acción futura) y el formateador del repositorio es I0110.
