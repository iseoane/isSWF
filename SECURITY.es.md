# Política de seguridad

[English](SECURITY.md) | Español

## Versiones con soporte

Solo tiene soporte la [última versión publicada](https://github.com/iseoane/isSWF/releases/latest).

## Cómo comunicar una vulnerabilidad

No publiques los detalles de una vulnerabilidad en una issue, una pull request ni un comentario.

1. Abre la [pestaña Security](https://github.com/iseoane/isSWF/security) del repositorio.
2. Si ofrece **Report a vulnerability**, úsalo. Ese aviso solo lo ven quienes mantienen el proyecto.
3. Si no lo ofrece, [abre una issue](https://github.com/iseoane/isSWF/issues/new) que solo pida un contacto privado. No cuentes nada del problema, de la parte afectada ni de cómo reproducirlo.

## Qué protegen las guardas

isSWF tiene guardas que rechazan comandos arriesgados y comprueban los registros antes de fusionar, subir o abrir una pull request. Sirven para evitar errores. No son una barrera de seguridad frente a un worker hostil: un agente que quiera saltárselas puede encontrar la forma. Ejecuta agentes solo sobre código y con credenciales que estés dispuesto a exponerles.
