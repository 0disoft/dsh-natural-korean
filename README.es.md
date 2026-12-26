# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Plugin de DeepSeek Harness para configurar el estilo de escritura, el tono y la terminología en coreano por proyecto o por sesión.

Natural Korean añade instrucciones al prompt del sistema antes de que responda el modelo y le pide conservar el código, los comandos, el texto citado, los números y los términos técnicos. No realiza llamadas adicionales al modelo ni modifica las respuestas generadas.

## Funciones

- **Preajustes de estilo**: Ajusta el tono, la extensión y el tipo de documento predeterminados sin sobrescribir instrucciones personales, glosarios ni excepciones por proyecto.
- **Configuración por ámbito**: Combina valores globales, perfiles reutilizables, proyectos (por ruta absoluta), preajustes de tareas y sesiones con herencia y delegación a subagentes.
- **Glosarios y presupuestos**: Conserva términos originales o define traducciones coreanas preferidas con los modos de asignación `all`, `styleFirst` y `priority`.
- **Opciones de precisión**: Activa instrucciones opcionales sobre roles, orden y sujeto de comparación, y oraciones completas a nivel global o por ámbito, con vista previa del presupuesto.
- **Ejemplos locales**: Compara estilos y escenarios con textos en coreano escritos de antemano que no llaman al modelo ni modifican el borrador.
- **Diagnóstico, CLI y API**: Consulta las reglas activas, el coste y el origen de los ajustes en el chat, o valida, previsualiza, compara, archiva y migra configuraciones sin conexión con la CLI `natural-korean` y la API de JavaScript.

## Instalación

Requisitos: Node.js 22.18 o posterior, `pnpm` en el `PATH` y DeepSeek Harness `0.2.2-rc.5` o posterior (sin límite superior de versión). Haz una copia de seguridad del paquete anterior y del `cordis.patch.yml` del perfil antes de actualizar.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

La instalación desde npm se comprueba por separado de la publicación en el mercado. Si el mercado tarda en actualizarse, usa el comando anterior una vez verificada la instalación.

Si tu gestor de paquetes aún no refleja la versión más reciente, descarga el archivo desde [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) e instálalo desde el directorio de descarga:

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.71.0.tgz
```

## Inicio rápido

1. Reinicia DeepSeek Harness y abre **Settings → Natural Korean**.
2. Elige un **Preajuste de estilo** y compara los ejemplos integrados en coreano. Cambiar el idioma de la interfaz no afecta las instrucciones ni los ejemplos en coreano.
3. Selecciona **Aplicar ajustes** y ejecuta `/natural-korean` en un chat nuevo para inspeccionar las instrucciones ensambladas para esa sesión.

![Ajustes de Natural Korean en DeepSeek Harness](docs/images/settings-es.png)

| Ajuste predefinido | Tono | Extensión de la respuesta | Tipo de documento |
| --- | --- | --- | --- |
| Natural | Automático | Automático | General |
| Conversación amistosa | Conversacional cortés | Automático | General |
| Desarrollo conciso | Automático | Conciso | Desarrollo |
| Comunicación profesional | Cortés formal | Automático | Empresarial |
| Redacción natural | Automático | Detallado | Redacción |

Los preajustes solo modifican el tono, la extensión de la respuesta y el tipo de documento. Las instrucciones personales, los glosarios y las excepciones por proyecto se mantienen intactos.

Usa **Recargar** para descartar un borrador sin guardar, **Cargar ajustes anteriores** para revisar la última copia guardada antes de aplicar una nueva revisión e **Importar ajustes** para comprobar una copia JSON antigua con las reglas actuales (pulsa **Reemplazar borrador** para cargarla en el editor y luego **Aplicar ajustes** para guardarla).

## Configuración

### Proyectos, sesiones y glosarios

En **Ámbito → Proyectos, sesiones y perfiles**, añade rutas absolutas de proyecto, vincula perfiles reutilizables, asigna preajustes de tareas o define reglas por ámbito.

En **Vista previa de las instrucciones**, elige un proyecto o sesión y selecciona el destino en **Comparar instrucciones por ámbito**. Revisa el origen efectivo y los términos omitidos antes de aplicar la opción al borrador. Guarda los ajustes por separado.

Elige **Conservar el original** para términos como `Codex`. **Traducción preferida** requiere una traducción, por ejemplo `저장소` para `Repository`. Hay tres políticas de presupuesto.

- **Glosario completo primero (predeterminado)**: Incluye todo el glosario antes de las reglas de estilo opcionales cuando cabe en el presupuesto.
- **Reglas de estilo primero**: Asigna primero las reglas de estilo opcionales y luego incluye todo el glosario si hay espacio.
- **Términos importantes primero**: Incluye por orden de lista las entradas marcadas como importantes que quepan y, después, el resto que quepa.

Si solo cambia un ámbito, la comparación aparece directamente. Si cambian varios, abre la fila que quieras revisar. Cambia la vista previa a subagente con un padre de nivel superior para revisar la delegación. El presupuesto adicional estimado cubre todas las instrucciones aplicables.

### Opciones de precisión

En **Opciones de precisión**, los tres grupos opcionales empiezan desactivados:

- **Conservar los roles de cada persona**: Mantiene propietarios, encargados, remitentes y destinatarios sin intercambiarlos.
- **Respetar el orden de comparación solicitado**: Conserva el sentido de comparación y los términos pedidos. En **Versión de la instrucción** puedes elegir otras plantillas como **Expresiones obligatorias**, **Sujeto de comparación** y **Ambas**. **Sujeto de comparación** cambia el punto de vista sin garantizar el orden de salida; indica explícitamente el orden en el prompt cuando sea necesario.
- **Usar oraciones completas cuando se soliciten**: Exige predicados en notas o medidas cuando se pidan oraciones (hay redacciones alternativas en **Versión de la instrucción**).

Consulta **Comparar presupuestos de instrucciones** para ver si cabe cada plantilla, qué reglas se perderían respecto al borrador, cuántos términos se omitirían y el presupuesto necesario para incluirlo todo. Si subes el límite con el botón de presupuesto, ese valor se conserva aunque luego desactives las opciones.

En el editor de proyectos y sesiones, usa **Instrucciones opcionales de este ámbito** para sobrescribir elementos concretos o selecciona **Heredar** para volver al valor superior.

### Ejemplos locales

El selector **Situación del ejemplo** (mantenimiento del servidor, revisión de un presupuesto, aviso de incidencia, informe de revisión y eliminación de redundancias) y sus controles de destinatario, canal, datos, estado de aprobación, estado de la acción, orden de tres elementos y cambio de sujeto solo muestran texto en coreano redactado de antemano. Nunca modifican el borrador, no llaman al modelo ni se añaden a los prompts.

## Diagnóstico

Ejecuta estos comandos en el chat para revisar las instrucciones ensambladas en la sesión actual:

| Comando | Qué muestra |
| --- | --- |
| `/natural-korean` | Resumen del plan activo, uso del presupuesto y estado del ensamblaje |
| `/natural-korean detail` | Instrucciones seleccionadas y omitidas con orígenes y costes |
| `/natural-korean cost` | Decisión por regla y coste estimado del prompt |
| `/natural-korean sources` | Ruta de herencia y origen de cada ajuste activo |

Estos comandos reconstruyen el prompt localmente y no pueden confirmar si el modelo siguió las instrucciones.

Para validar, previsualizar, comparar, analizar impacto, migrar, archivar, restaurar o importar copias de otro paquete de reglas sin conexión, utiliza la CLI `natural-korean` (`validate`, `preview`, `diff`, `impact`, `migrate`, `archive`, `restore`, `import-preview`, `import-settings`, etc.) o la API de JavaScript exportada por `dsh-natural-korean`. Consulta [Configuración y migración](docs/migration.md) para ver ejemplos de uso.

## Privacidad y coste

El plugin no recopila transcripciones de chat. Las instrucciones seleccionadas y las entradas del glosario pueden enviarse al proveedor del modelo dentro del prompt del sistema del host y cuentan para el uso de entrada. No guardes secretos en los ajustes ni en las copias de seguridad.

## Eliminar

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentación

Consulta la [guía de contribución](https://github.com/0disoft/dsh-natural-korean/blob/main/CONTRIBUTING.md) para las normas de redacción en inglés y el proceso de publicación.

[Primeros pasos y solución de problemas](docs/getting-started.md) · [Configuración y migración](docs/migration.md) · [Arquitectura](docs/architecture.md) · [Verificación](docs/verification.md) · [Proyectos upstream](docs/upstream.md) · [Registro de cambios](CHANGELOG.md) · [Licencia MIT](LICENSE)
