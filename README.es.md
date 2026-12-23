# isSWF

[English](README.md) | Español

isSWF es una factoría de software asistida por IA: los agentes de IA hacen el trabajo y tú tomas las decisiones. Divide una petición en trabajos pequeños y fáciles de comprobar, elige las comprobaciones según el riesgo y conserva evidencias de lo que se hizo, de modo que nada se fusiona ni se publica sin tu autorización.

- **Para quién es:** personas que ya usan Pi o Claude Code y quieren cambios planificados y revisados, con registro de lo que se comprobó.
- **Lo que no hace por su cuenta:** arrancar ante una petición normal, fusionar, publicar ni instalar herramientas. Cada una de esas cosas la autorizas tú. Iniciar una iniciativa autoriza a fusionar sus trabajos cuando pasan su revisión y sus comprobaciones; iniciar un solo trabajo, no. Publicar una versión o cualquier otra cosa fuera de ese inicio necesita su propia aprobación.
- **Cómo se organiza el trabajo:** tu petición se convierte en una *iniciativa* (una pieza de trabajo con seguimiento), dividida en *trabajos*. Cada trabajo tiene un *brief* (sus instrucciones), un *worker* (un agente que cambia el código y lo comprueba) y, cuando el riesgo lo pide, un revisor. Lo que inicias determina quién fusiona el resultado.

<table>
<tr>
<td width="50%" valign="top"><img src="docs/es/first-session.svg" alt="Una sesión de terminal simulada y abreviada: instalar, configurar, preguntar a isswf-howto, enviar al coordinador una primera petición y después revisión, pull request, tu aprobación y una retrospectiva." width="100%"></td>
<td width="50%" valign="top"><img src="docs/es/workflow.svg" alt="Resumen del flujo de isSWF: una petición va de ti al coordinador y pasa por un brief preparado, un worker, una revisión opcional y la entrega, hasta que lo apruebas." width="100%"></td>
</tr>
</table>

La animación de la izquierda es una sesión simulada y abreviada en Claude Code, no una grabación. Sigue los pasos de la sección siguiente.

La imagen de la derecha es un resumen: las cajas son pasos y las flechas muestran adónde va el trabajo después. Para ver la versión en la que cada paso enumera las preguntas que se hace, abre el [diagrama interactivo](https://iseoane.github.io/isSWF/docs/es/workflow.html) ([English](https://iseoane.github.io/isSWF/docs/en/workflow.html)). [Cómo se decide el trabajo](docs/es/reference.md#cómo-se-decide-el-trabajo-y-quién-decide) lo explica con palabras.

## Antes de empezar

- Git y un proyecto Git existente.
- Pi o Claude Code, los asistentes de programación en los que se ejecutan los agentes, ya instalados.
- Una cuenta de modelo autenticada para los agentes.
- Antes de tu primera iniciativa: un remoto de GitHub al que puedas subir, CI en los pull requests y la autorización de solo registros. Comprueba [qué necesita el recorrido por defecto](docs/es/installation.md#qué-necesita-el-recorrido-por-defecto).
- Node.js 24 o posterior con npm, para instalar y ejecutar los paquetes que necesita la delegación.
- Linux o Windows en x64. El flujo completo necesita Linux; la compatibilidad con Windows es parcial.

## Inicio rápido

Descarga la [última versión publicada](https://github.com/iseoane/isSWF/releases/latest): `isswf-VERSION-bun-linux-x64.tgz` o `isswf-VERSION-bun-windows-x64.tgz`. Sustituye `VERSION` por el número de la versión, sin la `v`.

Linux (la comprobación debe mostrar `OK`):

```bash
V=VERSION
mkdir -p ~/isswf/$V && cd ~/isswf/$V
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-linux-x64.tgz
curl -fLO https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt
sha256sum --check --ignore-missing SHA256SUMS.txt &&
  tar -xzf isswf-$V-bun-linux-x64.tgz
```

Windows, con PowerShell (si la suma no coincide, muestra un error):

```powershell
$V = "VERSION"
New-Item -ItemType Directory -Force "$HOME\isswf\$V" | Out-Null
Set-Location "$HOME\isswf\$V"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/isswf-$V-bun-windows-x64.tgz"
curl.exe -fLO "https://github.com/iseoane/isSWF/releases/download/v$V/SHA256SUMS.txt"
$published = (Select-String "isswf-$V-bun-windows-x64.tgz" SHA256SUMS.txt).Line.Split(" ")[0]
$actual = (Get-FileHash "isswf-$V-bun-windows-x64.tgz" -Algorithm SHA256).Hash
if ($actual -eq $published) { tar -xzf "isswf-$V-bun-windows-x64.tgz" } else { Write-Error "Checksum mismatch: do not use this archive" }
```

El archivo solo se descomprime si pasa la comprobación. Si falla, no sigas. Una suma de comprobación no es una firma: indica que el archivo ha llegado sin cambios, no quién lo publicó.

Instala la carpeta `package` que has descomprimido y déjala en su sitio. Ejecuta estos comandos en la misma terminal, porque usan `$V`. En Claude Code:

```bash
claude plugin marketplace add "$HOME/isswf/$V/package"
claude plugin install isswf@isswf --scope user
```

O en Pi:

```bash
pi install "$HOME/isswf/$V/package"
```

Antes de tu primera petición, [instala los paquetes fijados de acpx](docs/es/installation.md#instalar-los-paquetes-de-delegación): la delegación en agentes los necesita. Después reinicia tu host, abre tu proyecto Git y ejecuta:

| Paso | Claude Code | Pi |
| --- | --- | --- |
| Configurar el proyecto | `/isswf:isswf-setup` | `/skill:isswf-setup` |
| Hacer una primera petición | `/isswf:isswf-coordinator` y tu petición | `/skill:isswf-coordinator` y tu petición |

La [guía de instalación](docs/es/installation.md) explica la instalación por proyecto, las actualizaciones y la compilación desde el código fuente.

## Una primera sesión completa

1. **Instálalo.** Sigue el [inicio rápido](#inicio-rápido) o la [guía de instalación](docs/es/installation.md) de tu entorno. El flujo instalado completo requiere por ahora Linux; la compatibilidad con Windows es parcial, y la [compatibilidad de los hosts](docs/host-portability.md) indica qué puede hacer cada host en cada sistema. Toda delegación pasa por `isswf dispatch`; ninguna extensión de Pi aparte es un requisito previo. Instalar no inicia ningún agente.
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
6. **Sigue el avance.** En Claude Code, activa el [panel de iniciativas](docs/es/reference.md#el-panel-de-iniciativas) para ver planes, trabajos y revisiones como tarjetas; en Pi, [consulta las iniciativas](docs/es/installation.md#iniciativas-en-pi) junto a la conversación en sesiones compatibles a pantalla completa o en el widget compacto en modo normal.

   ![Una vista simulada del panel de iniciativas de Claude Code con datos de demostración: una iniciativa empieza como no activa y luego un trabajo pasa de en curso a en revisión y a completado.](docs/es/initiatives-panel.svg)

   La animación del panel es simulada, con datos de demostración. Solo muestra campos y estados que el panel dibuja.

   Si lo activas, el panel de Claude Code también puede programar un mensaje para reanudar cuando la ventana de uso se agota; consulta el [panel de iniciativas](docs/es/installation.md#panel-de-iniciativas).
7. **Revisión, PR y fusión.** Cuando el riesgo lo pide, un revisor, un agente distinto, comprueba el cambio; esto vale también para los arreglos pequeños que el coordinador hace directamente. En un proyecto que usa GitHub, el coordinador abre después una pull request (PR) y espera a que pase la integración continua (CI), las comprobaciones automáticas; un proyecto sin remoto mantiene el trabajo en local. Quién decide la fusión depende de lo que hayas iniciado. Si iniciaste una iniciativa, ese inicio autoriza al coordinador a fusionar cada uno de sus trabajos cuando pasa su revisión y sus comprobaciones. Si iniciaste un solo trabajo o una sola funcionalidad, tú decides si se fusiona. Publicar una versión o cualquier otra cosa fuera de ese inicio necesita su propia aprobación. Consulta [cómo llegan los cambios a main](docs/es/reference.md#cómo-llegan-los-cambios-a-main).
8. **Cierra con una retrospectiva.** Cuando se cierra una iniciativa, el coordinador propone la skill `isswf-retrospective` en una línea y solo la ejecuta si aceptas; repasa lo ocurrido y propone mejoras como borradores. Tú decides cuáles conservar.

## ¿Coordinador o director?

- **Coordinador: trabajo dentro de un proyecto.** Úsalo desde una sesión abierta en ese proyecto. Planifica, despacha workers y revisiones, abre la PR y aplica las reglas y guardas propias de ese proyecto.
- **Director: vista general de varios proyectos.** Úsalo desde cualquier sesión cuando llevas varios proyectos a la vez: `/isswf:isswf-director` en Claude Code o `/skill:isswf-director` en Pi. Muestra, solo en lectura, todos los proyectos de isSWF del inventario con sus iniciativas abiertas, el siguiente trabajo y lo que espera tu decisión. La vista no concede nada y no cambia nada. Cuando indicas en esa sesión una tarea y el permiso que das para ella, el director también puede encargarla al coordinador de un proyecto, que se ejecuta como una sesión aparte en segundo plano en ese proyecto, con como máximo el límite de sesiones elegido en la configuración (2 por defecto) a la vez; consulta [Encargar una tarea al coordinador de un proyecto](docs/es/projects.md#encargar-una-tarea-al-coordinador-de-un-proyecto). Si esa sesión termina con preguntas numeradas para ti, el director puede continuar la misma sesión con tus respuestas numeradas en lugar de empezar de cero. Activa el [panel del director](docs/es/reference.md#el-panel-del-director), opcional en ambos hosts, para tener junto a tu sesión esta vista general y el estado de cada ejecución encargada; marca la ejecución que espera tus respuestas.

El inventario solo lista los proyectos configurados después de que existiera; consulta el [inventario de proyectos](docs/es/projects.md#inventario-de-proyectos).

![Un diagrama: llegas al director desde cualquier sesión, que muestra una vista de lectura de todos los proyectos; cada proyecto tiene su propio coordinador, que se usa desde una sesión de ese proyecto y reparte el trabajo a workers y revisores. Una flecha del director a los coordinadores muestra el encargo opcional de una tarea concedida.](docs/es/director.svg)

## Cómo funciona, en cinco líneas

- **Trabajos pequeños y verificables.** Cada trabajo recibe un tamaño según lo difícil que sea comprobarlo, y uno grande se divide. [Dividir el trabajo](docs/es/reference.md#dividir-el-trabajo-en-trabajos-por-tamaño).
- **Pruebas elegidas según el riesgo.** Cada trabajo ejecuta las pruebas que corresponden a su cambio; la comprobación completa se ejecuta al final y, con GitHub, en la CI de cada PR. [Qué pruebas se ejecutan y cuándo](docs/es/reference.md#qué-pruebas-se-ejecutan-y-cuándo).
- **Tres formas de verificar.** Mecánica (también llamada determinista), con comprobaciones de herramientas; empírica, ejecutando pruebas; y semántica, con un revisor que lee el cambio. [Tres formas de verificar](docs/es/reference.md#tres-formas-de-verificar).
- **Nada se publica sin ti.** Con entrega mediante GitHub, la factoría abre una PR; iniciar una iniciativa autoriza a fusionar sus trabajos cuando pasan su revisión y sus comprobaciones, iniciar un solo trabajo no, y cualquier versión o publicación fuera de ese inicio necesita tu aprobación. Sin remoto, nada sale de tu equipo hasta que lo publiques. [Quién decide qué](docs/es/reference.md#cómo-se-decide-el-trabajo-y-quién-decide).
- **Guardas, no memoria.** Las comprobaciones automáticas rechazan comandos arriesgados, como un commit en la rama equivocada o un comando que descarga paquetes, y comprueban que las comprobaciones del proyecto pasaron antes de fusionar, subir o abrir una PR. [Más guardas e informes](docs/es/reference.md#más-guardas-e-informes).

## En qué se apoya

Dos herramientas opcionales hacen que los agentes estén mejor informados. isSWF funciona sin ellas y no las instala.

- [Engram](https://github.com/Gentleman-Programming/engram) da a los agentes memoria persistente entre sesiones, para que no se pierdan las decisiones ni los descubrimientos. Se ejecuta en tu equipo y tiene su propio instalador.
- [Codegraph](https://github.com/colbymchenry/codegraph) indexa tu código como un grafo en tu equipo, de modo que los agentes encuentran dónde están las cosas y qué depende de ellas con menos lecturas de archivos.

Gracias a la organización Gentleman-Programming, que desarrolla Engram, a colbymchenry, que desarrolla Codegraph, y a sus colaboradores. La configuración indica si cada una está disponible, y la [guía de instalación](docs/es/installation.md#inicializar-un-proyecto) explica cómo conectarlas.

## Más información

- [Cómo funciona la factoría](docs/es/reference.md)
- [Índice de documentación](docs/es/index.md)
- [Registro de cambios](CHANGELOG.md), en inglés
- [Comunicar un problema de seguridad](SECURITY.es.md)
- [Glosario](GLOSSARY.es.md)
- [Comunicar un error o proponer un cambio](https://github.com/iseoane/isSWF/issues/new/choose)
- [Colaborar](CONTRIBUTING.es.md)
- Licencia: MIT.
