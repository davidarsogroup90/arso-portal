# Portal de inquilinos de Arso Group: guía para ponerlo en marcha

Esta guía es para alguien que no programa. Son 5 pasos y toman entre 30 y 45 minutos.
Todo es gratis para empezar.

**Qué hace el portal**

- **Inquilinos (celular):** ven cuánto deben y tocan "Pagar renta", reportan problemas con foto y te mandan mensajes. Está en español y en inglés.
- **Arso Group (computadora o celular):** ve quién pagó este mes y marca los pagos, atiende los reportes y contesta mensajes. También agrega inquilinos.
- **Entrada con contraseña:** cada persona entra con su correo y su contraseña. La primera vez (o si la olvida) le llega un enlace por correo para crearla. Solo pueden entrar los correos que tú registres.

---

## Paso 1. Crear la base de datos en Supabase

1. Entra a **supabase.com** y crea una cuenta. Puedes entrar con Google.
2. Toca **New project**.
   - **Name:** `arso-portal`
   - **Database password:** toca "Generate" y guárdala en tu gestor de contraseñas. No la compartas con nadie.
   - **Region:** `West US`
3. Espera unos 2 minutos a que el proyecto esté listo.

## Paso 2. Cargar las tablas y las reglas de seguridad

1. En el menú de la izquierda abre **SQL Editor** y toca **New query**.
2. Abre el archivo `supabase/schema.sql` de este proyecto, copia **todo** su contenido, pégalo y toca **Run**.
   Debe decir "Success".
3. Abre otra **New query** y pega esta línea, cambiando el correo por el tuyo (en minúsculas):

   ```sql
   insert into public.admins (email) values ('tu-correo@gmail.com');
   ```

   Toca **Run**. Repite la línea con otro correo si otra persona de Arso Group también va a administrar.

## Paso 3. Configurar el correo que envía los enlaces de entrada

El correo que trae Supabase de fábrica solo manda unos pocos mensajes por hora y solo a tu equipo. Para tus inquilinos necesitas conectar tu propio correo. Lo más sencillo es usar Gmail:

1. En tu cuenta de Google, activa la **verificación en dos pasos** (myaccount.google.com, sección Seguridad).
2. En esa misma sección busca **Contraseñas de aplicaciones**, crea una llamada `Portal Arso` y copia la clave de 16 letras.
3. En Supabase ve a **Authentication › Emails › SMTP Settings** y activa **Enable custom SMTP**:
   - **Sender email:** tu Gmail
   - **Sender name:** `Arso Group`
   - **Host:** `smtp.gmail.com`
   - **Port:** `465`
   - **Username:** tu Gmail
   - **Password:** la clave de 16 letras del punto 2
4. Toca **Save**.

Opcional: en **Authentication › Emails › Templates › Magic Link** puedes traducir el correo, por ejemplo con el asunto "Crea tu contraseña del portal de Arso Group".

## Paso 4. Mándame dos datos

En Supabase ve a **Project Settings › API** y copia:

- **Project URL**, que se ve así: `https://abcdxyz.supabase.co`
- **anon public key**, una clave larga que empieza con `eyJ`

Estas dos **sí** se pueden compartir: están hechas para ir dentro de la página.
**Nunca** compartas la `service_role` key ni la contraseña de la base de datos.

Con esos dos datos yo completo el archivo `config.js`.

## Paso 5. Publicar la página (GitHub Pages)

1. Yo subo el código a tu repositorio de GitHub.
2. En GitHub, dentro del repositorio, ve a **Settings › Pages**.
   En **Branch** elige `main` y la carpeta `/ (root)`, y toca **Save**.
3. En 1 o 2 minutos aparece la dirección de tu portal, algo como
   `https://tu-usuario.github.io/arso-portal/`.
4. De vuelta en Supabase, ve a **Authentication › URL Configuration**:
   - **Site URL:** pega esa dirección.
   - **Redirect URLs:** agrega la misma dirección.

¡Listo! Abre la dirección, escribe tu correo y entra como administrador.

---

## Uso diario

**El menú:** arriba hay 4 grupos. Al tocar uno, abajo aparecen sus páginas:

- **Resumen:** tu pantalla de cada día. Arriba, cuánto cobraste este mes, cuánto falta por cobrar, reportes y mensajes. Luego la lista de **Pendientes**, ordenada de lo más urgente a lo menos (reportes urgentes, rentas atrasadas, mensajes, solicitudes, depósitos, contratos por vencer y mantenimiento), cada uno con su botón para atenderlo. A un lado, la gráfica **Cobrado y gastos** de los últimos 6 meses (pasa el dedo o el mouse sobre un mes para ver los números, o toca **Ver como tabla**). Abajo, la tabla de pagos del mes.
- **Dinero:** Servicios, Gastos, Impuestos.
- **Inquilinos:** Inquilinos, Contratos, Avisos.
- **Propiedades:** Propiedades, Mantenimiento, Solicitudes (también las unidades disponibles).

Los números amarillos avisan lo pendiente: en **Resumen**, mensajes sin leer y reportes nuevos; en **Propiedades › Solicitudes**, solicitudes nuevas. En el celular, toca **Menú** para ver todo.

**Agregar a un inquilino:** ve a **Inquilinos › Agregar inquilino** y llena nombre, correo, propiedad, renta y día de pago. Luego mándale la dirección del portal y dile que entre con ese correo.

**Enlace para pagar (opcional):** si cobras con Stripe, crea un "Payment Link" por el monto de la renta y pégalo en el campo **Enlace para pagar** del inquilino. El botón "Pagar renta" lo abrirá. Si lo dejas vacío, el inquilino verá: "Paga como siempre lo haces".

**Lo que ve el inquilino al entrar:** arriba, un cuadro con el **Total a pagar** (renta, cargos por atraso y su parte de servicios, todo junto) y un solo botón para pagar. Si no debe nada, ve "¡Estás al corriente!" y la fecha de su próxima renta. Abajo tiene accesos rápidos (Reportar un problema, Mensajes, Mi contrato) y su historial de pagos con recibos.

**Marcar un pago:** en **Resumen › Pagos del mes**, toca **Marcar pagado**. El inquilino lo verá en su portal.

**Reportes:** toca un reporte para ver la foto y cambiar su estado (Recibido, En proceso o Terminado). El inquilino ve el estado en su inicio.

**Mensajes:** toca el nombre del inquilino para ver la conversación y contestar. La pantalla se actualiza sola cada 10 segundos.

**Si alguien deja de rentar:** abre su ficha, quita **Activo** y guarda. Ya no podrá entrar.

## Entrar con contraseña

Todos (inquilinos, tú y Martin) entran siempre con correo y contraseña.

- **Primera vez:** en la pantalla de entrada toca **Crear o cambiar mi contraseña**, escribe tu correo y toca **Enviarme el enlace**. Abre el enlace que llega por correo: el portal te pide crear tu contraseña (mínimo 8 caracteres) antes de dejarte pasar.
- **Si la olvidas:** haz lo mismo. Al abrir el enlace creas una nueva.
- **Para cambiarla:** dentro del portal toca **Contraseña** (arriba a la derecha).

El enlace por correo solo sirve para comprobar que el correo es de esa persona; así nadie puede crear una contraseña con el correo de otro. Dile a cada inquilino nuevo: "Entra a arsotenant.com, toca *Crear o cambiar mi contraseña* y sigue los pasos".

Para no tener que entrar seguido: usa siempre el mismo navegador (Safari o Chrome), no la ventana de incógnito ni el navegador que abre la app de Gmail.

## Avisos por correo (opcional)

Te llega un correo a tu Gmail cuando un inquilino manda un mensaje o un reporte. Los urgentes llegan con 🚨 en el asunto.
Si un inquilino manda varios mensajes seguidos, solo te avisa del primero cada 10 minutos.

Para que al inquilino también le llegue un correo cuando tú le escribes en el portal, corre `supabase/mensajes_correo.sql` en el SQL Editor (después de `avisos.sql`).

1. Crea una cuenta gratis en **resend.com** con el **mismo Gmail** donde quieres recibir los avisos. El plan gratis solo envía al correo de la cuenta, y eso es justo lo que necesitamos.
2. En Resend ve a **API Keys › Create API Key**. Nombre: `Portal Arso`. Permiso: **Sending access**. Copia la clave, que empieza con `re_`. Esta clave es secreta: no la compartas.
3. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/avisos.sql` y toca **Run**.
4. En el editor vacío pega esto. Cambia la clave, tu correo y la dirección del portal, y toca **Run**:

   ```sql
   select vault.create_secret('re_TU_CLAVE_AQUI', 'resend_api_key');
   insert into public.avisos_config (id, correo, portal_url)
   values (1, 'tu-correo@gmail.com', 'https://tu-portal/')
   on conflict (id) do update set correo = excluded.correo, portal_url = excluded.portal_url;
   ```

**Varias personas pueden recibir los avisos.** Escribe los correos separados por comas. Para que les llegue a personas que no son el correo de tu cuenta de Resend, necesitas tu dominio verificado y el `remitente` configurado (ver "Recordatorios de renta"). Por ejemplo, para agregar un correo a los que ya tienes:

```sql
update public.avisos_config set correo = correo || ', otro-correo@ejemplo.com' where id = 1;
```

Para cambiar la dirección del portal más adelante, por ejemplo al conectar tu dominio, vuelve a correr solo el `insert … on conflict …` con la nueva dirección.

### Correos con diseño para tus inquilinos

Los correos que reciben tus inquilinos y solicitantes llevan tu logo arriba, el monto en un cuadro grande y un botón amarillo. Primero va el texto en español y abajo en inglés. Son estos:

- Recordatorios de renta: antes de vencer, renta atrasada y cargo por atraso. El botón dice **Pagar ahora**.
- Su parte de un recibo de servicios. El botón dice **Ver mi recibo**.
- Inspección por revisar. El botón dice **Revisar**.
- Avisos generales. El botón dice **Abrir el portal**.
- Confirmación de una solicitud de renta. El botón dice **Ver más casas**.

Para activarlos, corre una vez `supabase/correos.sql` en Supabase › SQL Editor. Debe decir *Success*. El logo se toma de tu portal (`img/logo-horizontal-claro.png`), así que la dirección del portal en `avisos_config` debe ser la correcta (https://arsotenant.com/). Algunos programas de correo esconden las imágenes hasta que la persona toca "mostrar imágenes"; en ese caso aparece el texto "Arso Group" en su lugar.

## Propiedades

Una lista de tus propiedades que puedes cambiar desde el portal.

1. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/propiedades.sql` y toca **Run**. Debe decir *Success*.
2. En el panel toca la pestaña **Propiedades**. Ahí puedes:
   - **Agregar** una propiedad nueva, con sus unidades si tiene (ej.: `1 y 2`).
   - **Cambiar** el nombre o las unidades. El cambio aparece solo en todos sus inquilinos.
   - **Borrar** una propiedad de la lista. Sus inquilinos siguen en el portal con la dirección que tenían.
3. Al agregar o editar un inquilino, elige su **Propiedad** de la lista y escribe su **Unidad** si aplica.

Las direcciones se guardan solo en tu base de datos privada, nunca en este código (que es público). Los inquilinos no ven la lista; solo ven su propia dirección.

## Contratos y documentos

Esto agrega las fechas del contrato, los documentos de cada inquilino (PDF o foto) y un correo diario cuando un contrato está por vencer.

1. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/documentos.sql` y toca **Run**. Debe decir *Success*.
2. En el panel abre un inquilino › **Datos del inquilino**. Pon **Contrato empieza** y **Contrato termina**, y toca **Guardar cambios**.
3. En la tarjeta **Documentos** elige el archivo, ponle nombre, marca **Es el contrato** si lo es, y toca **Subir documento**.

- El inquilino ve la fecha de fin y sus documentos en su portal, y puede abrirlos. No puede subir ni borrar nada.
- En **Resumen › Pendientes** aparecen los contratos que terminan en 60 días o menos.
- Si ya tienes los avisos por correo, te llega un correo 60, 30 y 7 días antes de que venza cada contrato, a las 8 de la mañana (hora de Arizona).

## Contratos para firmar

Plantillas de contrato que tú editas, y contratos que el inquilino firma en el portal.

1. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/contratos.sql` y toca **Run**. Necesita que antes hayas corrido `propiedades.sql`.
2. En el panel toca **Contratos** › **Cargar plantilla desde archivo** y elige tu archivo de plantilla (.txt). También puedes tocar **Nueva plantilla** y pegar el texto.
3. La plantilla se ve como el contrato. En **Llenar datos** escribe en las casillas lo que es igual para todos (arrendador, dirección, teléfono, cargos). Las etiquetas azules se llenan solas con cada inquilino. Para cambiar el texto toca **Cambiar el texto** y luego el párrafo; para agregar una casilla, toca el lugar y elígela en **Insertar una casilla**. Al final toca **Guardar plantilla**.
   - Para tener un contrato distinto por propiedad: toca **Hacer una copia**, cambia **Se usa para** a esa propiedad y edita el texto.
4. Para hacer un contrato toca **Contratos › + Nuevo contrato**. También puedes abrir al inquilino y tocar **Crear contrato**.
   - En **Inquilinos del contrato** busca y toca **+ Agregar** en cada inquilino que firma. Pueden ser uno o varios, hasta 10.
   - Elige la plantilla. Los datos vienen llenos con los del primer inquilino, y el nombre lleva a todos ("Juan Ruiz and Mia Ruiz").
   - Llena el contrato ahí mismo: **amarillo** es lo que falta, **verde** lo que ya está. **Ir al siguiente que falta** te lleva a cada casilla. Si un dato sale varias veces, se cambia en todas.
   - Toca **Guardar y continuar**.
5. Toca **Como lo recibe** para ver el contrato igual que el inquilino. Las casillas se pueden seguir cambiando mientras sea borrador. Si regresas a borrador un contrato ya enviado, los datos quedan como texto y se cambian con **Cambiar el texto**. Mientras sea borrador puedes agregar o quitar inquilinos. Escribe tu nombre como arrendador y toca **Enviar … para firmar**.
6. **Cada inquilino recibe su propio correo** con el botón **Leer y firmar**. Cada uno entra a su portal, escribe su nombre, firma con el dedo y acepta.
   - Si uno no lo recibió, abre el contrato y toca **Reenviar correo** junto a su nombre.
7. Te llega un correo cada vez que alguien firma ("1 de 2"). En el contrato ves quién ya firmó y quién falta.
8. Cuando firman todos, el contrato queda **firmado** y **ya no se puede cambiar ni borrar**. A cada inquilino le llega un correo de que su contrato está completo. Todos pueden verlo con todas las firmas, imprimirlo o guardarlo en PDF.
   - Si regresas a borrador un contrato que ya firmó alguien, esas firmas se borran y todos tienen que volver a firmar.

Para usar varios inquilinos en un contrato, corre una vez `supabase/contratos_varios.sql` en el SQL Editor. Tus contratos de antes no cambian y conservan su firma.

Qué se guarda de cada firma: nombre, dibujo de la firma, fecha y hora, correo, IP, navegador y la huella (SHA-256) del texto exacto que firmó.

Importante:
- Los correos de los contratos salen con Resend (ver **Avisos por correo**).
- Tu plantilla no está en este código (que es público). Solo se guarda en tu base de datos privada.
- Pide a un abogado que revise tu plantilla una vez.

## Gastos por propiedad

1. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/gastos.sql` y toca **Run**. Necesita que antes hayas corrido `propiedades.sql`.
2. En el panel toca **Gastos**. Anota fecha, propiedad, categoría, monto, una nota y, si quieres, la foto o el PDF del recibo.
3. Arriba ves la renta cobrada, los gastos y lo que te queda en el año. Abajo, el mismo cálculo **por propiedad** y **por categoría**.
4. **Descargar para Excel** baja todos los gastos del año para tu contador.

- La renta sale de los pagos que marcas en **Resumen**, según la propiedad de cada inquilino. Si un inquilino no está ligado a una propiedad, su renta aparece como "General / sin propiedad".
- Solo Arso Group ve los gastos y los recibos. Los inquilinos nunca.

## Recordatorios de renta

Todos los días a las 8 am (hora de Arizona), el portal revisa a los inquilinos activos:
- **3 días antes** de su día de pago les manda un recordatorio.
- **Al día siguiente** del día de pago, si su pago no está marcado, les manda un aviso de atraso. A ti te llega la lista de rentas atrasadas.

Los recordatorios llegan como mensaje en el portal del inquilino. No se manda nada a quien ya tiene su pago marcado, a quien está inactivo, o a quien ya terminó su contrato.

1. En Supabase abre **SQL Editor**, pega todo el archivo `supabase/recordatorios.sql` y toca **Run**.
2. Listo. Al final de **Resumen**, en **Recordatorios de renta enviados**, verás los últimos.

**Para que también les llegue por correo** necesitas tu dominio verificado en Resend (ver "Dominio propio"). Después corre esto en el SQL Editor, con tu dominio:

```sql
update public.avisos_config set remitente = 'Arso Group <avisos@tudominio.com>' where id = 1;
```

Para apagar los recordatorios: `update public.avisos_config set recordatorios = false where id = 1;`

## Cargo por atraso

Si un inquilino no paga a tiempo, el portal le suma el cargo por atraso a lo que debe, como dice el contrato:
- **Días de gracia: 5.** Con día de pago 1, si no paga a más tardar el día 5, el día 6 se suma el cargo.
- **Cargo por atraso: $75**, y después **$15 por cada día** hasta que marques el pago.
- Si debe meses anteriores, también se suman con su propio cargo (hasta 12 meses atrás). No cuenta meses que vencieron antes de que agregaras al inquilino al portal.

Dónde se ve:
- **El inquilino** ve en su portal el **Total pendiente**, con la renta y el cargo de cada mes.
- **Tú** ves en **Resumen** la columna **Pendiente** y el total **Por cobrar**.
- Al tocar **Marcar pagado** en alguien con cargo, eliges **Con cargo** (cobras renta + cargo) o **Sin cargo** (lo perdonas).

Avisos automáticos: el día después del vencimiento, el aviso de atraso le dice al inquilino cuándo empieza el cargo. El día que empieza el cargo le llega otro aviso con el total. A ti te llega la lista.

Para cambiar el cargo de un inquilino: **Inquilinos › su nombre › Datos del inquilino** (Cargo por atraso, Cargo por día, Días de gracia). Pon 0 para no cobrarle cargos.

Se activa con el mismo archivo `supabase/recordatorios.sql` (córrelo otra vez si lo corriste antes de esta función).

## Pagos y abonos (pagos parciales)

En **Resumen** o en la página del inquilino toca **Registrar pago**:
- Escribe **cuánto pagó**, la **fecha** y, si quieres, una **nota** (Zelle, efectivo, cheque…). El monto ya viene lleno con lo que debe.
- Si paga menos, queda como **abono** y el portal lleva lo que **falta**.
- Si debe varios meses, el pago cubre primero el **mes más viejo**. Dentro de un mes, primero el cargo por atraso y luego la renta.
- El cargo por atraso sigue subiendo hasta que la **renta** del mes quede completa.
- **Perdonar el cargo por atraso:** no se cobra el cargo de los meses que ese pago deja con la renta completa.
- Para corregir un error: en **Inquilinos › nombre › Pagos registrados** toca **Borrar** en ese pago.

El inquilino ve en su portal lo que debe, lo que ya abonó y lo que falta.

Para activarlo corre una vez `supabase/pagos.sql` y después otra vez `supabase/recordatorios.sql`.

## Pagos en línea (tarjeta o cuenta bancaria) y sin cargo (Zelle o transferencia)

En su inicio el inquilino ve tres maneras de pagar lo que debe (renta, cargos por atraso y servicios):

- **Pagar con tarjeta**: se le suma un cargo (3% si no lo cambias).
- **Pagar con cuenta bancaria** (ACH): se le suma un cargo (0.8%, máximo $5).
- **Pagar sin cargo: Zelle o transferencia**: ve tus datos para pagar y un botón **"Avisar que ya pagué"**.

Así funciona cada uno:

- **Tarjeta o cuenta:** el portal calcula en el servidor lo que debe, le suma el cargo y abre la página de pago de Stripe por ese monto exacto. Cuando el pago llega, el portal lo anota solo, con su recibo. El cargo no cuenta como renta.
  - Con cuenta bancaria el pago tarda de 3 a 5 días hábiles; mientras tanto el inquilino ve "en proceso".
- **Zelle o transferencia:** cuando el inquilino avisa que pagó, te llega un correo y aparece en **Resumen** y en **Dinero › Cobros**. Revisa tu banco; si llegó, toca **Registrar pago** (ya viene lleno). Si no llegó, toca **Descartar**.

En **Dinero › Cobros** también ves los pagos en línea y cambias tus datos de Zelle y del banco y los cargos.

### Cómo activarlo (una sola vez, unos 20 minutos)

Tus claves de Stripe van **directo en Supabase**: no me las mandes a mí ni a nadie.

1. En **Supabase › SQL Editor** corre `supabase/pagos_online.sql`. Debe decir *Success*.
2. En **Stripe › Settings › Payment methods** revisa que estén encendidos **Cards** y **ACH Direct Debit**.
3. En **Stripe › Developers › API keys** copia la **Secret key** (empieza con `sk_live_`).
   - Para probar primero usa la de modo de prueba (`sk_test_`).
4. En **Supabase › Edge Functions › Secrets** agrega `STRIPE_SECRET_KEY` y pega esa clave.
5. En **Supabase › Edge Functions** toca **Deploy a new function › Via Editor**:
   - Nombre: `pagar`.
   - Borra lo que trae y pega todo el archivo `supabase/functions/pagar/index.ts`.
   - Toca **Deploy**.
6. Repite el paso 5 con el nombre `stripe-webhook` y el archivo `supabase/functions/stripe-webhook/index.ts`.
   - Después, en los **Settings** de esa función, **apaga "Verify JWT"** (Stripe no tiene sesión del portal; la función revisa la firma de Stripe).
7. En **Stripe › Developers › Webhooks** toca **Add endpoint**:
   - URL: `https://TU-PROYECTO.supabase.co/functions/v1/stripe-webhook` (la misma dirección de tu proyecto Supabase).
   - Eventos: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` y `checkout.session.expired`.
   - Guarda y copia el **Signing secret** (empieza con `whsec_`).
8. En **Supabase › Edge Functions › Secrets** agrega `STRIPE_WEBHOOK_SECRET` con ese valor.
9. En el portal, **Dinero › Cobros**:
   - Escribe tus datos de Zelle y, si quieres, los de tu cuenta para transferencias.
   - Marca **Mostrar "Pagar con tarjeta"…** y toca **Guardar**.

**Para probar en modo de prueba:** usa la clave `sk_test_` y el webhook de modo de prueba. Paga con la tarjeta `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC. El pago debe aparecer solo en el portal. Luego cambia a las claves `sk_live_` y `whsec_` de modo real.

**Antes de cobrar el cargo con tarjeta, confírmalo con Stripe.** Yo no soy abogado.
- Las reglas de Visa y Mastercard dicen que el recargo no pase de 3%, que se avise antes de pagar (el portal lo muestra en el botón) y que no se cobre en **tarjetas de débito**.
- Algunos estados tienen reglas propias; Arizona lo permite.
- Si prefieres no arriesgar, baja el cargo de tarjeta a 0 y deja solo el de cuenta bancaria.

Mientras el pago en línea esté apagado, el inquilino sigue viendo el enlace de Stripe que le pusiste (si tiene uno) y la opción sin cargo.

## Recibos de pago en PDF

Cada pago marcado tiene su recibo en PDF, en español e inglés, con tu logo, número de recibo, la renta, el cargo por atraso (si hubo) y el total.
- **Tú:** en **Resumen** (junto a **Deshacer**) o en **Inquilinos › nombre › Pagos registrados**, toca **Recibo PDF**.
- **El inquilino:** en su portal, en **Pagos registrados**, toca **Recibo PDF**.

Para que los recibos tengan número consecutivo (00001, 00002…), corre una vez `supabase/recibos.sql` en el SQL Editor. Sin eso también funcionan, con un número más largo.

## Solicitudes de renta en línea

Las personas interesadas **no necesitan cuenta**. Comparte el enlace **arsotenant.com/#solicitud** (Facebook, Zillow, Craigslist, WhatsApp, un letrero). También aparece en la pantalla de entrada del portal.

1. En Supabase corre una vez `supabase/solicitudes.sql`.
2. En el portal ve a **Solicitudes › + Agregar unidad disponible**. Elige la propiedad, la unidad, la renta y los detalles, y toca **Publicar unidad**. Cada unidad tiene su propio enlace (**Copiar enlace**).
3. Cuando alguien manda una solicitud, te llega un correo a ti (y a Martin). Al solicitante le llega una confirmación.
4. En **Solicitudes** ábrela: ves sus datos, cuántas veces gana la renta, su ID y sus comprobantes (privados). Puedes **Llamar**, **Mandar correo**, **Aprobar**, **Rechazar** o anotar **Notas internas**.
5. **Convertir en inquilino** llena el formulario de inquilino nuevo con sus datos y te ofrece quitar la unidad de la lista.

### Fotos de las unidades

Al agregar o editar una unidad, en **Fotos** toca **Agregar fotos** y elige varias (hasta 20). La primera es la **portada**; muévelas con ‹ › y quita una con ✕. Luego toca **Publicar unidad** o **Guardar cambios**. El portal achica las fotos para que carguen rápido en el celular.

El enlace **arsotenant.com/#solicitud** muestra todas las unidades disponibles con su portada. La persona toca **Ver fotos y solicitar**, ve todas las fotos (puede agrandarlas) y abajo llena la solicitud, ya ligada a esa unidad. Si ocultas una unidad, desaparece de la lista. Las fotos de las unidades son públicas; no subas fotos con datos personales.

### Historial de desalojos (evictions)

La solicitud pregunta si la persona ha tenido un desalojo o una demanda por renta en los últimos 7 años (y que explique si dice que sí). Lo que contesta llega en el correo de aviso. Si dice que sí, la solicitud se marca con **Desalojo** en la lista.

Para revisarlo, abre la solicitud y ve a **Historial de desalojos**:

1. **Búsqueda gratis en la corte**: toca **Copiar nombre** y búscalo en las cortes de Arizona (estatal, Pima o Maricopa). Ojo: otra persona puede tener el mismo nombre; confírmalo con la dirección o con el arrendador anterior.
2. **Reporte completo**: con **TransUnion SmartMove** le mandas una invitación a su correo (**Copiar su correo**). La persona autoriza el reporte y lo puede pagar. Incluye desalojos, crédito y antecedentes, y tú no ves su SSN.
3. Anota lo que encontraste (**No encontré desalojos** o **Encontré un desalojo**, más una nota) y toca **Guardar revisión**. En la lista aparece **Sin desalojos** o **Desalojo**.

Usa los mismos criterios con todos. Si rechazas a alguien por un reporte de screening, la ley federal (FCRA) te pide mandarle un aviso de "adverse action"; SmartMove te da el formato.

El portal **no pide SSN** ni cobra cuota. Para revisar crédito y antecedentes usa un servicio de screening (por ejemplo TransUnion SmartMove). Cuando ya no necesites una solicitud, bórrala con **Borrar solicitud y documentos**.

## Inspecciones de entrada y salida (move-in / move-out)

Sirven para tener pruebas con fotos de cómo estaba la vivienda, por ejemplo para decidir qué se descuenta del depósito.

1. En Supabase corre una vez `supabase/inspecciones.sql`.
2. Abre al inquilino (**Inquilinos › nombre**) y en **Inspecciones** toca **+ Entrada** (al entregar la vivienda) o **+ Salida** (al recibirla).
3. Para cada área (sala, cocina, baños…) marca **Bien**, **Desgaste** o **Daño**, escribe una nota si hace falta y toca **Agregar fotos**. En el celular abre la cámara o tus fotos. Todo se guarda solo. Puedes renombrar, quitar o agregar áreas.
4. Toca **Enviar al inquilino para que la revise**. El inquilino la ve en su portal (y le llega un correo), puede agregar sus propias notas y fotos, y toca **Confirmo que la revisé**. Te llega un correo cuando confirma.
5. Una inspección confirmada ya no se puede cambiar ni borrar. Si necesitas corregirla, toca **Reabrir para cambiarla**; el inquilino tendrá que confirmarla otra vez.
6. En la inspección de **salida**, cada área muestra **Así estaba al entrar**, con las fotos y notas de la entrada, para comparar.
7. **Imprimir o guardar PDF** te da una copia con todas las fotos.

Las fotos son privadas: solo las ven Arso Group y ese inquilino.

## Depósitos

1. En Supabase corre una vez `supabase/depositos.sql`.
2. Abre al inquilino (**Inquilinos › nombre**). En **Depósito** toca **+ Registrar depósito**: concepto (seguridad, mascota, llaves…), monto y fecha en que lo recibiste. El inquilino lo ve en su portal.
3. Cuando el inquilino se muda, toca **Liquidar depósito (al mudarse)**:
   - Pon la **fecha de salida**. El portal te dice la fecha límite para devolverlo: en Arizona son **14 días hábiles** (lunes a viernes) después de que entrega la vivienda.
   - Agrega los **descuentos** (limpieza, reparaciones, renta pendiente…) con su monto. Usa las fotos de la inspección de salida para justificarlos.
   - El portal calcula cuánto **devolver** (o cuánto todavía **debe** el inquilino).
   - **Guardar** deja la liquidación como borrador. Aparece en **Resumen › Pendientes** con su fecha límite.
   - **Descargar PDF** te da el estado de cuenta en español e inglés para mandárselo.
   - **Marcar como devuelto**: anota la fecha y cómo lo devolviste (cheque, Zelle…). El inquilino ve la liquidación en su portal mientras su cuenta siga activa.
4. Si necesitas corregir una liquidación cerrada, toca **Reabrir para cambiarla**.

La fecha límite es una guía; no es asesoría legal. Revisa tu contrato y la ley de Arizona (A.R.S. 33-1321) si tienes dudas.

## Reporte de impuestos

En la pestaña **Impuestos** eliges el año y ves, por propiedad:

- **Ingresos**: renta cobrada, cargos por atraso y depósitos que te quedaste (los descuentos de una liquidación). Cuenta lo que se cobró dentro del año, según la fecha de cada pago.
- **Gastos**: los que anotaste en **Gastos**, acomodados en las líneas del **Schedule E** (Form 1040): publicidad, limpieza y mantenimiento, seguro, legal, administración, intereses de hipoteca, reparaciones, impuestos, servicios y otros.
- **Ganancia (pérdida)** antes de depreciación.

Arriba te avisa de cosas por revisar (renta de inquilinos sin propiedad, gastos generales, hipoteca). En **Para tu contador** descargas tres archivos para Excel: el resumen Schedule E, el detalle de ingresos y el detalle de gastos. También puedes **imprimir o guardar en PDF**.

No incluye la depreciación ni las millas; tu contador los calcula. Es una ayuda para organizar tus números, no asesoría fiscal. No necesita correr ningún SQL.

## Avisos, mantenimiento preventivo y costo de reportes

Corre una vez `supabase/mantenimiento.sql` en Supabase.

### Avisos a inquilinos
Pestaña **Avisos**: elige **Para** (todos o una propiedad), usa una sugerencia (corte de agua, luz, fumigación, visita) o escribe el tuyo, y toca **Mandar aviso**. Puedes agregar la versión en inglés. El aviso aparece arriba en el portal de cada inquilino hasta que toca **Entendido**, y si marcas correo, también le llega por email (necesita el remitente con tu dominio). En cada aviso ves **Leído X de Y** y quién falta.

### Mantenimiento preventivo
Pestaña **Mantenimiento**: toca **+ Nueva tarea**, elige una sugerencia (filtros del A/C cada 3 meses, servicio del A/C antes del verano, detectores de humo, fumigación…) y la propiedad, o **Todas las propiedades** para crear una por cada una. Te llega un correo 7 días antes y el día que toca (los lunes, también las atrasadas), y en **Resumen › Pendientes** ves lo que toca esta semana. Al tocar **Hecho** anotas quién lo hizo y el costo; el costo se guarda en **Gastos** y la siguiente fecha se programa sola.

### Costo de los reportes
En cada reporte de mantenimiento, al terminarlo, anota **quién lo arregló** y el **costo**. Se guarda solo en **Gastos**, en la propiedad del inquilino, y aparece en el reporte de **Impuestos**. Si después cambias el costo, el gasto se actualiza.

## Página de casas en renta

Comparte **arsotenant.com/rentas** (o el botón **Copiar enlace** de cada unidad en **Solicitudes**). En WhatsApp y Facebook aparece una imagen con tu logo.

Al publicar una unidad llena **recámaras, baños, pies², mascotas** y **Ubicación para el mapa**. Con la ubicación sale un mapa de la zona; si no quieres mostrar la dirección exacta, escribe solo la calle y la esquina o el código postal. La primera foto es la portada.

Si al guardar te dice que falta un paso, corre otra vez `supabase/solicitudes.sql` en Supabase.

## Servicios compartidos (agua, luz, gas)

Para los inquilinos que pagan una parte de los recibos. Corre una vez `supabase/servicios.sql` en Supabase.

1. **Una sola vez por inquilino:** en su página, abre **Datos del inquilino › Servicios compartidos** y escribe qué porcentaje paga de cada servicio (el botón **Mitad de agua, luz y gas** pone 50 en los tres). Guarda.
2. **Cada vez que llega un recibo:** pestaña **Servicios** › elige la propiedad, el servicio y el mes, escribe el **total del recibo** y, si quieres, sube la foto o el PDF. Los inquilinos de esa propiedad aparecen marcados con su porcentaje (lo puedes cambiar en ese recibo). Verás cuánto paga cada uno y cuánto pagas tú. Toca **Dividir y cobrar**.
3. Al inquilino le llega un correo con su parte y la fecha límite, y la ve en su portal (con el recibo, si lo subiste), aparte de la renta.
4. Tu parte se anota sola en **Gastos**, categoría Servicios, y aparece en **Impuestos**.
5. Cuando te pague, toca **Registrar pago** (en **Servicios**, en **Resumen** junto a la renta como **Pago de servicios**, o en la página del inquilino). Acepta abonos y da un recibo PDF con número S-00000.

Para corregir un recibo mal escrito, bórralo en **Recibos divididos** (también quita tu parte de Gastos) y vuelve a dividirlo. Si ya tiene pagos, primero borra esos pagos en la página del inquilino. Revisa que tus contratos digan cómo se dividen los servicios.

## Ficha de cada propiedad y vencimientos

**Instalar (una sola vez):** Supabase › SQL Editor › New query › pega todo el archivo `supabase/fichas.sql` › Run. Debe decir "Success".

En **Propiedades**, toca **Ficha** en cada casa:
- **Arriba:** renta al mes, gastos fijos al mes (hipoteca, seguro, impuesto y HOA), lo que te queda y tu parte de la casa (equity).
- **La casa, Hipoteca, Seguro, Impuesto y HOA:** llena lo que sepas y toca **Guardar ficha**.
- **Seguro:** si pones la fecha de renovación, te avisamos 30 días antes, cada año.
- **Impuesto (Arizona):** marca "Avisarme de las fechas de pago" y te avisamos antes del 1 de noviembre y del 1 de mayo. Si el banco lo paga (escrow), no hace falta.
- **Vencimientos y garantías:** agrega cualquier fecha (garantía de un aparato, licencia de renta, inspección, contrato de jardinería…). Puede repetirse cada mes, cada año, etc.
- Te llega un **correo** antes de cada fecha, 7 días antes y el mismo día; los lunes, también los que ya vencieron. Cuando lo pagues o lo renueves, toca **Listo**: si se repite, pasa sola a la siguiente fecha.
- Los vencimientos próximos también salen arriba en **Propiedades** y en el **Resumen**.

No guardes en la ficha contraseñas ni números de cuenta completos.

## Resultados por propiedad

En **Dinero › Resultados** ves cuánto te deja cada casa:
- **Arriba:** lo que entró, lo que salió, la ganancia, el porcentaje de pagos a tiempo y cuánto te deben hoy.
- **La que más y la que menos te deja.**
- **Por propiedad:** entró, salió, ganancia, margen, meses rentada y pagos a tiempo. Toca una propiedad para verla mes por mes y en qué se gastó.
- **Mes por mes** de todas las propiedades juntas.
- **Cómo pagan tus inquilinos:** cuántos meses pagó cada uno a tiempo y tarde, cuántos días se atrasa en promedio y cuánto ha pagado de cargos. Los que más se atrasan salen primero.

Puedes ver los últimos 12 meses o un año, y descargar todo en CSV. Cuenta el dinero por la fecha en que se pagó. Lo que entra incluye la renta, los cargos por atraso y los servicios que pagan los inquilinos; no cuenta depósitos. Para que una casa salga bien, sus inquilinos y sus gastos deben tener la propiedad asignada.

## Flips (comprar, remodelar y vender casas)

Es un sitio aparte, solo para Arso Group: **arsotenant.com/flips/**. Los inquilinos no lo ven (si uno entra, le dice "Solo para Arso Group"). Se entra con el mismo correo y contraseña de administrador del portal.

**Instalar (una sola vez):** Supabase › SQL Editor › New query › pega todo el archivo `supabase/flips.sql` › Run. Debe decir "Success".

**Cómo se usa:**
1. **+ Nuevo trato:** escribe la dirección, el precio, tu oferta, el valor después de remodelar (ARV) y la remodelación estimada. La calculadora te dice la **oferta máxima** (regla del 70%), la ganancia estimada y el rendimiento sobre tu dinero. Toma en cuenta préstamo, intereses, puntos, costo de mantener la casa y comisiones de venta.
2. **Tablero:** las casas se agrupan en Tratos (prospecto, oferta, bajo contrato), En curso (comprada, remodelación, a la venta) y Vendidas. Cambia la etapa desde la página de cada casa.
3. **Remodelación estimada:** escribe el total que planeas gastar en **Análisis del trato** (Resumen de la casa).
4. **Gastos:** anota cada gasto con su recibo (foto o PDF): cierre de compra, remodelación, mantener la casa (intereses, seguro, servicios, impuestos, HOA) y venta (comisiones, cierre). La lista se agrupa en **Nómina, Contratos, Home Depot, Lowe's, Window Depot y Otros**; toca un grupo para ver sus gastos. Al anotar uno puedes elegir el **Grupo**. También puedes tocar **🎤 Toca y di el gasto** y decir, por ejemplo, "ayer pagué 500 dólares de nómina a Javier"; se llena solo, revisas y tocas **Anotar gasto**. Di un gasto a la vez. O toca **📷 Foto o PDF del recibo**: lee el total, la fecha y la tienda, llena el gasto y guarda el archivo como recibo. Compara siempre el monto antes de anotarlo.
5. **Fotos y documentos:** fotos de antes, durante y después, y documentos (contrato de compra, título, inspección). Todo queda en una carpeta privada.
6. **Vender:** escribe el precio y la fecha de venta y la casa pasa a Vendida con su **resultado final** (ganancia real, días y rendimiento).
7. **Resultados:** el total del año y un **CSV para tu contador** con cada casa vendida y los gastos por categoría.

### Flips, parte 2: gasto rápido, contratistas, comps, socios y rentas

**Instalar (una sola vez):** Supabase › SQL Editor › New query › pega todo el archivo `supabase/flips2.sql` › Run. Debe decir "Success". Hasta que lo corras, el sitio de flips sigue funcionando y te avisa que falta este paso.

Cada casa ahora tiene pestañas: **Resumen, Obra y contratistas, Gastos, Comps, Pendientes, Fotos y documentos y Socios.** Los pies², recámaras, baños y año se escriben en Resumen.

0. **Propiedades (menú de arriba):** todas tus casas de flips con lo que llevas en compra, remodelación (contra el presupuesto), todos los gastos e invertido, con filtros (en remodelación, tratos, vendidas, para rentar, todas). "+ Agregar una propiedad" sirve para casas nuevas o para las que ya estás remodelando o ya vendiste: solo la dirección es obligatoria. Al tocar una casa ves "En qué se fue el dinero", sus gastos por categoría, y puedes descargarlos en CSV.
1. **+ Gasto (menú de arriba):** el camino rápido para anotar cualquier gasto, de un flip o de una propiedad de renta. Eliges la propiedad, escribes el monto y le tomas foto a la factura. Al guardar te dice cuánto lleva esa propiedad en gastos. Los gastos de rentas caen en Dinero › Gastos del portal; los de flips, en la pestaña Gastos de la casa.
   - **Nota de voz:** toca "🎤 Toca y di el gasto" y di, por ejemplo, "245 dólares en Home Depot, pintura, para la Saguaro". Se llenan solos el monto, la tienda, la categoría y la casa (la busca por el número o el nombre de la calle). Si dices "ayer", pone la fecha de ayer. Revisa y dale Guardar. La primera vez el teléfono te pide permiso para el micrófono. Si tu navegador no tiene el botón, usa el micrófono del teclado.
2. **Importar compras de Home Depot o Lowe's** (en + Gasto): esas tiendas no dejan que otro sistema entre a tu cuenta, pero sí te dejan descargar tu historial de compras en CSV (Home Depot: cuenta Pro Xtra › Purchase History; Lowe's: MyLowe's Pro › Purchases). Súbelo y el sistema junta los artículos de cada compra, sugiere la casa y la categoría, y marca las que ya estaban anotadas para no duplicarlas. Las devoluciones no se importan.
   - **Truco:** al pagar, da como "Job name" o "PO" el nombre de la calle de la casa; así cada compra se asigna sola.
2b. **Mis costos (menú de arriba):** lo que de verdad te costó cada parte de la remodelación (cocina, baños, pisos, techo…), por pie², en tus casas terminadas (A la venta, Vendida o Para rentar). Sale solo de los gastos que anotas; las casas necesitan sus pies² en Resumen. Dice cuántas de tus casas necesitaron cada cosa, el rango, cuánto te cuesta mantener una casa al mes y el % de comisiones al vender. Puedes quitar una casa que fue muy diferente para que no mueva los números.
   - En el **Resumen** de cada casa nueva aparece "Remodelación según tus costos reales": ya marcadas las cosas que más de la mitad de tus casas necesitaron. Marca o quita según lo que veas, cambia montos si tienes cotización, y "Usar como presupuesto de la obra" llena el presupuesto (y el costo de mantener por mes si estaba vacío).
3. **Contratistas (menú de arriba):** nombre, empresa, teléfono, licencia ROC, fecha en que vence su seguro y su W-9. Te avisa por correo 30 días antes de que se le venza el seguro. Muestra cuánto le pagaste en el año y quién **necesita 1099** (desde 2026, $2,000 o más; confírmalo con tu contador). Botón para bajar el CSV para el 1099.
4. **Obra y contratistas (en cada casa):** agrega cada trabajo (contratista, categoría, lo acordado y fechas). Anota cada **pago por avance (draw)** con su lien waiver. Cada pago se suma solo a los gastos de la casa. Te avisa si pagaste más de lo que va de avance o si el trabajo va atrasado.
5. **Comps:** agrega casas remodeladas vendidas cerca (precio y pies²). Calcula el precio por pie² y te sugiere el **ARV**; con un clic lo usas.
6. **Pendientes:** lista sugerida para comprar, durante la obra y para vender (inspección, permisos, W-9, staging, fotos…). Palomea lo que hagas.
7. **Socios:** si alguien pone dinero, anota cuánto puso y qué % de la ganancia le toca. Te dice cuánto recibe cada quien. "Imprimir reporte" sirve para mandárselo.
8. **El préstamo vence:** en Resumen anota la fecha. Te avisamos 30 y 7 días antes.
9. **Quedármela para rentar:** en Resumen. La crea en el portal de rentas con su ficha (compra, valor, préstamo) y aquí queda como "Me la quedé para rentar". Los gastos de la remodelación se quedan en flips para tu contador.

## Lo que no hace todavía (se puede agregar después)

- Avisarte por mensaje de texto (SMS). Por ahora los avisos son por correo (ver arriba).
- Usar tu propio dominio, como `portal.arsogroup.com`. GitHub Pages lo permite cuando compres el dominio.

## Seguridad

- Cada inquilino solo puede ver sus propios datos, reportes, fotos y mensajes. Esto lo controla la base de datos, no la página.
- Un inquilino no puede marcar pagos, cambiar su renta ni cambiar el estado de un reporte.
- Las fotos se guardan en una carpeta privada. Solo las ven el inquilino que las subió y Arso Group.
- Los documentos también están en una carpeta privada. Cada inquilino solo ve los suyos, y solo Arso Group puede subir o borrar.
