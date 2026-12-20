# Natural Korean

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Configura cómo escribe DeepSeek Harness en coreano. Usa un tono conversacional en el chat, una redacción concisa en las revisiones de código y un lenguaje formal en los avisos a clientes. Guarda esas preferencias por proyecto o por sesión.

Natural Korean añade instrucciones al prompt del sistema antes de que responda el modelo. Le pide que conserve el código, los comandos, el texto citado, los números y los términos técnicos. El plugin no realiza llamadas adicionales al modelo y deja intacta la respuesta generada.

## Instalación

Necesitas Node.js 22.18 o posterior, pnpm en el PATH y DeepSeek Harness 0.2.2-rc.5 o posterior. El plugin no establece un límite superior de versión. Antes de actualizar, guarda una copia de tu paquete anterior y del `cordis.patch.yml` del perfil.

```sh
dsh plugin --profile web add dsh-natural-korean@latest
```

Si tu gestor de paquetes retrasa las versiones nuevas, descarga el archivo desde [GitHub Releases](https://github.com/0disoft/dsh-natural-korean/releases) y ejecuta el siguiente comando desde el directorio de descarga.

```sh
dsh plugin --profile web add ./dsh-natural-korean-1.63.0.tgz
```

## Elige un estilo

1. Reinicia DeepSeek Harness y abre **Plugins → Natural Korean**.
2. Elige un **Preajuste de estilo** y compara los ejemplos integrados. Cambiar el idioma de la interfaz deja intactas las instrucciones y los ejemplos en coreano.
3. Selecciona **Aplicar ajustes**. En un chat nuevo, ejecuta `/natural-korean` para revisar las instrucciones de esa sesión.

En **Situación del ejemplo**, compara cinco estilos para un aviso de mantenimiento, la revisión de un presupuesto, un aviso de incidencia o un informe de revisión. Los textos están escritos de antemano. Cambiar de situación conserva el borrador y no consulta al modelo.

En **Pedir que revisen un presupuesto**, cambia el destinatario y el canal por separado. Compara el chat y el correo para un colega o un contacto comercial. La solicitud de revisar las cantidades y los precios unitarios mantiene el mismo plazo.

En el ejemplo de incidencia, selecciona si se está investigando la causa o si se avisará al restablecer el servicio. Cada dato se añade a la solicitud y al aviso de ejemplo. Las casillas no cambian los ajustes.

En **Ejemplo de informe**, compara los dos estados de aprobación. En el primero, a las 7 de la mañana la aprobación seguía pendiente. En el segundo, el equipo aprobó los archivos a esa hora.

En **Eliminar redundancias**, cambia el **Estado de la acción**. Compara un reenvío completado con otro previsto. Los ejemplos conservan el equipo responsable y la hora sin repetir la misma idea.

En **Opciones de precisión**, puedes activar por separado los roles de las personas, el orden de comparación y las oraciones completas. Las tres opciones están desactivadas inicialmente. Consulta la vista previa global para ver las omisiones. El botón de presupuesto aumenta el límite para incluir todas las instrucciones globales. Desmarcar las opciones conserva ese límite.

En **Versión de la instrucción**, elige según tu objetivo. Cada opción indica la versión en la que apareció. Al activar el orden de comparación o las oraciones completas se usa v1.49. Puedes volver a v1.48. Se conservan los ajustes guardados.

En el editor de proyectos y sesiones, abre **Instrucciones opcionales de este ámbito**. Elige **Heredar** para recuperar el valor anterior de una sola instrucción. Comprueba en la vista previa qué instrucciones caben al combinar proyecto y sesión.

Para las comparaciones, v1.50 permite elegir expresiones obligatorias, sujeto de comparación o ambas opciones. Despliega un ejemplo en coreano en la tabla de presupuestos antes de elegir. Los ejemplos se muestran localmente y no se envían al modelo.

Usa el sujeto de comparación cuando cambies de perspectiva. El orden de salida no está garantizado. Indica qué atributo va primero y si debe respetarse el orden de la lista.

Abre **Comparar presupuestos de instrucciones** para ver si cabe cada opción, qué reglas se perderían respecto al borrador, cuántos términos se omitirían y el presupuesto necesario para incluir todo. Elegir una fila solo cambia la instrucción del borrador.

Abre **Orden de tres elementos** en la vista previa del presupuesto para comparar dos formas de ordenar los mismos términos según las condiciones de las dos primeras posiciones o el orden explícito de la lista.

Abre **Cifras y sujeto de la comparación** y pulsa **Cambiar el sujeto**. La dirección de la comparación cambia, pero cada clase conserva su número de solicitantes y ambas tienen las mismas plazas. El ejemplo no modifica los ajustes.

![Natural Korean settings in DeepSeek Harness](docs/images/settings-es.png)

| Ajuste predefinido | Tono | Longitud de la respuesta | Tipo de documento |
| --- | --- | --- | --- |
| Natural | Automático | Automático | General |
| Conversación amistosa | Conversacional cortés | Automático | General |
| Desarrollo conciso | Automático | Conciso | Desarrollo |
| Comunicación profesional | Formal cortés | Automático | Empresarial |
| Redacción natural | Automático | Detallado | Redacción |

Un ajuste predefinido solo cambia estos tres valores predeterminados. Tus instrucciones personales, tu glosario y las excepciones por proyecto se mantienen. Elige **Recargar** para descartar un borrador sin guardar. **Cargar ajustes anteriores** abre la última copia de seguridad guardada para revisarla. Aplícala para crear una nueva revisión.

Tras actualizar, abre **Importar ajustes** para revisar una copia JSON con las reglas actuales. Comprueba las exclusiones y los ámbitos afectados. **Reemplazar borrador** solo modifica el editor. Aplica los ajustes para guardarlos.

## Personaliza un proyecto

En **Ajustes avanzados**, abre **Proyectos, sesiones y perfiles**. Añade la ruta absoluta de un proyecto y elige un perfil o establece reglas individuales. Por ejemplo, deja `Codex` sin traducir y usa el término coreano que prefieras para `Repository`. Por defecto, el glosario solo se incluye si cabe completo. Elige **Reglas de estilo primero** para conservar el estilo o **Términos importantes primero** para incluir las entradas que quepan por prioridad. Revisa las omisiones y el presupuesto adicional antes de guardar.

Antes de guardar, despliega un ámbito afectado para comparar las reglas guardadas con las propuestas. Selecciona el subagente e introduce los datos de la sesión principal para comprobar la delegación. El presupuesto adicional estimado cubre todas las instrucciones aplicables.

Para ver qué ajustes se aplicaron, ejecuta estos comandos en el chat.

| Comando | Qué muestra |
| --- | --- |
| `/natural-korean detail` | Instrucciones seleccionadas y omitidas |
| `/natural-korean cost` | Coste estimado del prompt por regla |
| `/natural-korean sources` | Origen de los ajustes activos |

Estos comandos reconstruyen el prompt actual. No pueden confirmar si el modelo lo siguió.

## Privacidad y coste

El plugin no recopila las transcripciones de los chats. Las instrucciones seleccionadas y los términos del glosario pueden llegar a tu proveedor del modelo a través del prompt del host. Mantén los secretos fuera de los ajustes y las copias de seguridad. Las instrucciones cuentan para el uso de entrada.

## Eliminar

```sh
dsh plugin --profile web remove dsh-natural-korean
```

## Documentación

[Primeros pasos y solución de problemas](docs/getting-started.md) · [Configuración y migración](docs/migration.md) · [Arquitectura](docs/architecture.md) · [Verificación](docs/verification.md) · [Proyectos upstream](docs/upstream.md) · [Registro de cambios](CHANGELOG.md) · [Licencia MIT](LICENSE)
