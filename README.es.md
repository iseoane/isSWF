# isSWF

[English](README.md) | Español

isSWF es una factoría de software asistida por IA: los agentes de IA hacen el trabajo y tú tomas las decisiones. Divide una petición en trabajos pequeños y fáciles de comprobar, elige las comprobaciones según el riesgo y conserva evidencias de lo que se hizo, de modo que nada se fusiona ni se publica si tú no lo decides.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/es/first-session.svg" alt="Una sesión de terminal simulada y abreviada: instalar, configurar, preguntar a isswf-howto, enviar al coordinador una primera petición y después revisión, pull request, tu aprobación y una retrospectiva." width="100%"></td>
<td width="50%" valign="top"><img src="docs/es/workflow.svg" alt="Resumen del flujo de isSWF: un encargo va de ti al coordinador y pasa por un brief preparado, un implementador, una revisión opcional y la entrega, hasta que lo apruebas." width="100%"></td>
</tr>
</table>

La animación de la izquierda es una sesión simulada y abreviada en Claude Code, no una grabación. Sigue los pasos de la sección siguiente.

La imagen de la derecha es un resumen: las cajas son pasos y las flechas muestran adónde va el trabajo después. Para ver la versión en la que cada paso enumera las preguntas que se hace, abre el [diagrama interactivo](https://iseoane.github.io/isSWF/docs/es/workflow.html) ([English](https://iseoane.github.io/isSWF/docs/en/workflow.html)). [Cómo se decide el trabajo](docs/es/reference.md#cómo-se-decide-el-trabajo-y-quién-decide) lo explica con palabras.

## Una primera sesión completa

1. **Instálalo.** isSWF funciona con **Pi** y con **Claude Code**, los asistentes de programación en los que se ejecutan los agentes, en Windows y Linux. Sigue la [guía de instalación](docs/es/installation.md) de tu entorno. Pi necesita además la extensión `pi-subagents`, que se instala por separado, y la [compatibilidad de los hosts](docs/host-portability.md) indica qué puede hacer cada uno. Instalar no inicia ningún agente.
2. **Configura tu proyecto.** En el repositorio donde quieras trabajar, ejecuta `/skill:isswf-setup` en Pi o `/isswf:isswf-setup` en Claude Code. La configuración pregunta qué modelos usar, dónde guardar el trabajo y cuáles son las comprobaciones, y prepara una pequeña entrada en el `AGENTS.md` del proyecto.
3. **Haz una primera petición.** Dirígete al coordinador, el agente que planifica el trabajo y llama a los demás, por ejemplo: `/isswf:isswf-coordinator Añade un botón para limpiar el filtro que restaure la lista completa.` En Pi, usa `/skill:isswf-coordinator`. Una petición normal no pone en marcha la factoría; solo lo hace una petición explícita. Consulta [tu primera petición](docs/es/getting-started.md).
4. **¿No sabes qué pedir?** Ejecuta `/skill:isswf-howto` en Pi o `/isswf:isswf-howto` en Claude Code. Te dice qué skill (una tarea ya preparada que puedes pedir por su nombre) o flujo encaja, enlaza su origen y termina con un prompt que puedes enviar al coordinador. Nunca inicia trabajo. Por ejemplo (ilustrativo):

   > Tú: `/isswf:isswf-howto` Una prueba de mi proyecto falla de vez en cuando y no sé por qué. ¿Qué debo usar?
   >
   > Respuesta: Una causa desconocida e intermitente es una tarea de depuración, que cubre la skill [isswf-debug](.agents/skills/isswf-debug/SKILL.md). Reproduce el fallo y reúne evidencias de la causa; no cambia código salvo que lo pidas. Puedes enviar el prompt siguiente al coordinador, o ejecutar `/isswf:isswf-debug` directamente.
   >
   > ```text
   > Investiga por qué la prueba checkout.spec falla de forma intermitente. Solo diagnostica: encuentra la causa con evidencias y no cambies código. Informa de la causa y del siguiente paso.
   > ```

5. **El coordinador planifica y registra.** Escribe un plan y un brief corto (las instrucciones de un trabajo) como archivos Markdown en tu proyecto, y un worker, un agente que cambia el código y lo comprueba, hace cada trabajo. Los registros de una iniciativa, una pieza de trabajo con seguimiento, se describen en [cómo se registra una iniciativa](docs/es/reference.md#cómo-se-registra-una-iniciativa).
6. **Sigue el avance.** En Claude Code, activa el [panel de iniciativas](docs/es/reference.md#el-panel-de-iniciativas) para ver planes, trabajos y revisiones como tarjetas.

   ![Una vista simulada del panel de iniciativas de Claude Code con datos de demostración: una iniciativa empieza como no activa y luego un trabajo pasa de en curso a en revisión y a completado.](docs/es/initiatives-panel.svg)

   La animación del panel es simulada, con datos de demostración. Solo muestra campos y estados que el panel dibuja.

   El panel tiene además un interruptor AutoWakeUp, desactivado por defecto: si está activado y la ventana de uso de cinco horas llega al 90 % o más mientras hay un trabajo en curso, el panel abierto programa un único mensaje para la hora de renovación más cinco minutos, que pide al coordinador revisar el estado y continuar solo el trabajo ya autorizado. La programación dura solo mientras la sesión de Claude sigue abierta. Consulta el [panel de iniciativas](docs/es/installation.md#panel-de-iniciativas).
7. **Revisión, PR y tu aprobación.** Cuando el riesgo lo pide, un revisor, un agente distinto, comprueba el cambio, también un cambio pequeño que hizo el propio coordinador (una revisión de solo código frente a tu petición). En un proyecto que usa GitHub, el coordinador abre después una pull request (PR) y espera a que pase la integración continua (CI), las comprobaciones automáticas; un proyecto sin remoto mantiene el trabajo en local. Tú decides si se fusiona. Nada se fusiona ni se publica sin ti. Consulta [cómo llegan los cambios a main](docs/es/reference.md#cómo-llegan-los-cambios-a-main).
8. **Cierra con una retrospectiva.** Cuando se cierra una iniciativa, el coordinador propone la skill `isswf-retrospective` en una línea y solo la ejecuta si aceptas; repasa lo ocurrido y propone mejoras como borradores. Tú decides cuáles conservar.

## ¿Coordinador o director?

- **Coordinador: trabajo dentro de un proyecto.** Úsalo desde una sesión abierta en ese proyecto. Planifica, despacha implementadores y revisiones, abre la PR y aplica las reglas y guardas propias de ese proyecto.
- **Director: vista general de varios proyectos.** Úsalo desde cualquier sesión cuando llevas varios proyectos a la vez: `/isswf:isswf-director` en Claude Code o `/skill:isswf-director` en Pi. Muestra, solo en lectura, todos los proyectos de isSWF del inventario con sus iniciativas abiertas, el siguiente trabajo y lo que espera tu decisión. La vista no concede nada y no cambia nada. Cuando indicas en esa sesión una tarea y su concesión, el director también puede encargarla al coordinador de un proyecto, que se ejecuta como su propia sesión sin interfaz en ese proyecto (en Windows, las ejecuciones reales en ambos hosts vieron cómo la guarda de comandos del proyecto rechazaba una instalación de paquetes dentro de esa sesión; las demás guardas y hooks no se ejercitaron), con como máximo el límite de sesiones que elegiste en la configuración (2 por defecto) en la máquina; consulta [Encargar una tarea al coordinador de un proyecto](docs/es/operations.md#encargar-una-tarea-al-coordinador-de-un-proyecto).

El inventario solo lista los proyectos configurados después de que existiera; consulta el [inventario de proyectos](docs/es/operations.md#inventario-de-proyectos).

![Un diagrama: llegas al director desde cualquier sesión, que muestra una vista de lectura de todos los proyectos; cada proyecto tiene su propio coordinador, que se usa desde una sesión de ese proyecto y reparte el trabajo a implementadores y revisores. Una flecha del director a los coordinadores muestra el encargo opcional de una tarea concedida.](docs/es/director.svg)

## Cómo funciona, en cuatro líneas

- **Trabajos pequeños y verificables.** Cada trabajo recibe un tamaño según lo difícil que sea comprobarlo, y uno grande se divide. [Dividir el trabajo](docs/es/reference.md#dividir-el-trabajo-en-trabajos-por-tamaño).
- **Pruebas elegidas según el riesgo.** Cada trabajo ejecuta las pruebas que corresponden a su cambio; la comprobación completa se ejecuta al final y, con GitHub, en la CI de cada PR. [Qué pruebas se ejecutan y cuándo](docs/es/reference.md#qué-pruebas-se-ejecutan-y-cuándo).
- **Tres formas de verificar.** Mecánica (también llamada determinista), con comprobaciones de herramientas; empírica, ejecutando pruebas; y semántica, con un revisor que lee el cambio. [Tres formas de verificar](docs/es/reference.md#tres-formas-de-verificar).
- **Nada se publica sin ti.** Con entrega mediante GitHub, la factoría abre una PR y tú apruebas la fusión; sin remoto, nada sale de tu equipo hasta que lo publiques. [Quién decide qué](docs/es/reference.md#cómo-se-decide-el-trabajo-y-quién-decide).

Las comprobaciones automáticas no dependen de que un agente se acuerde: en un proyecto isSWF rechazan un commit en la rama equivocada o un comando de shell que obtiene paquetes, y recuerdan al coordinador que recargue sus instrucciones y relea los registros tras compactar una conversación larga (observado en una compactación manual en Claude Code). Antes de fusionar una rama, subirla o abrirla como PR, un sello de verificación muestra que las comprobaciones del proyecto pasaron en ese commit; por defecto, un sello ausente solo añade una nota, y el modo `enforce` rechaza el comando. `isswf-status --next` imprime el trabajo que toca iniciar sin llamar a ningún modelo, y los informes de tokens salen de contadores registrados y los costes son estimaciones, no facturación. [Más guardas e informes](docs/es/reference.md#más-guardas-e-informes) enumera cada una.

## En qué se apoya

Dos herramientas opcionales hacen que los agentes estén mejor informados. isSWF funciona sin ellas y no las instala.

- [Engram](https://github.com/Gentleman-Programming/engram) da a los agentes memoria persistente entre sesiones, para que no se pierdan las decisiones ni los descubrimientos. Se ejecuta en tu equipo y tiene su propio instalador.
- [Codegraph](https://github.com/colbymchenry/codegraph) indexa tu código como un grafo en tu equipo, de modo que los agentes encuentran dónde están las cosas y qué depende de ellas con menos lecturas de archivos.

Gracias a la organización Gentleman-Programming, que desarrolla Engram, a colbymchenry, que desarrolla Codegraph, y a sus colaboradores. La configuración indica si cada una está disponible, y la [guía de instalación](docs/es/installation.md#inicializar-un-proyecto) explica cómo conectarlas.

## Más información

- [Cómo funciona la factoría](docs/es/reference.md)
- [Índice de documentación](docs/es/index.md)
- [Glosario](GLOSSARY.es.md)
- [Colaborar](docs/es/development.md)
- Licencia: MIT.
