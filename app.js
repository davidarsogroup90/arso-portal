// Arso Group · Portal de inquilinos
// Una sola página: el inquilino ve su vista y Arso Group ve la de administración.
(() => {
  'use strict';

  const C = window.ARSO_CONFIG || {};
  const app = document.getElementById('app');
  const configurado = /^https:\/\//.test(C.supabaseUrl || '') && !/PEGA_AQUI/.test(C.supabaseAnonKey || '');
  const sb = configurado ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;

  const st = { session: null, rol: null, yo: null, timer: null, renderId: 0 };

  // ---------- Textos (español / inglés para inquilinos) ----------
  const T = {
    es: {
      ent: { lema: 'Tu renta, fácil y en un solo lugar.', sub: 'Entra para ver lo que debes, pagar y hablar con nosotros.',
        beneficios: ['Paga tu renta y servicios', 'Reporta problemas con fotos', 'Escríbenos cuando lo necesites', 'Tus recibos y tu contrato'],
        buscas: '¿Buscas casa para rentar?', buscasSub: 'Ve las casas disponibles y aplica gratis.', ayuda: '¿Necesitas ayuda?' },
      pay: { tarjeta: 'Pagar con tarjeta', banco: 'Pagar con cuenta bancaria', incluye: (m, f) => `${m} · incluye ${f} de cargo`,
        sinFee: 'Pagar sin cargo: Zelle o transferencia', abriendo: 'Abriendo el pago seguro…',
        err: { en_proceso: 'Ya tienes un pago con cuenta bancaria en proceso.', nada: 'No tienes nada pendiente por pagar.', apagado: 'El pago en línea no está disponible por ahora. Puedes pagar por Zelle o transferencia.', otro: 'No se pudo abrir el pago. Inténtalo otra vez o paga por Zelle o transferencia.' },
        procesando: (m) => `Tu pago de ${m} con cuenta bancaria está en proceso. Tarda de 3 a 5 días hábiles; se verá aquí cuando llegue.`,
        fallido: (m) => `Tu pago de ${m} con cuenta bancaria no se completó. Inténtalo otra vez o usa otro método.`,
        avisado: (m, met, f) => `Avisaste que pagaste ${m} por ${met} el ${f}. Arso Group lo confirmará pronto.`,
        listo: '¡Gracias! Recibimos tu pago. En unos segundos se verá aquí.', listoBanco: '¡Gracias! Tu pago con cuenta bancaria está en proceso. Tarda de 3 a 5 días hábiles.',
        dlg: 'Pagar sin cargo', zelle: 'Zelle', enviaA: 'Envía a', aNombre: 'A nombre de', transf: 'Transferencia bancaria', bancoN: 'Banco', titular: 'Titular de la cuenta',
        ruta: 'Número de ruta (routing)', cuenta: 'Número de cuenta', copiar: 'Copiar', copiado: 'Copiado ✓', aPagar: 'Total a pagar', nota: (n) => `En la nota o memo del pago escribe: ${n}`,
        yaPague: '¿Ya pagaste? Avísanos', yaPagueTxt: 'Así lo registramos más rápido.', metodo: 'Cómo pagaste', metodos: { zelle: 'Zelle', transferencia: 'Transferencia', otro: 'Otro' },
        monto: 'Monto ($)', fechaPago: 'Fecha del pago', notaOpc: 'Nota (opcional)', enviar: 'Avisar que ya pagué',
        gracias: '¡Gracias! Le avisamos a Arso Group. Tu pago aparecerá aquí cuando lo confirmen, normalmente en 1 o 2 días hábiles.', cerrar: 'Cerrar', sinDatos: 'Pregúntale a Arso Group cómo pagar por Zelle o transferencia.' },
      cc: { titulo: 'Crea tu contraseña', cambiar: 'Cambiar mi contraseña', intro: (c) => `Desde ahora entrarás al portal con tu correo (${c}) y esta contraseña.`,
        nueva: 'Contraseña nueva (mínimo 8 caracteres)', otra: 'Escríbela otra vez', guardar: 'Guardar y entrar', guardarCambio: 'Guardar contraseña',
        corta: 'La contraseña debe tener al menos 8 caracteres.', distintas: 'Las dos contraseñas no son iguales.', misma: 'Esa ya es tu contraseña.',
        debil: 'Esa contraseña es muy fácil. Usa una más larga, con letras y números.', vencio: 'Tu sesión venció. Toca Salir y pide un enlace nuevo para crear tu contraseña.',
        noSe: 'No se pudo guardar la contraseña.', listo: 'Listo. Tu contraseña quedó guardada. La próxima vez entra con tu correo y esta contraseña.', menu: 'Contraseña' },
      otroIdioma: 'English', entrarTitulo: 'Portal de inquilinos', entrarTexto: 'Escribe tu correo y tu contraseña.',
      correo: 'Correo electrónico', enviarEnlace: 'Enviarme el enlace', enlaceEnviado: 'Listo. Abre el enlace que te mandamos por correo y crea tu contraseña. Si no lo ves, busca en "Spam".',
      primeraVez: '¿Primera vez o se te olvidó tu contraseña?', crearClave: 'Crear o cambiar mi contraseña', crearTexto: 'Escribe tu correo. Te mandaremos un enlace, solo esta vez, para crear tu contraseña.', yaTengo: 'Ya tengo contraseña',
      enlaceVencido: 'Ese enlace ya no sirve. Pide uno nuevo.', conClave: 'Entrar con contraseña', entrarTextoClave: 'Escribe tu correo y tu contraseña.', conEnlace: 'Entrar con un enlace por correo',
      clave: 'Contraseña', entrar: 'Entrar', claveMal: 'Correo o contraseña incorrectos. Si es tu primera vez o se te olvidó, toca «Crear o cambiar mi contraseña».', noRegistrado: 'Tu correo no está registrado en el portal. Pide a Arso Group que te agregue.',
      salir: 'Salir', hola: 'Hola', rentaDe: 'Renta de', venceDia: 'vence el día', pagarRenta: 'Pagar renta', pagada: 'pagada',
      sinLink: 'Paga como siempre lo haces. Arso Group marcará tu pago aquí cuando lo reciba.', reportar: 'Reportar un problema', mensaje: 'Enviar un mensaje',
      misReportes: 'Mis reportes', sinReportes: 'No tienes reportes.', pagosAnt: 'Pagos registrados', sinPagos: 'Todavía no hay pagos registrados.',
      volver: 'Volver', quePaso: '¿Qué pasó?', ejemplo: 'Ej.: El lavabo del baño gotea desde ayer.', agregarFoto: 'Agregar foto (opcional)', fotoLista: 'Foto lista:',
      urgente: 'Es urgente', urgenteHint: 'Fuga grande, sin luz, sin agua o sin A/C', enviarReporte: 'Enviar reporte', enviando: 'Enviando…',
      emergencia: '¿Emergencia de gas o fuego? Llama al 911.', otras: 'Otras emergencias:', reporteEnviado: 'Reporte enviado',
      reporteTexto: 'Arso Group ya lo recibió. Te avisaremos por mensaje.', alInicio: 'Volver al inicio', escribe: 'Escribe un mensaje…', enviar: 'Enviar',
      sinMensajes: 'Escríbenos aquí cualquier duda.', fotoGrande: 'La foto pesa más de 10 MB. Elige otra.', error: 'Algo falló. Revisa tu conexión e inténtalo otra vez.',
      estados: { nuevo: 'Recibido', en_proceso: 'En proceso', terminado: 'Terminado' }, ahora: 'Ahora',
      venceEn: (n) => (n === 0 ? 'Vence hoy' : n === 1 ? 'Vence mañana' : `Vence en ${n} días`), atrasada: 'Atrasada desde el',
      miContrato: 'Mi contrato', contratoTermina: 'Tu contrato termina el', contratoDesde: 'Empezó el', contratoVencido: 'Tu contrato terminó el',
      contratoRenovar: 'Si quieres renovar, mándanos un mensaje.',
      porFirmar: 'Tienes un contrato para firmar', porFirmarTexto: 'Léelo con calma y fírmalo desde aquí.', leerFirmar: 'Leer y firmar', ver: 'Ver',
      enIngles: 'El contrato está en inglés.', leeAntes: 'Lee todo el contrato antes de firmar. Tu firma aplica al contrato y a todos sus anexos.',
      nombreCompleto: 'Tu nombre completo', dibujaFirma: 'Firma aquí con tu dedo o el mouse', borrarFirma: 'Borrar firma',
      aceptoFirma: 'Acepto firmar este contrato de forma electrónica. Mi firma electrónica vale igual que una firma a mano.',
      firmarBtn: 'Firmar contrato', firmando: 'Firmando…', faltaNombre: 'Escribe tu nombre completo.', faltaFirma: 'Dibuja tu firma.',
      faltaAcepto: 'Marca la casilla para aceptar.', faltanFirmar: (n) => `Ya firmaste. Falta que firme${n.includes(',') || n.includes(' y ') ? 'n' : ''}: ${n}. Te avisaremos por correo cuando esté completo.`, firmaron: 'Firmado por', yaFirmaste: 'Firmaste tu contrato', yaFirmasteTexto: 'Arso Group ya recibió tu firma. Puedes ver o guardar tu contrato cuando quieras.',
      avisos: { nuevo: 'Aviso nuevo', entendido: 'Entendido', anteriores: 'Avisos anteriores' },
      ini: { totalHoy: 'Total a pagar', alCorriente: '¡Estás al corriente!', proxima: (m, f) => `Tu próxima renta es de ${m} y vence el ${f}.`, pagar: (m) => `Pagar ${m}`, vence: 'Vence el',
        parte: (pct, total) => `tu parte (${pct}) de un recibo de ${total}`, verRecibo: 'ver recibo', mensajes: 'Mensajes', contrato: 'Mi contrato', misPagos: 'Mis pagos', verMas: 'Ver pagos anteriores',
        servicios: 'Servicios', rentaPagada: (m) => `Renta de ${m} pagada ✓` },
      dep: {
        titulo: 'Tu depósito', recibido: 'recibido el', liquidacion: 'Liquidación de tu depósito', aDevolver: 'A devolverte', debes: 'Saldo a tu cargo',
        descuentos: 'Descuentos', devuelto: (f, m) => `Devuelto el ${f}${m ? ' por ' + m : ''}.`, pdf: 'Descargar PDF',
      },
      insp: {
        titulo: (tipo) => (tipo === 'salida' ? 'Inspección de salida' : 'Inspección de entrada'),
        porRevisar: (tipo) => (tipo === 'salida' ? 'Revisa tu inspección de salida' : 'Revisa tu inspección de entrada'),
        porRevisarTexto: 'Arso Group tomó fotos de cada área de tu vivienda. Revísalas y confírmalo aquí.', revisar: 'Revisar',
        intro: 'Arso Group revisó la vivienda y tomó estas fotos. Revisa cada área. Si ves algo que no está anotado (una mancha, un golpe, algo que no funciona), escribe una nota y agrega tu foto. Al terminar toca "Confirmo que la revisé".',
        cond: { bien: 'Bien', detalle: 'Desgaste', dano: 'Daño' }, sinAnotar: 'Sin anotar',
        tuNota: 'Tu nota (opcional)', notaPh: 'Ej.: la alfombra ya tenía una mancha junto a la ventana.', tusFotos: 'Agregar mis fotos',
        subiendo: (k, n) => `Subiendo foto ${k} de ${n}…`, quitar: 'Quitar foto', comentario: 'Comentario general (opcional)',
        confirmar: 'Confirmo que la revisé', confirmarPregunta: '¿Confirmas que revisaste la inspección? Después ya no podrás cambiar tus notas.',
        confirmada: (f) => `Confirmaste esta inspección el ${f}`.replace(/\.?$/, '.'), gracias: 'Gracias. Arso Group ya recibió tu confirmación.',
        guardando: 'Guardando…', guardado: 'Guardado ✓', alEntrar: 'Así estaba al entrar', tuyas: 'Tus notas y fotos', imprimir: 'Imprimir o guardar PDF',
        lista: 'Inspecciones de la vivienda', enviada: 'Por revisar', confirmadaPill: 'Confirmada', fechaLbl: 'Fecha', noSubio: 'No se pudo subir la foto. Intenta otra vez.',
      },
      sol: {
        verUnidades: '¿Buscas dónde rentar? Ver unidades disponibles', titulo: 'Unidades disponibles', intro: 'Elige una unidad y llena la solicitud. Es gratis y no pedimos tu número de Seguro Social.',
        sinUnidades: 'Por ahora no hay unidades publicadas. Puedes mandar tu solicitud de todos modos y te avisamos cuando haya una.', porMes: '/mes', disponible: 'Disponible desde el',
        solicitar: 'Solicitar esta unidad', verYSolicitar: (n) => `Ver ${n} fotos y solicitar`, todas: '‹ Todas las unidades', general: '¿Ninguna te convence? Manda una solicitud general', solicitarGeneral: 'Mandar una solicitud', noDisponible: 'Esa unidad ya no está disponible. Puedes mandar tu solicitud de todos modos.', fotoDe: (a, b) => `Foto ${a} de ${b}`, formTitulo: 'Solicitud de renta', unidad: 'Unidad que te interesa', otra: 'Otra / todavía no sé',
        tuInfo: 'Tus datos', nombre: 'Nombre completo', telefono: 'Teléfono', mudanza: 'Fecha en que te quieres mudar', ocupantes: 'Cuántas personas vivirían ahí (contándote)', mascotas: 'Mascotas (tipo y cuántas; vacío si no tienes)',
        empleo: 'Empleo e ingresos', empleador: 'Dónde trabajas', puesto: 'Puesto', tiempoEmpleo: 'Cuánto tiempo llevas ahí', ingreso: 'Ingreso mensual del hogar, antes de impuestos ($)',
        vivienda: 'Dónde vives ahora', domicilio: 'Dirección actual', arrendador: 'Nombre de tu arrendador actual', telArrendador: 'Teléfono de tu arrendador', tiempoDomicilio: 'Cuánto tiempo llevas ahí', motivo: 'Por qué te mudas',
        refs: 'Referencias personales (nombre y teléfono)', comentarios: 'Comentarios (opcional)', docs: 'Documentos', idDoc: 'Foto de tu identificación (licencia, pasaporte o ID)', ingresosDoc: 'Comprobantes de ingreso: talones de pago o carta de empleo (puedes elegir varios)',
        docsNota: 'Los documentos se guardan en privado. Solo Arso Group los ve. Máximo 10 MB cada uno.', acepto: 'Confirmo que la información es verdadera y autorizo a Arso Group a verificarla con mi empleo, mi arrendador y mis referencias, y a revisar registros públicos de la corte, incluyendo desalojos.',
        enviar: 'Mandar solicitud', enviando: 'Mandando…', subiendo: (a, b) => `Subiendo documentos (${a} de ${b})…`, gracias: '¡Gracias! Recibimos tu solicitud', graciasTexto: 'La vamos a revisar y te contactaremos pronto por teléfono o correo.',
        archivoGrande: (n) => `"${n}" pesa más de 10 MB. Elige otro archivo.`, muchos: 'Puedes subir máximo 8 archivos.', faltaId: 'Sube la foto de tu identificación.', historial: 'Historial de renta', desalojoPregunta: '¿Te han desalojado (eviction) o demandado por no pagar renta en los últimos 7 años?', no: 'No', si: 'Sí', desalojoExplica: 'Cuéntanos qué pasó y cuándo', faltaDesalojo: 'Contesta la pregunta sobre desalojos.', obligatorio: 'obligatorio',
        tituloPagina: 'Casas en renta', heroTitulo: 'Encuentra tu próximo hogar', sellos: ['Solicitud gratis', 'Sin número de Seguro Social', 'Atención en español e inglés'],
        nUnidades: (n) => (n === 1 ? '1 unidad disponible' : `${n} unidades disponibles`), todasF: 'Todas', recCorto: (n) => `${n}${n === 3 ? '+' : ''} rec.`,
        rec: (n) => `${n} ${+n === 1 ? 'recámara' : 'recámaras'}`, ban: (n) => `${n} ${+n === 1 ? 'baño' : 'baños'}`, pies: (n) => `${n} ft²`,
        disponibleYa: 'Disponible ya', desde: (f) => `Desde el ${f}`, verAplicar: 'Ver y aplicar', aplicar: 'Aplicar a esta unidad', aplicarCorto: 'Aplicar', fotosN: (n) => `${n} fotos`,
        mascotas_si: 'Se aceptan mascotas', mascotas_no: 'No se aceptan mascotas', mascotas_preguntar: 'Mascotas: pregunta', ubicacion: 'Ubicación aproximada', abrirMapa: 'Abrir en Google Maps',
        preguntas: '¿Tienes preguntas? Llámanos', compartir: 'Compartir', copiado: 'Enlace copiado ✓', sinFotos: 'Fotos pronto', descripcion: 'Sobre esta unidad',
        ninguna: '¿Ninguna te convence?', ningunaTexto: 'Manda una solicitud general y te avisamos cuando haya una unidad para ti.', yaRentas: '¿Ya rentas con nosotros? Entra a tu portal',
        notaForm: 'La solicitud es gratis. Ten a la mano una foto de tu identificación y tus comprobantes de ingreso.', anterior: 'Foto anterior', siguiente: 'Foto siguiente',
      },
      totalPendiente: 'Total pendiente', recibo: 'Recibo PDF', abonado: 'Ya abonaste', abono: 'Abono', pagoDel: 'Pago del', cargoAtraso: 'Cargo por atraso', alCorriente: 'Estás al corriente con tu renta',
      subeDiario: (n) => `El cargo sube ${n} cada día hasta que recibamos tu pago.`, incluyeCargo: (n) => `incluye ${n} de cargo por atraso`,
      avisoCargo: (f, fijo, diario) => `Si no recibimos tu pago a más tardar el ${f}, se cobrará un cargo por atraso de ${fijo}${diario ? ` más ${diario} por día` : ''}.`,
      imprimir: 'Imprimir o guardar PDF', firmadoEl: 'Firmado', misDocumentos: 'Mis documentos', contratoYDocs: 'Contrato y documentos', abrir: 'Abrir', contrato: 'Contrato',
    },
    en: {
      ent: { lema: 'Your rent, simple and in one place.', sub: 'Sign in to see what you owe, pay, and talk with us.',
        beneficios: ['Pay your rent and utilities', 'Report problems with photos', 'Message us anytime', 'Your receipts and lease'],
        buscas: 'Looking for a home to rent?', buscasSub: 'See available homes and apply for free.', ayuda: 'Need help?' },
      pay: { tarjeta: 'Pay with card', banco: 'Pay from bank account', incluye: (m, f) => `${m} · includes ${f} fee`,
        sinFee: 'Pay with no fee: Zelle or bank transfer', abriendo: 'Opening secure payment…',
        err: { en_proceso: 'You already have a bank payment in process.', nada: 'You have nothing pending to pay.', apagado: 'Online payment is not available right now. You can pay by Zelle or bank transfer.', otro: 'The payment could not be opened. Try again or pay by Zelle or bank transfer.' },
        procesando: (m) => `Your ${m} bank payment is in process. It takes 3 to 5 business days; it will show here when it arrives.`,
        fallido: (m) => `Your ${m} bank payment did not go through. Try again or use another method.`,
        avisado: (m, met, f) => `You told us you paid ${m} by ${met} on ${f}. Arso Group will confirm it soon.`,
        listo: 'Thank you! We received your payment. It will show here in a few seconds.', listoBanco: 'Thank you! Your bank payment is in process. It takes 3 to 5 business days.',
        dlg: 'Pay with no fee', zelle: 'Zelle', enviaA: 'Send to', aNombre: 'Name', transf: 'Bank transfer', bancoN: 'Bank', titular: 'Account holder',
        ruta: 'Routing number', cuenta: 'Account number', copiar: 'Copy', copiado: 'Copied ✓', aPagar: 'Total due', nota: (n) => `In the payment note or memo write: ${n}`,
        yaPague: 'Already paid? Let us know', yaPagueTxt: 'This helps us record it faster.', metodo: 'How you paid', metodos: { zelle: 'Zelle', transferencia: 'Bank transfer', otro: 'Other' },
        monto: 'Amount ($)', fechaPago: 'Payment date', notaOpc: 'Note (optional)', enviar: 'Tell them I paid',
        gracias: 'Thank you! We let Arso Group know. Your payment will show here once they confirm it, usually in 1 or 2 business days.', cerrar: 'Close', sinDatos: 'Ask Arso Group how to pay by Zelle or bank transfer.' },
      cc: { titulo: 'Create your password', cambiar: 'Change my password', intro: (c) => `From now on you will sign in with your email (${c}) and this password.`,
        nueva: 'New password (at least 8 characters)', otra: 'Type it again', guardar: 'Save and continue', guardarCambio: 'Save password',
        corta: 'The password must have at least 8 characters.', distintas: 'The two passwords do not match.', misma: 'That is already your password.',
        debil: 'That password is too easy. Use a longer one with letters and numbers.', vencio: 'Your session expired. Tap Sign out and request a new link to create your password.',
        noSe: 'The password could not be saved.', listo: 'Done. Your password was saved. Next time sign in with your email and this password.', menu: 'Password' },
      otroIdioma: 'Español', entrarTitulo: 'Tenant portal', entrarTexto: 'Enter your email and password.',
      correo: 'Email', enviarEnlace: 'Send me the link', enlaceEnviado: 'Done. Open the link we emailed you and create your password. If you don\'t see it, check "Spam".',
      primeraVez: 'First time, or forgot your password?', crearClave: 'Create or change my password', crearTexto: 'Enter your email. We will send you a link, just this once, to create your password.', yaTengo: 'I already have a password',
      enlaceVencido: 'That link no longer works. Request a new one.', conClave: 'Sign in with password', entrarTextoClave: 'Enter your email and password.', conEnlace: 'Sign in with an email link',
      clave: 'Password', entrar: 'Sign in', claveMal: 'Wrong email or password. If this is your first time or you forgot it, tap “Create or change my password”.', noRegistrado: 'Your email is not registered in the portal. Ask Arso Group to add you.',
      salir: 'Sign out', hola: 'Hi', rentaDe: 'Rent for', venceDia: 'due on day', pagarRenta: 'Pay rent', pagada: 'paid',
      sinLink: 'Pay the way you usually do. Arso Group will mark your payment here once received.', reportar: 'Report a problem', mensaje: 'Send a message',
      misReportes: 'My reports', sinReportes: 'You have no reports.', pagosAnt: 'Recorded payments', sinPagos: 'No payments recorded yet.',
      volver: 'Back', quePaso: 'What happened?', ejemplo: 'E.g.: The bathroom sink has been leaking since yesterday.', agregarFoto: 'Add a photo (optional)', fotoLista: 'Photo ready:',
      urgente: 'It\'s urgent', urgenteHint: 'Big leak, no power, no water or no A/C', enviarReporte: 'Send report', enviando: 'Sending…',
      emergencia: 'Gas or fire emergency? Call 911.', otras: 'Other emergencies:', reporteEnviado: 'Report sent',
      reporteTexto: 'Arso Group received it. We will message you.', alInicio: 'Back to home', escribe: 'Write a message…', enviar: 'Send',
      sinMensajes: 'Write to us here with any question.', fotoGrande: 'The photo is larger than 10 MB. Choose another one.', error: 'Something went wrong. Check your connection and try again.',
      estados: { nuevo: 'Received', en_proceso: 'In progress', terminado: 'Done' }, ahora: 'Now',
      venceEn: (n) => (n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`), atrasada: 'Past due since',
      miContrato: 'My lease', contratoTermina: 'Your lease ends on', contratoDesde: 'Started on', contratoVencido: 'Your lease ended on',
      contratoRenovar: 'If you want to renew, send us a message.',
      porFirmar: 'You have a lease to sign', porFirmarTexto: 'Read it carefully and sign it here.', leerFirmar: 'Read and sign', ver: 'View',
      enIngles: 'The lease is in English.', leeAntes: 'Read the whole lease before signing. Your signature applies to the lease and all its addenda.',
      nombreCompleto: 'Your full name', dibujaFirma: 'Sign here with your finger or mouse', borrarFirma: 'Clear signature',
      aceptoFirma: 'I agree to sign this lease electronically. My electronic signature has the same effect as a handwritten signature.',
      firmarBtn: 'Sign lease', firmando: 'Signing…', faltaNombre: 'Type your full name.', faltaFirma: 'Draw your signature.',
      avisos: { nuevo: 'New notice', entendido: 'Got it', anteriores: 'Past notices' },
      ini: { totalHoy: 'Total due', alCorriente: 'You\'re all paid up!', proxima: (m, f) => `Your next rent is ${m}, due ${f}.`, pagar: (m) => `Pay ${m}`, vence: 'Due',
        parte: (pct, total) => `your share (${pct}) of a ${total} bill`, verRecibo: 'see bill', mensajes: 'Messages', contrato: 'My lease', misPagos: 'My payments', verMas: 'See older payments',
        servicios: 'Utilities', rentaPagada: (m) => `${m} rent paid ✓` },
      dep: {
        titulo: 'Your deposit', recibido: 'received on', liquidacion: 'Your deposit statement', aDevolver: 'Refund due to you', debes: 'Balance you owe',
        descuentos: 'Deductions', devuelto: (f, m) => `Refunded on ${f}${m ? ' via ' + m : ''}.`, pdf: 'Download PDF',
      },
      insp: {
        titulo: (tipo) => (tipo === 'salida' ? 'Move-out inspection' : 'Move-in inspection'),
        porRevisar: (tipo) => (tipo === 'salida' ? 'Please review your move-out inspection' : 'Please review your move-in inspection'),
        porRevisarTexto: 'Arso Group took photos of each area of your home. Review them and confirm here.', revisar: 'Review',
        intro: 'Arso Group inspected the home and took these photos. Review each area. If you see something that isn\'t noted (a stain, a dent, something that doesn\'t work), write a note and add your photo. When you\'re done, tap "I confirm I reviewed it".',
        cond: { bien: 'Good', detalle: 'Wear', dano: 'Damage' }, sinAnotar: 'Not rated',
        tuNota: 'Your note (optional)', notaPh: 'E.g.: the carpet already had a stain by the window.', tusFotos: 'Add my photos',
        subiendo: (k, n) => `Uploading photo ${k} of ${n}…`, quitar: 'Remove photo', comentario: 'General comment (optional)',
        confirmar: 'I confirm I reviewed it', confirmarPregunta: 'Do you confirm you reviewed the inspection? You won\'t be able to change your notes afterwards.',
        confirmada: (f) => `You confirmed this inspection on ${f}`.replace(/\.?$/, '.'), gracias: 'Thank you. Arso Group received your confirmation.',
        guardando: 'Saving…', guardado: 'Saved ✓', alEntrar: 'How it was at move-in', tuyas: 'Your notes and photos', imprimir: 'Print or save as PDF',
        lista: 'Home inspections', enviada: 'To review', confirmadaPill: 'Confirmed', fechaLbl: 'Date', noSubio: 'The photo could not be uploaded. Please try again.',
      },
      sol: {
        verUnidades: 'Looking for a place to rent? See available units', titulo: 'Available units', intro: 'Choose a unit and fill out the application. It\'s free and we don\'t ask for your Social Security number.',
        sinUnidades: 'There are no units listed right now. You can still send your application and we\'ll let you know when one opens up.', porMes: '/month', disponible: 'Available from',
        solicitar: 'Apply for this unit', verYSolicitar: (n) => `See ${n} photos and apply`, todas: '‹ All units', general: 'None of these? Send a general application', solicitarGeneral: 'Send an application', noDisponible: 'That unit is no longer available. You can still send your application.', fotoDe: (a, b) => `Photo ${a} of ${b}`, formTitulo: 'Rental application', unidad: 'Unit you\'re interested in', otra: 'Other / not sure yet',
        tuInfo: 'About you', nombre: 'Full name', telefono: 'Phone', mudanza: 'Desired move-in date', ocupantes: 'How many people would live there (including you)', mascotas: 'Pets (type and how many; leave empty if none)',
        empleo: 'Employment and income', empleador: 'Employer', puesto: 'Position', tiempoEmpleo: 'How long you\'ve worked there', ingreso: 'Monthly household income, before taxes ($)',
        vivienda: 'Where you live now', domicilio: 'Current address', arrendador: 'Current landlord\'s name', telArrendador: 'Landlord\'s phone', tiempoDomicilio: 'How long you\'ve lived there', motivo: 'Why you\'re moving',
        refs: 'Personal references (name and phone)', comentarios: 'Comments (optional)', docs: 'Documents', idDoc: 'Photo of your ID (driver\'s license, passport or ID card)', ingresosDoc: 'Proof of income: pay stubs or employment letter (you can choose several)',
        docsNota: 'Documents are stored privately. Only Arso Group can see them. 10 MB max each.', acepto: 'I confirm this information is true and I authorize Arso Group to verify it with my employer, landlord and references, and to review public court records, including evictions.',
        enviar: 'Send application', enviando: 'Sending…', subiendo: (a, b) => `Uploading documents (${a} of ${b})…`, gracias: 'Thank you! We received your application', graciasTexto: 'We will review it and contact you soon by phone or email.',
        archivoGrande: (n) => `"${n}" is larger than 10 MB. Choose another file.`, muchos: 'You can upload up to 8 files.', faltaId: 'Upload a photo of your ID.', historial: 'Rental history', desalojoPregunta: 'Have you been evicted or sued for unpaid rent in the last 7 years?', no: 'No', si: 'Yes', desalojoExplica: 'Tell us what happened and when', faltaDesalojo: 'Please answer the eviction question.', obligatorio: 'required',
        tituloPagina: 'Homes for rent', heroTitulo: 'Find your next home', sellos: ['Free application', 'No Social Security number', 'Service in English and Spanish'],
        nUnidades: (n) => (n === 1 ? '1 unit available' : `${n} units available`), todasF: 'All', recCorto: (n) => `${n}${n === 3 ? '+' : ''} bd`,
        rec: (n) => `${n} ${+n === 1 ? 'bedroom' : 'bedrooms'}`, ban: (n) => `${n} ${+n === 1 ? 'bath' : 'baths'}`, pies: (n) => `${n} sq ft`,
        disponibleYa: 'Available now', desde: (f) => `From ${f}`, verAplicar: 'See and apply', aplicar: 'Apply for this unit', aplicarCorto: 'Apply', fotosN: (n) => `${n} photos`,
        mascotas_si: 'Pets welcome', mascotas_no: 'No pets', mascotas_preguntar: 'Pets: ask us', ubicacion: 'Approximate location', abrirMapa: 'Open in Google Maps',
        preguntas: 'Questions? Call us', compartir: 'Share', copiado: 'Link copied ✓', sinFotos: 'Photos soon', descripcion: 'About this unit',
        ninguna: 'None of these?', ningunaTexto: 'Send a general application and we\'ll let you know when a unit opens up for you.', yaRentas: 'Already renting with us? Sign in to your portal',
        notaForm: 'The application is free. Have a photo of your ID and your proof of income ready.', anterior: 'Previous photo', siguiente: 'Next photo',
      },
      totalPendiente: 'Total due', recibo: 'PDF receipt', abonado: 'Already paid', abono: 'Partial payment', pagoDel: 'Payment on', cargoAtraso: 'Late fee', alCorriente: 'Your rent is up to date',
      subeDiario: (n) => `The fee goes up ${n} each day until we receive your payment.`, incluyeCargo: (n) => `includes ${n} late fee`,
      avisoCargo: (f, fijo, diario) => `If we don't receive your payment by ${f}, a late fee of ${fijo}${diario ? ` plus ${diario} per day` : ''} will be charged.`,
      faltaAcepto: 'Check the box to agree.', faltanFirmar: (n) => `You signed. Still waiting for: ${n}. We will email you when it is complete.`, firmaron: 'Signed by', yaFirmaste: 'You signed your lease', yaFirmasteTexto: 'Arso Group received your signature. You can view or save your lease anytime.',
      imprimir: 'Print or save PDF', firmadoEl: 'Signed', misDocumentos: 'My documents', contratoYDocs: 'Lease and documents', abrir: 'Open', contrato: 'Lease',
    },
  };
  let lang = localStorage.getItem('arso-lang') || (navigator.language || 'es').slice(0, 2);
  if (!T[lang]) lang = 'es';
  const t = (k) => T[lang][k];

  // ---------- Utilidades ----------
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : String(kid));
    }
    return el;
  }
  const ICONOS = {
    llave: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    flecha: '<path d="M9 6l6 6-6 6"/>', atras: '<path d="M15 18l-6-6 6-6"/>',
    camara: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    cama: '<path d="M3 19V9M3 14h18v5M21 19v-3a3 3 0 0 0-3-3h-7v1M7 11.5a1.5 1.5 0 1 0 0 .01"/>',
    bano: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2"/>',
    area: '<path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/>', pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>', compartir: '<path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/>',
    casa: '<path d="M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-6h4v6"/>', huella: '<circle cx="12" cy="16" r="3.5"/><circle cx="6" cy="10.5" r="1.8"/><circle cx="18" cy="10.5" r="1.8"/><circle cx="9.5" cy="6" r="1.8"/><circle cx="14.5" cy="6" r="1.8"/>',
    dinero: '<path d="M12 3v18M16.5 7.5c-.8-1.2-2.4-2-4.5-2-2.5 0-4 1.3-4 3s1.5 2.6 4 3.2 4 1.5 4 3.3-1.6 3-4 3c-2.2 0-3.8-.9-4.6-2.2"/>',
    candado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', persona: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    check: '<path d="M5 12l5 5L20 7"/>', doc: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>', enviar: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  function icono(nombre, color = 'currentColor', size = 24) {
    const s = document.createElement('span');
    s.setAttribute('aria-hidden', 'true');
    s.style.display = 'inline-flex';
    // Solo dibujos fijos de este archivo, nunca datos.
    s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONOS[nombre]}</svg>`;
    return s;
  }
  const dinero = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(+n || 0);
  const loc = () => (lang === 'en' ? 'en-US' : 'es-MX');
  const fecha = (iso) => new Date(iso).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  const fechaHora = (iso) => new Date(iso).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const nombreMes = (isoMes) => new Date(isoMes + 'T12:00:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' });
  // Fechas sin hora (AAAA-MM-DD), como las del contrato.
  const fechaDia = (d) => new Date(d + 'T12:00:00').toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric' });
  function hoyISO() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  const diasHasta = (d) => Math.round((new Date(d + 'T12:00:00') - new Date(hoyISO() + 'T12:00:00')) / 86400000);
  function faltan(d) {
    const n = diasHasta(d);
    if (n < 0) return `venció hace ${-n} ${-n === 1 ? 'día' : 'días'}`;
    if (n === 0) return 'vence hoy';
    return `en ${n} ${n === 1 ? 'día' : 'días'}`;
  }
  // Enlaces temporales (1 hora) para abrir archivos privados.
  async function enlacesDocs(docs) {
    if (!docs.length) return {};
    const { data, error } = await sb.storage.from('documentos').createSignedUrls(docs.map((d) => d.archivo), 3600);
    if (error) { console.error(error); return {}; }
    return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  }
  // Fecha en que vence la renta de un mes (si el día no existe, el último día del mes).
  function venceRenta(mesISO, dia) {
    const [y, m] = mesISO.split('-').map(Number); const ultimo = new Date(y, m, 0).getDate();
    return `${mesISO.slice(0, 8)}${String(Math.min(+dia || 1, ultimo)).padStart(2, '0')}`;
  }
  // ---------- Recibos de pago en PDF ----------
  // Arma un PDF sencillo (tamaño carta) sin librerías: texto en Helvetica, líneas y el logo.
  const PDF_ESP = { '—': 0x97, '–': 0x96, '•': 0x95, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '€': 0x80, '…': 0x85 };
  const latin = (str) => Array.from(String(str), (ch) => { const c = ch.codePointAt(0); return String.fromCharCode(PDF_ESP[ch] || (c < 256 ? c : 63)); }).join('');
  const pdfTexto = (str) => '(' + latin(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ')';
  let medidor;
  function anchoTexto(str, tam, negrita) {
    medidor = medidor || document.createElement('canvas').getContext('2d');
    medidor.font = `${negrita ? 'bold ' : ''}100px Helvetica, Arial, sans-serif`;
    return medidor.measureText(String(str)).width * tam / 100;
  }
  async function logoJPEG() {
    try {
      const img = new Image(); img.src = 'img/logo-horizontal.png';
      await img.decode();
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0);
      return { datos: atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), ancho: c.width, alto: c.height };
    } catch (e) { console.warn('Sin logo en el recibo', e); return null; }
  }
  function armarPDF(contenido, logo) {
    const objs = [];
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
    objs[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${logo ? ' /XObject << /Im1 6 0 R >>' : ''} >> /Contents 7 0 R >>`;
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objs[6] = logo ? `<< /Type /XObject /Subtype /Image /Width ${logo.ancho} /Height ${logo.alto} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.datos.length} >>\nstream\n${logo.datos}\nendstream` : '<< >>';
    objs[7] = `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`;
    let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const pos = [];
    for (let i = 1; i < objs.length; i++) { pos[i] = out.length; out += `${i} 0 obj\n${objs[i]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n` + pos.slice(1).map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return new Blob([bytes], { type: 'application/pdf' });
  }
  const numRecibo = (g) => (g.folio != null ? String(g.folio).padStart(5, '0') : String(g.id || g.grupo || '').slice(0, 8).toUpperCase());
  // Recibo de un pago (grupo de filas). pagos: todos los pagos del inquilino, para calcular el saldo que quedó.
  async function reciboPDF(g, inq, pagos = []) {
    const verde = '0.231 0.478 0.267', tinta = '0.11 0.141 0.188', gris = '0.42 0.45 0.5', rojo = '0.635 0.204 0.11';
    let k = '';
    const txt = (x, y, str, tam = 11, negrita = false, color = tinta) => { k += `BT ${color} rg /${negrita ? 'F2' : 'F1'} ${tam} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${pdfTexto(str)} Tj ET\n`; };
    const der = (x, y, str, tam, negrita, color) => txt(x - anchoTexto(str, tam, negrita), y, str, tam, negrita, color);
    const linea = (x1, y1, x2, y2, grosor = 0.8, color = '0.85 0.85 0.83') => { k += `${color} RG ${grosor} w ${x1} ${y1} m ${x2} ${y2} l S\n`; };
    const caja = (x, y, w, hh, color) => { k += `${color} rg ${x} ${y} ${w} ${hh} re f\n`; };
    const mesDe = (m, l) => new Date(m + 'T12:00:00').toLocaleDateString(l, { month: 'long', year: 'numeric' });
    const fechaPago = new Date(g.fecha + 'T12:00:00');
    const fEs = fechaPago.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    const fEn = fechaPago.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
    const logo = await logoJPEG();
    if (logo) { const alto = 46, ancho = logo.ancho * alto / logo.alto; k += `q ${ancho.toFixed(2)} 0 0 ${alto} 56 700 cm /Im1 Do Q\n`; }
    else txt(56, 715, C.empresa, 22, true);
    der(556, 730, 'RECIBO DE PAGO', 18, true);
    der(556, 714, 'Payment receipt', 11, false, gris);
    der(556, 696, `No. ${numRecibo(g)}`, 12, true, verde);
    linea(56, 680, 556, 680, 1.2, verde);
    const fila = (y, es, en, valor) => { txt(56, y, es, 10, true); txt(56, y - 12, en, 9, false, gris); txt(220, y - 5, valor, 11); };
    fila(650, 'Fecha de pago', 'Payment date', `${fEs}  ·  ${fEn}`);
    fila(618, 'Recibido de', 'Received from', inq.nombre || '');
    fila(586, 'Propiedad', 'Property', inq.propiedad || '');
    const parcial = g.filas.some((f) => f.liquidado === false);
    fila(554, 'Tipo de pago', 'Payment type', parcial ? 'Abono parcial  ·  Partial payment' : 'Pago completo  ·  Payment in full');
    caja(56, 500, 500, 24, '0.965 0.961 0.945');
    txt(66, 508, 'Concepto / Description', 10, true); der(546, 508, 'Monto / Amount', 10, true);
    let y = 478;
    const concepto = (es, monto, nota) => { txt(66, y, es, 11); if (nota) txt(66 + anchoTexto(es, 11) + 8, y, nota, 9, false, gris); der(546, y, dinero(monto), 11); linea(56, y - 10, 556, y - 10); y -= 30; };
    for (const f of g.filas) {
      const renta = r2((+f.monto || 0) - (+f.cargo || 0));
      if (renta > 0 || !+f.cargo) concepto(`Renta de ${mesDe(f.mes, 'es-MX')} / ${mesDe(f.mes, 'en-US')} rent`, renta, f.liquidado === false ? '(abono / partial)' : '');
      if (+f.cargo) concepto(`Cargo por atraso / Late fee · ${mesDe(f.mes, 'es-MX')}`, +f.cargo);
    }
    caja(356, y - 14, 200, 32, verde);
    txt(368, y - 1, 'TOTAL PAGADO / PAID', 10, true, '1 1 1'); der(546, y - 2, dinero(g.monto), 13, true, '1 1 1');
    y -= 44;
    // Lo que quedó pendiente de esos meses justo después de este pago.
    const antes = pagos.filter((p) => String(p.registrado || '') <= String(g.registrado || '') || (p.grupo || p.id) === g.grupo);
    const pend = g.filas.map((f) => ({ mes: f.mes, e: estadoMes(inq, f.mes, antes.length ? antes : g.filas, g.fecha) })).filter((x) => !x.e.liquidado && x.e.saldo > 0);
    if (pend.length) {
      for (const x of pend) {
        txt(56, y, `Saldo pendiente de ${mesDe(x.mes, 'es-MX')} después de este pago`, 10, true, rojo);
        der(556, y, dinero(x.e.saldo), 11, true, rojo);
        txt(56, y - 12, `${mesDe(x.mes, 'en-US')} balance after this payment`, 9, false, gris);
        y -= 30;
      }
    } else {
      k += `q ${verde} RG 2 w 56 ${y - 6} 112 30 re S Q\n`; txt(68, y + 4, 'PAGADO · PAID', 12, true, verde);
      y -= 30;
    }
    if (g.nota) { txt(56, y - 10, `Nota / Note: ${g.nota}`, 10, false, gris); y -= 18; }
    txt(56, y - 24, `Este recibo confirma que ${C.empresa} registró este pago.`, 10, false, gris);
    txt(56, y - 38, `This receipt confirms that ${C.empresa} recorded this payment.`, 10, false, gris);
    linea(56, 70, 556, 70);
    txt(56, 54, `${C.empresa}${C.telefono ? '  ·  ' + C.telefono : ''}  ·  ${location.hostname || 'arsotenant.com'}`, 9, false, gris);
    der(556, 54, `Recibo No. ${numRecibo(g)}`, 9, false, gris);
    return armarPDF(k, logo);
  }
  async function descargarRecibo(g, inq, pagos, boton) {
    if (boton) boton.disabled = true;
    try {
      const blob = await reciboPDF(g, inq, pagos);
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `Recibo-${numRecibo(g)}-${g.fecha}.pdf` });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { console.error(e); alert(t('error')); }
    finally { if (boton) boton.disabled = false; }
  }
  const botonRecibo = (g, inq, pagos, texto) => { const b = h('button', { class: 'link small', type: 'button', onclick: () => descargarRecibo(g, inq, pagos, b) }, texto); return b; };

  // Suma días a una fecha AAAA-MM-DD.
  function sumaDias(d, n) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; }
  // Cargo por atraso según el inquilino: después de los días de gracia, el cargo fijo más el cargo por día.
  // Si todavía no se corrió recordatorios.sql (no hay columnas de cargos), no hay cargo.
  const tieneCargos = (inq) => inq.dias_gracia != null;
  const inicioCargo = (inq, vence) => sumaDias(vence, +inq.dias_gracia || 0);
  const r2 = (n) => Math.round((+n || 0) * 100) / 100;
  const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const entreDias = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);   // b − a
  function cargoAtraso(inq, vence, hoy = hoyISO()) {
    if (!tieneCargos(inq) || !(+inq.cargo_tardio || +inq.cargo_diario)) return 0;
    const dias = entreDias(inicioCargo(inq, vence), hoy);
    return dias < 0 ? 0 : r2((+inq.cargo_tardio || 0) + (+inq.cargo_diario || 0) * dias);
  }
  // ---------- Pagos y saldos ----------
  // Cada pago (o abono) es una o varias filas de "pagos", una por mes que cubre, con el mismo "grupo".
  // monto: lo que se aplicó a ese mes; cargo: la parte que fue cargo por atraso;
  // liquidado: con esa fila el mes quedó pagado (completo, o con el cargo perdonado).
  // Pagos de antes de los pagos parciales (sin "liquidado") cuentan como mes pagado.
  const fechaDePago = (p) => p.fecha || (p.registrado ? isoLocal(new Date(p.registrado)) : hoyISO());
  const ordenPagos = (a, b) => fechaDePago(a).localeCompare(fechaDePago(b)) || String(a.registrado || '').localeCompare(String(b.registrado || ''));
  const esLiquidado = (p) => p.liquidado !== false;
  // Meses que se le cobran a un inquilino (hasta 12 meses atrás y hasta este mes).
  // No cuenta meses que vencieron antes de que se agregara al portal o antes de que empezara su contrato.
  function mesesCobro(inq) {
    if (!(+inq.renta > 0)) return [];
    const actual = mesActual(), alta = inq.creado ? isoLocal(new Date(inq.creado)) : '';
    const lista = [];
    for (let k = 11; k >= 0; k--) {
      const d = new Date(actual + 'T12:00:00'); d.setMonth(d.getMonth() - k);
      const mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
      const vence = venceRenta(mes, inq.dia_pago);
      if (alta && vence < alta) continue;
      if (inq.contrato_inicio && inq.contrato_inicio > vence) continue;
      if (inq.contrato_fin && inq.contrato_fin < mes) continue;
      lista.push(mes);
    }
    return lista;
  }
  // Cómo va un mes a una fecha: renta, cargo por atraso, lo abonado y lo que falta.
  // El cargo sube cada día hasta que la renta del mes queda pagada completa.
  function estadoMes(inq, mes, pagos, hoy = hoyISO()) {
    const vence = venceRenta(mes, inq.dia_pago), renta = +inq.renta;
    const filas = pagos.filter((p) => p.mes === mes && (p.inquilino_id == null || p.inquilino_id === inq.id)).sort(ordenPagos);
    const abonado = r2(filas.reduce((a, p) => a + (+p.monto || 0), 0)), cargoPagado = r2(filas.reduce((a, p) => a + (+p.cargo || 0), 0));
    const base = { mes, vence, renta, abonado, cargoPagado, atrasada: entreDias(vence, hoy) > 0 };
    if (filas.some(esLiquidado)) return { ...base, cargo: cargoPagado, saldo: 0, liquidado: true, atrasada: false };
    let acum = 0, cubierta = null;
    for (const p of filas) { acum += (+p.monto || 0) - (+p.cargo || 0); if (acum >= renta - 0.005) { cubierta = fechaDePago(p); break; } }
    const cargo = cargoAtraso(inq, vence, cubierta && cubierta < hoy ? cubierta : hoy);
    return { ...base, cargo, saldo: r2(Math.max(0, renta + cargo - abonado)), liquidado: false };
  }
  // Lo que debe un inquilino, mes por mes (total = lo que falta de ese mes).
  function deudas(inq, pagos) {
    return mesesCobro(inq).map((m) => estadoMes(inq, m, pagos)).filter((e) => !e.liquidado && e.saldo > 0).map((e) => ({ ...e, total: e.saldo }));
  }
  // Reparte un pago entre los meses que debe, del más viejo al más nuevo (primero el cargo, luego la renta).
  // perdonar: no cobra el cargo de los meses que este pago deja con la renta completa.
  function repartirPago(inq, pagos, monto, fecha, perdonar) {
    const filas = []; let resto = r2(monto);
    for (const m of mesesCobro(inq)) {
      const e = estadoMes(inq, m, pagos, fecha);
      if (e.liquidado) continue;
      const rentaPend = r2(Math.max(0, e.renta - (e.abonado - e.cargoPagado)));
      const cargoPendReal = r2(Math.max(0, e.cargo - e.cargoPagado));
      if (perdonar && rentaPend <= 0) { filas.push({ mes: m, monto: 0, cargo: 0, liquidado: true, perdonado: cargoPendReal }); continue; }
      if (resto <= 0) break;
      if (perdonar && resto >= rentaPend - 0.005) {   // cubre la renta: el cargo se perdona
        filas.push({ mes: m, monto: rentaPend, cargo: 0, liquidado: true, perdonado: cargoPendReal, falta: 0 });
        resto = r2(resto - rentaPend); continue;
      }
      // Abono: si se perdona, todo va a la renta; si no, primero el cargo.
      const cargoPend = perdonar ? 0 : cargoPendReal;
      const necesita = r2(rentaPend + cargoPendReal);
      const pago = r2(Math.min(resto, necesita)), aCargo = r2(Math.min(pago, cargoPend));
      const liquidado = pago >= necesita - 0.005;
      filas.push({ mes: m, monto: pago, cargo: aCargo, liquidado, perdonado: 0, falta: r2(necesita - pago) });
      resto = r2(resto - pago);
    }
    return { filas, sobra: resto };
  }
  // Junta las filas de pagos en pagos (por grupo), del más reciente al más viejo.
  function gruposPagos(pagos) {
    const m = new Map();
    for (const p of pagos) { const g = p.grupo || p.id; if (!m.has(g)) m.set(g, []); m.get(g).push(p); }
    return [...m.entries()].map(([grupo, filas]) => {
      filas.sort((a, b) => a.mes.localeCompare(b.mes));
      const folios = filas.map((f) => f.folio).filter((f) => f != null);
      return { grupo, filas, fecha: fechaDePago(filas[0]), registrado: filas.map((f) => f.registrado || '').sort().pop(), monto: r2(filas.reduce((a, f) => a + (+f.monto || 0), 0)),
        cargo: r2(filas.reduce((a, f) => a + (+f.cargo || 0), 0)), folio: folios.length ? Math.min(...folios) : null, id: filas[0].id, nota: filas.find((f) => f.nota)?.nota || '',
        inquilino_id: filas[0].inquilino_id, mes: filas[0].mes };
    }).sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.registrado).localeCompare(String(a.registrado)));
  }
  const mesesTexto = (g, l = loc()) => g.filas.map((f) => new Date(f.mes + 'T12:00:00').toLocaleDateString(l, { month: 'long', year: 'numeric' })).join(', ');
  const hace12 = () => { const d = new Date(mesActual() + 'T12:00:00'); d.setMonth(d.getMonth() - 11); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
  function mesActual() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; }
  const linkSeguro = (u) => (typeof u === 'string' && /^https:\/\//i.test(u.trim()) ? u.trim() : null);
  function ruta() {
    const r = location.hash.replace(/^#\/?/, '');
    return /access_token|error=|type=/.test(r) ? '' : r;
  }
  function marca(version) {
    const src = { completo: 'img/logo.png', claro: 'img/logo-horizontal-claro.png' }[version] || 'img/logo-horizontal.png';
    const alto = version === 'completo' ? 120 : 36;
    return h('img', { src, alt: C.empresa, style: `height:${alto}px;width:auto;display:block` });
  }
  function pinta(...nodos) { app.replaceChildren(...nodos); }
  function aviso(texto, error) { return h('div', { class: 'aviso' + (error ? ' error' : ''), role: error ? 'alert' : 'status' }, texto); }
  async function q(promesa) {
    const { data, error } = await promesa;
    if (error) throw error;
    return data;
  }
  // Para tablas nuevas: si todavía no se corrió su archivo SQL, se toma como lista vacía.
  async function opcional(promesa) {
    const { data, error } = await promesa;
    if (error && /PGRST205|42P01|PGRST204|42703/.test(error.code || '')) { console.warn('Falta correr un archivo SQL:', error.message); return []; }
    if (error) throw error;
    return data;
  }
  const detalle = (e) => h('p', { class: 'muted small', style: 'margin:0;overflow-wrap:anywhere' }, 'Detalle: ' + [e && e.status, e && (e.code || e.name), e && (e.message || String(e))].filter(Boolean).join(' · '));
  function fallo(e) {
    console.error(e);
    pinta(h('div', { class: 'wrap stack', style: 'padding-top:40px' }, aviso(t('error'), true), detalle(e),
      h('button', { class: 'btn claro', onclick: () => render() }, 'Reintentar / Retry')));
  }
  function cambiarIdioma() { lang = lang === 'es' ? 'en' : 'es'; localStorage.setItem('arso-lang', lang); document.documentElement.lang = lang; render(); }
  async function salir() { await sb.auth.signOut(); location.hash = ''; }

  // ---------- Arranque ----------
  async function init() {
    document.documentElement.lang = lang;
    if (!configurado) return pantallaConfig();
    const errorEnlace = /error_code=otp_expired|error=access_denied/.test(location.hash);
    const { data } = await sb.auth.getSession();
    st.session = data.session;
    sb.auth.onAuthStateChange((evento, session) => {
      const antes = st.session?.user?.id, ahora = session?.user?.id;
      st.session = session;
      if (antes !== ahora) setTimeout(() => cargarRol().then(render).catch(fallo), 0);
    });
    await cargarRol();
    if (errorEnlace) history.replaceState(null, '', location.pathname);
    render(errorEnlace);
    window.addEventListener('hashchange', () => render());
  }

  async function cargarRol() {
    st.rol = null; st.yo = null;
    if (!st.session) return;
    if (await q(sb.rpc('es_admin'))) { st.rol = 'admin'; return; }
    st.yo = await q(sb.from('inquilinos').select('*').eq('email', st.session.user.email.toLowerCase()).maybeSingle());
    st.rol = st.yo ? 'inquilino' : 'ninguno';
  }

  // Cómo entró esta sesión: 'password' o el enlace por correo ('otp' / 'magiclink').
  function metodoEntrada() {
    try {
      const tok = st.session?.access_token; if (!tok) return null;
      const datos = JSON.parse(atob(tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      const amr = (datos.amr || []).slice().sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      return amr[0]?.method || null;
    } catch { return null; }
  }
  // Quien entró con el enlace y todavía no tiene contraseña (o la pidió cambiar) debe crearla antes de seguir.
  function faltaClave() {
    if (!st.session || (st.rol !== 'admin' && st.rol !== 'inquilino')) return false;
    const meta = st.session.user?.user_metadata || {};
    if (metodoEntrada() === 'password') {
      localStorage.removeItem('arso-crear-clave');
      if (!meta.clave && !st.marcandoClave) (st.marcandoClave = true, sb.auth.updateUser({ data: { clave: true } })).then(({ data }) => { if (data?.user && st.session) st.session.user = data.user; }).catch(() => {});
      return false;
    }
    return !meta.clave || localStorage.getItem('arso-crear-clave') === '1';
  }

  function render(errorEnlace) {
    clearInterval(st.timer); st.timer = null;
    const id = ++st.renderId;
    const vigente = () => id === st.renderId;
    document.title = `${C.empresa || 'Arso Group'} · Portal`;
    let p;
    const rPub = ruta();
    if (rPub === 'solicitud' || /^solicitud\/(\d+|general)$/.test(rPub)) p = pantallaSolicitud(rPub.split('/')[1], vigente);
    else if (!st.session) p = pantallaEntrar(errorEnlace);
    else if (faltaClave()) p = pantallaCrearClave();
    else if (st.rol === 'admin') p = rutaAdmin(vigente);
    else if (st.rol === 'inquilino') p = rutaInquilino(vigente);
    else p = pantallaNoRegistrado();
    Promise.resolve(p).catch(fallo);
    window.scrollTo(0, 0);
  }

  function pantallaConfig() {
    pinta(h('div', { class: 'wrap stack', style: 'padding-top:40px' },
      h('h1', {}, 'Falta un paso'),
      h('p', {}, 'Abre el archivo config.js y pega ahí el Project URL y la anon public key de tu proyecto de Supabase.')));
  }

  // ---------- Entrar ----------
  function pantallaEntrar(errorEnlace) {
    const msg = h('div');
    if (errorEnlace) msg.append(aviso(t('enlaceVencido'), true));
    // Siempre se entra con contraseña. El enlace por correo solo sirve para crearla o cambiarla.
    let modoCrear = false;
    const email = h('input', { type: 'email', id: 'email', required: true, autocomplete: 'username', inputmode: 'email', value: localStorage.getItem('arso-correo') || '' });
    const clave = h('input', { type: 'password', id: 'clave', autocomplete: 'current-password' });
    const campoClave = h('label', { class: 'campo', for: 'clave' }, t('clave'), clave);
    const intro = h('p', { class: 'muted', style: 'margin:0' });
    const boton = h('button', { class: 'btn', type: 'submit' });
    const pregunta = h('p', { class: 'muted small', style: 'margin:6px 0 0;text-align:center' });
    const cambiar = h('button', { class: 'btn claro', type: 'button', onclick: () => { modoCrear = !modoCrear; msg.replaceChildren(); modo(); (modoCrear ? email : clave).focus(); } });
    function modo() {
      campoClave.style.display = modoCrear ? 'none' : '';
      clave.required = !modoCrear;
      boton.textContent = modoCrear ? t('enviarEnlace') : t('entrar');
      pregunta.textContent = modoCrear ? '' : t('primeraVez');
      pregunta.hidden = modoCrear;
      cambiar.textContent = modoCrear ? t('yaTengo') : t('crearClave');
      intro.textContent = modoCrear ? t('crearTexto') : t('entrarTexto');
    }
    modo();
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault();
      boton.disabled = true; msg.replaceChildren();
      const correo = email.value.trim().toLowerCase();
      if (!modoCrear) {
        const { error } = await sb.auth.signInWithPassword({ email: correo, password: clave.value });
        boton.disabled = false;
        if (error) { console.error(error); msg.replaceChildren(aviso(error.status === 400 || error.code === 'invalid_credentials' ? t('claveMal') : error.status === 429 ? (lang === 'en' ? 'Wait a minute and try again.' : 'Espera un minuto e inténtalo otra vez.') : t('error'), true)); return; }
        localStorage.setItem('arso-correo', correo); localStorage.removeItem('arso-crear-clave');
        return;   // onAuthStateChange abre el portal
      }
      const { error } = await sb.auth.signInWithOtp({ email: correo, options: { emailRedirectTo: location.origin + location.pathname } });
      boton.disabled = false;
      if (error) console.error(error);
      else { localStorage.setItem('arso-correo', correo); localStorage.setItem('arso-crear-clave', '1'); }
      msg.replaceChildren(...(error ? [aviso(error.status === 429 ? (lang === 'en' ? 'Wait a minute before requesting another link.' : 'Espera un minuto antes de pedir otro enlace.') : t('error'), true), detalle(error)] : [aviso(t('enlaceEnviado'))]));
    } },
      h('label', { class: 'campo', for: 'email' }, t('correo'), email), campoClave, boton, pregunta, cambiar);
    const E = t('ent');
    const tel = C.telefono ? h('a', { class: 'entrar-tel', href: 'tel:' + C.telefono.replace(/[^0-9+]/g, '') }, icono('tel', 'currentColor', 18), h('span', {}, C.telefono)) : null;
    pinta(h('div', { class: 'entrar' },
      h('section', { class: 'entrar-lado' },
        h('div', { class: 'entrar-arriba' }, marca('claro'), h('button', { class: 'link entrar-idioma', onclick: cambiarIdioma }, t('otroIdioma'))),
        h('div', { class: 'entrar-texto' },
          h('div', { class: 'entrar-lema' }, E.lema),
          h('p', { class: 'entrar-sub' }, E.sub),
          h('ul', { class: 'entrar-lista' }, ['dinero', 'llave', 'chat', 'doc'].map((ic, k) => h('li', {}, h('span', { class: 'entrar-ico' }, icono(ic, 'currentColor', 18)), E.beneficios[k])))),
        tel ? h('div', { class: 'entrar-ayuda' }, h('span', {}, E.ayuda), tel) : null),
      h('main', { class: 'entrar-main' },
        h('div', { class: 'entrar-caja' },
          h('div', { class: 'card entrar-card stack' }, h('h1', {}, t('entrarTitulo')), intro, form, msg),
          h('a', { class: 'entrar-casas', href: '#solicitud' },
            h('span', { class: 'entrar-casas-ico' }, icono('casa', 'currentColor', 22)),
            h('span', { class: 'entrar-casas-txt' }, h('b', {}, E.buscas), h('span', {}, E.buscasSub)),
            icono('flecha', 'currentColor', 20)),
          C.telefono ? h('p', { class: 'entrar-ayuda-cel' }, E.ayuda + ' ', h('a', { href: 'tel:' + C.telefono.replace(/[^0-9+]/g, '') }, C.telefono)) : null,
          h('p', { class: 'entrar-pie' }, `© ${new Date().getFullYear()} ${C.empresa}`)))));
  }

  // Formulario para crear o cambiar la contraseña. forzada: al entrar con el enlace, antes de ver el portal.
  function formClave(forzada) {
    const CC = t('cc'), correo = st.session?.user?.email || '';
    const nueva = h('input', { type: 'password', id: 'nueva', required: true, minlength: '8', autocomplete: 'new-password' });
    const otra = h('input', { type: 'password', id: 'otra', required: true, minlength: '8', autocomplete: 'new-password' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit' }, forzada ? CC.guardar : CC.guardarCambio);
    const listo = () => { localStorage.removeItem('arso-crear-clave'); localStorage.setItem('arso-correo', correo); };
    return h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      if (nueva.value.length < 8) { msg.append(aviso(CC.corta, true)); return; }
      if (nueva.value !== otra.value) { msg.append(aviso(CC.distintas, true)); return; }
      boton.disabled = true;
      const { data: ses } = await sb.auth.getSession();
      if (!ses.session) {
        if (st.session?.refresh_token) await sb.auth.setSession({ access_token: st.session.access_token, refresh_token: st.session.refresh_token }).catch(() => {});
        else await sb.auth.refreshSession().catch(() => {});
      }
      const { data, error } = await sb.auth.updateUser({ password: nueva.value, data: { clave: true } });
      boton.disabled = false;
      if (error) {
        const c = error.code || '';
        if (c === 'same_password') {   // ya era su contraseña: solo se marca como creada
          await sb.auth.updateUser({ data: { clave: true } }).then((r) => { if (r.data?.user) st.session.user = r.data.user; }).catch(() => {});
          listo(); if (forzada) { render(); return; }
          msg.append(aviso(CC.misma)); return;
        }
        console.error(error);
        msg.append(aviso(c === 'weak_password' ? CC.debil
          : c === 'reauthentication_needed' || error.name === 'AuthSessionMissingError' || c === 'session_not_found' ? CC.vencio : CC.noSe, true), detalle(error));
        return;
      }
      if (data?.user && st.session) st.session.user = data.user;
      nueva.value = ''; otra.value = ''; listo();
      if (forzada) { render(); return; }
      msg.append(aviso(CC.listo));
    } },
      h('input', { type: 'email', autocomplete: 'username', value: correo, readonly: true, style: 'display:none', 'aria-hidden': 'true', tabindex: '-1' }),
      h('label', { class: 'campo', for: 'nueva' }, CC.nueva, nueva),
      h('label', { class: 'campo', for: 'otra' }, CC.otra, otra),
      boton, msg);
  }
  function pantallaCrearClave() {
    const CC = t('cc'), correo = st.session?.user?.email || '';
    pinta(h('div', { class: 'wrap' },
      h('header', { class: 'top' }, marca(), h('div', { class: 'row' }, h('button', { class: 'link', onclick: cambiarIdioma }, t('otroIdioma')), h('button', { class: 'link', onclick: salir }, t('salir')))),
      h('main', { class: 'stack', style: 'padding-top:8px;max-width:480px;margin:0 auto' },
        h('div', { class: 'card stack entrar-card' },
          h('div', { class: 'circ-ok', style: 'background:var(--verde-bg)' }, icono('candado', '#3B7A44', 24)),
          h('h1', { style: 'margin:0' }, CC.titulo),
          h('p', { class: 'muted', style: 'margin:0' }, CC.intro(correo)),
          formClave(true)))));
  }
  function inqClave() {
    const CC = t('cc');
    pinta(h('div', { class: 'wrap' }, encabezadoVolver(CC.cambiar),
      h('main', { class: 'stack', style: 'padding-top:8px;max-width:480px' },
        h('p', { class: 'muted', style: 'margin:0' }, CC.intro(st.session?.user?.email || '')),
        h('div', { class: 'card' }, formClave(false)))));
  }

  // ---------- Solicitudes de renta (página pública, sin cuenta) ----------
  const nombreArchivo = (n) => String(n || 'archivo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').slice(-60) || 'archivo';
  // Fotos de las unidades (carpeta pública "vacantes").
  const urlFoto = (ruta) => sb.storage.from('vacantes').getPublicUrl(ruta).data.publicUrl;
  // Achica una foto a JPEG de máximo 1600 px para que suba y cargue rápido.
  async function achicarFoto(archivo, max = 1600) {
    const img = new Image(); const url = URL.createObjectURL(archivo);
    try { img.src = url; await img.decode(); } finally { URL.revokeObjectURL(url); }
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo leer la foto'))), 'image/jpeg', 0.85));
  }
  // Ver una foto en grande, con anterior / siguiente.
  function verFotos(fotos, inicio, titulo, aUrl = urlFoto) {
    let k = inicio;
    const img = h('img', { alt: titulo, style: 'max-width:100%;max-height:75vh;display:block;margin:0 auto;border-radius:8px' });
    const pie = h('div', { class: 'muted small', style: 'text-align:center' });
    const mostrar = () => { img.src = aUrl(fotos[k]); pie.textContent = t('sol').fotoDe(k + 1, fotos.length); };
    const mover = (d) => { k = (k + d + fotos.length) % fotos.length; mostrar(); };
    const dlg = h('dialog', { class: 'modal', style: 'width:min(1000px,96vw);padding:12px', 'aria-label': titulo });
    const cerrar = () => { dlg.close(); dlg.remove(); };
    const flecha = (txt, d, etq) => h('button', { class: 'btn claro chico', type: 'button', 'aria-label': etq, onclick: () => mover(d), style: 'width:auto' }, txt);
    dlg.append(h('div', { class: 'stack', style: 'gap:8px' }, img, pie,
      h('div', { class: 'row', style: 'justify-content:center;gap:12px' }, fotos.length > 1 ? flecha('‹', -1, 'Anterior') : null, h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: cerrar }, '✕'), fotos.length > 1 ? flecha('›', 1, 'Siguiente') : null)));
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') mover(-1); if (e.key === 'ArrowRight') mover(1); });
    let x0 = null;
    img.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    img.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) mover(dx < 0 ? 1 : -1); x0 = null; });
    document.body.append(dlg); mostrar(); dlg.showModal();
  }
  function galeria(fotos, titulo) {
    if (!fotos.length) return null;
    return h('div', { class: 'stack', style: 'gap:8px;margin:-16px -16px 6px' },
      h('button', { type: 'button', onclick: () => verFotos(fotos, 0, titulo), style: 'padding:0;border:0;background:none;cursor:zoom-in' },
        h('img', { src: urlFoto(fotos[0]), alt: titulo, style: 'width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:13px 13px 0 0;display:block' })),
      fotos.length > 1 ? h('div', { style: 'display:flex;gap:8px;overflow-x:auto;padding:0 16px 4px;scroll-snap-type:x mandatory' },
        fotos.map((f, k) => h('button', { type: 'button', onclick: () => verFotos(fotos, k, titulo), style: 'flex:none;padding:0;border:0;background:none;cursor:zoom-in;scroll-snap-align:start', 'aria-label': t('sol').fotoDe(k + 1, fotos.length) },
          h('img', { src: urlFoto(f), alt: '', loading: 'lazy', style: 'width:96px;height:72px;object-fit:cover;border-radius:8px;display:block' })))) : null);
  }

  // ---------- Inspecciones de entrada y salida (fotos privadas, carpeta "inspecciones") ----------
  const AREAS_BASE = ['Entrada y sala', 'Cocina', 'Comedor', 'Recámara 1', 'Recámara 2', 'Baño 1', 'Lavandería', 'Patio / exterior', 'Llaves, controles y medidores'];
  const nuevaArea = (nombre) => ({ id: crypto.randomUUID().slice(0, 8), nombre, condicion: '', nota: '', fotos: [] });
  const PILL_COND = { bien: 'terminado', detalle: 'en_proceso', dano: 'urgente' };
  const normArea = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const rutasInsp = (...lista) => lista.filter(Boolean).flatMap((x) => (x.areas || []).flatMap((a) => [...(a.fotos || []), ...(a.fotos_inq || [])]));
  async function urlsInsp(rutas) {
    const unicas = [...new Set(rutas)].filter(Boolean);
    if (!unicas.length) return {};
    const { data, error } = await sb.storage.from('inspecciones').createSignedUrls(unicas, 3600);
    if (error) { console.error(error); return {}; }
    return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  }
  // Achica y sube fotos; regresa las rutas. avance(k, n) para mostrar el progreso.
  async function subirFotosInsp(ins, archivos, avance) {
    const rutas = [];
    for (const [k, f] of archivos.entries()) {
      if (avance) avance(k + 1, archivos.length);
      let blob;
      try { blob = await achicarFoto(f); } catch (e) { if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw e; blob = f; }
      const ruta = `${ins.inquilino_id}/${ins.id}/${crypto.randomUUID()}.jpg`;
      await q(sb.storage.from('inspecciones').upload(ruta, blob, { contentType: blob.type || 'image/jpeg' }));
      rutas.push(ruta);
    }
    return rutas;
  }
  // Miniaturas que se agrandan al tocarlas. quitar(k) agrega un ✕ a cada una.
  function tiraFotos(fotos, urls, titulo, quitar) {
    if (!fotos || !fotos.length) return null;
    const abrir = (k) => verFotos(fotos, k, titulo, (r) => urls[r] || '');
    return h('div', { class: 'tira' }, fotos.map((f, k) => h('div', { class: 'tira-foto' },
      h('img', { src: urls[f] || '', alt: t('sol').fotoDe(k + 1, fotos.length), loading: 'lazy', tabindex: '0', role: 'button',
        onclick: () => abrir(k), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(k); } } }),
      quitar ? h('button', { type: 'button', class: 'tira-x', 'aria-label': t('insp').quitar, onclick: () => quitar(k) }, '✕') : null)));
  }
  // Botón "Agregar fotos": elige varias, las sube y llama listo(rutas).
  function botonFotosInsp(ins, texto, listo) {
    const etq = h('span', {}, '📷 ' + texto);
    const input = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'oculto-archivo', onchange: async () => {
      const archivos = [...input.files]; input.value = '';
      if (!archivos.length) return;
      input.disabled = true; caja.classList.add('ocupado');
      try { await listo(await subirFotosInsp(ins, archivos, (k, n) => { etq.textContent = t('insp').subiendo(k, n); })); }
      catch (e) { console.error(e); alert(t('insp').noSubio); }
      input.disabled = false; caja.classList.remove('ocupado'); etq.textContent = '📷 ' + texto;
    } });
    const caja = h('label', { class: 'btn claro chico no-print', style: 'width:auto;position:relative;cursor:pointer' }, etq, input);
    return caja;
  }
  // Cómo estaba esa área al entrar (para comparar en la de salida).
  function bloqueEntrada(entrada, area, urls) {
    if (!entrada) return null;
    const a = (entrada.areas || []).find((x) => normArea(x.nombre) === normArea(area.nombre));
    const fotos = a ? [...(a.fotos || []), ...(a.fotos_inq || [])] : [];
    if (!a || !(fotos.length || a.condicion || a.nota || a.nota_inq)) return null;
    const ti = t('insp');
    return h('div', { class: 'antes stack', style: 'gap:6px' },
      h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('strong', { style: 'font-size:14px' }, `${ti.alEntrar} (${fechaDia(entrada.fecha)})`),
        a.condicion ? h('span', { class: 'pill ' + PILL_COND[a.condicion] }, ti.cond[a.condicion]) : null),
      [a.nota, a.nota_inq].filter(Boolean).length ? h('div', { class: 'small', style: 'white-space:pre-wrap' }, [a.nota, a.nota_inq].filter(Boolean).join('\n')) : null,
      tiraFotos(fotos, urls, a.nombre));
  }
  // La inspección de entrada más reciente del inquilino (para comparar con la de salida).
  async function entradaDe(ins) {
    if (ins.tipo !== 'salida') return null;
    const lista = await opcional(sb.from('inspecciones').select('*').eq('inquilino_id', ins.inquilino_id).eq('tipo', 'entrada').order('creado', { ascending: false }).limit(1));
    return lista[0] || null;
  }

  async function inqInspeccion(id, vigente) {
    const ti = t('insp');
    pinta(h('div', { class: 'wrap' }, encabezadoVolver(ti.titulo('entrada')), h('p', { class: 'cargando' }, '…')));
    const ins = await q(sb.from('inspecciones').select('*').eq('id', +id).maybeSingle());
    if (!vigente()) return;
    if (!ins) { pinta(h('div', { class: 'wrap' }, encabezadoVolver(ti.lista), aviso(t('error'), true))); return; }
    const entrada = await entradaDe(ins);
    const urls = await urlsInsp(rutasInsp(ins, entrada));
    if (!vigente()) return;
    const abierta = ins.estado === 'enviada';
    const estadoG = h('span', { class: 'muted small', role: 'status' });
    const mias = Object.fromEntries(ins.areas.map((a) => [a.id, { nota: a.nota_inq || '', fotos: [...(a.fotos_inq || [])] }]));
    const comentario = h('textarea', { maxlength: '4000', rows: '3', onchange: () => guardar(false) }, ins.comentario_inquilino || '');
    let cadena = Promise.resolve();
    const guardar = (confirmar) => (cadena = cadena.then(async () => {
      estadoG.textContent = ti.guardando;
      try { await q(sb.rpc('inspeccion_inquilino', { p_id: ins.id, p_notas: mias, p_comentario: comentario.value.trim(), p_confirmar: !!confirmar })); estadoG.textContent = ti.guardado; return true; }
      catch (e) { console.error(e); estadoG.textContent = ''; alert(t('error')); return false; }
    }));

    function tarjeta(a) {
      const mia = mias[a.id];
      const zonaMia = h('div', { class: 'stack', style: 'gap:8px' });
      const pintarMia = async () => {
        const faltan = mia.fotos.filter((f) => !urls[f]);
        if (faltan.length) Object.assign(urls, await urlsInsp(faltan));
        zonaMia.replaceChildren(...[
          h('label', { class: 'campo' }, ti.tuNota, h('textarea', { maxlength: '2000', rows: '2', placeholder: ti.notaPh, onchange: (e) => { mia.nota = e.target.value.trim(); guardar(false); } }, mia.nota)),
          tiraFotos(mia.fotos, urls, a.nombre, (k) => { mia.fotos.splice(k, 1); guardar(false); pintarMia(); }),
          mia.fotos.length < 10 ? h('div', {}, botonFotosInsp(ins, ti.tusFotos, async (rutas) => { mia.fotos.push(...rutas.slice(0, 10 - mia.fotos.length)); await guardar(false); pintarMia(); })) : null,
        ].filter(Boolean));
      };
      if (abierta) pintarMia();
      const yaMias = !abierta && (a.nota_inq || (a.fotos_inq || []).length) ? h('div', { class: 'stack', style: 'gap:6px;border-top:1px solid var(--linea, #E6E3DB);padding-top:10px' },
        h('strong', { style: 'font-size:14px' }, ti.tuyas), a.nota_inq ? h('div', { style: 'white-space:pre-wrap' }, a.nota_inq) : null, tiraFotos(a.fotos_inq || [], urls, a.nombre)) : null;
      return h('section', { class: 'card stack area-insp', style: 'gap:10px' },
        h('div', { class: 'row between', style: 'gap:8px' }, h('h2', { style: 'margin:0;font-size:18px' }, a.nombre),
          h('span', { class: 'pill ' + (PILL_COND[a.condicion] || 'nuevo') }, a.condicion ? ti.cond[a.condicion] : ti.sinAnotar)),
        a.nota ? h('div', { style: 'white-space:pre-wrap' }, a.nota) : null,
        tiraFotos(a.fotos || [], urls, a.nombre),
        bloqueEntrada(entrada, a, urls),
        abierta ? zonaMia : yaMias);
    }

    const final = abierta
      ? h('section', { class: 'card stack no-print', style: 'gap:14px' },
        h('label', { class: 'campo' }, ti.comentario, comentario),
        h('button', { class: 'btn', type: 'button', onclick: async (e) => {
          if (!confirm(ti.confirmarPregunta)) return;
          e.target.disabled = true;
          if (await guardar(true)) {
            pinta(h('div', { class: 'wrap' }, encabezadoVolver(ti.titulo(ins.tipo)),
              h('div', { class: 'ok' }, h('div', { class: 'circ' }, icono('check', '#23502A', 30)), h('h1', { style: 'font-size:22px' }, ti.confirmadaPill),
                h('p', { class: 'muted', style: 'margin:0' }, ti.gracias), h('a', { class: 'btn', href: '#', style: 'margin-top:12px' }, t('alInicio')))));
          } else e.target.disabled = false;
        } }, ti.confirmar), estadoG)
      : h('div', { class: 'stack', style: 'gap:10px' },
        aviso(ti.confirmada(fechaHora(ins.confirmada))),
        ins.comentario_inquilino ? h('section', { class: 'card' }, h('strong', {}, ti.comentario.replace(/ \(.*\)/, '')), h('p', { style: 'white-space:pre-wrap;margin:6px 0 0' }, ins.comentario_inquilino)) : null,
        botonImprimir(ti.imprimir));

    pinta(h('div', { class: 'wrap' }, encabezadoVolver(ti.titulo(ins.tipo)),
      h('main', { class: 'stack' },
        h('div', { class: 'muted' }, [st.yo.propiedad, `${ti.fechaLbl}: ${fechaDia(ins.fecha)}`].filter(Boolean).join(' · ')),
        abierta ? h('p', { style: 'margin:0' }, ti.intro) : null,
        ins.notas ? h('section', { class: 'card', style: 'white-space:pre-wrap' }, ins.notas) : null,
        ins.areas.map(tarjeta), final)));
  }

  // Lista y botones en la página del inquilino (administrador).
  function seccionInspecciones(inq, lista) {
    const nueva = async (tipo, boton) => {
      boton.disabled = true;
      try {
        let nombres = AREAS_BASE;
        if (tipo === 'salida') { const ent = lista.find((x) => x.tipo === 'entrada'); if (ent && ent.areas.length) nombres = ent.areas.map((a) => a.nombre); }
        const fila = await q(sb.from('inspecciones').insert({ inquilino_id: inq.id, tipo, fecha: hoyISO(), areas: nombres.map(nuevaArea) }).select().single());
        location.hash = '#inspeccion/' + fila.id;
      } catch (e) { console.error(e); boton.disabled = false; alert(/inspecciones|PGRST205|42P01/.test(JSON.stringify(e) + e) ? 'Falta correr supabase/inspecciones.sql en Supabase.' : 'No se pudo crear la inspección.'); }
    };
    const pillEstado = (e) => h('span', { class: 'pill ' + ({ borrador: 'nuevo', enviada: 'en_proceso', confirmada: 'terminado' })[e] }, ({ borrador: 'Borrador', enviada: 'Esperando al inquilino', confirmada: 'Confirmada' })[e]);
    const b1 = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => nueva('entrada', b1) }, '+ Entrada');
    const b2 = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => nueva('salida', b2) }, '+ Salida');
    return h('section', { class: 'card' },
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h2', {}, 'Inspecciones (move-in / move-out)'), h('div', { class: 'row', style: 'gap:8px' }, b1, b2)),
      h('div', { class: 'lista' }, lista.length ? lista.map((x) => h('a', { href: '#inspeccion/' + x.id, class: 'row between', style: 'color:inherit;font-weight:400' },
        h('span', {}, T.es.insp.titulo(x.tipo), h('span', { class: 'muted small' }, ` · ${fechaDia(x.fecha)} · ${x.areas.reduce((n, a) => n + (a.fotos || []).length + (a.fotos_inq || []).length, 0)} fotos`)), pillEstado(x.estado)))
        : h('div', { class: 'muted' }, 'Todavía no hay inspecciones. Al entregar o recibir la vivienda, toca + Entrada o + Salida y toma fotos de cada área.')));
  }

  async function admInspeccion(id, vigente) {
    const ti = T.es.insp;
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const ins = await q(sb.from('inspecciones').select('*').eq('id', +id).maybeSingle());
    if (!vigente()) return;
    if (!ins) { pinta(paginaAdmin('inquilinos', aviso('No se encontró esa inspección.', true))); return; }
    const [inq, entrada] = await Promise.all([q(sb.from('inquilinos').select('id,nombre,propiedad,email').eq('id', ins.inquilino_id).maybeSingle()), entradaDe(ins)]);
    const urls = await urlsInsp(rutasInsp(ins, entrada));
    if (!vigente()) return;
    const editable = ins.estado !== 'confirmada';
    const estadoG = h('span', { class: 'muted small', role: 'status' });
    let cadena = Promise.resolve();
    const guardar = () => (cadena = cadena.then(async () => {
      estadoG.textContent = 'Guardando…';
      try { await q(sb.from('inspecciones').update({ areas: ins.areas, fecha: ins.fecha, notas: ins.notas }).eq('id', ins.id)); estadoG.textContent = 'Guardado ✓'; return true; }
      catch (e) { console.error(e); estadoG.textContent = ''; alert('No se pudo guardar. ' + (e.message || '')); return false; }
    }));
    const borrarArchivos = (rutas) => rutas.length && sb.storage.from('inspecciones').remove(rutas).catch((e) => console.error(e));

    const areasCaja = h('div', { class: 'stack' });
    function tarjeta(a) {
      const caja = h('section', { class: 'card stack area-insp', style: 'gap:10px' });
      const repintar = () => { const n = tarjeta(a); caja.replaceWith(n); };
      const condBtn = (c) => h('button', { type: 'button', class: 'cond' + (a.condicion === c ? ' activo ' + PILL_COND[c] : ''), 'aria-pressed': String(a.condicion === c),
        onclick: () => { a.condicion = a.condicion === c ? '' : c; guardar(); repintar(); } }, ti.cond[c]);
      const delInq = (a.nota_inq || (a.fotos_inq || []).length) ? h('div', { class: 'stack', style: 'gap:6px;border-top:1px solid #E6E3DB;padding-top:10px' },
        h('strong', { style: 'font-size:14px' }, `${inq ? inq.nombre.split(' ')[0] : 'El inquilino'} anotó:`), a.nota_inq ? h('div', { style: 'white-space:pre-wrap' }, a.nota_inq) : null, tiraFotos(a.fotos_inq || [], urls, a.nombre)) : null;
      if (!editable) {
        caja.append(...[h('div', { class: 'row between' }, h('h2', { style: 'margin:0;font-size:18px' }, a.nombre), h('span', { class: 'pill ' + (PILL_COND[a.condicion] || 'nuevo') }, a.condicion ? ti.cond[a.condicion] : ti.sinAnotar)),
          a.nota ? h('div', { style: 'white-space:pre-wrap' }, a.nota) : null, tiraFotos(a.fotos, urls, a.nombre), bloqueEntrada(entrada, a, urls), delInq].filter(Boolean));
        return caja;
      }
      const nombre = h('input', { type: 'text', value: a.nombre, maxlength: '80', 'aria-label': 'Nombre del área', style: 'font-weight:600;font-size:17px;flex:1;min-width:0', onchange: () => { a.nombre = nombre.value.trim() || a.nombre; guardar(); } });
      const nota = h('textarea', { rows: '2', maxlength: '2000', placeholder: 'Notas (ej.: rayón en la puerta del clóset, alfombra limpia)', onchange: () => { a.nota = nota.value.trim(); guardar(); } }, a.nota || '');
      caja.append(...[
        h('div', { class: 'row', style: 'gap:8px' }, nombre,
          h('button', { type: 'button', class: 'link small', style: 'color:var(--bad);white-space:nowrap', onclick: async () => {
            if ((a.fotos.length || (a.fotos_inq || []).length) && !confirm(`¿Quitar "${a.nombre}" y sus fotos?`)) return;
            ins.areas = ins.areas.filter((x) => x !== a); caja.remove();
            if (await guardar()) borrarArchivos(a.fotos);
          } }, 'Quitar área')),
        h('div', { class: 'row', style: 'gap:6px;flex-wrap:wrap' }, ['bien', 'detalle', 'dano'].map(condBtn)),
        nota,
        tiraFotos(a.fotos, urls, a.nombre, async (k) => { const [r] = a.fotos.splice(k, 1); repintar(); if (await guardar()) borrarArchivos([r]); }),
        a.fotos.length < 30 ? h('div', {}, botonFotosInsp(ins, a.fotos.length ? 'Agregar más fotos' : 'Agregar fotos', async (rutas) => {
          a.fotos.push(...rutas); Object.assign(urls, await urlsInsp(rutas)); await guardar(); repintar();
        })) : null,
        bloqueEntrada(entrada, a, urls), delInq].filter(Boolean));
      return caja;
    }
    areasCaja.append(...ins.areas.map(tarjeta));

    const nuevaAreaIn = h('input', { type: 'text', placeholder: 'Ej.: Recámara 3, Garaje, Alberca', maxlength: '80' });
    const agregarArea = h('form', { class: 'row no-print', style: 'gap:8px', onsubmit: (e) => {
      e.preventDefault(); const n = nuevaAreaIn.value.trim(); if (!n) return;
      const a = nuevaArea(n); ins.areas.push(a); areasCaja.append(tarjeta(a)); nuevaAreaIn.value = ''; guardar();
    } }, nuevaAreaIn, h('button', { class: 'btn chico', style: 'width:auto;white-space:nowrap' }, '+ Agregar área'));

    const cambiarEstado = async (estado, boton) => {
      boton.disabled = true;
      await cadena;
      try { await q(sb.from('inspecciones').update({ estado }).eq('id', ins.id)); render(); }
      catch (e) { console.error(e); boton.disabled = false; alert('No se pudo cambiar. ' + (e.message || '')); }
    };
    const fotosTotal = ins.areas.reduce((n, a) => n + a.fotos.length, 0);
    const acciones = [];
    if (ins.estado === 'borrador') {
      const b = h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: () => {
        const total = ins.areas.reduce((n, a) => n + a.fotos.length, 0);
        if (!total && !confirm('Todavía no hay fotos. ¿Enviarla de todos modos?')) return;
        if (confirm(`${inq ? inq.nombre : 'El inquilino'} la verá en el portal (y le llegará un correo) para revisarla, agregar sus notas y confirmar. ¿Enviar?`)) cambiarEstado('enviada', b);
      } }, 'Enviar al inquilino para que la revise');
      acciones.push(b);
    } else if (ins.estado === 'enviada') {
      const b = h('button', { class: 'link small', type: 'button', onclick: () => cambiarEstado('borrador', b) }, 'Regresar a borrador (el inquilino deja de verla)');
      acciones.push(b);
    } else {
      const b = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => { if (confirm('Al reabrirla podrás cambiarla y el inquilino tendrá que confirmarla otra vez. ¿Reabrir?')) cambiarEstado('enviada', b); } }, 'Reabrir para cambiarla');
      acciones.push(b);
    }
    acciones.push(botonImprimir('Imprimir o guardar PDF'));
    if (editable) {
      const b = h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async () => {
        if (!confirm('¿Borrar esta inspección y todas sus fotos? No se puede deshacer.')) return;
        b.disabled = true; await cadena;
        try { await q(sb.from('inspecciones').delete().eq('id', ins.id)); borrarArchivos(rutasInsp(ins)); location.hash = '#inquilino/' + ins.inquilino_id; }
        catch (e) { console.error(e); b.disabled = false; alert('No se pudo borrar. ' + (e.message || '')); }
      } }, 'Borrar inspección');
      acciones.push(b);
    }
    const estadoTxt = { borrador: 'Borrador: el inquilino todavía no la ve.', enviada: `Enviada${ins.enviada ? ' el ' + fechaHora(ins.enviada).replace(/\.$/, '') : ''}. Esperando que ${inq ? inq.nombre.split(' ')[0] : 'el inquilino'} la revise y confirme.`,
      confirmada: `Confirmada por ${inq ? inq.nombre : 'el inquilino'}${ins.confirmada ? ' el ' + fechaHora(ins.confirmada).replace(/\.$/, '') : ''}.` }[ins.estado];

    pinta(paginaAdmin('inquilinos',
      h('div', { class: 'stack', style: 'gap:4px' }, inq ? h('a', { href: '#inquilino/' + inq.id, class: 'no-print' }, '‹ ' + inq.nombre) : null,
        h('h1', {}, ti.titulo(ins.tipo)), h('div', { class: 'muted' }, [inq && inq.nombre, inq && inq.propiedad].filter(Boolean).join(' · '))),
      h('section', { class: 'card stack', style: 'gap:12px' },
        aviso(estadoTxt),
        ins.comentario_inquilino ? h('div', {}, h('strong', {}, 'Comentario del inquilino: '), h('span', { style: 'white-space:pre-wrap' }, ins.comentario_inquilino)) : null,
        h('div', { class: 'row', style: 'gap:12px;flex-wrap:wrap;align-items:end' },
          h('label', { class: 'campo', style: 'max-width:200px' }, 'Fecha', editable ? h('input', { type: 'date', value: ins.fecha, onchange: (e) => { if (e.target.value) { ins.fecha = e.target.value; guardar(); } } }) : h('div', {}, fechaDia(ins.fecha))),
          estadoG),
        editable ? h('label', { class: 'campo' }, 'Notas generales (opcional)', h('textarea', { rows: '2', maxlength: '4000', placeholder: 'Ej.: Se entregan 2 llaves y 1 control del garaje. Medidor de luz: 12345.', onchange: (e) => { ins.notas = e.target.value.trim(); guardar(); } }, ins.notas || ''))
          : (ins.notas ? h('div', { style: 'white-space:pre-wrap' }, ins.notas) : null),
        h('div', { class: 'row no-print', style: 'gap:14px;flex-wrap:wrap' }, acciones),
        editable && !fotosTotal ? h('p', { class: 'muted small no-print', style: 'margin:0' }, 'Desde el celular, "Agregar fotos" abre la cámara o tus fotos. Las fotos se guardan solas.') : null),
      ins.tipo === 'salida' && !entrada ? aviso('No hay inspección de entrada de este inquilino para comparar.') : null,
      areasCaja, editable ? agregarArea : null));
  }


  async function pantallaSolicitud(idVacante, vigente) {
    const S = t('sol');
    const cabecera = h('header', { class: 'top pub-top' }, h('a', { href: '#solicitud', 'aria-label': C.empresa }, marca()),
      h('div', { class: 'row', style: 'gap:18px' }, C.telefono ? h('a', { class: 'row pub-tel', href: 'tel:' + C.telefono.replace(/[^0-9+]/g, ''), style: 'gap:6px' }, icono('tel', '#3B7A44', 18), h('span', {}, C.telefono)) : null,
        h('button', { class: 'link', onclick: cambiarIdioma }, t('otroIdioma'))));
    pinta(h('div', { class: 'pub' }, cabecera, h('p', { class: 'cargando' }, '…')));
    const vacs = await opcional(sb.from('vacantes').select('*').eq('activa', true).order('creado', { ascending: false }));
    if (!vigente()) return;
    const msg = h('div');
    const unidad = h('select', { id: 'u' }, vacs.map((v) => h('option', { value: String(v.id), selected: String(v.id) === idVacante }, v.titulo + (v.renta ? ` · ${dinero(v.renta)}${S.porMes}` : ''))), h('option', { value: '' }, S.otra));
    const inp = (tipo, extra = {}) => h(tipo === 'area' ? 'textarea' : 'input', tipo === 'area' ? { style: 'min-height:80px', ...extra } : { type: tipo, ...extra });
    const f = {
      nombre: inp('text', { required: true, maxlength: '120', autocomplete: 'name' }), email: inp('email', { required: true, maxlength: '200', autocomplete: 'email' }),
      telefono: inp('tel', { required: true, maxlength: '30', autocomplete: 'tel' }), mudanza: inp('date'), ocupantes: inp('number', { required: true, min: '1', max: '20', step: '1' }),
      mascotas: inp('text', { maxlength: '300' }), empleador: inp('text', { maxlength: '200' }), puesto: inp('text', { maxlength: '120' }), tiempo_empleo: inp('text', { maxlength: '60' }),
      ingreso_mensual: inp('number', { required: true, min: '0', step: '0.01', inputmode: 'decimal' }), domicilio_actual: inp('text', { maxlength: '300', autocomplete: 'street-address' }),
      arrendador_actual: inp('text', { maxlength: '200' }), tel_arrendador: inp('tel', { maxlength: '30' }), tiempo_domicilio: inp('text', { maxlength: '60' }), motivo_mudanza: inp('area', { maxlength: '500' }),
      referencias: inp('area', { maxlength: '1000' }), comentarios: inp('area', { maxlength: '2000' }),
    };
    const desalojoExp = h('textarea', { maxlength: '1000', style: 'min-height:70px' });
    const cajaExp = h('label', { class: 'campo', hidden: true }, S.desalojoExplica, desalojoExp);
    const radioDes = (v, txt) => h('label', { class: 'row', style: 'gap:8px;font-weight:500;min-height:40px' },
      h('input', { type: 'radio', name: 'desalojo', value: v, style: 'width:20px;height:20px', onchange: () => { cajaExp.hidden = v !== 'si'; } }), txt);
    const desalojo = h('fieldset', { style: 'border:0;padding:0;margin:0' }, h('legend', { style: 'font-weight:600;margin-bottom:6px' }, S.desalojoPregunta + ' *'),
      h('div', { class: 'row', style: 'gap:24px' }, radioDes('no', S.no), radioDes('si', S.si)));
    const idDoc = h('input', { type: 'file', accept: 'image/*,application/pdf' });
    const ingDocs = h('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true });
    const acepto = h('input', { type: 'checkbox', required: true, style: 'width:22px;height:22px;flex:none' });
    const trampa = h('input', { type: 'text', name: 'sitio_web', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', style: 'position:absolute;left:-9999px;width:1px;height:1px' });
    const campo = (etq, el, req) => h('label', { class: 'campo' }, etq + (req ? ' *' : ''), el);
    const boton = h('button', { class: 'btn', type: 'submit' }, S.enviar);
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const archivos = [...(idDoc.files || [])].map((a) => ['id', a]).concat([...(ingDocs.files || [])].map((a) => ['ingreso', a]));
      const resp = (desalojo.querySelector('input:checked') || {}).value;
      if (!resp) { msg.append(aviso(S.faltaDesalojo, true)); desalojo.scrollIntoView({ block: 'center' }); return; }
      if (!idDoc.files?.length) { msg.append(aviso(S.faltaId, true)); return; }
      if (archivos.length > 8) { msg.append(aviso(S.muchos, true)); return; }
      const grande = archivos.find(([, a]) => a.size > 10 * 1024 * 1024);
      if (grande) { msg.append(aviso(S.archivoGrande(grande[1].name), true)); return; }
      if (trampa.value) { pinta(h('div', { class: 'pub' }, cabecera, h('main', { class: 'stack' }, h('h1', {}, S.gracias)))); return; }
      boton.disabled = true; boton.textContent = S.enviando;
      try {
        const id = crypto.randomUUID(), rutas = [];
        for (let k = 0; k < archivos.length; k++) {
          boton.textContent = S.subiendo(k + 1, archivos.length);
          const [tipo, a] = archivos[k];
          const ruta = `${id}/${k + 1}-${tipo}-${nombreArchivo(a.name)}`;
          const { error } = await sb.storage.from('solicitudes').upload(ruta, a, { contentType: a.type || 'application/octet-stream', upsert: false });
          if (error) throw error;
          rutas.push(ruta);
        }
        boton.textContent = S.enviando;
        const v = vacs.find((x) => String(x.id) === unidad.value);
        const val = (k) => f[k].value.trim();
        const fila = { id, vacante_id: v ? v.id : null, unidad_texto: v ? v.titulo : '', nombre: val('nombre'), email: val('email').toLowerCase(), telefono: val('telefono'),
          mudanza: f.mudanza.value || null, ocupantes: +f.ocupantes.value || null, mascotas: val('mascotas'), empleador: val('empleador'), puesto: val('puesto'), tiempo_empleo: val('tiempo_empleo'),
          ingreso_mensual: f.ingreso_mensual.value === '' ? null : +f.ingreso_mensual.value, domicilio_actual: val('domicilio_actual'), arrendador_actual: val('arrendador_actual'),
          tel_arrendador: val('tel_arrendador'), tiempo_domicilio: val('tiempo_domicilio'), motivo_mudanza: val('motivo_mudanza'), referencias: val('referencias'), comentarios: val('comentarios'),
          documentos: rutas, idioma: lang === 'en' ? 'en' : 'es', acepto: acepto.checked,
          desalojo_previo: resp === 'si', desalojo_explicacion: resp === 'si' ? desalojoExp.value.trim() : '' };
        let { error } = await sb.from('solicitudes').insert(fila);
        if (error && /PGRST204|42703/.test(error.code || '')) {   // falta correr solicitudes.sql otra vez: guarda la respuesta en comentarios
          const { desalojo_previo: dp, desalojo_explicacion: de, ...resto } = fila;
          resto.comentarios = `[Desalojo previo: ${dp ? 'SÍ' : 'no'}${de ? ' · ' + de : ''}]\n${resto.comentarios}`.slice(0, 2000);
          ({ error } = await sb.from('solicitudes').insert(resto));
        }
        if (error) throw error;
        window.scrollTo(0, 0);
        pinta(h('div', { class: 'pub' }, cabecera, h('main', { class: 'stack', style: 'padding-top:16px;max-width:640px;margin:0 auto' },
          h('div', { style: 'width:56px;height:56px;border-radius:50%;background:#3B7A44;display:flex;align-items:center;justify-content:center' }, icono('check', '#fff')),
          h('h1', {}, S.gracias), h('p', { class: 'muted', style: 'margin:0' }, S.graciasTexto),
          C.telefono ? h('p', { style: 'margin:0' }, h('a', { href: 'tel:' + C.telefono.replace(/[^0-9+]/g, '') }, C.telefono)) : null)));
      } catch (err) {
        console.error(err); boton.disabled = false; boton.textContent = S.enviar;
        msg.append(aviso(t('error'), true), detalle(err));
      }
    } },
      trampa,
      h('h2', {}, S.formTitulo), campo(S.unidad, unidad),
      h('h3', {}, S.tuInfo), campo(S.nombre, f.nombre, 1), campo(t('correo'), f.email, 1), campo(S.telefono, f.telefono, 1), campo(S.mudanza, f.mudanza), campo(S.ocupantes, f.ocupantes, 1), campo(S.mascotas, f.mascotas),
      h('h3', {}, S.empleo), campo(S.empleador, f.empleador), campo(S.puesto, f.puesto), campo(S.tiempoEmpleo, f.tiempo_empleo), campo(S.ingreso, f.ingreso_mensual, 1),
      h('h3', {}, S.vivienda), campo(S.domicilio, f.domicilio_actual), campo(S.arrendador, f.arrendador_actual), campo(S.telArrendador, f.tel_arrendador), campo(S.tiempoDomicilio, f.tiempo_domicilio), campo(S.motivo, f.motivo_mudanza),
      h('h3', {}, S.historial), desalojo, cajaExp,
      campo(S.refs, f.referencias), campo(S.comentarios, f.comentarios),
      h('h3', {}, S.docs), campo(S.idDoc, idDoc, 1), campo(S.ingresosDoc, ingDocs), h('p', { class: 'muted small', style: 'margin:0' }, S.docsNota),
      h('label', { class: 'row', style: 'align-items:flex-start;gap:10px;font-weight:500' }, acepto, S.acepto),
      boton, msg);
    const num = (n) => String(+n);
    const specs = (v, grande) => {
      const it = [v.recamaras != null && ['cama', S.rec(num(v.recamaras))], v.banos != null && ['bano', S.ban(num(v.banos))], v.pies2 && ['area', S.pies(Number(v.pies2).toLocaleString('en-US'))]].filter(Boolean);
      return it.length ? h('div', { class: 'specs' + (grande ? ' grande' : '') }, it.map(([ic, txt]) => h('span', {}, icono(ic, '#3B7A44', grande ? 22 : 18), txt))) : null;
    };
    const disponibleTxt = (v) => (!v.disponible || v.disponible <= hoyISO() ? S.disponibleYa : S.desde(fechaDia(v.disponible)));
    const precio = (v, clase) => (v.renta ? h('div', { class: clase }, dinero(v.renta).replace(/\.00$/, ''), h('small', {}, S.porMes)) : null);
    const telLink = C.telefono ? 'tel:' + C.telefono.replace(/[^0-9+]/g, '') : null;
    const ir = (id) => { location.hash = id ? '#solicitud/' + id : '#solicitud'; };
    const tarjetaVac = (v) => h('a', { class: 'vac', href: '#solicitud/' + v.id, 'aria-label': `${v.titulo}${v.renta ? ', ' + dinero(v.renta) + S.porMes : ''}` },
      h('div', { class: 'vac-foto' },
        (v.fotos || []).length ? h('img', { src: urlFoto(v.fotos[0]), alt: '', loading: 'lazy' }) : h('div', { class: 'vac-sin' }, icono('casa', '#3B7A44', 40), h('span', {}, S.sinFotos)),
        h('span', { class: 'vac-chip' + (v.disponible && v.disponible > hoyISO() ? ' desde' : '') }, disponibleTxt(v)),
        (v.fotos || []).length > 1 ? h('span', { class: 'vac-nfotos' }, icono('camara', '#fff', 15), String(v.fotos.length)) : null,
        precio(v, 'vac-precio')),
      h('div', { class: 'vac-cuerpo' },
        h('div', { class: 'vac-titulo' }, v.titulo),
        v.zona ? h('div', { class: 'muted small row', style: 'gap:4px' }, icono('pin', '#5A6270', 15), v.zona) : null,
        specs(v), v.detalles ? h('div', { class: 'muted small' }, v.detalles) : null,
        h('span', { class: 'vac-cta' }, S.verAplicar, icono('flecha', '#3B7A44', 18))));
    const pie = () => h('footer', { class: 'pub-pie' },
      h('a', { href: '#' }, S.yaRentas), h('div', { class: 'muted small' }, [C.empresa, C.telefono].filter(Boolean).join(' · ')));

    if (!idVacante) {
      document.title = `${S.tituloPagina} · ${C.empresa}`;
      const grid = h('div', { class: 'vac-grid' });
      let filtro = 0;
      const conRec = vacs.filter((v) => v.recamaras != null);
      const filtros = vacs.length >= 3 && conRec.length >= 2 ? h('div', { class: 'filtros', role: 'group' }) : null;
      const pintarGrid = () => {
        const lista = vacs.filter((v) => !filtro || (filtro === 3 ? +v.recamaras >= 3 : +v.recamaras === filtro));
        grid.replaceChildren(...lista.map(tarjetaVac));
        if (filtros) filtros.replaceChildren(...[0, 1, 2, 3].filter((n) => !n || vacs.some((v) => (n === 3 ? +v.recamaras >= 3 : +v.recamaras === n)))
          .map((n) => h('button', { type: 'button', class: 'filtro', 'aria-pressed': String(filtro === n), onclick: () => { filtro = n; pintarGrid(); } }, n ? S.recCorto(n) : S.todasF)));
      };
      pintarGrid();
      pinta(h('div', { class: 'pub' }, cabecera,
        h('main', { class: 'stack', style: 'gap:24px' },
          h('section', { class: 'hero' }, h('h1', {}, S.heroTitulo), h('p', {}, S.intro),
            h('div', { class: 'sellos' }, S.sellos.map((x) => h('span', { class: 'sello' }, icono('check', '#F2B45A', 16), x)))),
          vacs.length ? h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h2', { class: 'pub-h2' }, S.nUnidades(vacs.length)), filtros) : null,
          vacs.length ? grid : h('section', { class: 'card' }, h('p', { style: 'margin:0' }, S.sinUnidades)),
          h('section', { class: 'card ninguna' }, h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;font-size:17px' }, vacs.length ? S.ninguna : S.solicitarGeneral),
            h('div', { class: 'muted' }, S.ningunaTexto)), h('a', { class: 'btn claro', href: '#solicitud/general', style: 'width:auto;flex:none' }, S.solicitarGeneral))),
        pie()));
      return;
    }

    const elegida = vacs.find((v) => String(v.id) === idVacante);
    if (!elegida) unidad.value = '';
    form.children[1].after(h('p', { class: 'muted small', style: 'margin:-8px 0 0' }, S.notaForm));
    const cajaForm = h('section', { class: 'card', id: 'aplicar' }, form);
    if (!elegida) {
      pinta(h('div', { class: 'pub' }, cabecera, h('main', { class: 'stack', style: 'max-width:640px;margin:0 auto' },
        h('a', { href: '#solicitud' }, S.todas), idVacante !== 'general' ? aviso(S.noDisponible, true) : null, cajaForm), pie()));
      return;
    }
    const v = elegida, fotos = v.fotos || [];
    document.title = `${v.titulo} · ${C.empresa}`;
    const aplicar = () => { cajaForm.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => f.nombre.focus({ preventScroll: true }), 500); };
    // Fotos: carrusel que se desliza con el dedo, flechas en computadora y miniaturas.
    let carrusel = h('div', { class: 'carrusel vacio' }, icono('casa', '#3B7A44', 56), h('span', {}, S.sinFotos));
    if (fotos.length) {
      const cuenta = h('span', { class: 'cuenta' }, `1 / ${fotos.length}`);
      const pista = h('div', { class: 'pista' }, fotos.map((ft, k) => h('button', { type: 'button', 'aria-label': S.fotoDe(k + 1, fotos.length), onclick: () => verFotos(fotos, k, v.titulo) },
        h('img', { src: urlFoto(ft), alt: k ? '' : v.titulo, loading: k ? 'lazy' : null }))));
      const minis = fotos.length > 1 ? h('div', { class: 'minis' }, fotos.map((ft, k) => h('button', { type: 'button', 'aria-label': S.fotoDe(k + 1, fotos.length), 'aria-current': String(k === 0), onclick: () => irA(k) },
        h('img', { src: urlFoto(ft), alt: '', loading: 'lazy' })))) : null;
      const actual = () => Math.round(pista.scrollLeft / Math.max(1, pista.clientWidth));
      function irA(k) { pista.scrollTo({ left: Math.max(0, Math.min(fotos.length - 1, k)) * pista.clientWidth, behavior: 'smooth' }); }
      pista.addEventListener('scroll', () => {
        const k = actual(); cuenta.textContent = `${k + 1} / ${fotos.length}`;
        if (minis) [...minis.children].forEach((b, i) => b.setAttribute('aria-current', String(i === k)));
      }, { passive: true });
      carrusel = h('div', {}, h('div', { class: 'carrusel' }, pista,
        fotos.length > 1 ? h('button', { type: 'button', class: 'flecha izq', 'aria-label': S.anterior, onclick: () => irA(actual() - 1) }, icono('atras', '#1C2430', 22)) : null,
        fotos.length > 1 ? h('button', { type: 'button', class: 'flecha der', 'aria-label': S.siguiente, onclick: () => irA(actual() + 1) }, icono('flecha', '#1C2430', 22)) : null,
        cuenta), minis);
    }
    const compartir = h('button', { type: 'button', class: 'link small row', style: 'gap:6px', onclick: async () => {
      const url = enlacePublico(v.id);
      try { if (navigator.share) { await navigator.share({ title: v.titulo, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); compartir.lastChild.textContent = S.copiado; setTimeout(() => { compartir.lastChild.textContent = S.compartir; }, 1800); } catch { prompt('', url); }
    } }, icono('compartir', '#3B7A44', 18), h('span', {}, S.compartir));
    const mascotas = v.mascotas && S['mascotas_' + v.mascotas];
    const mapa = v.zona ? h('section', { class: 'stack', style: 'gap:8px' }, h('h2', { class: 'pub-h2' }, S.ubicacion),
      h('div', { class: 'muted row', style: 'gap:6px' }, icono('pin', '#5A6270', 18), v.zona),
      h('iframe', { class: 'mapa', title: S.ubicacion, loading: 'lazy', referrerpolicy: 'no-referrer-when-downgrade', src: `https://maps.google.com/maps?q=${encodeURIComponent(v.zona)}&z=14&output=embed` }),
      h('a', { class: 'small', href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.zona)}`, target: '_blank', rel: 'noopener noreferrer' }, S.abrirMapa)) : null;
    const barra = h('div', { class: 'barra-aplicar' }, h('div', {}, precio(v, 'barra-precio'), h('div', { class: 'muted small' }, disponibleTxt(v))),
      h('button', { type: 'button', class: 'btn oro', style: 'width:auto;min-width:140px', onclick: aplicar }, S.aplicarCorto));
    pinta(h('div', { class: 'pub con-barra' }, cabecera,
      h('main', { class: 'stack', style: 'gap:20px' },
        h('a', { href: '#solicitud' }, S.todas),
        h('div', { class: 'detalle' },
          h('div', { class: 'stack', style: 'gap:22px;min-width:0' },
            carrusel,
            h('div', { class: 'stack', style: 'gap:10px' },
              h('h1', { class: 'vac-h1' }, v.titulo),
              v.zona ? h('div', { class: 'muted row', style: 'gap:6px' }, icono('pin', '#5A6270', 18), v.zona) : null,
              specs(v, true),
              h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('span', { class: 'etiqueta verde' }, icono('check', '#23502A', 16), disponibleTxt(v)),
                mascotas ? h('span', { class: 'etiqueta' }, icono('huella', '#1C2430', 16), mascotas) : null),
              v.detalles ? h('div', {}, v.detalles) : null),
            v.descripcion ? h('section', { class: 'stack', style: 'gap:8px' }, h('h2', { class: 'pub-h2' }, S.descripcion), h('p', { style: 'margin:0;white-space:pre-line;line-height:1.6' }, v.descripcion)) : null,
            mapa,
            cajaForm),
          h('aside', { class: 'lado' }, h('div', { class: 'card stack', style: 'gap:14px;padding:20px' },
            precio(v, 'lado-precio'),
            h('div', { class: 'muted' }, disponibleTxt(v)),
            h('button', { type: 'button', class: 'btn oro', onclick: aplicar }, S.aplicar),
            h('div', { class: 'stack', style: 'gap:6px' }, S.sellos.map((x) => h('div', { class: 'row small', style: 'gap:8px' }, icono('check', '#3B7A44', 16), x))),
            telLink ? h('a', { class: 'row', href: telLink, style: 'gap:8px' }, icono('tel', '#3B7A44', 18), `${S.preguntas}: ${C.telefono}`) : null,
            compartir)))),
      pie(), barra));
    // En el celular, la barra de abajo se esconde cuando ya se ve la solicitud.
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { barra.classList.toggle('oculta', e.isIntersecting); }).observe(cajaForm);
  }

  function pantallaNoRegistrado() {
    pinta(h('div', { class: 'wrap' },
      h('header', { class: 'top' }, marca(), h('button', { class: 'link', onclick: salir }, t('salir'))),
      h('main', { class: 'stack', style: 'padding-top:24px' }, aviso(t('noRegistrado'), true), h('p', { class: 'muted' }, st.session.user.email))));
  }

  // ---------- Inquilino ----------
  function rutaInquilino(vigente) {
    const r = ruta();
    if (r === 'reportar') return inqReportar();
    if (r === 'clave') return inqClave();
    if (r === 'pago/listo') { st.pagoListo = 1; history.replaceState(null, '', location.pathname + location.search); return inqInicio(vigente); }
    if (r === 'mensajes') return inqMensajes(vigente);
    if (r.startsWith('contrato/')) return inqContrato(r.slice(9), vigente);
    if (r.startsWith('inspeccion/')) return inqInspeccion(r.slice(11), vigente);
    return inqInicio(vigente);
  }

  function encabezadoInq() {
    return h('header', { class: 'top' }, marca(),
      h('div', { class: 'row' }, h('button', { class: 'link', onclick: cambiarIdioma }, t('otroIdioma')), h('a', { class: 'link', href: '#clave' }, t('cc').menu), h('button', { class: 'link', onclick: salir }, t('salir'))));
  }
  function encabezadoVolver(titulo) {
    return h('header', { class: 'top', style: 'justify-content:flex-start' },
      h('a', { href: '#', 'aria-label': t('volver'), style: 'width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:inherit' }, icono('atras')),
      h('h1', { style: 'font-size:21px' }, titulo));
  }

  // ---------- Pagar: en línea (Stripe, con cargo) o sin cargo (Zelle / transferencia) ----------
  const feeOnline = (metodo, deuda, cfg) => metodo === 'tarjeta' ? r2(deuda * (+cfg.pct_tarjeta || 0) / 100)
    : r2(Math.min(deuda * (+cfg.pct_banco || 0) / 100, +cfg.tope_banco || 0));
  function zonaPago(yo, total, cfg, misOnline, botonViejo) {
    const P = t('pay');
    const msg = h('div');
    const enProceso = misOnline.some((x) => x.estado === 'procesando');
    const hayZelle = cfg && (cfg.zelle_dato || cfg.banco_cuenta);
    const botones = [];
    if (cfg && cfg.online && !enProceso) {
      for (const metodo of ['tarjeta', 'banco']) {
        const fee = feeOnline(metodo, total, cfg), tot = r2(total + fee);
        const b = h('button', { class: 'btn ' + (metodo === 'tarjeta' ? 'oro' : 'claro'), type: 'button', onclick: async () => {
          for (const x of botones) x.disabled = true;
          msg.replaceChildren(h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, P.abriendo));
          try {
            const { data, error } = await sb.functions.invoke('pagar', { body: { metodo, idioma: lang } });
            let cod = null;
            if (error) { try { cod = (await error.context.json()).error; } catch { cod = null; } }
            if (!error && data && /^https:\/\/checkout\.stripe\.com\//.test(data.url || '')) { location.href = data.url; return; }
            console.error(error || data);
            msg.replaceChildren(aviso(P.err[cod] || P.err.otro, true));
          } catch (e) { console.error(e); msg.replaceChildren(aviso(P.err.otro, true)); }
          for (const x of botones) x.disabled = false;
        } }, h('span', { style: 'display:flex;flex-direction:column;align-items:center;line-height:1.25' }, h('span', {}, P[metodo]),
          h('span', { style: 'font-size:13px;font-weight:500;opacity:.85' }, fee ? P.incluye(dinero(tot), dinero(fee)) : dinero(tot))));
        botones.push(b);
      }
    }
    const nodos = botones.length ? botones : (botonViejo && !enProceso ? [botonViejo()] : []);
    if (hayZelle || !nodos.length) nodos.push(h('button', { class: 'link', type: 'button', style: 'color:#F2B45A;align-self:center;min-height:44px', onclick: () => dialogoSinFee(yo, total, cfg) }, P.sinFee));
    return [h('div', { class: 'stack', style: 'gap:10px' }, ...nodos), msg];
  }
  function dialogoSinFee(yo, total, cfg) {
    const P = t('pay');
    const dlg = h('dialog', { class: 'modal', 'aria-label': P.dlg });
    const cerrar = () => { dlg.close(); dlg.remove(); };
    const copiable = (etq, valor) => { const b = h('button', { class: 'link small', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(valor); b.textContent = P.copiado; setTimeout(() => { b.textContent = P.copiar; }, 1500); } catch { /* sin portapapeles */ } } }, P.copiar);
      return h('div', { class: 'row between', style: 'gap:10px;padding:8px 0;border-top:1px solid var(--line2)' }, h('div', { style: 'min-width:0' }, h('div', { class: 'muted small' }, etq), h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, valor)), b); };
    const bloques = [];
    if (cfg && cfg.zelle_dato) bloques.push(h('section', { class: 'stack', style: 'gap:0' }, h('h3', { style: 'margin:0 0 4px' }, P.zelle), copiable(P.enviaA, cfg.zelle_dato), cfg.zelle_nombre ? copiable(P.aNombre, cfg.zelle_nombre) : null));
    if (cfg && cfg.banco_cuenta) bloques.push(h('section', { class: 'stack', style: 'gap:0' }, h('h3', { style: 'margin:0 0 4px' }, P.transf),
      cfg.banco_nombre ? copiable(P.bancoN, cfg.banco_nombre) : null, cfg.banco_titular ? copiable(P.titular, cfg.banco_titular) : null,
      cfg.banco_ruta ? copiable(P.ruta, cfg.banco_ruta) : null, copiable(P.cuenta, cfg.banco_cuenta)));
    const ref = [yo.nombre, yo.propiedad].filter(Boolean).join(' · ');
    const metodo = h('select', {}, ['zelle', 'transferencia', 'otro'].map((m) => h('option', { value: m }, P.metodos[m])));
    if (!(cfg && cfg.zelle_dato) && cfg && cfg.banco_cuenta) metodo.value = 'transferencia';
    const monto = h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', required: true, value: total ? String(total) : '' });
    const hoy = hoyISO();
    const fechaI = h('input', { type: 'date', required: true, value: hoy, max: hoy, min: sumaDias(hoy, -59) });
    const nota = h('input', { type: 'text', maxlength: '200' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit' }, P.enviar);
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren(); boton.disabled = true;
      const { error } = await sb.from('avisos_pago').insert({ inquilino_id: yo.id, metodo: metodo.value, monto: r2(+monto.value), fecha: fechaI.value || hoy, nota: nota.value.trim() });
      boton.disabled = false;
      if (error) { console.error(error); msg.append(aviso(/Demasiados/.test(error.message || '') ? (lang === 'en' ? 'Too many notices today. Try tomorrow.' : 'Demasiados avisos hoy. Intenta mañana.') : t('error'), true)); return; }
      cuerpo.replaceChildren(h('h2', { style: 'margin:0' }, '✓'), h('p', { style: 'margin:0' }, P.gracias),
        h('button', { class: 'btn', type: 'button', onclick: () => { cerrar(); render(); } }, P.cerrar));
    } },
      h('label', { class: 'campo' }, P.metodo, metodo), h('label', { class: 'campo' }, P.monto, monto),
      h('label', { class: 'campo' }, P.fechaPago, fechaI), h('label', { class: 'campo' }, P.notaOpc, nota), msg, boton);
    const cuerpo = h('div', { class: 'stack' },
      h('div', { class: 'row between' }, h('h2', { style: 'margin:0' }, P.dlg), h('button', { class: 'link', type: 'button', onclick: cerrar, 'aria-label': P.cerrar }, '✕')),
      total ? h('div', { class: 'row between', style: 'background:var(--bg);border-radius:10px;padding:12px 14px' }, h('span', {}, P.aPagar), h('strong', { class: 'num', style: 'font-size:20px' }, dinero(total))) : null,
      bloques.length ? bloques : h('p', { class: 'muted', style: 'margin:0' }, P.sinDatos),
      bloques.length ? h('p', { class: 'muted small', style: 'margin:0' }, P.nota(ref)) : null,
      cfg && cfg.instrucciones ? h('p', { class: 'small', style: 'margin:0;white-space:pre-line' }, cfg.instrucciones) : null,
      h('div', { style: 'border-top:1px solid var(--line);padding-top:14px' }, h('h3', { style: 'margin:0' }, P.yaPague), h('p', { class: 'muted small', style: 'margin:2px 0 10px' }, P.yaPagueTxt), form));
    dlg.append(cuerpo);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
    document.body.append(dlg); dlg.showModal();
  }

  async function inqInicio(vigente) {
    const yo = st.yo;
    pinta(h('div', { class: 'wrap' }, encabezadoInq(), h('p', { class: 'cargando' }, '…')));
    const [pagos, reportes, docs] = await Promise.all([
      q(sb.from('pagos').select('*').eq('inquilino_id', yo.id).gte('mes', hace12()).order('mes', { ascending: false })),
      q(sb.from('reportes').select('id,descripcion,estado,creado,urgente').eq('inquilino_id', yo.id).order('creado', { ascending: false }).limit(5)),
      opcional(sb.from('documentos').select('id,nombre,es_contrato,archivo,creado').eq('inquilino_id', yo.id).order('creado', { ascending: false })),
    ]);
    const [urls, contratos, inspecciones, deps, cierres, anuncios, lecturas] = await Promise.all([enlacesDocs(docs),
      opcional(sb.from('contratos').select('id,titulo,estado,firmado').order('creado', { ascending: false })),
      opcional(sb.from('inspecciones').select('id,tipo,fecha,estado,confirmada').eq('inquilino_id', yo.id).order('creado', { ascending: false })),
      opcional(sb.from('depositos').select('*').eq('inquilino_id', yo.id).order('recibido')),
      opcional(sb.from('deposito_cierres').select('*').eq('inquilino_id', yo.id)),
      opcional(sb.from('anuncios').select('*').gte('creado', new Date(Math.max(Date.now() - 60 * 864e5, (Date.parse(yo.creado) || 0) - 864e5)).toISOString()).order('creado', { ascending: false }).limit(20)),
      opcional(sb.from('anuncio_lecturas').select('anuncio_id').eq('inquilino_id', yo.id))]);
    const [cobrosServ, pagosServ] = await Promise.all([
      opcional(sb.from('servicio_cobros').select('*').eq('inquilino_id', yo.id).order('vence', { ascending: false }).limit(60)),
      opcional(sb.from('servicio_pagos').select('*').eq('inquilino_id', yo.id))]);
    const urlsServ = await enlacesServ(deudasServicios(cobrosServ, pagosServ));
    const [cfgPagoL, misOnline, misAvisosPago] = await Promise.all([
      opcional(sb.from('pago_config').select('*').eq('id', 1)),
      opcional(sb.from('pagos_online').select('id,metodo,total,estado,creado').eq('inquilino_id', yo.id).order('creado', { ascending: false }).limit(5)),
      opcional(sb.from('avisos_pago').select('*').eq('inquilino_id', yo.id).eq('estado', 'nuevo').order('creado', { ascending: false }).limit(3))]);
    const firmasContratos = await opcional(sb.from('contrato_firmantes').select('contrato_id,inquilino_id,nombre,orden,firmado'));
    if (!vigente()) return;
    const yaFirmeYo = new Set(firmasContratos.filter((f) => f.inquilino_id === yo.id && f.firmado).map((f) => f.contrato_id));
    const esperandoOtros = contratos.filter((c) => c.estado === 'enviado' && yaFirmeYo.has(c.id));
    const faltanDe = (c) => firmasContratos.filter((f) => f.contrato_id === c.id && !f.firmado).sort((a, b) => a.orden - b.orden).map((f) => f.nombre).join(', ');
    const porFirmar = contratos.filter((c) => c.estado === 'enviado' && !yaFirmeYo.has(c.id));
    const firmados = contratos.filter((c) => c.estado === 'firmado');
    const mes = mesActual();
    const pagado = pagos.some((p) => p.mes === mes && esLiquidado(p));
    const link = linkSeguro(yo.link_pago);
    const debe = deudas(yo, pagos);
    const botonPagar = (texto = t('pagarRenta')) => link ? h('a', { class: 'btn oro', href: link, target: '_blank', rel: 'noopener noreferrer' }, texto)
      : h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, t('sinLink'));
    const fechaCorta = (d) => fecha(d + 'T12:00:00');

    const I = t('ini');
    // ---- Lo que debe hoy: renta y servicios juntos, con un solo botón ----
    const debeServ = deudasServicios(cobrosServ, pagosServ);
    const total = r2(debe.reduce((a, d) => a + d.total, 0) + totalServ(debeServ));
    const tarjeta = h('section', { class: 'card oscura stack hoy', style: 'gap:14px' });
    const pon = (...k) => tarjeta.append(...k.flat().filter((x) => x != null && x !== false));
    const linea = (txt, monto, sub) => h('div', { class: 'linea-hoy' }, h('div', { style: 'min-width:0' }, h('div', {}, txt), sub ? h('div', { class: 'muted small' }, sub) : null),
      h('span', { class: 'num' }, (monto < 0 ? '− ' : '') + dinero(Math.abs(monto))));
    if (!total) {
      const sig = sumaMeses(mes, 1), venceSig = venceRenta(sig, yo.dia_pago);
      const hayProxima = +yo.renta > 0 && (!yo.contrato_fin || yo.contrato_fin >= sig);
      pon(h('div', { class: 'row', style: 'gap:14px' }, h('span', { class: 'circ-ok' }, icono('check', '#fff')),
        h('div', {}, h('div', { style: 'font-size:20px;font-weight:600' }, I.alCorriente), pagado ? h('div', { class: 'muted small', style: 'margin-top:2px' }, I.rentaPagada(nombreMes(mes))) : null)),
        hayProxima ? h('div', { class: 'muted', style: 'font-size:15px' }, I.proxima(dinero(yo.renta), fechaDia(venceSig))) : null);
    } else {
      const vences = [...debe.map((d) => d.vence), ...debeServ.map((c) => c.vence)].sort();
      const atrasado = debe.some((d) => d.atrasada) || debeServ.some((c) => c.atrasado), n = diasHasta(vences[0]);
      const unoSinCargo = debe.length === 1 && !debe[0].cargo && !debe[0].abonado;
      const avisar = unoSinCargo && tieneCargos(yo) && (+yo.cargo_tardio || +yo.cargo_diario) && diasHasta(debe[0].vence) <= 3 && diasHasta(debe[0].vence) >= 0;
      pon(h('div', { class: 'muted', style: 'font-size:14px' }, I.totalHoy),
        h('div', { class: 'big' }, dinero(total)),
        atrasado ? h('div', { class: 'pill urgente', style: 'align-self:flex-start' }, `${t('atrasada')} ${fechaCorta(vences[0])}`)
          : h('div', { class: 'pill ' + (n <= 5 ? 'en_proceso' : 'nuevo'), style: 'align-self:flex-start' }, n <= 5 ? t('venceEn')(n) : `${I.vence} ${fechaDia(vences[0])}`),
        h('div', { class: 'lineas-hoy' },
          debe.flatMap((d) => [linea(`${t('rentaDe')} ${nombreMes(d.mes)}`, d.renta, `${I.vence} ${fechaDia(d.vence)}`),
            d.cargo ? linea(`${t('cargoAtraso')} · ${nombreMes(d.mes)}`, d.cargo) : null,
            d.abonado ? linea(`${t('abonado')} · ${nombreMes(d.mes)}`, -d.abonado) : null]).filter(Boolean),
          debeServ.map((c) => linea(cobroTexto(c), c.saldo, [I.parte(pctTexto(c.porcentaje), dinero(c.total)) + (c.pagado ? ` · ${t('abonado')} ${dinero(c.pagado)}` : ''),
            urlsServ[c.recibo] ? [' · ', h('a', { href: urlsServ[c.recibo], target: '_blank', rel: 'noopener noreferrer' }, I.verRecibo)] : null]))),
        avisar ? h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, t('avisoCargo')(fechaCorta(sumaDias(inicioCargo(yo, debe[0].vence), -1)), dinero(yo.cargo_tardio), +yo.cargo_diario ? dinero(yo.cargo_diario) : '')) : null,
        debe.some((d) => d.cargo > 0) && +yo.cargo_diario ? h('p', { class: 'muted', style: 'margin:0;font-size:14px' }, t('subeDiario')(dinero(yo.cargo_diario))) : null,
        zonaPago(yo, total, cfgPagoL[0] || null, misOnline, link ? () => botonPagar(I.pagar(dinero(total))) : null));
    }
    const avisosEnCurso = [
      ...misAvisosPago.map((a) => h('div', { class: 'aviso' }, t('pay').avisado(dinero(a.monto), t('pay').metodos[a.metodo] || a.metodo, fechaDia(a.fecha)))),
      ...(() => { const u = misOnline[0]; if (!u) return [];
        if (u.estado === 'procesando') return [h('div', { class: 'aviso' }, t('pay').procesando(dinero(u.total)))];
        if (u.estado === 'fallido' && Date.now() - Date.parse(u.creado) < 14 * 864e5) return [h('div', { class: 'aviso error' }, t('pay').fallido(dinero(u.total)))];
        return []; })()];
    if (st.pagoListo) {
      const u = misOnline[0];
      avisosEnCurso.unshift(h('div', { class: 'aviso', role: 'status' }, u && u.metodo === 'banco' ? t('pay').listoBanco : t('pay').listo));
      if (u && u.estado === 'abierto' && (st.pagoListo++) < 6) setTimeout(() => { if (ruta() === '') render(); }, 3000); else st.pagoListo = 0;
    }

    // ---- Accesos rápidos ----
    const contrato = seccionContrato(yo, docs, urls, firmados);
    if (contrato) contrato.id = 'mi-contrato';
    const atajo = (ic, txt, props) => h(props.href ? 'a' : 'button', { class: 'atajo', type: props.href ? null : 'button', ...props }, h('span', { class: 'circ' }, icono(ic, '#3B7A44', 22)), h('span', {}, txt));
    const atajos = h('nav', { class: 'atajos', 'aria-label': C.empresa },
      atajo('llave', t('reportar'), { href: '#reportar' }), atajo('chat', I.mensajes, { href: '#mensajes' }),
      contrato ? atajo('doc', I.contrato, { onclick: () => contrato.scrollIntoView({ behavior: 'smooth', block: 'start' }) }) : null);

    // ---- Mis pagos: renta y servicios en una sola lista ----
    const filasPago = [
      ...gruposPagos(pagos).map((g) => ({ fecha: g.fecha, reg: g.registrado, nodo: h('div', { class: 'row between' },
        h('div', {}, h('div', {}, mesesTexto(g)), h('div', { class: 'muted small' }, `${t('pagoDel')} ${fecha(g.fecha + 'T12:00:00')}`, g.filas.some((f) => f.liquidado === false) ? ` · ${t('abono')}` : '', g.cargo ? ` · ${t('incluyeCargo')(dinero(g.cargo))}` : ''),
          botonRecibo(g, yo, pagos, t('recibo'))),
        h('span', { class: 'num' }, dinero(g.monto) + ' ✓')) })),
      ...gruposServ(pagosServ).map((g) => ({ fecha: g.fecha, reg: g.registrado, nodo: h('div', { class: 'row between' },
        h('div', {}, h('div', {}, `${I.servicios}: ` + g.filas.map((f) => { const c = cobrosServ.find((x) => x.id === f.cobro_id); return c ? nombreServ(c.servicio).toLowerCase() : ''; }).filter(Boolean).join(', ')),
          h('div', { class: 'muted small' }, `${t('pagoDel')} ${fecha(g.fecha + 'T12:00:00')}`), botonReciboServ(g, yo, cobrosServ, pagosServ, t('recibo'))),
        h('span', { class: 'num' }, dinero(g.monto) + ' ✓')) })),
    ].sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.reg || '').localeCompare(String(a.reg || ''))).map((x) => x.nodo);
    const misPagos = h('section', {}, h('h2', {}, I.misPagos),
      h('div', { class: 'card lista', style: 'padding:4px 16px' }, filasPago.length ? filasPago.slice(0, 5) : h('div', { class: 'muted' }, t('sinPagos')),
        filasPago.length > 5 ? h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, I.verMas),
          h('div', { class: 'lista' }, filasPago.slice(5, 30))) : null));

    const [avisosNuevos, avisosViejos] = seccionAvisosInq(anuncios, new Set(lecturas.map((l) => l.anuncio_id)));
    const abiertos = reportes.filter((r) => r.estado !== 'terminado');
    pinta(h('div', { class: 'wrap' }, encabezadoInq(),
      h('main', { class: 'stack' },
        h('div', {}, h('h1', {}, `${t('hola')}, ${yo.nombre.split(' ')[0]}`), yo.propiedad ? h('p', { class: 'muted', style: 'margin:4px 0 0' }, yo.propiedad) : null),
        avisosNuevos,
        porFirmar.map((c) => h('section', { class: 'card stack', style: 'gap:10px;border:2px solid #3B7A44' },
          h('div', { class: 'row', style: 'gap:10px' }, icono('doc', '#3B7A44'), h('div', { style: 'font-weight:600;font-size:17px' }, t('porFirmar'))),
          h('div', { class: 'muted', style: 'margin:0' }, `${c.titulo}. ${t('porFirmarTexto')}`),
          h('a', { class: 'btn', href: '#contrato/' + c.id }, t('leerFirmar')))),
        esperandoOtros.map((c) => h('a', { class: 'card row', href: '#contrato/' + c.id, style: 'gap:12px;color:inherit;font-weight:400' }, icono('doc', '#3B7A44'),
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, c.titulo), h('div', { class: 'muted small' }, t('faltanFirmar')(faltanDe(c) || '—'))))),
        inspecciones.filter((x) => x.estado === 'enviada').map((x) => h('section', { class: 'card stack', style: 'gap:10px;border:2px solid #3B7A44' },
          h('div', { class: 'row', style: 'gap:10px' }, icono('camara', '#3B7A44'), h('div', { style: 'font-weight:600;font-size:17px' }, t('insp').porRevisar(x.tipo))),
          h('div', { class: 'muted' }, t('insp').porRevisarTexto),
          h('a', { class: 'btn', href: '#inspeccion/' + x.id }, t('insp').revisar))),
        avisosEnCurso,
        tarjeta,
        atajos,
        reportes.length ? h('section', {}, h('h2', {}, t('misReportes')),
          h('div', { class: 'card lista', style: 'padding:4px 16px' },
            (abiertos.length ? abiertos : reportes.slice(0, 2)).map((r) => h('div', { class: 'row between' },
              h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:500;overflow-wrap:anywhere' }, r.descripcion.length > 60 ? r.descripcion.slice(0, 60) + '…' : r.descripcion), h('div', { class: 'muted small' }, fecha(r.creado))),
              h('span', { class: 'pill ' + r.estado }, t('estados')[r.estado]))))) : null,
        misPagos,
        contrato,
        seccionDepositoInq(yo, deps, cierres[0]),
        inspecciones.some((x) => x.estado === 'confirmada') ? h('section', {}, h('h2', {}, t('insp').lista),
          h('div', { class: 'card lista', style: 'padding:4px 16px' }, inspecciones.filter((x) => x.estado === 'confirmada').map((x) => h('div', { class: 'row between' },
            h('div', { class: 'row', style: 'min-width:0;gap:10px' }, icono('camara', '#3B7A44', 22),
              h('div', {}, h('div', { style: 'font-weight:500' }, t('insp').titulo(x.tipo)), h('div', { class: 'muted small' }, fechaDia(x.fecha)))),
            h('a', { class: 'btn chico claro', href: '#inspeccion/' + x.id, style: 'width:auto' }, t('ver')))))) : null,
        avisosViejos)));
  }

  function seccionDepositoInq(yo, deps, cierre) {
    if (!deps.length) return null;
    const td = t('dep');
    const partes = deps.map((d) => h('div', { class: 'row between' },
      h('div', {}, h('div', { style: 'font-weight:500' }, d.concepto), h('div', { class: 'muted small' }, `${td.recibido} ${fechaDia(d.recibido)}`)), h('span', {}, dinero(d.monto))));
    if (cierre) {
      const saldo = r2(totalDep(deps) - totalDesc(cierre));
      const b = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => descargarDeposito(yo, deps, cierre, b) }, td.pdf);
      partes.push(h('div', { class: 'stack', style: 'gap:6px;padding:12px 0' },
        h('div', { style: 'font-weight:600' }, td.liquidacion),
        (cierre.descuentos || []).map((d) => h('div', { class: 'row between small' }, h('span', {}, d.concepto), h('span', {}, '− ' + dinero(d.monto)))),
        h('div', { class: 'row between' }, h('strong', {}, saldo >= 0 ? td.aDevolver : td.debes), h('strong', {}, dinero(Math.abs(saldo)))),
        cierre.devuelto_fecha && saldo > 0 ? h('div', { class: 'muted small' }, td.devuelto(fechaDia(cierre.devuelto_fecha), cierre.metodo)) : null,
        h('div', {}, b)));
    }
    return h('section', {}, h('h2', {}, td.titulo), h('div', { class: 'card lista', style: 'padding:4px 16px' }, partes));
  }

  function seccionContrato(yo, docs, urls, firmados = []) {
    if (!yo.contrato_fin && !docs.length && !firmados.length) return null;
    const partes = [];
    if (yo.contrato_fin) {
      const n = diasHasta(yo.contrato_fin);
      partes.push(h('div', { style: 'padding:12px 0' },
        h('div', { style: 'font-weight:600' }, `${t(n < 0 ? 'contratoVencido' : 'contratoTermina')} ${fechaDia(yo.contrato_fin)}`),
        yo.contrato_inicio ? h('div', { class: 'muted small' }, `${t('contratoDesde')} ${fechaDia(yo.contrato_inicio)}`) : null,
        n <= 60 ? h('div', { class: 'muted small' }, h('a', { href: '#mensajes' }, t('contratoRenovar'))) : null));
    }
    for (const c of firmados) {
      partes.push(h('div', { class: 'row between' },
        h('div', { class: 'row', style: 'min-width:0;gap:10px' }, icono('doc', '#3B7A44', 22),
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:500;overflow-wrap:anywhere' }, c.titulo),
            h('div', { class: 'muted small' }, `${t('firmadoEl')} · ${fecha(c.firmado)}`))),
        h('a', { class: 'btn chico claro', href: '#contrato/' + c.id, style: 'width:auto' }, t('ver'))));
    }
    for (const d of docs) {
      const url = urls[d.archivo];
      partes.push(h('div', { class: 'row between' },
        h('div', { class: 'row', style: 'min-width:0;gap:10px' }, icono('doc', '#3B7A44', 22),
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:500;overflow-wrap:anywhere' }, d.nombre),
            h('div', { class: 'muted small' }, (d.es_contrato ? t('contrato') + ' · ' : '') + fecha(d.creado)))),
        url ? h('a', { class: 'btn chico claro', href: url, target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, t('abrir')) : null));
    }
    return h('section', {}, h('h2', {}, t(!docs.length && !firmados.length ? 'miContrato' : yo.contrato_fin ? 'contratoYDocs' : 'misDocumentos')),
      h('div', { class: 'card lista', style: 'padding:4px 16px' }, partes));
  }

  function inqReportar() {
    const yo = st.yo;
    const msg = h('div');
    const desc = h('textarea', { id: 'desc', required: true, maxlength: '4000', placeholder: t('ejemplo') });
    const nombreFoto = h('span', {}, t('agregarFoto'));
    const foto = h('input', { type: 'file', accept: 'image/*', 'aria-label': t('agregarFoto'), onchange: () => {
      const f = foto.files[0];
      nombreFoto.textContent = f ? `${t('fotoLista')} ${f.name}` : t('agregarFoto');
    } });
    const urg = h('input', { type: 'checkbox', id: 'urg' });
    const boton = h('button', { class: 'btn', type: 'submit' }, t('enviarReporte'));
    const form = h('form', { class: 'stack', style: 'gap:20px', onsubmit: async (e) => {
      e.preventDefault();
      msg.replaceChildren();
      const f = foto.files[0];
      if (f && f.size > 10 * 1024 * 1024) { msg.append(aviso(t('fotoGrande'), true)); return; }
      boton.disabled = true; boton.textContent = t('enviando');
      try {
        let ruta = null;
        if (f) {
          const ext = (f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
          ruta = `${yo.id}/${crypto.randomUUID()}.${ext}`;
          await q(sb.storage.from('fotos').upload(ruta, f, { contentType: f.type || 'image/jpeg' }));
        }
        await q(sb.from('reportes').insert({ inquilino_id: yo.id, descripcion: desc.value.trim(), urgente: urg.checked, foto: ruta }));
        pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('reportar')),
          h('div', { class: 'ok' }, h('div', { class: 'circ' }, icono('check', '#23502A', 30)), h('h1', { style: 'font-size:22px' }, t('reporteEnviado')),
            h('p', { class: 'muted', style: 'margin:0' }, t('reporteTexto')), h('a', { class: 'btn', href: '#', style: 'margin-top:12px' }, t('alInicio')))));
      } catch (err) {
        console.error(err);
        boton.disabled = false; boton.textContent = t('enviarReporte');
        msg.append(aviso(t('error'), true));
      }
    } },
      h('label', { class: 'campo', for: 'desc' }, t('quePaso'), desc),
      h('div', { class: 'foto' }, icono('camara', 'currentColor', 22), nombreFoto, foto),
      h('label', { class: 'check', for: 'urg' }, urg, h('span', {}, h('span', { style: 'display:block;font-weight:600' }, t('urgente')), h('span', { class: 'muted small' }, t('urgenteHint')))),
      boton, msg,
      h('p', { class: 'muted small', style: 'text-align:center;margin:0;line-height:1.6' }, t('emergencia'), h('br'), t('otras'), ' ', C.telefono ? h('a', { href: 'tel:+1' + C.telefono.replace(/\D/g, '').slice(-10) }, C.telefono) : ''));
    pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('reportar')), h('main', {}, form)));
  }

  async function inqMensajes(vigente) {
    await vistaChat({ inquilinoId: st.yo.id, soyAdmin: false, vigente,
      cabecera: encabezadoVolver(C.empresa), contenedor: (chat) => h('div', { class: 'wrap' }, chat) });
  }

  // ---------- Chat (lo usan los dos lados) ----------
  async function vistaChat({ inquilinoId, soyAdmin, vigente, cabecera, contenedor, encima }) {
    const lista = h('div', { class: 'chat', role: 'log' });
    const texto = h('textarea', { rows: '1', maxlength: '4000', placeholder: t('escribe'), 'aria-label': t('escribe') });
    const boton = h('button', { class: 'enviar', type: 'submit', 'aria-label': t('enviar') }, icono('enviar', '#fff', 20));
    let ultimo = '';
    async function cargar() {
      const msgs = await q(sb.from('mensajes').select('id,de_admin,texto,creado,leido').eq('inquilino_id', inquilinoId).order('creado').limit(300));
      if (!vigente()) return;
      const firma = msgs.map((m) => m.id).join(',');
      if (firma === ultimo) return;
      ultimo = firma;
      lista.replaceChildren(...(msgs.length ? msgs.flatMap((m) => {
        const mio = m.de_admin === soyAdmin;
        return [h('div', { class: 'burbuja ' + (mio ? 'yo' : 'ellos') }, m.texto),
          h('div', { class: 'meta' + (mio ? ' yo-m' : '') }, (m.de_admin && !soyAdmin ? C.empresa + ' · ' : '') + fechaHora(m.creado))];
      }) : [h('p', { class: 'muted', style: 'text-align:center' }, t('sinMensajes'))]));
      lista.lastElementChild?.scrollIntoView({ block: 'end' });
      if (soyAdmin && msgs.some((m) => !m.de_admin && !m.leido)) {
        st.cuentas = null;
        await sb.from('mensajes').update({ leido: true }).eq('inquilino_id', inquilinoId).eq('de_admin', false).eq('leido', false);
      }
    }
    const form = h('form', { class: 'escribir', onsubmit: async (e) => {
      e.preventDefault();
      const v = texto.value.trim();
      if (!v) return;
      boton.disabled = true;
      try {
        await q(sb.from('mensajes').insert({ inquilino_id: inquilinoId, texto: v, de_admin: soyAdmin }));
        texto.value = '';
        await cargar();
      } catch (err) { console.error(err); alert(t('error')); }
      boton.disabled = false; texto.focus();
    } }, texto, boton);
    texto.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer:fine)').matches) { e.preventDefault(); form.requestSubmit(); } });
    pinta(contenedor(h('div', {}, cabecera, encima || null, h('main', { class: 'stack' }, lista, form))));
    await cargar();
    if (vigente()) st.timer = setInterval(() => cargar().catch(console.error), 10000);
  }

  // ---------- Administración ----------
  function rutaAdmin(vigente) {
    lang = 'es';
    const r = ruta();
    if (r === 'inquilinos') return admInquilinos(vigente);
    if (r === 'nuevo') return admNuevo(vigente);
    if (r === 'propiedades') return admPropiedades(vigente);
    if (r.startsWith('propiedad/')) return admFicha(r.slice(10), vigente);
    if (r === 'contratos') return admContratos(vigente);
    if (r === 'clave') return admClave();
    if (r === 'solicitudes') return admSolicitudes(vigente);
    if (r.startsWith('solicitud-ver/')) return admSolicitud(r.slice(14), vigente);
    if (r === 'gastos' || r.startsWith('gastos/')) return admGastos(r.slice(7), vigente);
    if (r === 'impuestos' || r.startsWith('impuestos/')) return admImpuestos(r.slice(10), vigente);
    if (r === 'resultados' || r.startsWith('resultados/')) return admResultados(r.slice(11), vigente);
    if (r === 'avisos') return admAvisos(vigente);
    if (r === 'mantenimiento') return admMantenimiento(vigente);
    if (r === 'servicios') return admServicios(vigente);
    if (r === 'cobro') return admCobro(vigente);
    if (r.startsWith('plantilla/')) return admPlantilla(r.slice(10), vigente);
    if (r === 'contrato-nuevo' || r.startsWith('contrato-nuevo/')) return admContratoNuevo(r.slice(15), vigente);
    if (r.startsWith('contrato/')) return admContrato(r.slice(9), vigente);
    if (r.startsWith('inquilino/')) return admInquilino(r.slice(10), vigente);
    if (r.startsWith('reporte/')) return admReporte(r.slice(8), vigente);
    if (r.startsWith('inspeccion/')) return admInspeccion(r.slice(11), vigente);
    if (r.startsWith('deposito/')) return admDeposito(r.slice(9), vigente);
    return admResumen(vigente);
  }

  // Menú de administración: 4 grupos arriba y las páginas del grupo abajo. En el celular, botón Menú.
  const MENU = [
    { clave: 'resumen', txt: 'Resumen', href: '#', paginas: [] },
    { clave: 'dinero', txt: 'Dinero', paginas: [['#resultados', 'Resultados', 'resultados'], ['#cobro', 'Cobros', 'cobro'], ['#servicios', 'Servicios', 'servicios'], ['#gastos', 'Gastos', 'gastos'], ['#impuestos', 'Impuestos', 'impuestos']] },
    { clave: 'gente', txt: 'Inquilinos', paginas: [['#inquilinos', 'Inquilinos', 'inquilinos'], ['#contratos', 'Contratos', 'contratos'], ['#avisos', 'Avisos', 'avisos']] },
    { clave: 'casas', txt: 'Propiedades', paginas: [['#propiedades', 'Propiedades', 'propiedades'], ['#mantenimiento', 'Mantenimiento', 'mantenimiento'], ['#solicitudes', 'Solicitudes', 'solicitudes']] },
  ];
  // Números en el menú: mensajes sin leer y reportes nuevos (Resumen), solicitudes nuevas. Se guardan 20 segundos.
  async function contarPendientes() {
    if (st.cuentas && Date.now() - st.cuentas.t < 20000) return st.cuentas;
    const [m, r, sl, ap] = await Promise.all([
      opcional(sb.from('mensajes').select('id').eq('de_admin', false).eq('leido', false).limit(100)),
      opcional(sb.from('reportes').select('id').eq('estado', 'nuevo').limit(100)),
      opcional(sb.from('solicitudes').select('id').eq('estado', 'nueva').limit(100)),
      opcional(sb.from('avisos_pago').select('id').eq('estado', 'nuevo').limit(100))]);
    st.cuentas = { t: Date.now(), resumen: m.length + r.length, solicitudes: sl.length, casas: sl.length, cobro: ap.length, dinero: ap.length };
    return st.cuentas;
  }
  function barraAdmin(activa) {
    const grupo = MENU.find((g) => g.clave === activa || g.paginas.some((p) => p[2] === activa)) || null;
    const insignias = [];
    const insignia = (clave) => { const b = h('span', { class: 'badge', hidden: true, 'data-clave': clave }); insignias.push(b); return b; };
    const hrefGrupo = (g) => g.href || g.paginas[0][0];
    const principal = h('nav', { class: 'tabs grupos', 'aria-label': 'Secciones' }, MENU.map((g) =>
      h('a', { href: hrefGrupo(g), 'aria-current': grupo === g ? 'page' : null }, g.txt, insignia(g.clave))));
    const panel = h('div', { class: 'menu-panel', hidden: true, id: 'menu-panel' },
      MENU.map((g) => h('div', { class: 'menu-grupo' },
        g.paginas.length ? h('div', { class: 'menu-titulo' }, g.txt) : null,
        (g.paginas.length ? g.paginas : [[g.href, g.txt, g.clave]]).map(([href, txt, clave]) =>
          h('a', { href, 'aria-current': activa === clave ? 'page' : null }, txt, insignia(clave))))),
      h('div', { class: 'menu-grupo' }, h('a', { href: '#clave', 'aria-current': activa === '' && ruta() === 'clave' ? 'page' : null }, 'Mi contraseña'),
        h('button', { class: 'link', type: 'button', onclick: salir }, 'Salir')));
    const botonMenu = h('button', { class: 'boton-menu', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu-panel', onclick: () => {
      const abrir = panel.hidden; panel.hidden = !abrir; botonMenu.setAttribute('aria-expanded', String(abrir));
    } }, h('span', { class: 'hamb', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), 'Menú', insignia('total'));
    const sub = grupo && grupo.paginas.length ? h('nav', { class: 'subtabs', 'aria-label': grupo.txt },
      h('div', { class: 'subtabs-in' }, grupo.paginas.map(([href, txt, clave]) => h('a', { href, 'aria-current': activa === clave ? 'page' : null }, txt, insignia(clave))))) : null;
    contarPendientes().then((c) => {
      const total = (c.resumen || 0) + (c.solicitudes || 0) + (c.cobro || 0);
      for (const b of insignias) { const n = b.dataset.clave === 'total' ? total : c[b.dataset.clave] || 0; b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; }
    }).catch(console.error);
    return h('div', { class: 'barra-admin' },
      h('header', { class: 'top oscuro' },
        h('div', { class: 'row', style: 'gap:24px;min-width:0' }, h('a', { href: '#', 'aria-label': 'Resumen' }, marca('claro')), principal),
        h('div', { class: 'row acciones-admin', style: 'gap:16px' }, h('a', { href: '#clave', class: 'link', style: 'color:inherit;white-space:nowrap' }, 'Contraseña'), h('button', { class: 'link', onclick: salir }, 'Salir')),
        botonMenu),
      panel, sub);
  }
  const paginaAdmin = (activa, ...contenido) => h('div', {}, barraAdmin(activa), h('main', { class: 'wrap ancho stack', style: 'padding-top:24px' }, ...contenido));

  // Contraseña para entrar sin pedir enlace cada vez.
  function admClave() {
    const correo = st.session?.user?.email || '';
    const nueva = h('input', { type: 'password', id: 'nueva', required: true, minlength: '8', autocomplete: 'new-password' });
    const otra = h('input', { type: 'password', id: 'otra', required: true, minlength: '8', autocomplete: 'new-password' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar contraseña');
    const form = h('form', { class: 'card stack', style: 'max-width:480px', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      if (nueva.value.length < 8) { msg.append(aviso('La contraseña debe tener al menos 8 caracteres.', true)); return; }
      if (nueva.value !== otra.value) { msg.append(aviso('Las dos contraseñas no son iguales.', true)); return; }
      boton.disabled = true;
      // Si la sesión guardada se perdió o venció, intenta recuperarla antes de guardar.
      const { data: ses } = await sb.auth.getSession();
      if (!ses.session) {
        if (st.session?.refresh_token) await sb.auth.setSession({ access_token: st.session.access_token, refresh_token: st.session.refresh_token }).catch(() => {});
        else await sb.auth.refreshSession().catch(() => {});
      }
      const { data: hecho, error } = await sb.auth.updateUser({ password: nueva.value, data: { clave: true } });
      boton.disabled = false;
      if (!error && hecho?.user && st.session) st.session.user = hecho.user;
      if (error) {
        console.error(error);
        const c = error.code || '';
        msg.append(aviso(c === 'same_password' ? 'Esa ya es tu contraseña.'
          : c === 'weak_password' ? 'Esa contraseña es muy fácil. Usa una más larga, con letras y números.'
          : c === 'reauthentication_needed' || error.name === 'AuthSessionMissingError' || c === 'session_not_found' ? 'Tu sesión venció. Toca Salir, pide un enlace nuevo con «Crear o cambiar mi contraseña» y créala enseguida.'
          : 'No se pudo guardar la contraseña.', true), detalle(error));
        return;
      }
      nueva.value = ''; otra.value = '';
      localStorage.removeItem('arso-crear-clave'); localStorage.setItem('arso-correo', correo);
      msg.append(aviso('Listo. La próxima vez entra con tu correo y esta contraseña. Si tu teléfono o navegador te ofrece guardarla, acepta.'));
    } },
      h('input', { type: 'email', autocomplete: 'username', value: correo, readonly: true, style: 'display:none', 'aria-hidden': 'true', tabindex: '-1' }),
      h('label', { class: 'campo', for: 'nueva' }, 'Contraseña nueva (mínimo 8 caracteres)', nueva),
      h('label', { class: 'campo', for: 'otra' }, 'Escríbela otra vez', otra),
      h('div', { class: 'row' }, boton), msg);
    pinta(paginaAdmin('', h('h1', {}, 'Mi contraseña'),
      h('p', { class: 'muted', style: 'margin:0' }, `Cambia la contraseña de ${correo}. Con ella entras al portal. Si un día la olvidas, en la pantalla de entrada toca «Crear o cambiar mi contraseña».`),
      form));
  }

  // Ventana para registrar un pago completo o un abono. pagos: los pagos de ese inquilino.
  function dialogoPago(inq, pagos, pre = {}) {
    const dlg = h('dialog', { class: 'modal', 'aria-label': 'Registrar pago' });
    const cerrar = () => { dlg.close(); dlg.remove(); };
    const mesL = (m) => nombreMes(m);
    const hoy = hoyISO();
    const debeA = (f, perd) => r2(repartirPago(inq, pagos, 1e9, f, perd).filas.reduce((a, x) => a + x.monto, 0));
    const hayCargo = deudas(inq, pagos).some((d) => d.cargo > d.cargoPagado);
    const monto = h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', required: true, value: String(pre.monto != null ? r2(Math.min(pre.monto, debeA(pre.fecha || hoy, false))) : debeA(hoy, false)) });
    const fechaI = h('input', { type: 'date', required: true, value: pre.fecha && pre.fecha <= hoy ? pre.fecha : hoy, max: hoy });
    const nota = h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: Zelle, efectivo, cheque #123 (opcional)', value: pre.nota || '' });
    const perdonar = h('input', { type: 'checkbox', style: 'width:22px;height:22px' });
    const resumen = h('div', { class: 'stack', style: 'gap:4px' });
    const vista = h('div', { class: 'stack', style: 'gap:4px' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar pago');
    let ultimoDefault = pre.monto != null ? NaN : +monto.value;
    function actualizar() {
      const f = fechaI.value || hoy, perd = perdonar.checked;
      const total = debeA(f, perd);
      if (Math.abs((+monto.value || 0) - ultimoDefault) < 0.005) { monto.value = String(total); }
      ultimoDefault = total;
      resumen.replaceChildren(...deudas(inq, pagos).map((d) => {
        const e = estadoMes(inq, d.mes, pagos, f);
        return h('div', { class: 'row between small' }, h('span', {}, `${mesL(d.mes)}: renta ${dinero(e.renta)}` + (e.cargo ? ` + cargo ${dinero(e.cargo)}` : '') + (e.abonado ? ` − abonado ${dinero(e.abonado)}` : '')),
          h('strong', {}, dinero(e.saldo)));
      }), h('div', { class: 'row between' }, h('strong', {}, perd ? 'Debe (sin cargos)' : 'Debe en total'), h('strong', {}, dinero(total))));
      const { filas, sobra } = repartirPago(inq, pagos, +monto.value || 0, f, perd);
      vista.replaceChildren(...[h('div', { class: 'muted small', style: 'font-weight:600' }, 'Se aplica así:'),
        ...filas.map((x) => h('div', { class: 'small' }, `${mesL(x.mes)}: ${dinero(x.monto)} · ` + (x.liquidado ? (x.perdonado ? `mes pagado, cargo perdonado (${dinero(x.perdonado)})` : 'mes pagado') : `abono, faltan ${dinero(x.falta)}`))),
        sobra > 0.005 ? h('div', { class: 'small', style: 'color:var(--bad);font-weight:600' }, `Es ${dinero(sobra)} más de lo que debe. Revisa el monto.`) : null].filter(Boolean));
      return { filas, sobra };
    }
    [monto, fechaI].forEach((x) => x.addEventListener('input', actualizar));
    perdonar.addEventListener('change', actualizar);
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const f = fechaI.value || hoy;
      if (f > hoy) { msg.append(aviso('La fecha no puede ser en el futuro.', true)); return; }
      const { filas, sobra } = actualizar();
      if (sobra > 0.005) { msg.append(aviso('El monto es mayor que lo que debe.', true)); return; }
      if (!filas.length || (!(+monto.value > 0) && !filas.some((x) => x.liquidado))) { msg.append(aviso('Escribe cuánto pagó.', true)); return; }
      boton.disabled = true;
      const grupo = crypto.randomUUID(), notaTxt = nota.value.trim() || null;
      const nuevas = filas.map((x) => ({ inquilino_id: inq.id, mes: x.mes, monto: x.monto, cargo: x.cargo, liquidado: x.liquidado, fecha: f, grupo, nota: notaTxt }));
      const { data, error } = await sb.from('pagos').insert(nuevas).select();
      boton.disabled = false;
      if (error) {
        console.error(error);
        msg.append(aviso(/PGRST204|42703/.test(error.code || '') ? 'Falta un paso: corre el archivo supabase/pagos.sql en Supabase (ver GUIA.md).'
          : error.code === '23505' ? 'Falta un paso: corre el archivo supabase/pagos.sql en Supabase para poder registrar abonos.' : 'No se pudo guardar el pago.', true), detalle(error));
        return;
      }
      const todos = [...pagos, ...(data || [])];
      if (pre.alGuardar) await Promise.resolve(pre.alGuardar()).catch(console.error);
      const g = gruposPagos(data || []).find((x) => x.grupo === grupo) || gruposPagos(data || [])[0];
      cuerpo.replaceChildren(h('h2', {}, 'Pago registrado ✓'),
        h('p', { style: 'margin:0' }, `${inq.nombre} · ${dinero(+monto.value || 0)} · ${fechaDia(f)}`),
        h('div', { class: 'row', style: 'gap:12px;flex-wrap:wrap' }, g ? botonRecibo(g, inq, todos, 'Descargar recibo PDF') : null,
          h('button', { class: 'btn chico', type: 'button', onclick: () => { cerrar(); render(); } }, 'Listo')));
    } },
      h('label', { class: 'campo' }, 'Monto que pagó ($)', monto),
      h('label', { class: 'campo' }, 'Fecha del pago', fechaI),
      h('label', { class: 'campo' }, 'Nota', nota),
      hayCargo ? h('label', { class: 'row', style: 'font-weight:600' }, perdonar, 'Perdonar el cargo por atraso (de los meses que este pago deja completos)') : null,
      vista, msg,
      h('div', { class: 'row', style: 'gap:12px' }, boton, h('button', { class: 'btn claro', type: 'button', style: 'width:auto', onclick: cerrar }, 'Cancelar')));
    const cuerpo = h('div', { class: 'stack' }, h('h2', {}, `Registrar pago · ${inq.nombre}`), resumen, form);
    dlg.append(cuerpo);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
    document.body.append(dlg);
    actualizar();
    dlg.showModal();
    monto.focus(); monto.select();
  }
  // Borra un pago completo (todas sus filas).
  async function borrarPago(g) {
    if (!confirm(`¿Borrar el pago de ${dinero(g.monto)} del ${fechaDia(g.fecha)}?`)) return false;
    if (g.filas.every((f) => f.grupo)) await q(sb.from('pagos').delete().eq('grupo', g.grupo));
    else await q(sb.from('pagos').delete().in('id', g.filas.map((f) => f.id)));
    return true;
  }

  // ---------- Servicios compartidos (agua, luz, gas…) ----------
  // Un recibo se divide: cada inquilino paga su porcentaje (servicio_cobros) y la parte de Arso Group va a Gastos.
  // Los pagos de servicios van aparte de la renta (servicio_pagos), del cobro más viejo al más nuevo.
  const SERVICIOS = { agua: ['Agua', 'Water'], luz: ['Luz', 'Electricity'], gas: ['Gas', 'Gas'], basura: ['Basura', 'Trash'], internet: ['Internet', 'Internet'], otro: ['Otro servicio', 'Other utility'] };
  const SERV_CONFIG = ['agua', 'luz', 'gas', 'basura', 'internet'];
  const nombreServ = (s, l = lang) => (SERVICIOS[s] || SERVICIOS.otro)[l === 'en' ? 1 : 0];
  const pctTexto = (n) => `${+(+n).toFixed(2)}%`;
  const configServ = (inq) => Object.entries((inq && inq.servicios) || {}).filter(([k, v]) => SERVICIOS[k] && +v > 0);
  const textoConfigServ = (inq) => configServ(inq).map(([k, v]) => `${nombreServ(k, 'es').toLowerCase()} ${pctTexto(v)}`).join(', ');
  const ordenCobros = (a, b) => a.vence.localeCompare(b.vence) || a.periodo.localeCompare(b.periodo) || (a.id - b.id);
  // Lo que falta de cada cobro. hasta: solo cuenta pagos registrados hasta ese momento (para recibos).
  function estadoCobros(cobros, pagosServ, hasta) {
    const hoy = hoyISO();
    return cobros.slice().sort(ordenCobros).map((c) => {
      const pagado = r2(pagosServ.filter((p) => p.cobro_id === c.id && (!hasta || String(p.registrado || '') <= hasta)).reduce((a, p) => a + (+p.monto || 0), 0));
      const saldo = r2(Math.max(0, +c.monto - pagado));
      return { ...c, pagado, saldo, atrasado: saldo > 0 && c.vence < hoy };
    });
  }
  const deudasServicios = (cobros, pagosServ) => estadoCobros(cobros, pagosServ).filter((c) => c.saldo > 0.005);
  const totalServ = (lista) => r2(lista.reduce((a, c) => a + c.saldo, 0));
  function repartirServicios(pend, monto) {
    const filas = []; let resto = r2(monto);
    for (const c of pend) {
      if (resto <= 0) break;
      const pago = r2(Math.min(resto, c.saldo));
      filas.push({ cobro: c, monto: pago, falta: r2(c.saldo - pago) });
      resto = r2(resto - pago);
    }
    return { filas, sobra: resto };
  }
  function gruposServ(pagosServ) {
    const m = new Map();
    for (const p of pagosServ) { if (!m.has(p.grupo)) m.set(p.grupo, []); m.get(p.grupo).push(p); }
    return [...m.entries()].map(([grupo, filas]) => ({ grupo, filas, fecha: filas[0].fecha, nota: filas.find((f) => f.nota)?.nota || '',
      registrado: filas.map((f) => f.registrado || '').sort().pop(), monto: r2(filas.reduce((a, f) => a + (+f.monto || 0), 0)), folio: Math.min(...filas.map((f) => +f.id)) }))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || String(b.registrado).localeCompare(String(a.registrado)));
  }
  const cobroTexto = (c, l = lang) => `${nombreServ(c.servicio, l)} · ${new Date(c.periodo + 'T12:00:00').toLocaleDateString(l === 'en' ? 'en-US' : 'es-MX', { month: 'long', year: 'numeric' })}`;
  async function enlacesServ(cobros) {
    const rutas = [...new Set(cobros.map((c) => c.recibo).filter(Boolean))];
    if (!rutas.length) return {};
    const { data, error } = await sb.storage.from('servicios').createSignedUrls(rutas, 3600);
    if (error) { console.error(error); return {}; }
    return Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
  }

  // Recibo PDF de un pago de servicios.
  async function reciboServiciosPDF(g, inq, cobros, pagosServ) {
    const verde = '0.231 0.478 0.267', tinta = '0.11 0.141 0.188', gris = '0.42 0.45 0.5', rojo = '0.635 0.204 0.11';
    let k = '';
    const txt = (x, y, str, tam = 11, negrita = false, color = tinta) => { k += `BT ${color} rg /${negrita ? 'F2' : 'F1'} ${tam} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${pdfTexto(str)} Tj ET\n`; };
    const der = (x, y, str, tam, negrita, color) => txt(x - anchoTexto(str, tam, negrita), y, str, tam, negrita, color);
    const linea = (x1, y1, x2, y2, grosor = 0.8, color = '0.85 0.85 0.83') => { k += `${color} RG ${grosor} w ${x1} ${y1} m ${x2} ${y2} l S\n`; };
    const caja = (x, y, w, hh, color) => { k += `${color} rg ${x} ${y} ${w} ${hh} re f\n`; };
    const folio = 'S-' + String(g.folio).padStart(5, '0');
    const fp = new Date(g.fecha + 'T12:00:00');
    const logo = await logoJPEG();
    if (logo) { const alto = 46, ancho = logo.ancho * alto / logo.alto; k += `q ${ancho.toFixed(2)} 0 0 ${alto} 56 700 cm /Im1 Do Q\n`; }
    else txt(56, 715, C.empresa, 22, true);
    der(556, 730, 'RECIBO DE PAGO', 18, true);
    der(556, 714, 'Utilities payment receipt', 11, false, gris);
    der(556, 696, `No. ${folio}`, 12, true, verde);
    linea(56, 680, 556, 680, 1.2, verde);
    const fila = (y, es, en, valor) => { txt(56, y, es, 10, true); txt(56, y - 12, en, 9, false, gris); txt(220, y - 5, valor, 11); };
    fila(650, 'Fecha de pago', 'Payment date', `${fp.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  ${fp.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}`);
    fila(618, 'Recibido de', 'Received from', inq.nombre || '');
    fila(586, 'Propiedad', 'Property', inq.propiedad || '');
    fila(554, 'Concepto', 'For', 'Servicios compartidos  ·  Shared utilities');
    caja(56, 500, 500, 24, '0.965 0.961 0.945');
    txt(66, 508, 'Recibo / Bill', 10, true); der(546, 508, 'Monto / Amount', 10, true);
    let y = 478;
    const porId = Object.fromEntries(cobros.map((c) => [c.id, c]));
    for (const f of g.filas) {
      const c = porId[f.cobro_id];
      if (!c) continue;
      txt(66, y, `${cobroTexto(c, 'es')} / ${nombreServ(c.servicio, 'en')}`, 11);
      txt(66, y - 12, `Recibo ${dinero(c.total)} · parte ${pctTexto(c.porcentaje)} = ${dinero(c.monto)}  ·  Bill ${dinero(c.total)}, share ${pctTexto(c.porcentaje)}`, 9, false, gris);
      der(546, y - 5, dinero(f.monto), 11);
      linea(56, y - 20, 556, y - 20); y -= 34;
    }
    caja(356, y - 14, 200, 32, verde);
    txt(368, y - 1, 'TOTAL PAGADO / PAID', 10, true, '1 1 1'); der(546, y - 2, dinero(g.monto), 13, true, '1 1 1');
    y -= 44;
    const queda = totalServ(estadoCobros(cobros, pagosServ, g.registrado).filter((c) => c.saldo > 0.005 && c.creado <= (g.registrado || '9')));
    if (queda > 0) {
      txt(56, y, 'Saldo pendiente de servicios después de este pago', 10, true, rojo); der(556, y, dinero(queda), 11, true, rojo);
      txt(56, y - 12, 'Utilities balance after this payment', 9, false, gris); y -= 30;
    } else { k += `q ${verde} RG 2 w 56 ${y - 6} 112 30 re S Q\n`; txt(68, y + 4, 'PAGADO · PAID', 12, true, verde); y -= 30; }
    if (g.nota) { txt(56, y - 10, `Nota / Note: ${g.nota}`, 10, false, gris); y -= 18; }
    txt(56, y - 24, `Este recibo confirma que ${C.empresa} registró este pago.`, 10, false, gris);
    txt(56, y - 38, `This receipt confirms that ${C.empresa} recorded this payment.`, 10, false, gris);
    linea(56, 70, 556, 70);
    txt(56, 54, `${C.empresa}${C.telefono ? '  ·  ' + C.telefono : ''}  ·  ${location.hostname || 'arsotenant.com'}`, 9, false, gris);
    der(556, 54, `Recibo No. ${folio}`, 9, false, gris);
    return armarPDF(k, logo);
  }
  const botonReciboServ = (g, inq, cobros, pagosServ, texto) => {
    const b = h('button', { class: 'link small', type: 'button', onclick: async () => {
      b.disabled = true;
      try {
        const url = URL.createObjectURL(await reciboServiciosPDF(g, inq, cobros, pagosServ));
        const a = h('a', { href: url, download: `Recibo-servicios-S${String(g.folio).padStart(5, '0')}-${g.fecha}.pdf` });
        document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      } catch (e) { console.error(e); alert(t('error')); }
      finally { b.disabled = false; }
    } }, texto);
    return b;
  };

  // Ventana para registrar un pago (o abono) de servicios.
  function dialogoPagoServicios(inq, cobros, pagosServ, listo = render) {
    const pend = deudasServicios(cobros, pagosServ), total = totalServ(pend);
    const dlg = h('dialog', { class: 'modal', 'aria-label': 'Registrar pago de servicios' });
    const cerrar = () => { dlg.close(); dlg.remove(); };
    const hoy = hoyISO();
    const monto = h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', required: true, value: String(total) });
    const fechaI = h('input', { type: 'date', required: true, value: hoy, max: hoy });
    const nota = h('input', { type: 'text', maxlength: '120', placeholder: 'Ej.: Zelle, efectivo (opcional)' });
    const vista = h('div', { class: 'stack', style: 'gap:4px' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar pago');
    const calcular = () => {
      const r = repartirServicios(pend, +monto.value || 0);
      vista.replaceChildren(...[h('div', { class: 'muted small', style: 'font-weight:600' }, 'Se aplica así:'),
        ...r.filas.map((x) => h('div', { class: 'small' }, `${cobroTexto(x.cobro, 'es')}: ${dinero(x.monto)} · ` + (x.falta > 0.005 ? `abono, faltan ${dinero(x.falta)}` : 'pagado'))),
        r.sobra > 0.005 ? h('div', { class: 'small', style: 'color:var(--bad);font-weight:600' }, `Es ${dinero(r.sobra)} más de lo que debe de servicios. Revisa el monto.`) : null].filter(Boolean));
      return r;
    };
    monto.addEventListener('input', calcular);
    const cuerpo = h('div', { class: 'stack' });
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const f = fechaI.value || hoy;
      if (f > hoy) { msg.append(aviso('La fecha no puede ser en el futuro.', true)); return; }
      const { filas, sobra } = calcular();
      if (sobra > 0.005) { msg.append(aviso('El monto es mayor que lo que debe de servicios.', true)); return; }
      if (!filas.length) { msg.append(aviso('Escribe cuánto pagó.', true)); return; }
      boton.disabled = true;
      const grupo = crypto.randomUUID(), notaTxt = nota.value.trim() || null;
      const { data, error } = await sb.from('servicio_pagos').insert(filas.map((x) => ({ cobro_id: x.cobro.id, inquilino_id: inq.id, monto: x.monto, fecha: f, grupo, nota: notaTxt }))).select();
      boton.disabled = false;
      if (error) { console.error(error); msg.append(aviso('No se pudo guardar el pago.', true), detalle(error)); return; }
      const todos = [...pagosServ, ...(data || [])];
      const g = gruposServ(data || [])[0];
      cuerpo.replaceChildren(h('h2', {}, 'Pago de servicios registrado ✓'),
        h('p', { style: 'margin:0' }, `${inq.nombre} · ${dinero(+monto.value)} · ${fechaDia(f)}`),
        h('div', { class: 'row', style: 'gap:12px;flex-wrap:wrap' }, g ? botonReciboServ(g, inq, cobros, todos, 'Descargar recibo PDF') : null,
          h('button', { class: 'btn chico', type: 'button', onclick: () => { cerrar(); listo(); } }, 'Listo')));
    } },
      h('label', { class: 'campo' }, 'Monto que pagó ($)', monto),
      h('label', { class: 'campo' }, 'Fecha del pago', fechaI),
      h('label', { class: 'campo' }, 'Nota', nota), vista, msg,
      h('div', { class: 'row', style: 'gap:12px' }, boton, h('button', { class: 'btn claro', type: 'button', style: 'width:auto', onclick: cerrar }, 'Cancelar')));
    cuerpo.append(h('h2', {}, `Pago de servicios · ${inq.nombre}`),
      h('div', { class: 'stack', style: 'gap:4px' }, pend.map((c) => h('div', { class: 'row between small' },
        h('span', {}, `${cobroTexto(c, 'es')} · ${pctTexto(c.porcentaje)} de ${dinero(c.total)}` + (c.pagado ? ` − abonado ${dinero(c.pagado)}` : '')), h('strong', {}, dinero(c.saldo)))),
        h('div', { class: 'row between' }, h('strong', {}, 'Debe de servicios'), h('strong', {}, dinero(total)))), form);
    dlg.append(cuerpo);
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); cerrar(); });
    document.body.append(dlg);
    calcular(); dlg.showModal(); monto.focus(); monto.select();
  }
  async function borrarPagoServ(g) {
    if (!confirm(`¿Borrar el pago de servicios de ${dinero(g.monto)} del ${fechaDia(g.fecha)}?`)) return false;
    await q(sb.from('servicio_pagos').delete().eq('grupo', g.grupo));
    return true;
  }

  // Sección en la página del inquilino (administración).
  function seccionServiciosAdm(inq, cobros, pagosServ, urls) {
    if (!configServ(inq).length && !cobros.length) return null;
    const pend = deudasServicios(cobros, pagosServ), total = totalServ(pend);
    const borrar = (g) => h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => { e.target.disabled = true; try { if (await borrarPagoServ(g)) render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); } e.target.disabled = false; } }, 'Borrar');
    return h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, 'Servicios compartidos'), h('span', { style: 'font-weight:700;font-size:18px' }, pend.length ? dinero(total) : 'Al corriente')),
      h('p', { class: 'muted small', style: 'margin:0 0 6px' }, configServ(inq).length ? `Paga ${textoConfigServ(inq)} de los recibos. ` : '', h('a', { href: '#servicios' }, 'Dividir un recibo')),
      pend.length ? h('div', { class: 'lista' }, pend.map((c) => h('div', { class: 'row between' },
        h('div', {}, h('div', {}, cobroTexto(c, 'es')), h('div', { class: 'muted small' }, `${pctTexto(c.porcentaje)} de ${dinero(c.total)} · vence el ${fechaDia(c.vence)}` + (c.pagado ? ` · abonado ${dinero(c.pagado)}` : ''),
          urls[c.recibo] ? [' · ', h('a', { href: urls[c.recibo], target: '_blank', rel: 'noopener noreferrer' }, 'ver recibo')] : null)),
        h('span', { class: c.atrasado ? 'pill urgente' : 'pill en_proceso' }, dinero(c.saldo))))) : null,
      pend.length ? h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn chico', type: 'button', onclick: () => dialogoPagoServicios(inq, cobros, pagosServ) }, 'Registrar pago de servicios')) : null,
      pagosServ.length ? h('div', { style: 'margin-top:12px' }, h('div', { class: 'muted small', style: 'font-weight:600' }, 'Pagos de servicios'),
        h('div', { class: 'lista' }, gruposServ(pagosServ).map((g) => h('div', { class: 'row between' },
          h('div', {}, h('div', {}, `Pago del ${fechaDia(g.fecha)}` + (g.nota ? ` · ${g.nota}` : '')),
            h('div', { class: 'muted small' }, g.filas.map((f) => { const c = cobros.find((x) => x.id === f.cobro_id); return c ? nombreServ(c.servicio, 'es') + ' ' + new Date(c.periodo + 'T12:00:00').toLocaleDateString('es-MX', { month: 'short' }) : ''; }).filter(Boolean).join(', ')),
            h('div', { class: 'row', style: 'gap:14px' }, botonReciboServ(g, inq, cobros, pagosServ, 'Recibo PDF'), borrar(g))),
          h('span', {}, dinero(g.monto)))))) : null);
  }

  // Página: dividir un recibo y ver los recibos divididos.
  async function admServicios(vigente) {
    pinta(paginaAdmin('servicios', h('p', { class: 'cargando' }, 'Cargando…')));
    const [inqs, props, rc, pagosServ] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('activo', true).order('nombre')),
      listaPropiedades(),
      sb.from('servicio_cobros').select('*').order('creado', { ascending: false }).limit(400),
      opcional(sb.from('servicio_pagos').select('*')),
    ]);
    if (!vigente()) return;
    if (rc.error) {
      const falta = /PGRST205|42P01|PGRST200/.test(rc.error.code || '') || /servicio_cobros/.test(rc.error.message || '');
      pinta(paginaAdmin('servicios', h('h1', {}, 'Servicios compartidos'), aviso(falta ? 'Falta un paso: corre el archivo supabase/servicios.sql en Supabase (ver GUIA.md).' : 'No se pudo cargar.', true), falta ? null : detalle(rc.error)));
      return;
    }
    const cobros = rc.data || [];
    const urls = await enlacesServ(cobros.slice(0, 120));
    if (!vigente()) return;
    const porInq = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const nombreProp = (id) => props.find((p) => p.id === id)?.nombre || '—';

    // --- Formulario ---
    const ant = new Date(mesActual() + 'T12:00:00'); ant.setMonth(ant.getMonth() - 1);
    const prop = h('select', { required: true }, h('option', { value: '' }, '— Elige la propiedad —'),
      props.map((p) => h('option', { value: String(p.id) }, p.nombre + (inqs.some((i) => i.propiedad_id === p.id && configServ(i).length) ? ' ·  comparte servicios' : ''))));
    const serv = h('select', {}, Object.keys(SERVICIOS).map((k) => h('option', { value: k }, nombreServ(k, 'es'))));
    const mesI = h('input', { type: 'month', required: true, value: `${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, '0')}` });
    const total = h('input', { type: 'number', min: '0.01', step: '0.01', inputmode: 'decimal', required: true, placeholder: '0.00' });
    const vence = h('input', { type: 'date', required: true, value: sumaDias(hoyISO(), 14), min: hoyISO() });
    const archivo = h('input', { type: 'file', accept: 'application/pdf,image/*' });
    const nota = h('input', { type: 'text', maxlength: '500', placeholder: 'Ej.: periodo 10 oct – 9 nov (opcional)' });
    const aGastos = h('input', { type: 'checkbox', checked: true, style: 'width:20px;height:20px' });
    const zonaInq = h('div', { class: 'stack', style: 'gap:8px' });
    const vista = h('div', { class: 'stack', style: 'gap:4px' });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Dividir y cobrar');
    let filasInq = [];
    const armarInq = () => {
      const suyos = inqs.filter((i) => String(i.propiedad_id) === prop.value);
      filasInq = suyos.map((i) => {
        const pct = +((i.servicios || {})[serv.value] || 0);
        const chk = h('input', { type: 'checkbox', checked: pct > 0, style: 'width:20px;height:20px' });
        const pctI = h('input', { type: 'number', min: '0', max: '100', step: '0.01', value: String(pct > 0 ? pct : 50), style: 'width:90px', 'aria-label': `Porcentaje de ${i.nombre}` });
        chk.addEventListener('change', calcular); pctI.addEventListener('input', calcular);
        return { inq: i, chk, pctI, nodo: h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, h('label', { class: 'row', style: 'gap:8px;font-weight:500;flex:1;min-width:180px' }, chk, i.nombre + (i.unidad ? ` (unidad ${i.unidad})` : '')),
          h('span', { class: 'row', style: 'gap:6px' }, pctI, '%')) };
      });
      zonaInq.replaceChildren(...(!prop.value ? [h('div', { class: 'muted small' }, 'Elige la propiedad para ver sus inquilinos.')]
        : filasInq.length ? [h('div', { class: 'muted small', style: 'font-weight:600' }, 'Quién paga y qué porcentaje del recibo'), ...filasInq.map((x) => x.nodo)]
          : [h('div', { class: 'muted small' }, 'Esta propiedad no tiene inquilinos activos.')]));
      calcular();
    };
    function calcular() {
      const t0 = r2(+total.value || 0);
      const partes = filasInq.filter((x) => x.chk.checked).map((x) => ({ inq: x.inq, pct: r2(+x.pctI.value || 0), monto: r2(t0 * (+x.pctI.value || 0) / 100) }));
      const sumaPct = r2(partes.reduce((a, x) => a + x.pct, 0)), mia = r2(t0 - partes.reduce((a, x) => a + x.monto, 0));
      vista.replaceChildren(...(t0 > 0 && partes.length ? [h('div', { class: 'muted small', style: 'font-weight:600' }, 'Así queda:'),
        ...partes.map((x) => h('div', { class: 'row between small' }, h('span', {}, `${x.inq.nombre} paga ${pctTexto(x.pct)}`), h('strong', {}, dinero(x.monto)))),
        h('div', { class: 'row between small' }, h('span', {}, `${C.empresa || 'Tú'} paga ${pctTexto(Math.max(0, 100 - sumaPct))}`), h('strong', {}, dinero(Math.max(0, mia)))),
        sumaPct > 100 ? h('div', { class: 'small', style: 'color:var(--bad);font-weight:600' }, 'Los porcentajes suman más de 100%.') : null] : []).filter(Boolean));
      return { t0, partes, sumaPct, mia };
    }
    prop.addEventListener('change', armarInq); serv.addEventListener('change', armarInq); total.addEventListener('input', calcular);
    armarInq();
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const { t0, partes, sumaPct, mia } = calcular();
      if (!(t0 > 0)) { msg.append(aviso('Escribe el total del recibo.', true)); return; }
      if (!partes.length) { msg.append(aviso('Marca al menos un inquilino que paga parte de este recibo.', true)); return; }
      if (partes.some((x) => !(x.pct > 0) || x.pct > 100) || sumaPct > 100) { msg.append(aviso('Revisa los porcentajes: cada uno entre 1 y 100, y juntos no más de 100%.', true)); return; }
      const f = archivo.files[0];
      if (f && f.size > 10 * 1024 * 1024) { msg.append(aviso('El archivo pesa más de 10 MB.', true)); return; }
      const periodo = mesI.value + '-01';
      const repetido = cobros.some((c) => c.propiedad_id === +prop.value && c.servicio === serv.value && c.periodo === periodo);
      if (repetido && !confirm(`Ya dividiste un recibo de ${nombreServ(serv.value, 'es').toLowerCase()} de ${nombreMes(periodo)} para esta propiedad. ¿Agregar otro?`)) return;
      boton.disabled = true; boton.textContent = 'Guardando…';
      const grupo = crypto.randomUUID();
      let ruta = null, gasto = null;
      try {
        if (f) {
          const esFoto = /^image\//.test(f.type) && !/heic|heif/.test(f.type);
          const cuerpo = esFoto ? await achicarFoto(f, 2000) : f;
          const ext = esFoto ? 'jpg' : ((f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf');
          ruta = `${grupo}/${crypto.randomUUID()}.${ext}`;
          await q(sb.storage.from('servicios').upload(ruta, cuerpo, { contentType: esFoto ? 'image/jpeg' : (f.type || 'application/pdf') }));
        }
        if (aGastos.checked && mia > 0.005) {
          gasto = await q(sb.from('gastos').insert({ propiedad_id: +prop.value, fecha: hoyISO(), categoria: 'servicios', monto: mia,
            descripcion: `${cobroTexto({ servicio: serv.value, periodo }, 'es')} · mi parte (recibo ${dinero(t0)})` }).select().single());
        }
        await q(sb.from('servicio_cobros').insert(partes.map((x) => ({ inquilino_id: x.inq.id, propiedad_id: +prop.value, servicio: serv.value, periodo, total: t0, porcentaje: x.pct, monto: x.monto,
          vence: vence.value, recibo: ruta, nota: nota.value.trim(), grupo, gasto_id: gasto ? gasto.id : null }))));
        // Guarda el porcentaje en el inquilino para la próxima vez.
        for (const x of partes) {
          const actual = { ...(x.inq.servicios || {}) };
          if (+actual[serv.value] !== x.pct && serv.value !== 'otro') { actual[serv.value] = x.pct; await sb.from('inquilinos').update({ servicios: actual }).eq('id', x.inq.id); }
        }
        sessionStorage.setItem('arso-serv-ok', `Listo. Se cobró ${partes.map((x) => `${dinero(x.monto)} a ${x.inq.nombre}`).join(', ')}` + (gasto ? ` y tu parte (${dinero(mia)}) quedó en Gastos.` : '.') + ' Le llega un aviso por correo.');
        render();
      } catch (err) {
        console.error(err);
        if (gasto) await sb.from('gastos').delete().eq('id', gasto.id);
        if (ruta) await sb.storage.from('servicios').remove([ruta]);
        boton.disabled = false; boton.textContent = 'Dividir y cobrar';
        msg.append(aviso('No se pudo guardar. Inténtalo otra vez.', true), detalle(err));
      }
    } },
      h('h2', { style: 'margin:0' }, 'Dividir un recibo'),
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px' },
        h('label', { class: 'campo' }, 'Propiedad', prop), h('label', { class: 'campo' }, 'Servicio', serv), h('label', { class: 'campo' }, 'Mes del recibo', mesI),
        h('label', { class: 'campo' }, 'Total del recibo ($)', total), h('label', { class: 'campo' }, 'El inquilino paga antes del', vence),
        h('label', { class: 'campo' }, 'Foto o PDF del recibo (opcional)', archivo)),
      zonaInq, vista,
      h('label', { class: 'campo' }, 'Nota (opcional, la ve el inquilino)', nota),
      h('label', { class: 'row', style: 'gap:10px;font-weight:500' }, aGastos, 'Anotar mi parte en Gastos (categoría Servicios)'),
      h('div', { class: 'row' }, boton), msg);

    // --- Lo que deben y recibos divididos ---
    const deben = inqs.map((i) => { const mios = cobros.filter((c) => c.inquilino_id === i.id), pp = pagosServ.filter((p) => p.inquilino_id === i.id); return { i, mios, pp, pend: deudasServicios(mios, pp) }; }).filter((x) => x.pend.length);
    const grupos = [];
    for (const c of cobros) { let g = grupos.find((x) => x.grupo === c.grupo); if (!g) { g = { grupo: c.grupo, filas: [] }; grupos.push(g); } g.filas.push(c); }
    const pagadoDe = (c) => r2(pagosServ.filter((p) => p.cobro_id === c.id).reduce((a, p) => a + (+p.monto || 0), 0));
    const tarjetaGrupo = (g) => {
      const c0 = g.filas[0], partesInq = r2(g.filas.reduce((a, c) => a + +c.monto, 0)), conPagos = g.filas.some((c) => pagadoDe(c) > 0);
      const borrar = h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async () => {
        if (conPagos) { alert('Este recibo ya tiene pagos registrados. Primero borra esos pagos en la página del inquilino.'); return; }
        if (!confirm(`¿Borrar el recibo de ${cobroTexto(c0, 'es').toLowerCase()} (${dinero(c0.total)})? Se quita el cobro a los inquilinos` + (c0.gasto_id ? ' y tu parte de Gastos.' : '.'))) return;
        borrar.disabled = true;
        try {
          await q(sb.from('servicio_cobros').delete().eq('grupo', g.grupo));
          const gastos = [...new Set(g.filas.map((c) => c.gasto_id).filter(Boolean))];
          if (gastos.length) await q(sb.from('gastos').delete().in('id', gastos));
          if (c0.recibo) { const { error } = await sb.storage.from('servicios').remove([c0.recibo]); if (error) console.error(error); }
          render();
        } catch (err) { console.error(err); borrar.disabled = false; alert('No se pudo borrar.'); }
      } }, 'Borrar');
      return h('div', { class: 'stack', style: 'gap:4px;padding:12px 0' },
        h('div', { class: 'row between', style: 'align-items:flex-start' },
          h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, `${cobroTexto(c0, 'es')} · ${dinero(c0.total)}`),
            h('div', { class: 'muted small' }, `${nombreProp(c0.propiedad_id)} · cobrado el ${fecha(c0.creado)} · vence el ${fechaDia(c0.vence)}` + (c0.nota ? ` · ${c0.nota}` : ''))),
          h('div', { class: 'row', style: 'gap:12px' }, urls[c0.recibo] ? h('a', { class: 'small', href: urls[c0.recibo], target: '_blank', rel: 'noopener noreferrer' }, 'Ver recibo') : null, borrar)),
        g.filas.map((c) => { const pg = pagadoDe(c), falta = r2(+c.monto - pg); return h('div', { class: 'row between small' },
          h('span', {}, porInq[c.inquilino_id] ? h('a', { href: '#inquilino/' + c.inquilino_id }, porInq[c.inquilino_id].nombre) : 'Inquilino anterior', ` · ${pctTexto(c.porcentaje)} · ${dinero(c.monto)}`),
          h('span', { class: 'pill ' + (falta <= 0.005 ? 'pagado' : c.vence < hoyISO() ? 'urgente' : 'en_proceso') }, falta <= 0.005 ? 'Pagado' : pg > 0 ? `Faltan ${dinero(falta)}` : c.vence < hoyISO() ? 'Atrasado' : 'Pendiente')); }),
        h('div', { class: 'row between small muted' }, h('span', {}, `Tu parte · ${pctTexto(Math.max(0, 100 - g.filas.reduce((a, c) => a + +c.porcentaje, 0)))}` + (c0.gasto_id ? ' · en Gastos' : '')), h('span', {}, dinero(Math.max(0, r2(+c0.total - partesInq))))));
    };
    const ok = sessionStorage.getItem('arso-serv-ok'); sessionStorage.removeItem('arso-serv-ok');
    pinta(paginaAdmin('servicios',
      h('h1', {}, 'Servicios compartidos'),
      h('p', { class: 'muted', style: 'margin:0' }, 'Cuando llegue un recibo de agua, luz o gas, escribe el total aquí. El portal le cobra a cada inquilino su parte (le llega por correo y la ve en su portal) y tu parte se anota en Gastos. El porcentaje de cada inquilino se guarda para la próxima vez.'),
      ok ? aviso(ok) : null,
      form,
      deben.length ? h('section', { class: 'card' }, h('h2', {}, 'Deben de servicios'),
        h('div', { class: 'lista' }, deben.map((x) => h('div', { class: 'row between' },
          h('div', {}, h('a', { href: '#inquilino/' + x.i.id, style: 'font-weight:600' }, x.i.nombre), h('div', { class: 'muted small' }, `${x.i.propiedad || ''} · ${x.pend.map((c) => cobroTexto(c, 'es')).join(', ')}`)),
          h('div', { class: 'row', style: 'gap:12px' }, h('strong', { style: x.pend.some((c) => c.atrasado) ? 'color:var(--bad)' : '' }, dinero(totalServ(x.pend))),
            h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: () => dialogoPagoServicios(x.i, x.mios, x.pp) }, 'Registrar pago')))))) : null,
      h('section', { class: 'card' }, h('h2', {}, 'Recibos divididos'),
        h('div', { class: 'lista' }, grupos.length ? grupos.slice(0, 60).map(tarjetaGrupo) : h('div', { class: 'muted' }, 'Todavía no has dividido ningún recibo.')))));
  }

  // ---------- Solicitudes (administración) ----------
  const ESTADOS_SOL = { nueva: ['Nueva', 'nuevo'], revisando: ['Revisando', 'en_proceso'], aprobada: ['Aprobada', 'pagado'], rechazada: ['Rechazada', 'urgente'] };
  const enlacePublico = (id) => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}rentas/${id ? '?u=' + id : ''}`;
  async function copiar(texto, boton) {
    try { await navigator.clipboard.writeText(texto); const antes = boton.textContent; boton.textContent = '¡Copiado!'; setTimeout(() => { boton.textContent = antes; }, 1500); }
    catch { prompt('Copia este enlace:', texto); }
  }
  async function admSolicitudes(vigente) {
    pinta(paginaAdmin('solicitudes', h('p', { class: 'cargando' }, 'Cargando…')));
    const [vacs, sols, props] = await Promise.all([
      opcional(sb.from('vacantes').select('*').order('activa', { ascending: false }).order('creado', { ascending: false })),
      opcional(sb.from('solicitudes').select('id,nombre,unidad_texto,ingreso_mensual,ocupantes,estado,creado,telefono').order('creado', { ascending: false }).limit(200)),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    const campo = (etq, el) => h('label', { class: 'campo' }, etq, el);
    function formVacante(v) {
      const g = {
        propiedad_id: h('select', {}, h('option', { value: '' }, '— Propiedad (opcional) —'), props.map((p) => h('option', { value: String(p.id), selected: v?.propiedad_id === p.id }, p.nombre))),
        unidad: h('input', { type: 'text', maxlength: '20', value: v?.unidad || '', placeholder: 'Ej.: 2 (opcional)' }),
        titulo: h('input', { type: 'text', required: true, maxlength: '200', value: v?.titulo || '', placeholder: 'Ej.: 2 recámaras cerca de la U of A' }),
        renta: h('input', { type: 'number', min: '0', step: '0.01', value: v?.renta ?? '' }),
        detalles: h('input', { type: 'text', maxlength: '200', value: v?.detalles || '', placeholder: 'Ej.: lavadora y secadora · A/C · patio' }),
        recamaras: h('input', { type: 'number', min: '0', max: '20', step: '0.5', value: v?.recamaras ?? '' }),
        banos: h('input', { type: 'number', min: '0', max: '20', step: '0.5', value: v?.banos ?? '' }),
        pies2: h('input', { type: 'number', min: '1', max: '99999', step: '1', value: v?.pies2 ?? '', placeholder: 'Opcional' }),
        mascotas: h('select', {}, [['', '— No decir —'], ['si', 'Se aceptan'], ['no', 'No se aceptan'], ['preguntar', 'Que pregunten']].map(([k, txt]) => h('option', { value: k, selected: (v?.mascotas || '') === k }, txt))),
        zona: h('input', { type: 'text', maxlength: '200', value: v?.zona || '', placeholder: 'Ej.: N Campbell Ave y E Speedway, Tucson, AZ 85719' }),
        disponible: h('input', { type: 'date', value: v?.disponible || '' }),
        descripcion: h('textarea', { maxlength: '2000', style: 'min-height:80px' }, v?.descripcion || ''),
      };
      const autoTitulo = () => { const p = props.find((x) => String(x.id) === g.propiedad_id.value); if (p && (!g.titulo.value || g.titulo.dataset.auto)) { g.titulo.value = p.nombre + (g.unidad.value.trim() ? ` · Unidad ${g.unidad.value.trim()}` : ''); g.titulo.dataset.auto = '1'; } };
      g.propiedad_id.addEventListener('change', autoTitulo); g.unidad.addEventListener('input', autoTitulo);
      g.titulo.addEventListener('input', () => { delete g.titulo.dataset.auto; });
      // Fotos: las que ya tiene (rutas) y las nuevas por subir (archivos). La primera es la portada.
      let fotos = (v?.fotos || []).map((ruta) => ({ ruta }));
      const quitadas = [];
      const cajaFotos = h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' });
      const pintarFotos = () => cajaFotos.replaceChildren(...fotos.map((x, k) => {
        const src = x.ruta ? urlFoto(x.ruta) : (x.url ||= URL.createObjectURL(x.archivo));
        const mini = (txt, etq, fn, dis) => h('button', { type: 'button', class: 'btn claro chico', style: 'width:auto;padding:2px 8px;min-height:28px', 'aria-label': etq, disabled: dis, onclick: fn }, txt);
        return h('div', { class: 'stack', style: 'gap:4px;width:120px' },
          h('img', { src, alt: '', style: 'width:120px;height:90px;object-fit:cover;border-radius:8px;display:block' + (k === 0 ? ';outline:3px solid #3B7A44' : '') }),
          h('div', { class: 'row', style: 'gap:4px;justify-content:space-between' },
            mini('‹', 'Mover a la izquierda', () => { [fotos[k - 1], fotos[k]] = [fotos[k], fotos[k - 1]]; pintarFotos(); }, k === 0),
            mini('✕', 'Quitar foto', () => { const [x2] = fotos.splice(k, 1); if (x2.ruta) quitadas.push(x2.ruta); pintarFotos(); }),
            mini('›', 'Mover a la derecha', () => { [fotos[k + 1], fotos[k]] = [fotos[k], fotos[k + 1]]; pintarFotos(); }, k === fotos.length - 1)),
          k === 0 ? h('div', { class: 'muted small', style: 'text-align:center' }, 'Portada') : null);
      }));
      const elegirFotos = h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: () => {
        const nuevas = [...elegirFotos.files].slice(0, Math.max(0, 20 - fotos.length)).map((archivo) => ({ archivo }));
        fotos = fotos.concat(nuevas); elegirFotos.value = ''; pintarFotos();
      } });
      pintarFotos();
      const msg = h('div');
      const boton = h('button', { class: 'btn chico', type: 'submit' }, v ? 'Guardar cambios' : 'Publicar unidad');
      return h('form', { class: 'stack', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren(); boton.disabled = true;
        const datos = { propiedad_id: g.propiedad_id.value ? +g.propiedad_id.value : null, unidad: g.unidad.value.trim(), titulo: g.titulo.value.trim(),
          renta: g.renta.value === '' ? null : +g.renta.value, detalles: g.detalles.value.trim(), disponible: g.disponible.value || null, descripcion: g.descripcion.value.trim(),
          recamaras: g.recamaras.value === '' ? null : +g.recamaras.value, banos: g.banos.value === '' ? null : +g.banos.value, pies2: g.pies2.value === '' ? null : Math.round(+g.pies2.value),
          mascotas: g.mascotas.value, zona: g.zona.value.trim() };
        try {
          const nuevas = fotos.filter((x) => !x.ruta);
          for (let k = 0; k < nuevas.length; k++) {
            boton.textContent = `Subiendo fotos (${k + 1} de ${nuevas.length})…`;
            const blob = await achicarFoto(nuevas[k].archivo);
            const ruta = `${crypto.randomUUID()}.jpg`;
            const { error } = await sb.storage.from('vacantes').upload(ruta, blob, { contentType: 'image/jpeg', upsert: false });
            if (error) throw error;
            nuevas[k].ruta = ruta;
          }
          if (fotos.length || v?.fotos?.length) datos.fotos = fotos.map((x) => x.ruta);
          const guardar = (d) => (v ? sb.from('vacantes').update(d).eq('id', v.id) : sb.from('vacantes').insert(d));
          let res = await guardar(datos);
          if (res.error && /PGRST204|42703/.test(res.error.code || '')) {   // falta correr solicitudes.sql otra vez: guarda sin los datos nuevos
            const { recamaras, banos, pies2, mascotas, zona, ...viejos } = datos;
            res = await guardar(viejos);
            if (!res.error) alert('Se guardó, pero sin recámaras, baños, pies², mascotas ni mapa: corre otra vez supabase/solicitudes.sql en Supabase.');
          }
          if (res.error) throw res.error;
          if (quitadas.length) await sb.storage.from('vacantes').remove(quitadas);
          render();
        }
        catch (err) { console.error(err); boton.disabled = false; boton.textContent = v ? 'Guardar cambios' : 'Publicar unidad';
          msg.append(aviso(/PGRST205|42P01|PGRST204|42703/.test(err.code || '') || /bucket/i.test(err.message || '') ? 'Falta un paso: corre otra vez supabase/solicitudes.sql en Supabase.' : 'No se pudo guardar.', true), detalle(err)); }
      } },
        h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(220px,1fr))' }, campo('Propiedad', g.propiedad_id), campo('Unidad', g.unidad), campo('Título que verán', g.titulo),
          campo('Renta mensual ($)', g.renta), campo('Disponible desde', g.disponible), campo('Recámaras', g.recamaras), campo('Baños', g.banos), campo('Pies cuadrados (ft²)', g.pies2),
          campo('Mascotas', g.mascotas), campo('Extras', g.detalles)),
        campo('Ubicación para el mapa (opcional)', g.zona),
        h('p', { class: 'muted small', style: 'margin:-8px 0 0' }, 'Se muestra un mapa de esa zona. Si no quieres que se vea la dirección exacta, escribe solo la calle y la esquina o el código postal.'),
        campo('Descripción (opcional)', g.descripcion),
        h('div', { class: 'stack', style: 'gap:8px' }, h('div', { style: 'font-weight:600' }, 'Fotos'), cajaFotos,
          h('label', { class: 'campo' }, h('span', { class: 'muted small' }, 'Agregar fotos (puedes elegir varias; la primera es la portada; máximo 20)'), elegirFotos)),
        h('div', { class: 'row' }, boton), msg);
    }
    const filaVac = (v) => {
      const caja = h('div', { style: 'padding:12px 0;border-bottom:1px solid var(--linea, #E5E2DA)' });
      const copiarBtn = h('button', { class: 'link small', type: 'button', onclick: () => copiar(enlacePublico(v.id), copiarBtn) }, 'Copiar enlace');
      const ver = () => caja.replaceChildren(h('div', { class: 'row between', style: 'align-items:flex-start;gap:12px' },
        (v.fotos || []).length ? h('img', { src: urlFoto(v.fotos[0]), alt: '', style: 'width:72px;height:54px;object-fit:cover;border-radius:6px;flex:none' }) : null,
        h('div', { style: 'min-width:0;flex:1' }, h('div', { style: 'font-weight:600' }, v.titulo, ' ', h('span', { class: 'pill ' + (v.activa ? 'pagado' : 'nuevo') }, v.activa ? 'Publicada' : 'Oculta')),
          h('div', { class: 'muted small' }, [v.renta ? dinero(v.renta) + '/mes' : '', v.recamaras != null ? `${+v.recamaras} rec.` : '', v.banos != null ? `${+v.banos} baño${+v.banos === 1 ? '' : 's'}` : '', v.detalles, v.disponible ? 'desde el ' + fechaDia(v.disponible) : '', (v.fotos || []).length ? `${v.fotos.length} foto${v.fotos.length === 1 ? '' : 's'}` : 'sin fotos'].filter(Boolean).join(' · '))),
        h('div', { class: 'row', style: 'gap:14px;flex-wrap:wrap;justify-content:flex-end' }, v.activa ? copiarBtn : null,
          h('button', { class: 'link small', type: 'button', onclick: () => caja.replaceChildren(formVacante(v), h('button', { class: 'link small', type: 'button', onclick: ver }, 'Cancelar')) }, 'Editar'),
          h('button', { class: 'link small', type: 'button', onclick: async () => { await q(sb.from('vacantes').update({ activa: !v.activa }).eq('id', v.id)); render(); } }, v.activa ? 'Ocultar' : 'Publicar'),
          h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async () => { if (!confirm(`¿Borrar "${v.titulo}"? Las solicitudes que ya llegaron no se borran.`)) return; await q(sb.from('vacantes').delete().eq('id', v.id)); if ((v.fotos || []).length) await sb.storage.from('vacantes').remove(v.fotos); render(); } }, 'Borrar'))));
      ver(); return caja;
    };
    const copiarGeneral = h('button', { class: 'btn chico claro', type: 'button', onclick: () => copiar(enlacePublico(), copiarGeneral) }, 'Copiar enlace de solicitudes');
    const nuevas = sols.filter((x) => x.estado === 'nueva').length;
    pinta(paginaAdmin('solicitudes',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h1', {}, 'Solicitudes de renta'), h('div', { class: 'row', style: 'gap:12px' }, copiarGeneral, h('a', { href: '#solicitud', target: '_blank', rel: 'noopener' }, 'Ver la página pública'))),
      h('p', { class: 'muted', style: 'margin:0' }, `Comparte el enlace ${enlacePublico()} en Facebook, Zillow, Craigslist o WhatsApp. Quien quiera rentar llena la solicitud ahí, sin crear cuenta.`),
      h('section', { class: 'card' }, h('h2', {}, 'Unidades disponibles'),
        vacs.length ? h('div', {}, vacs.map(filaVac)) : h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay unidades publicadas.'),
        h('details', { style: 'margin-top:12px' }, h('summary', { style: 'font-weight:600;cursor:pointer;min-height:32px' }, '+ Agregar unidad disponible'), h('div', { style: 'margin-top:12px' }, formVacante(null)))),
      h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 4px' }, `Solicitudes recibidas${nuevas ? ` · ${nuevas} nueva${nuevas === 1 ? '' : 's'}` : ''}`),
        sols.length ? h('div', { class: 'tabla-box' }, h('table', {},
          h('thead', {}, h('tr', {}, ['Fecha', 'Nombre', 'Unidad', 'Ingreso/mes', 'Personas', 'Estado'].map((x, k) => h('th', { scope: 'col', class: k === 3 || k === 4 ? 'num' : null }, x)))),
          h('tbody', {}, sols.map((x) => h('tr', {}, h('td', {}, fecha(x.creado)), h('td', {}, h('a', { href: '#solicitud-ver/' + x.id }, x.nombre), x.revision_desalojo === 'encontrado' || x.desalojo_previo ? h('span', { class: 'pill urgente', style: 'margin-left:8px' }, 'Desalojo') : x.revision_desalojo === 'limpio' ? h('span', { class: 'pill terminado', style: 'margin-left:8px' }, 'Sin desalojos') : null), h('td', {}, x.unidad_texto || '—'),
            h('td', { class: 'num' }, x.ingreso_mensual != null ? dinero(x.ingreso_mensual) : '—'), h('td', { class: 'num' }, x.ocupantes ?? '—'),
            h('td', {}, h('span', { class: 'pill ' + ESTADOS_SOL[x.estado][1] }, ESTADOS_SOL[x.estado][0])))))))
          : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, 'Todavía no llega ninguna solicitud.'))));
  }

  // ---------- Historial de desalojos de un solicitante ----------
  const CORTES = [
    ['Cortes de Arizona (búsqueda estatal)', 'https://apps.azcourts.gov/publicaccess/', 'Busca por nombre. Cubre la mayoría de las cortes del estado.'],
    ['Justice Court del condado de Pima', 'https://www.jp.pima.gov/', 'Tucson y Pima. Busca en "Find My Case".'],
    ['Justice Courts del condado de Maricopa', 'https://www.justicecourts.maricopa.gov/FindACase/CaseSearch', 'Phoenix y Maricopa.'],
  ];
  function seccionDesalojos(sol) {
    const msg = h('span', { class: 'muted small', role: 'status' });
    const copiar2 = (texto, etq) => { const b = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => copiar(texto, b) }, etq); return b; };
    const resp = sol.desalojo_previo === true ? h('div', { class: 'aviso error' }, h('strong', {}, 'Dice que SÍ ha tenido un desalojo. '), sol.desalojo_explicacion || '(no explicó)')
      : sol.desalojo_previo === false ? h('div', { class: 'aviso' }, 'Dice que NO ha tenido desalojos en los últimos 7 años.')
      : h('div', { class: 'muted small' }, 'Esta solicitud no tiene la pregunta de desalojos.');
    const opciones = [['', 'Todavía no reviso'], ['limpio', 'No encontré desalojos'], ['encontrado', 'Encontré un desalojo']];
    const radios = opciones.map(([v, txt]) => h('label', { class: 'row', style: 'gap:8px;font-weight:500;min-height:36px' },
      h('input', { type: 'radio', name: 'revision-desalojo', value: v, checked: (sol.revision_desalojo || '') === v, style: 'width:18px;height:18px' }), txt));
    const nota = h('textarea', { maxlength: '2000', rows: '2', placeholder: 'Ej.: Busqué en Pima y en la estatal: sin casos. / Caso CV2023-1234, 2023, pagado.' }, sol.revision_nota || '');
    const guardar = h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: async () => {
      guardar.disabled = true; msg.textContent = '';
      const v = (radios.map((r) => r.querySelector('input')).find((i) => i.checked) || {}).value || '';
      try {
        await q(sb.from('solicitudes').update({ revision_desalojo: v, revision_nota: nota.value.trim(), revision_fecha: v ? hoyISO() : null }).eq('id', sol.id));
        Object.assign(sol, { revision_desalojo: v }); msg.textContent = 'Guardado ✓';
      } catch (e) { console.error(e); msg.textContent = /PGRST204|42703/.test(e.code || '') ? 'Falta correr supabase/solicitudes.sql otra vez en Supabase.' : 'No se pudo guardar.'; }
      guardar.disabled = false;
    } }, 'Guardar revisión');
    return h('section', { class: 'card stack', style: 'gap:10px' }, h('h2', { style: 'margin:0' }, 'Historial de desalojos'),
      resp,
      h('div', { class: 'stack', style: 'gap:6px' }, h('strong', {}, '1. Búsqueda gratis en la corte'),
        h('div', { class: 'muted small' }, 'Los desalojos en Arizona se tramitan en las Justice Courts. Copia el nombre y búscalo:'),
        h('div', {}, copiar2(sol.nombre, 'Copiar nombre')),
        CORTES.map(([nom, url, nota]) => h('div', {}, h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, nom + ' ↗'), h('div', { class: 'muted small' }, nota))),
        sol.domicilio_actual ? h('div', { class: 'muted small' }, 'Vive en: ' + sol.domicilio_actual + '. Busca también en el condado donde vive.') : null,
        h('div', { class: 'muted small' }, 'Ojo: otra persona puede tener el mismo nombre. Confirma con la dirección o con el arrendador anterior antes de decidir.')),
      h('div', { class: 'stack', style: 'gap:6px' }, h('strong', {}, '2. Reporte completo (desalojos, crédito y antecedentes)'),
        h('div', { class: 'muted small' }, 'Con TransUnion SmartMove mandas una invitación al correo del solicitante. Él autoriza el reporte y puede pagarlo. Tú recibes el resultado sin ver su SSN.'),
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('a', { class: 'btn chico claro', href: 'https://www.mysmartmove.com/', target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, 'Abrir SmartMove ↗'), copiar2(sol.email, 'Copiar su correo'))),
      h('div', { class: 'stack', style: 'gap:4px' }, h('strong', {}, '3. Anota lo que encontraste'), radios, nota,
        h('div', { class: 'row', style: 'gap:12px' }, guardar, msg),
        sol.revision_fecha ? h('div', { class: 'muted small' }, 'Revisado el ' + fechaDia(sol.revision_fecha)) : null),
      h('div', { class: 'muted small' }, 'Usa los mismos criterios con todos los solicitantes. Si rechazas a alguien por un reporte de screening (como SmartMove), la ley federal (FCRA) te pide mandarle un aviso de "adverse action"; SmartMove te da el formato.'));
  }

  async function admSolicitud(id, vigente) {
    pinta(paginaAdmin('solicitudes', h('p', { class: 'cargando' }, 'Cargando…')));
    const [sol, vacs] = await Promise.all([q(sb.from('solicitudes').select('*').eq('id', id).maybeSingle()), opcional(sb.from('vacantes').select('*'))]);
    if (!vigente()) return;
    if (!sol) { pinta(paginaAdmin('solicitudes', h('a', { href: '#solicitudes' }, '‹ Solicitudes'), aviso('No se encontró esa solicitud.', true))); return; }
    const vac = vacs.find((v) => v.id === sol.vacante_id);
    let urls = {};
    if (sol.documentos.length) {
      const { data } = await sb.storage.from('solicitudes').createSignedUrls(sol.documentos, 3600);
      urls = Object.fromEntries((data || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
    }
    if (!vigente()) return;
    const dato = (etq, val) => (val === null || val === undefined || val === '' ? null : h('div', { class: 'row between', style: 'gap:16px;align-items:flex-start' }, h('span', { class: 'muted' }, etq), h('span', { style: 'text-align:right;overflow-wrap:anywhere;white-space:pre-line' }, String(val))));
    const renta = vac?.renta ? +vac.renta : null;
    const veces = renta && sol.ingreso_mensual ? (+sol.ingreso_mensual / renta) : null;
    const cambiarEstado = async (estado) => { await q(sb.from('solicitudes').update({ estado }).eq('id', sol.id)); render(); };
    const notas = h('textarea', { maxlength: '4000', style: 'min-height:90px', placeholder: 'Notas internas: llamadas, referencias verificadas…' }, sol.notas || '');
    const notaMsg = h('span', { class: 'muted small' });
    const convertir = async () => {
      sessionStorage.setItem('arso-prefill', JSON.stringify({ nombre: sol.nombre, email: sol.email, propiedad_id: vac?.propiedad_id ?? null, unidad: vac?.unidad || '', renta: vac?.renta ?? '' }));
      if (sol.estado !== 'aprobada') await q(sb.from('solicitudes').update({ estado: 'aprobada' }).eq('id', sol.id));
      if (vac?.activa && confirm(`¿Quitar "${vac.titulo}" de las unidades disponibles?`)) await q(sb.from('vacantes').update({ activa: false }).eq('id', vac.id));
      location.hash = '#nuevo';
    };
    const borrar = async () => {
      if (!confirm(`¿Borrar la solicitud de ${sol.nombre} y sus documentos? No se puede deshacer.`)) return;
      if (sol.documentos.length) await sb.storage.from('solicitudes').remove(sol.documentos);
      await q(sb.from('solicitudes').delete().eq('id', sol.id));
      location.hash = '#solicitudes';
    };
    if (sol.estado === 'nueva') st.cuentas = null;
    if (sol.estado === 'nueva') sb.from('solicitudes').update({ estado: 'revisando' }).eq('id', sol.id).then(() => {});
    const est = sol.estado === 'nueva' ? 'revisando' : sol.estado;
    const tel = (n) => (n ? h('a', { href: 'tel:' + n.replace(/[^0-9+]/g, '') }, n) : null);
    pinta(paginaAdmin('solicitudes',
      h('a', { href: '#solicitudes' }, '‹ Solicitudes'),
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h1', {}, sol.nombre), h('span', { class: 'pill ' + ESTADOS_SOL[est][1] }, ESTADOS_SOL[est][0])),
      h('div', { class: 'muted' }, `${sol.unidad_texto || 'Sin unidad elegida'} · recibida el ${fechaHora(sol.creado)}`),
      h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' },
        h('a', { class: 'btn chico', href: 'tel:' + sol.telefono.replace(/[^0-9+]/g, '') }, 'Llamar'),
        h('a', { class: 'btn chico claro', href: `mailto:${sol.email}?subject=${encodeURIComponent('Tu solicitud de renta · Arso Group')}` }, 'Mandar correo'),
        est !== 'aprobada' ? h('button', { class: 'btn chico claro', onclick: () => cambiarEstado('aprobada') }, 'Aprobar') : null,
        est !== 'rechazada' ? h('button', { class: 'btn chico claro', onclick: () => cambiarEstado('rechazada') }, 'Rechazar') : null,
        est !== 'revisando' ? h('button', { class: 'btn chico claro', onclick: () => cambiarEstado('revisando') }, 'Volver a revisar') : null,
        h('button', { class: 'btn chico', onclick: convertir }, 'Convertir en inquilino')),
      h('div', { class: 'grid', style: 'align-items:start' },
        h('div', { class: 'stack' },
          h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Datos'),
            dato('Correo', sol.email), h('div', { class: 'row between' }, h('span', { class: 'muted' }, 'Teléfono'), tel(sol.telefono)),
            dato('Se quiere mudar', sol.mudanza ? fechaDia(sol.mudanza) : ''), dato('Personas', sol.ocupantes), dato('Mascotas', sol.mascotas || 'No'),
            dato('Idioma', sol.idioma === 'en' ? 'Inglés' : 'Español')),
          h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Empleo e ingresos'),
            dato('Empleador', sol.empleador), dato('Puesto', sol.puesto), dato('Tiempo', sol.tiempo_empleo),
            dato('Ingreso mensual', sol.ingreso_mensual != null ? dinero(sol.ingreso_mensual) : ''),
            veces ? h('div', { class: 'aviso' + (veces < 3 ? ' error' : '') }, `Gana ${veces.toFixed(1)} veces la renta (${dinero(renta)}).` + (veces < 3 ? ' Lo común es pedir al menos 3 veces.' : '')) : null),
          h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Vivienda actual'),
            dato('Dirección', sol.domicilio_actual), dato('Arrendador', sol.arrendador_actual), sol.tel_arrendador ? h('div', { class: 'row between' }, h('span', { class: 'muted' }, 'Tel. arrendador'), tel(sol.tel_arrendador)) : null,
            dato('Tiempo ahí', sol.tiempo_domicilio), dato('Por qué se muda', sol.motivo_mudanza)),
          (sol.referencias || sol.comentarios) ? h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Referencias y comentarios'),
            sol.referencias ? h('p', { style: 'margin:0;white-space:pre-line' }, sol.referencias) : null,
            sol.comentarios ? h('p', { class: 'muted', style: 'margin:0;white-space:pre-line' }, sol.comentarios) : null) : null),
        h('div', { class: 'stack' },
          seccionDesalojos(sol),
          h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Documentos'),
            sol.documentos.length ? sol.documentos.map((d) => {
              const nombre = d.split('/').pop().replace(/^\d+-/, '');
              const etq = nombre.startsWith('id-') ? 'Identificación' : nombre.startsWith('ingreso-') ? 'Comprobante de ingreso' : 'Documento';
              return h('div', { class: 'row between' }, h('div', {}, h('div', { style: 'font-weight:600' }, etq), h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, nombre.replace(/^(id|ingreso)-/, ''))),
                urls[d] ? h('a', { class: 'btn chico claro', href: urls[d], target: '_blank', rel: 'noopener noreferrer' }, 'Abrir') : h('span', { class: 'muted small' }, 'No disponible'));
            }) : h('p', { class: 'muted', style: 'margin:0' }, 'No subió documentos.'),
            h('p', { class: 'muted small', style: 'margin:0' }, 'El portal no pide SSN.')),
          h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', {}, 'Notas internas'), notas,
            h('div', { class: 'row', style: 'gap:12px' }, h('button', { class: 'btn chico', onclick: async () => { notaMsg.textContent = ''; try { await q(sb.from('solicitudes').update({ notas: notas.value.trim() }).eq('id', sol.id)); notaMsg.textContent = 'Guardado ✓'; } catch (e) { console.error(e); notaMsg.textContent = 'No se pudo guardar.'; } } }, 'Guardar notas'), notaMsg)),
          h('button', { class: 'link small', style: 'color:var(--bad);align-self:flex-start', onclick: borrar }, 'Borrar solicitud y documentos')))));
  }

  // ======================= Avisos a inquilinos =======================
  const PLANTILLAS_AVISO = [
    ['Corte de agua', 'Corte de agua', 'El [día] habrá un corte de agua de [hora] a [hora] por trabajos de reparación. Te recomendamos guardar agua. Gracias por tu paciencia.', 'Water shut-off', 'On [day] the water will be shut off from [time] to [time] for repairs. We recommend storing some water. Thank you for your patience.'],
    ['Corte de luz', 'Corte de luz', 'El [día] habrá un corte de luz de [hora] a [hora]. Gracias por tu paciencia.', 'Power outage', 'On [day] there will be a power outage from [time] to [time]. Thank you for your patience.'],
    ['Fumigación', 'Fumigación', 'El [día] a las [hora] vendrán a fumigar. Por favor guarda la comida, retira mascotas y deja libre el acceso a cocina y baños.', 'Pest control', 'On [day] at [time] pest control will treat the property. Please put food away, keep pets out and leave the kitchen and bathrooms accessible.'],
    ['Visita de mantenimiento', 'Visita de mantenimiento', 'El [día] entre [hora] y [hora] pasará un técnico a revisar [qué]. Si no vas a estar, avísanos por el portal.', 'Maintenance visit', 'On [day] between [time] and [time] a technician will check [what]. If you won\'t be home, let us know through the portal.'],
    ['Aviso general', '', '', '', ''],
  ];

  async function admAvisos(vigente) {
    pinta(paginaAdmin('avisos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [anuncios, lecturas, inqs, props] = await Promise.all([
      opcional(sb.from('anuncios').select('*').order('creado', { ascending: false }).limit(50)),
      opcional(sb.from('anuncio_lecturas').select('anuncio_id,inquilino_id,leido')),
      q(sb.from('inquilinos').select('id,nombre,propiedad,propiedad_id').eq('activo', true).order('nombre')),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    const para = (propId) => inqs.filter((i) => propId == null || i.propiedad_id === propId);
    const nombreProp = (id) => props.find((p) => p.id === id)?.nombre || 'Propiedad borrada';
    const msg = h('div');
    const destino = h('select', {}, h('option', { value: '' }, `Todos los inquilinos (${inqs.length})`),
      props.filter((p) => para(p.id).length).map((p) => h('option', { value: String(p.id) }, `${p.nombre} (${para(p.id).length})`)));
    const titulo = h('input', { type: 'text', maxlength: '150', required: true, placeholder: 'Ej.: Corte de agua el jueves' });
    const texto = h('textarea', { maxlength: '4000', required: true, style: 'min-height:110px' });
    const tituloEn = h('input', { type: 'text', maxlength: '150' });
    const textoEn = h('textarea', { maxlength: '4000', style: 'min-height:90px' });
    const ingles = h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;min-height:32px' }, 'Versión en inglés (opcional)'),
      h('div', { class: 'stack', style: 'gap:10px;margin-top:8px' }, h('label', { class: 'campo' }, 'Title', tituloEn), h('label', { class: 'campo' }, 'Message', textoEn)));
    const correo = h('input', { type: 'checkbox', checked: true, style: 'width:20px;height:20px' });
    const boton = h('button', { class: 'btn', style: 'width:auto' }, 'Mandar aviso');
    const chips = h('div', { class: 'chips' }, PLANTILLAS_AVISO.map(([etq, t1, x1, t2, x2]) => h('button', { type: 'button', class: 'chip normal', onclick: () => {
      titulo.value = t1; texto.value = x1; tituloEn.value = t2; textoEn.value = x2; ingles.open = !!t2; (t1 ? texto : titulo).focus();
    } }, etq)));
    const form = h('form', { class: 'card stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const propId = destino.value ? +destino.value : null, n = para(propId).length;
      if (/\[[^\]]+\]/.test(texto.value + titulo.value + textoEn.value + tituloEn.value)) { msg.append(aviso('Llena los espacios entre corchetes, como [día] o [hora].', true)); return; }
      if (!n) { msg.append(aviso('No hay inquilinos activos en esa propiedad.', true)); return; }
      if (!confirm(`Le vas a mandar este aviso a ${n} ${n === 1 ? 'inquilino' : 'inquilinos'}${correo.checked ? ' (en el portal y por correo)' : ' (solo en el portal)'}. ¿Mandar?`)) return;
      boton.disabled = true;
      try {
        await q(sb.from('anuncios').insert({ propiedad_id: propId, titulo: titulo.value.trim(), texto: texto.value.trim(), titulo_en: tituloEn.value.trim(), texto_en: textoEn.value.trim(), por_correo: correo.checked }));
        render();
      } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso(/anuncios|PGRST205|42P01/.test(JSON.stringify(err) + err) ? 'Falta correr supabase/mantenimiento.sql en Supabase.' : 'No se pudo mandar.', true)); }
    } },
      h('h2', { style: 'margin:0' }, 'Mandar un aviso'), chips,
      h('label', { class: 'campo' }, 'Para', destino), h('label', { class: 'campo' }, 'Título', titulo), h('label', { class: 'campo' }, 'Mensaje', texto), ingles,
      h('label', { class: 'row', style: 'gap:10px;font-weight:500' }, correo, 'También mandarlo por correo'),
      h('div', {}, boton), msg);

    const tarjeta = (a) => {
      const dest = para(a.propiedad_id);
      const leyeron = new Set(lecturas.filter((l) => l.anuncio_id === a.id).map((l) => l.inquilino_id));
      const si = dest.filter((i) => leyeron.has(i.id)), no = dest.filter((i) => !leyeron.has(i.id));
      return h('section', { class: 'card stack', style: 'gap:6px' },
        h('div', { class: 'row between', style: 'align-items:flex-start;gap:12px' },
          h('div', {}, h('div', { style: 'font-weight:600;font-size:17px' }, a.titulo), h('div', { class: 'muted small' }, `${a.propiedad_id == null ? 'Todos' : nombreProp(a.propiedad_id)} · ${fechaHora(a.creado)}${a.por_correo ? (a.enviados ? ` · correo a ${a.enviados}` : ' · por correo') : ''}`)),
          h('span', { class: 'pill ' + (no.length ? 'en_proceso' : 'terminado') }, `Leído ${si.length} de ${dest.length}`)),
        h('div', { style: 'white-space:pre-wrap' }, a.texto),
        h('details', {}, h('summary', { class: 'small', style: 'cursor:pointer' }, 'Quién lo leyó'),
          h('div', { class: 'small', style: 'margin-top:6px' }, si.length ? '✓ ' + si.map((i) => i.nombre).join(', ') : 'Nadie todavía.'),
          no.length ? h('div', { class: 'small muted' }, 'Falta: ' + no.map((i) => i.nombre).join(', ')) : null),
        h('div', {}, h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
          if (!confirm('¿Borrar este aviso? Los inquilinos dejarán de verlo en el portal.')) return; e.target.disabled = true;
          try { await q(sb.from('anuncios').delete().eq('id', a.id)); render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); e.target.disabled = false; }
        } }, 'Borrar')));
    };
    pinta(paginaAdmin('avisos',
      h('h1', {}, 'Avisos a inquilinos'),
      h('p', { class: 'muted', style: 'margin:0' }, 'El aviso aparece arriba en el portal de cada inquilino hasta que toca "Entendido". Si marcas correo, también le llega a su email.'),
      form,
      h('h2', {}, 'Avisos enviados'),
      anuncios.length ? anuncios.map(tarjeta) : h('p', { class: 'muted' }, 'Todavía no has mandado avisos.')));
  }

  // Avisos en el portal del inquilino.
  function seccionAvisosInq(anuncios, leidos) {
    const ta = t('avisos');
    const txt = (a) => (lang === 'en' && a.texto_en ? [a.titulo_en || a.titulo, a.texto_en] : [a.titulo, a.texto]);
    const nuevos = anuncios.filter((a) => !leidos.has(a.id));
    const viejos = anuncios.filter((a) => leidos.has(a.id)).slice(0, 5);
    const tarjetaNueva = (a) => {
      const [ti, tx] = txt(a);
      const caja = h('section', { class: 'card stack', style: 'gap:8px;border:2px solid var(--oro, #E9B45A)' },
        h('div', { class: 'row', style: 'gap:8px' }, h('span', { class: 'pill en_proceso' }, ta.nuevo), h('span', { class: 'muted small' }, fecha(a.creado))),
        h('div', { style: 'font-weight:600;font-size:17px' }, ti), h('div', { style: 'white-space:pre-wrap' }, tx),
        h('div', {}, h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: async (e) => {
          e.target.disabled = true;
          try { await q(sb.from('anuncio_lecturas').insert({ anuncio_id: a.id, inquilino_id: st.yo.id })); } catch (err) { console.error(err); }
          caja.replaceWith(h('div', { class: 'muted small', style: 'text-align:center' }, '✓ ' + ti));
        } }, ta.entendido + ' ✓')));
      return caja;
    };
    return [nuevos.map(tarjetaNueva), viejos.length ? h('details', { class: 'card' }, h('summary', { style: 'cursor:pointer;font-weight:600;min-height:32px' }, ta.anteriores),
      h('div', { class: 'lista' }, viejos.map((a) => { const [ti, tx] = txt(a); return h('div', {}, h('div', { style: 'font-weight:600' }, ti), h('div', { class: 'muted small' }, fecha(a.creado)), h('div', { class: 'small', style: 'white-space:pre-wrap;margin-top:4px' }, tx)); }))) : null];
  }

  // ======================= Mantenimiento preventivo =======================
  function sumaMeses(d, n) {
    const [y, m, dia] = d.split('-').map(Number);
    const x = new Date(y, m - 1 + n, 1); const ultimo = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
  }
  const proximoAbril = () => { const h0 = new Date(); const y = h0.getMonth() >= 3 ? h0.getFullYear() + 1 : h0.getFullYear(); return `${y}-04-01`; };
  const PLANTILLAS_TAREA = [
    ['Cambiar filtros del A/C', 3, 'reparaciones', () => hoyISO()],
    ['Servicio del A/C antes del verano', 12, 'reparaciones', proximoAbril],
    ['Revisar detectores de humo y CO', 12, 'reparaciones', () => hoyISO()],
    ['Fumigación', 3, 'plagas', () => hoyISO()],
    ['Revisar calentador de agua', 12, 'reparaciones', () => hoyISO()],
    ['Revisar techo y canaletas', 12, 'reparaciones', () => `${new Date().getFullYear() + (new Date().getMonth() >= 5 ? 1 : 0)}-06-01`],
    ['Jardinería', 1, 'jardineria', () => hoyISO()],
  ];
  const CADA = [[1, 'Cada mes'], [2, 'Cada 2 meses'], [3, 'Cada 3 meses'], [4, 'Cada 4 meses'], [6, 'Cada 6 meses'], [12, 'Cada año'], [24, 'Cada 2 años']];
  const textoCada = (n) => (CADA.find((c) => c[0] === n) || [n, `Cada ${n} meses`])[1];

  function dialogoHecho(tarea, nombreProp, listo) {
    const fechaIn = h('input', { type: 'date', value: hoyISO(), max: hoyISO(), required: true });
    const quien = h('input', { type: 'text', maxlength: '150', placeholder: 'Ej.: A/C Pros, Juan el plomero' });
    const costo = h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', placeholder: '0.00' });
    const nota = h('input', { type: 'text', maxlength: '1000' });
    const aGastos = h('input', { type: 'checkbox', checked: true, style: 'width:20px;height:20px' });
    const sigue = h('div', { class: 'muted small' });
    const ver = () => { sigue.textContent = `La próxima vez será el ${fechaDia(sumaMeses(fechaIn.value || hoyISO(), tarea.cada_meses))}.`; };
    fechaIn.addEventListener('input', ver); ver();
    const msg = h('div'); const dlg = h('dialog', { class: 'modal' }); const cerrar = () => { dlg.close(); dlg.remove(); };
    const boton = h('button', { class: 'btn chico', style: 'width:auto' }, 'Guardar');
    dlg.append(h('form', { class: 'stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); boton.disabled = true; msg.replaceChildren();
      try {
        const monto = costo.value === '' ? null : r2(+costo.value);
        let gasto = null;
        if (monto > 0 && aGastos.checked) gasto = await q(sb.from('gastos').insert({ propiedad_id: tarea.propiedad_id, fecha: fechaIn.value, categoria: tarea.categoria || 'reparaciones', monto, descripcion: [tarea.titulo, quien.value.trim()].filter(Boolean).join(' · ') }).select().single());
        await q(sb.from('tareas_hechas').insert({ tarea_id: tarea.id, fecha: fechaIn.value, quien: quien.value.trim(), costo: monto, nota: nota.value.trim(), gasto_id: gasto ? gasto.id : null }));
        await q(sb.from('tareas').update({ proxima: sumaMeses(fechaIn.value, tarea.cada_meses) }).eq('id', tarea.id));
        cerrar(); listo();
      } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar. ' + (err.message || ''), true)); }
    } },
      h('h2', { style: 'margin:0' }, tarea.titulo), h('div', { class: 'muted' }, nombreProp(tarea.propiedad_id)),
      h('label', { class: 'campo' }, 'Fecha en que se hizo', fechaIn), sigue,
      h('label', { class: 'campo' }, 'Quién lo hizo (opcional)', quien),
      h('label', { class: 'campo' }, 'Costo (opcional)', costo),
      h('label', { class: 'row', style: 'gap:10px;font-weight:500' }, aGastos, 'Anotar el costo en Gastos'),
      h('label', { class: 'campo' }, 'Nota (opcional)', nota),
      h('div', { class: 'row', style: 'gap:10px' }, boton, h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: cerrar }, 'Cancelar')), msg));
    document.body.append(dlg); dlg.showModal(); fechaIn.focus();
  }

  function dialogoTarea(tarea, props, listo) {
    const nueva = !tarea;
    const prop = h('select', {}, nueva ? h('option', { value: 'todas' }, `Todas las propiedades (${props.length} tareas, una por cada una)`) : null,
      h('option', { value: '' }, 'General (sin propiedad)'), props.map((p) => h('option', { value: String(p.id), selected: tarea && tarea.propiedad_id === p.id }, p.nombre)));
    if (tarea && tarea.propiedad_id == null) prop.value = '';
    const titulo = h('input', { type: 'text', maxlength: '150', required: true, value: tarea ? tarea.titulo : '' });
    const cada = h('select', {}, CADA.map(([n, txt]) => h('option', { value: String(n), selected: (tarea ? tarea.cada_meses : 3) === n }, txt)));
    if (tarea && !CADA.some((c) => c[0] === tarea.cada_meses)) cada.append(h('option', { value: String(tarea.cada_meses), selected: true }, textoCada(tarea.cada_meses)));
    const proxima = h('input', { type: 'date', required: true, value: tarea ? tarea.proxima : hoyISO() });
    const cat = h('select', {}, Object.entries(CATEGORIAS).map(([k, v]) => h('option', { value: k, selected: (tarea ? tarea.categoria : 'reparaciones') === k }, v)));
    const nota = h('input', { type: 'text', maxlength: '1000', value: tarea ? tarea.nota : '', placeholder: 'Ej.: filtro 20x25x1' });
    const chips = nueva ? h('div', { class: 'chips' }, PLANTILLAS_TAREA.map(([t1, n, c, f]) => h('button', { type: 'button', class: 'chip normal', onclick: () => { titulo.value = t1; cada.value = String(n); cat.value = c; proxima.value = f(); } }, t1))) : null;
    const msg = h('div'); const dlg = h('dialog', { class: 'modal' }); const cerrar = () => { dlg.close(); dlg.remove(); };
    const boton = h('button', { class: 'btn chico', style: 'width:auto' }, nueva ? 'Agregar' : 'Guardar');
    dlg.append(h('form', { class: 'stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); boton.disabled = true; msg.replaceChildren();
      const datos = { titulo: titulo.value.trim(), cada_meses: +cada.value, proxima: proxima.value, categoria: cat.value, nota: nota.value.trim() };
      try {
        if (nueva) {
          const ids = prop.value === 'todas' ? props.map((p) => p.id) : [prop.value ? +prop.value : null];
          await q(sb.from('tareas').insert(ids.map((id) => ({ ...datos, propiedad_id: id }))));
        } else await q(sb.from('tareas').update({ ...datos, propiedad_id: prop.value ? +prop.value : null }).eq('id', tarea.id));
        cerrar(); listo();
      } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso(/tareas|PGRST205|42P01/.test(JSON.stringify(err) + err) ? 'Falta correr supabase/mantenimiento.sql en Supabase.' : 'No se pudo guardar.', true)); }
    } },
      h('h2', { style: 'margin:0' }, nueva ? 'Nueva tarea de mantenimiento' : 'Cambiar tarea'), chips,
      h('label', { class: 'campo' }, 'Qué hay que hacer', titulo), h('label', { class: 'campo' }, 'Propiedad', prop),
      h('div', { class: 'grid', style: 'gap:10px' }, h('label', { class: 'campo' }, 'Se repite', cada), h('label', { class: 'campo' }, nueva ? 'Primera vez' : 'Próxima vez', proxima)),
      h('label', { class: 'campo' }, 'Categoría del gasto', cat), h('label', { class: 'campo' }, 'Nota (opcional)', nota),
      h('div', { class: 'row', style: 'gap:10px' }, boton, h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: cerrar }, 'Cancelar')), msg));
    document.body.append(dlg); dlg.showModal();
  }

  async function admMantenimiento(vigente) {
    pinta(paginaAdmin('mantenimiento', h('p', { class: 'cargando' }, 'Cargando…')));
    const [tareas, hechas, props] = await Promise.all([
      opcional(sb.from('tareas').select('*').eq('activa', true).order('proxima')),
      opcional(sb.from('tareas_hechas').select('*').order('fecha', { ascending: false }).limit(500)),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    const nombreProp = (id) => (id == null ? 'General' : props.find((p) => p.id === id)?.nombre || 'Propiedad borrada');
    const hoy = hoyISO(), en30 = sumaDias(hoy, 30);
    const filtro = h('select', { 'aria-label': 'Propiedad', style: 'width:auto' }, h('option', { value: 'todas' }, 'Todas las propiedades'), props.map((p) => h('option', { value: String(p.id) }, p.nombre)));
    const cuerpo = h('div', { class: 'stack' });
    const fila = (tr) => {
      const ultima = hechas.find((x) => x.tarea_id === tr.id);
      const n = diasHasta(tr.proxima);
      return h('div', { class: 'row between', style: 'gap:12px;flex-wrap:wrap' },
        h('div', { style: 'min-width:0;flex:1' }, h('div', { style: 'font-weight:600' }, tr.titulo),
          h('div', { class: 'muted small' }, `${nombreProp(tr.propiedad_id)} · ${textoCada(tr.cada_meses).toLowerCase()} · ${fechaDia(tr.proxima)}${tr.nota ? ' · ' + tr.nota : ''}`),
          ultima ? h('div', { class: 'muted small' }, `Última vez: ${fechaDia(ultima.fecha)}${ultima.quien ? ' · ' + ultima.quien : ''}${ultima.costo != null ? ' · ' + dinero(ultima.costo) : ''}`) : null),
        h('div', { class: 'row', style: 'gap:10px' },
          h('span', { class: 'pill ' + (n < 0 ? 'urgente' : n <= 7 ? 'en_proceso' : 'nuevo') }, n < 0 ? `Atrasada ${-n} ${-n === 1 ? 'día' : 'días'}` : n === 0 ? 'Hoy' : `En ${n} ${n === 1 ? 'día' : 'días'}`),
          h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: () => dialogoHecho(tr, nombreProp, render) }, 'Hecho ✓'),
          h('button', { class: 'link small', type: 'button', onclick: () => dialogoTarea(tr, props, render) }, 'Cambiar'),
          h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
            if (!confirm(`¿Borrar "${tr.titulo}" de ${nombreProp(tr.propiedad_id)}? También se borra su historial (los gastos no).`)) return; e.target.disabled = true;
            try { await q(sb.from('tareas').delete().eq('id', tr.id)); render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); e.target.disabled = false; }
          } }, 'Borrar')));
    };
    const pintar = () => {
      const v = filtro.value;
      const lista = tareas.filter((x) => v === 'todas' || String(x.propiedad_id) === v);
      const grupos = [['Atrasadas', lista.filter((x) => x.proxima < hoy)], ['Próximos 30 días', lista.filter((x) => x.proxima >= hoy && x.proxima <= en30)], ['Más adelante', lista.filter((x) => x.proxima > en30)]];
      const hist = hechas.filter((x) => { const tr = tareas.find((y) => y.id === x.tarea_id); return tr && (v === 'todas' || String(tr.propiedad_id) === v); }).slice(0, 15);
      cuerpo.replaceChildren(...[...(lista.length ? grupos.filter(([, g]) => g.length).map(([tit, g]) => h('section', { class: 'card' }, h('h2', {}, `${tit} (${g.length})`), h('div', { class: 'lista' }, g.map(fila))))
        : [h('section', { class: 'card stack', style: 'gap:8px' }, h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay tareas. Toca "+ Nueva tarea" y usa una de las sugerencias, por ejemplo "Cambiar filtros del A/C" en todas las propiedades.'))]),
        hist.length ? h('section', { class: 'card' }, h('h2', {}, 'Lo último que se hizo'), h('div', { class: 'lista' }, hist.map((x) => { const tr = tareas.find((y) => y.id === x.tarea_id);
          return h('div', { class: 'row between' }, h('div', {}, h('div', {}, `${tr.titulo} · ${nombreProp(tr.propiedad_id)}`), h('div', { class: 'muted small' }, [fechaDia(x.fecha), x.quien, x.nota].filter(Boolean).join(' · '))),
            h('span', {}, x.costo != null ? dinero(x.costo) + (x.gasto_id ? ' · en Gastos' : '') : '')); }))) : null].filter(Boolean));
    };
    filtro.addEventListener('change', pintar); pintar();
    pinta(paginaAdmin('mantenimiento',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, 'Mantenimiento preventivo'),
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, filtro, h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: () => dialogoTarea(null, props, render) }, '+ Nueva tarea'))),
      h('p', { class: 'muted', style: 'margin:0' }, 'Tareas que se repiten. Te llega un correo 7 días antes y el día que toca. Al marcar "Hecho" se programa la siguiente y, si pones el costo, se anota en Gastos.'),
      cuerpo));
  }

  // ---------- Depósitos en garantía ----------
  function diasHabiles(d, n) { let x = d, k = 0; while (k < n) { x = sumaDias(x, 1); const w = new Date(x + 'T12:00:00').getDay(); if (w !== 0 && w !== 6) k++; } return x; }
  const plazoDeposito = (salida) => diasHabiles(salida, 14);   // Arizona: 14 días hábiles
  const totalDep = (deps) => r2(deps.reduce((a, d) => a + (+d.monto || 0), 0));
  const totalDesc = (c) => r2(((c && c.descuentos) || []).reduce((a, d) => a + (+d.monto || 0), 0));
  const METODOS = ['Cheque', 'Zelle', 'Transferencia', 'Efectivo', 'Otro'];

  async function depositoPDF(inq, deps, cierre) {
    const verde = '0.231 0.478 0.267', tinta = '0.11 0.141 0.188', gris = '0.42 0.45 0.5', rojo = '0.635 0.204 0.11';
    let k = '';
    const txt = (x, y, str, tam = 11, negrita = false, color = tinta) => { k += `BT ${color} rg /${negrita ? 'F2' : 'F1'} ${tam} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td ${pdfTexto(str)} Tj ET\n`; };
    const der = (x, y, str, tam, negrita, color) => txt(x - anchoTexto(str, tam, negrita), y, str, tam, negrita, color);
    const linea = (x1, y1, x2, y2, grosor = 0.8, color = '0.85 0.85 0.83') => { k += `${color} RG ${grosor} w ${x1} ${y1} m ${x2} ${y2} l S\n`; };
    const caja = (x, y, w, hh, color) => { k += `${color} rg ${x} ${y} ${w} ${hh} re f\n`; };
    const dos = (d) => { const f = new Date(d + 'T12:00:00'); return `${f.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}  ·  ${f.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}`; };
    const corta = (s, max) => { s = String(s || ''); while (s.length > 1 && anchoTexto(s, 11) > max) s = s.slice(0, -2) + '…'; return s; };
    const logo = await logoJPEG();
    if (logo) { const alto = 46, ancho = logo.ancho * alto / logo.alto; k += `q ${ancho.toFixed(2)} 0 0 ${alto} 56 700 cm /Im1 Do Q\n`; }
    else txt(56, 715, C.empresa, 22, true);
    der(556, 730, 'LIQUIDACIÓN DE DEPÓSITO', 16, true);
    der(556, 714, 'Security deposit statement', 11, false, gris);
    der(556, 698, cierre.estado === 'cerrado' ? 'Final' : 'Borrador / Draft', 10, true, cierre.estado === 'cerrado' ? verde : rojo);
    linea(56, 684, 556, 684, 1.2, verde);
    const fila = (y, es, en, valor) => { txt(56, y, es, 10, true); txt(56, y - 12, en, 9, false, gris); txt(220, y - 5, valor, 11); };
    fila(656, 'Inquilino', 'Tenant', inq.nombre || '');
    fila(624, 'Propiedad', 'Property', inq.propiedad || '');
    fila(592, 'Fecha de salida', 'Move-out date', dos(cierre.salida));
    const n = deps.length + (cierre.descuentos || []).length;
    const paso = n > 12 ? Math.max(15, Math.floor(300 / n)) : 24;
    let y = 548;
    const encabezado = (es, en) => { caja(56, y - 8, 500, 22, '0.965 0.961 0.945'); txt(66, y, `${es} / ${en}`, 10, true); y -= paso + 6; };
    const renglon = (concepto, monto, color = tinta) => { txt(66, y, corta(concepto, 360), 11); der(546, y, monto, 11, false, color); linea(56, y - 7, 556, y - 7); y -= paso; };
    encabezado('Depósitos recibidos', 'Deposits received');
    for (const d of deps) renglon(`${d.concepto} · ${fechaCorta(d.recibido)}`, dinero(d.monto));
    if (!deps.length) renglon('—', dinero(0));
    txt(66, y + 2, 'Total', 11, true); der(546, y + 2, dinero(totalDep(deps)), 11, true); y -= paso + 4;
    encabezado('Descuentos', 'Deductions');
    for (const d of cierre.descuentos || []) renglon(d.concepto, '- ' + dinero(d.monto), rojo);
    if (!(cierre.descuentos || []).length) renglon('Ninguno / None', dinero(0));
    txt(66, y + 2, 'Total', 11, true); der(546, y + 2, '- ' + dinero(totalDesc(cierre)), 11, true, rojo); y -= paso + 8;
    const saldo = r2(totalDep(deps) - totalDesc(cierre));
    caja(296, y - 14, 260, 32, saldo >= 0 ? verde : rojo);
    txt(308, y - 1, saldo >= 0 ? 'A DEVOLVER / REFUND DUE' : 'SALDO A CARGO / BALANCE OWED', 10, true, '1 1 1');
    der(546, y - 2, dinero(Math.abs(saldo)), 13, true, '1 1 1');
    y -= 46;
    if (cierre.estado === 'cerrado' && cierre.devuelto_fecha) {
      const f = new Date(cierre.devuelto_fecha + 'T12:00:00');
      txt(56, y, `${saldo > 0 ? 'Devuelto' : 'Cerrado'} el ${f.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })}${cierre.metodo && saldo > 0 ? ' por ' + cierre.metodo : ''}`, 10, true, verde);
      txt(56, y - 12, `${saldo > 0 ? 'Refunded' : 'Closed'} on ${f.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })}${cierre.metodo && saldo > 0 ? ' via ' + cierre.metodo : ''}`, 9, false, gris);
      y -= 30;
    }
    if (cierre.nota) {
      txt(56, y, 'Notas / Notes', 10, true); y -= 14;
      const palabras = cierre.nota.replace(/\s+/g, ' ').split(' '); let ln = '';
      for (const p of palabras) { if (anchoTexto(ln + ' ' + p, 10) > 490 && ln) { if (y < 90) break; txt(56, y, ln, 10); y -= 13; ln = p; } else ln = ln ? ln + ' ' + p : p; }
      if (ln && y >= 90) txt(56, y, ln, 10);
    }
    linea(56, 70, 556, 70);
    txt(56, 54, `${C.empresa}${C.telefono ? '  ·  ' + C.telefono : ''}  ·  ${location.hostname || 'arsotenant.com'}`, 9, false, gris);
    return armarPDF(k, logo);
  }
  async function descargarDeposito(inq, deps, cierre, boton) {
    if (boton) boton.disabled = true;
    try {
      const url = URL.createObjectURL(await depositoPDF(inq, deps, cierre));
      const a = h('a', { href: url, download: `Deposito-${nombreArchivo(inq.nombre)}-${cierre.salida}.pdf` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { console.error(e); alert(t('error')); }
    finally { if (boton) boton.disabled = false; }
  }

  // Tarjeta en la página del inquilino (administrador).
  function seccionDeposito(inq, deps, cierre) {
    const msg = h('div');
    const concepto = h('input', { type: 'text', list: 'tipos-deposito', value: 'Depósito de seguridad', maxlength: '100', required: true });
    const monto = h('input', { type: 'number', min: '0.01', step: '0.01', required: true, inputmode: 'decimal' });
    const recibido = h('input', { type: 'date', value: inq.contrato_inicio || hoyISO(), required: true });
    const form = h('form', { class: 'stack', style: 'gap:10px;margin-top:10px', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      try { await q(sb.from('depositos').insert({ inquilino_id: inq.id, concepto: concepto.value.trim(), monto: +monto.value, recibido: recibido.value })); render(); }
      catch (err) { console.error(err); msg.append(aviso(/depositos|PGRST205|42P01/.test(JSON.stringify(err) + err) ? 'Falta correr supabase/depositos.sql en Supabase.' : 'No se pudo guardar.', true)); }
    } },
      h('datalist', { id: 'tipos-deposito' }, ['Depósito de seguridad', 'Depósito de mascota', 'Depósito de llaves'].map((x) => h('option', { value: x }))),
      h('div', { class: 'grid', style: 'gap:10px' }, h('label', { class: 'campo' }, 'Concepto', concepto), h('label', { class: 'campo' }, 'Monto ($)', monto)),
      h('label', { class: 'campo', style: 'max-width:220px' }, 'Fecha en que lo recibiste', recibido),
      h('button', { class: 'btn chico', style: 'width:auto;align-self:flex-start' }, 'Guardar depósito'), msg);
    const cerrado = cierre && cierre.estado === 'cerrado';
    return h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, 'Depósito'), deps.length ? h('span', { style: 'font-weight:700;font-size:18px' }, dinero(totalDep(deps))) : null),
      h('div', { class: 'lista' }, deps.length ? deps.map((d) => h('div', { class: 'row between' },
        h('div', {}, h('div', {}, d.concepto), h('div', { class: 'muted small' }, `recibido el ${fechaDia(d.recibido)}${d.nota ? ' · ' + d.nota : ''}`)),
        h('div', { class: 'row', style: 'gap:12px' }, h('span', {}, dinero(d.monto)), cerrado ? null : h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
          if (!confirm(`¿Borrar ${d.concepto} de ${dinero(d.monto)}?`)) return; e.target.disabled = true;
          try { await q(sb.from('depositos').delete().eq('id', d.id)); render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); e.target.disabled = false; }
        } }, 'Borrar'))))
        : h('div', { class: 'muted' }, 'No hay depósito registrado.')),
      cerrado ? null : h('details', { style: 'margin-top:8px' }, h('summary', { style: 'cursor:pointer;font-weight:600;min-height:32px' }, '+ Registrar depósito'), form),
      h('div', { class: 'row', style: 'margin-top:12px;gap:12px;flex-wrap:wrap' },
        cierre ? h('a', { class: 'btn chico claro', href: '#deposito/' + inq.id, style: 'width:auto' }, cerrado ? 'Ver liquidación' : 'Seguir con la liquidación')
          : h('a', { class: 'btn chico claro', href: '#deposito/' + inq.id, style: 'width:auto' }, 'Liquidar depósito (al mudarse)'),
        cierre ? h('span', { class: 'pill ' + (cerrado ? 'terminado' : 'en_proceso') }, cerrado ? 'Liquidado' : `Devolver antes del ${fechaCorta(plazoDeposito(cierre.salida))}`) : null));
  }

  async function admDeposito(id, vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [inq, deps, guardado, pagos, insps] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('id', id).maybeSingle()),
      opcional(sb.from('depositos').select('*').eq('inquilino_id', id).order('recibido')),
      opcional(sb.from('deposito_cierres').select('*').eq('inquilino_id', id)),
      q(sb.from('pagos').select('*').eq('inquilino_id', id).gte('mes', hace12())),
      opcional(sb.from('inspecciones').select('id,tipo,fecha,estado').eq('inquilino_id', id).order('creado', { ascending: false })),
    ]);
    if (!vigente()) return;
    if (!inq) { pinta(paginaAdmin('inquilinos', aviso('No se encontró ese inquilino.', true))); return; }
    const hoy = hoyISO();
    const c = guardado[0] ? { ...guardado[0], descuentos: [...(guardado[0].descuentos || [])] }
      : { inquilino_id: id, salida: inq.contrato_fin && inq.contrato_fin <= hoy ? inq.contrato_fin : hoy, descuentos: [], nota: '', estado: 'borrador', metodo: '', devuelto_fecha: null };
    const nuevo = !guardado[0];
    const cerrado = c.estado === 'cerrado';
    const msg = h('div');
    const guardar = async (extra = {}) => {
      const datos = { inquilino_id: id, salida: c.salida, nota: c.nota, descuentos: c.descuentos.filter((d) => d.concepto.trim() || +d.monto).map((d) => ({ concepto: d.concepto.trim() || 'Descuento', monto: r2(+d.monto || 0) })), ...extra };
      await q(nuevo || !guardado[0] ? sb.from('deposito_cierres').insert(datos) : sb.from('deposito_cierres').update({ ...datos, actualizado: new Date().toISOString() }).eq('inquilino_id', id));
    };
    const fallar = (e) => { console.error(e); msg.replaceChildren(aviso(/deposito|PGRST205|42P01/.test(JSON.stringify(e) + e) ? 'Falta correr supabase/depositos.sql en Supabase.' : 'No se pudo guardar. ' + (e.message || ''), true)); };

    // Totales en vivo.
    const tDep = totalDep(deps);
    const tDesc = h('span'), tSaldo = h('div', { class: 'big' }), etSaldo = h('div', { class: 'muted small' });
    const recalcular = () => {
      const desc = totalDesc(c), saldo = r2(tDep - desc);
      tDesc.textContent = '− ' + dinero(desc);
      etSaldo.textContent = saldo >= 0 ? 'A devolver al inquilino' : 'El inquilino todavía debe';
      tSaldo.textContent = dinero(Math.abs(saldo)); tSaldo.style.color = saldo >= 0 ? 'var(--verde-ink)' : 'var(--bad)';
    };
    const plazoTxt = h('div');
    const pintarPlazo = () => {
      const p = plazoDeposito(c.salida), n = diasHasta(p);
      plazoTxt.replaceChildren(cerrado ? aviso(`Liquidado${c.devuelto_fecha ? ' el ' + fechaDia(c.devuelto_fecha) : ''}${c.metodo ? ' · ' + c.metodo : ''}.`)
        : aviso(`Arizona: devuelve el depósito con la lista de descuentos a más tardar el ${fechaDia(p)} (14 días hábiles después de la salida). ${n < 0 ? `Se pasó por ${-n} ${-n === 1 ? 'día' : 'días'}.` : n === 0 ? 'Es hoy.' : `Faltan ${n} ${n === 1 ? 'día' : 'días'}.`}`, n < 3));
    };

    const filasDesc = h('div', { class: 'stack', style: 'gap:8px' });
    const pintarDesc = () => {
      filasDesc.replaceChildren(...(c.descuentos.length ? c.descuentos.map((d, k) => cerrado
        ? h('div', { class: 'row between' }, h('span', { style: 'overflow-wrap:anywhere' }, d.concepto), h('span', { style: 'color:var(--bad)' }, '− ' + dinero(d.monto)))
        : h('div', { class: 'row', style: 'gap:8px' },
          h('input', { type: 'text', value: d.concepto, maxlength: '200', placeholder: 'Ej.: Limpieza de alfombra', 'aria-label': 'Concepto', style: 'flex:1;min-width:0', oninput: (e) => { d.concepto = e.target.value; } }),
          h('input', { type: 'number', value: d.monto || '', min: '0', step: '0.01', inputmode: 'decimal', placeholder: '0.00', 'aria-label': 'Monto', style: 'width:120px', oninput: (e) => { d.monto = +e.target.value || 0; recalcular(); } }),
          h('button', { type: 'button', class: 'link', 'aria-label': 'Quitar descuento', style: 'color:var(--bad);min-width:32px', onclick: () => { c.descuentos.splice(k, 1); pintarDesc(); recalcular(); } }, '✕')))
        : [h('div', { class: 'muted' }, 'Sin descuentos: se devuelve completo.')]));
    };
    const agregar = (concepto, monto = 0) => { c.descuentos.push({ concepto, monto }); pintarDesc(); recalcular(); const ins = filasDesc.querySelectorAll('input[type=number]'); if (ins.length) ins[ins.length - 1].focus(); };
    const debe = deudas(inq, pagos), debeTotal = r2(debe.reduce((a, d) => a + d.total, 0));
    const rapidos = cerrado ? null : h('div', { class: 'chips' },
      debeTotal > 0 ? h('button', { type: 'button', class: 'chip normal', onclick: () => agregar(`Renta pendiente: ${debe.map((d) => nombreMes(d.mes)).join(', ')}`, debeTotal) }, `+ Renta pendiente (${dinero(debeTotal)})`) : null,
      ['Limpieza', 'Reparación de daños', 'Pintura', 'Llaves / controles no devueltos', 'Basura / muebles dejados'].map((x) => h('button', { type: 'button', class: 'chip normal', onclick: () => agregar(x) }, '+ ' + x)),
      h('button', { type: 'button', class: 'chip normal', onclick: () => agregar('') }, '+ Otro'));
    const salidaInsp = insps.find((x) => x.tipo === 'salida'), entradaInsp = insps.find((x) => x.tipo === 'entrada');

    const botonGuardar = h('button', { class: 'btn chico', type: 'button', style: 'width:auto', onclick: async () => {
      botonGuardar.disabled = true; msg.replaceChildren();
      try { await guardar(); render(); } catch (e) { fallar(e); botonGuardar.disabled = false; }
    } }, 'Guardar');
    const botonPDF = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => descargarDeposito(inq, deps, { ...c, descuentos: c.descuentos.filter((d) => d.concepto.trim() || +d.monto) }, botonPDF) }, 'Descargar PDF');
    const botonCerrar = h('button', { class: 'btn chico oro', type: 'button', style: 'width:auto', onclick: () => {
      const saldo = r2(tDep - totalDesc(c));
      const fechaIn = h('input', { type: 'date', value: hoyISO(), required: true });
      const metodo = h('select', {}, METODOS.map((m) => h('option', { value: m }, m)));
      const dlg = h('dialog', { class: 'modal' });
      const cerrar = () => { dlg.close(); dlg.remove(); };
      dlg.append(h('form', { class: 'stack', style: 'gap:14px', onsubmit: async (e) => {
        e.preventDefault();
        try { await guardar({ estado: 'cerrado', devuelto_fecha: fechaIn.value, metodo: saldo > 0 ? metodo.value : '' }); cerrar(); render(); }
        catch (err) { cerrar(); fallar(err); }
      } },
        h('h2', { style: 'margin:0' }, saldo > 0 ? `Devolver ${dinero(saldo)}` : 'Cerrar la liquidación'),
        h('p', { class: 'muted', style: 'margin:0' }, saldo > 0 ? 'Anota cuándo y cómo le devolviste el dinero.' : saldo < 0 ? `El depósito no alcanza: el inquilino todavía debe ${dinero(-saldo)}.` : 'El depósito se usó completo en los descuentos.'),
        h('label', { class: 'campo' }, saldo > 0 ? 'Fecha en que lo devolviste' : 'Fecha', fechaIn),
        saldo > 0 ? h('label', { class: 'campo' }, 'Cómo lo devolviste', metodo) : null,
        h('p', { class: 'muted small', style: 'margin:0' }, 'El inquilino podrá ver la liquidación y descargar el PDF en su portal mientras su cuenta esté activa. Descarga el PDF para mandárselo por correo o con el cheque.'),
        h('div', { class: 'row', style: 'gap:10px' }, h('button', { class: 'btn chico', style: 'width:auto' }, 'Listo'), h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: cerrar }, 'Cancelar'))));
      document.body.append(dlg); dlg.showModal();
    } }, 'Marcar como devuelto');
    const botonReabrir = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async () => {
      if (!confirm('¿Reabrir la liquidación para cambiarla? El inquilino dejará de verla hasta que la cierres otra vez.')) return;
      botonReabrir.disabled = true;
      try { await q(sb.from('deposito_cierres').update({ estado: 'borrador', devuelto_fecha: null, metodo: '' }).eq('inquilino_id', id)); render(); } catch (e) { fallar(e); botonReabrir.disabled = false; }
    } }, 'Reabrir para cambiarla');
    const botonBorrar = !nuevo && !cerrado ? h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => {
      if (!confirm('¿Borrar esta liquidación? Los depósitos registrados no se borran.')) return; e.target.disabled = true;
      try { await q(sb.from('deposito_cierres').delete().eq('inquilino_id', id)); location.hash = '#inquilino/' + id; } catch (err) { fallar(err); e.target.disabled = false; }
    } }, 'Borrar liquidación') : null;

    pintarPlazo(); pintarDesc(); recalcular();
    pinta(paginaAdmin('inquilinos',
      h('div', { class: 'stack', style: 'gap:4px' }, h('a', { href: '#inquilino/' + inq.id }, '‹ ' + inq.nombre), h('h1', {}, 'Liquidación del depósito'), h('div', { class: 'muted' }, inq.propiedad || '')),
      plazoTxt,
      h('div', { class: 'grid', style: 'align-items:start' },
        h('div', { class: 'stack' },
          h('section', { class: 'card stack', style: 'gap:10px' },
            h('label', { class: 'campo', style: 'max-width:220px' }, 'Fecha de salida (entregó la vivienda)', cerrado ? h('div', {}, fechaDia(c.salida))
              : h('input', { type: 'date', value: c.salida, required: true, onchange: (e) => { if (e.target.value) { c.salida = e.target.value; pintarPlazo(); } } })),
            salidaInsp || entradaInsp ? h('div', { class: 'small' }, 'Fotos para justificar descuentos: ',
              salidaInsp ? h('a', { href: '#inspeccion/' + salidaInsp.id }, 'inspección de salida') : null, salidaInsp && entradaInsp ? ' · ' : null,
              entradaInsp ? h('a', { href: '#inspeccion/' + entradaInsp.id }, 'inspección de entrada') : null)
              : h('div', { class: 'muted small' }, 'Tip: haz la inspección de salida con fotos para justificar los descuentos.')),
          h('section', { class: 'card' }, h('h2', {}, 'Depósitos recibidos'),
            h('div', { class: 'lista' }, deps.length ? deps.map((d) => h('div', { class: 'row between' }, h('div', {}, h('div', {}, d.concepto), h('div', { class: 'muted small' }, 'recibido el ' + fechaDia(d.recibido))), h('span', {}, dinero(d.monto))))
              : h('div', {}, aviso('No hay depósitos registrados. Regístralo en la página del inquilino, en Depósito.', true)))),
          h('section', { class: 'card stack', style: 'gap:10px' }, h('h2', { style: 'margin:0' }, 'Descuentos'),
            cerrado ? null : h('p', { class: 'muted small', style: 'margin:0' }, 'Solo daños más allá del desgaste normal, limpieza, renta o cargos pendientes, y lo que diga el contrato.'),
            filasDesc, rapidos),
          h('section', { class: 'card' }, h('label', { class: 'campo' }, 'Notas para el inquilino (salen en el PDF)', cerrado ? h('div', { style: 'white-space:pre-wrap' }, c.nota || '—')
            : h('textarea', { rows: '3', maxlength: '2000', placeholder: 'Ej.: Gracias por cuidar la casa. El cheque va a tu nueva dirección: …', oninput: (e) => { c.nota = e.target.value; } }, c.nota || '')))),
        h('section', { class: 'card stack', style: 'gap:10px;position:sticky;top:12px' },
          h('div', { class: 'row between' }, h('span', {}, 'Depósitos'), h('span', {}, dinero(tDep))),
          h('div', { class: 'row between' }, h('span', {}, 'Descuentos'), h('span', { style: 'color:var(--bad)' }, tDesc)),
          h('div', { style: 'border-top:1px solid #E6E3DB;padding-top:10px' }, etSaldo, tSaldo),
          h('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' }, cerrado ? [botonPDF, botonReabrir] : [botonGuardar, botonPDF, botonCerrar]),
          botonBorrar, msg))));
  }

  // ---------- Cobros: datos de Zelle y banco, avisos de "Ya pagué" y pagos en línea ----------
  const METODO_AVISO = { zelle: 'Zelle', transferencia: 'transferencia', otro: 'otro medio' };
  const registrarAviso = (a, inq, pagos) => dialogoPago(inq, pagos, { monto: +a.monto, fecha: a.fecha, nota: (METODO_AVISO[a.metodo] === 'otro medio' ? '' : (a.metodo === 'zelle' ? 'Zelle' : 'Transferencia')) + (a.nota ? ' · ' + a.nota : ''),
    alGuardar: () => sb.from('avisos_pago').update({ estado: 'registrado' }).eq('id', a.id).then(() => { st.cuentas = null; }) });
  async function admCobro(vigente) {
    pinta(paginaAdmin('cobro', h('p', { class: 'cargando' }, 'Cargando…')));
    const [cfgL, avisos, online, inqs, pagos] = await Promise.all([
      opcional(sb.from('pago_config').select('*').eq('id', 1)),
      opcional(sb.from('avisos_pago').select('*').order('creado', { ascending: false }).limit(40)),
      opcional(sb.from('pagos_online').select('*').neq('estado', 'abierto').order('creado', { ascending: false }).limit(40)),
      q(sb.from('inquilinos').select('*').order('nombre')),
      q(sb.from('pagos').select('*').gte('mes', hace12()))]);
    if (!vigente()) return;
    const cfg = cfgL[0];
    if (!cfg) { pinta(paginaAdmin('cobro', h('h1', {}, 'Cobros'), aviso('Falta un paso: corre el archivo supabase/pagos_online.sql en Supabase (ver GUIA.md, "Pagos en línea").', true))); return; }
    const porId = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const nom = (id) => porId[id]?.nombre || '—';
    const pagosDe = (id) => pagos.filter((p) => p.inquilino_id === id);

    // Avisos "Ya pagué"
    const nuevos = avisos.filter((a) => a.estado === 'nuevo'), viejos = avisos.filter((a) => a.estado !== 'nuevo').slice(0, 10);
    const filaAviso = (a) => h('div', { class: 'row between', style: 'gap:12px;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--line2)' },
      h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, `${nom(a.inquilino_id)} · ${dinero(a.monto)} por ${METODO_AVISO[a.metodo] || a.metodo}`),
        h('div', { class: 'muted small' }, `Pagó el ${fechaDia(a.fecha)} · avisó ${fecha(a.creado)}${a.nota ? ' · ' + a.nota : ''}`)),
      a.estado === 'nuevo' ? h('div', { class: 'row', style: 'gap:12px' },
        porId[a.inquilino_id] ? h('button', { class: 'btn chico', type: 'button', onclick: () => registrarAviso(a, porId[a.inquilino_id], pagosDe(a.inquilino_id)) }, 'Registrar pago') : null,
        h('button', { class: 'link small', type: 'button', onclick: async (e) => {
          if (!confirm('¿Descartar este aviso? Úsalo si el dinero no llegó o ya lo registraste.')) return;
          e.target.disabled = true; const { error } = await sb.from('avisos_pago').update({ estado: 'descartado' }).eq('id', a.id);
          if (error) { console.error(error); alert('No se pudo.'); e.target.disabled = false; return; } st.cuentas = null; render(); } }, 'Descartar'))
        : h('span', { class: 'pill ' + (a.estado === 'registrado' ? 'terminado' : 'nuevo') }, a.estado === 'registrado' ? 'Registrado' : 'Descartado'));
    const secAvisos = h('section', { class: 'card stack', style: 'gap:6px' },
      h('h2', { style: 'margin:0' }, 'Avisos de "Ya pagué"'),
      h('p', { class: 'muted', style: 'margin:0 0 6px' }, 'Cuando un inquilino paga por Zelle o transferencia y te avisa, aparece aquí y te llega un correo. Revisa tu banco y, si el dinero llegó, regístralo.'),
      nuevos.length ? nuevos.map(filaAviso) : h('p', { class: 'muted', style: 'margin:0' }, 'No hay avisos nuevos.'),
      viejos.length ? h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, 'Ver avisos anteriores'), viejos.map(filaAviso)) : null);

    // Pagos en línea
    const ESTADO_ONL = { procesando: ['en_proceso', 'En proceso (3–5 días)'], pagado: ['terminado', 'Pagado'], fallido: ['urgente', 'Falló'], vencido: ['nuevo', 'No lo terminó'] };
    const secOnline = h('section', { class: 'card stack', style: 'gap:6px' },
      h('h2', { style: 'margin:0' }, 'Pagos en línea'),
      h('p', { class: 'muted', style: 'margin:0 0 6px' }, 'Los pagos con tarjeta o cuenta bancaria se anotan solos cuando llegan. El cargo (fee) lo paga el inquilino; Stripe te deposita la renta y se queda con su comisión.'),
      online.length ? h('div', { class: 'tabla-wrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Fecha', 'Inquilino', 'Método', 'Renta y cargos', 'Fee', 'Total', 'Estado'].map((x) => h('th', {}, x)))),
        h('tbody', {}, online.map((o) => h('tr', {}, h('td', {}, fecha(o.creado)), h('td', {}, nom(o.inquilino_id)), h('td', {}, o.metodo === 'tarjeta' ? 'Tarjeta' : 'Cuenta bancaria'),
          h('td', { class: 'num' }, dinero(o.deuda)), h('td', { class: 'num' }, dinero(o.fee)), h('td', { class: 'num' }, dinero(o.total)),
          h('td', {}, h('span', { class: 'pill ' + (ESTADO_ONL[o.estado] || ['nuevo'])[0] }, (ESTADO_ONL[o.estado] || [0, o.estado])[1])))))))
        : h('p', { class: 'muted', style: 'margin:0' }, cfg.online ? 'Todavía no hay pagos en línea.' : 'El pago en línea está apagado. Actívalo abajo cuando termines los pasos de la GUIA.'));

    // Configuración
    const campo = (etq, input, ayuda) => h('label', { class: 'campo' }, etq, input, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    const txt = (k, max, extra = {}) => h('input', { type: 'text', maxlength: String(max), value: cfg[k] || '', ...extra });
    const num = (k, max) => h('input', { type: 'number', min: '0', max: String(max), step: '0.01', inputmode: 'decimal', value: String(+cfg[k]) });
    const f = { online: h('input', { type: 'checkbox', style: 'width:22px;height:22px', checked: !!cfg.online }),
      pct_tarjeta: num('pct_tarjeta', 3), pct_banco: num('pct_banco', 3), tope_banco: num('tope_banco', 100),
      zelle_dato: txt('zelle_dato', 120, { placeholder: 'Correo o teléfono de Zelle' }), zelle_nombre: txt('zelle_nombre', 120, { placeholder: 'Ej.: Arso Group LLC' }),
      banco_nombre: txt('banco_nombre', 120), banco_titular: txt('banco_titular', 120),
      banco_ruta: txt('banco_ruta', 9, { inputmode: 'numeric', pattern: '[0-9]{9}', autocomplete: 'off' }), banco_cuenta: txt('banco_cuenta', 17, { inputmode: 'numeric', pattern: '[0-9]{4,17}', autocomplete: 'off' }),
      instrucciones: h('textarea', { maxlength: '500', rows: '3' }, cfg.instrucciones || '') };
    const ejemplo = h('p', { class: 'muted small', style: 'margin:0' });
    const pinEj = () => { const d = 1800, c = { pct_tarjeta: +f.pct_tarjeta.value, pct_banco: +f.pct_banco.value, tope_banco: +f.tope_banco.value };
      ejemplo.textContent = `Ejemplo con renta de ${dinero(d)}: con tarjeta paga ${dinero(d + feeOnline('tarjeta', d, c))}; con cuenta bancaria ${dinero(d + feeOnline('banco', d, c))}; por Zelle o transferencia ${dinero(d)}.`; };
    for (const k of ['pct_tarjeta', 'pct_banco', 'tope_banco']) f[k].addEventListener('input', pinEj);
    pinEj();
    const msg = h('div'), boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto;align-self:flex-start;padding-inline:40px' }, 'Guardar');
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const v = { online: f.online.checked, pct_tarjeta: r2(+f.pct_tarjeta.value), pct_banco: r2(+f.pct_banco.value), tope_banco: r2(+f.tope_banco.value),
        actualizado: new Date().toISOString() };
      for (const k of ['zelle_dato', 'zelle_nombre', 'banco_nombre', 'banco_titular', 'banco_ruta', 'banco_cuenta', 'instrucciones']) v[k] = f[k].value.trim();
      if (v.pct_tarjeta > 3 || v.pct_banco > 3) { msg.append(aviso('El cargo no puede pasar de 3%.', true)); return; }
      if (v.banco_ruta && !/^\d{9}$/.test(v.banco_ruta)) { msg.append(aviso('El número de ruta (routing) tiene 9 dígitos.', true)); return; }
      boton.disabled = true;
      const { error } = await sb.from('pago_config').update(v).eq('id', 1);
      boton.disabled = false;
      if (error) { console.error(error); msg.append(aviso('No se pudo guardar.', true), detalle(error)); return; }
      msg.append(aviso('Guardado ✓'));
    } },
      h('h2', { style: 'margin:0' }, 'Cómo te pagan'),
      h('h3', { style: 'margin:8px 0 0;font-size:16px' }, 'Pago en línea (con cargo para el inquilino)'),
      h('label', { class: 'row', style: 'font-weight:600;gap:10px' }, f.online, 'Mostrar "Pagar con tarjeta" y "Pagar con cuenta bancaria"'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Antes de activarlo sigue los pasos de la GUIA ("Pagos en línea"): tú pones tus claves de Stripe directo en Supabase.'),
      h('div', { class: 'grid2' }, campo('Cargo por tarjeta (%)', f.pct_tarjeta, 'Máximo 3%. Stripe cobra cerca de 2.9% + 30¢.'), campo('Cargo por cuenta bancaria (%)', f.pct_banco, 'Stripe cobra 0.8%.')),
      campo('Tope del cargo por cuenta bancaria ($)', f.tope_banco, 'Stripe no cobra más de $5 por pago con cuenta.'),
      ejemplo,
      h('h3', { style: 'margin:8px 0 0;font-size:16px' }, 'Sin cargo: Zelle'),
      h('div', { class: 'grid2' }, campo('Correo o teléfono de Zelle', f.zelle_dato), campo('A nombre de', f.zelle_nombre)),
      h('h3', { style: 'margin:8px 0 0;font-size:16px' }, 'Sin cargo: transferencia bancaria'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Solo los ven tus inquilinos activos, ya dentro del portal. Déjalo vacío si prefieres no darlos.'),
      h('div', { class: 'grid2' }, campo('Banco', f.banco_nombre), campo('Titular de la cuenta', f.banco_titular)),
      h('div', { class: 'grid2' }, campo('Número de ruta (routing)', f.banco_ruta), campo('Número de cuenta', f.banco_cuenta)),
      campo('Instrucciones extra (opcional)', f.instrucciones, 'Ej.: "Pon tu dirección en la nota del pago."'),
      msg, boton);
    pinta(paginaAdmin('cobro', h('h1', {}, 'Cobros'), secAvisos, secOnline, form));
  }

  async function admResumen(vigente) {
    pinta(paginaAdmin('resumen', h('p', { class: 'cargando' }, 'Cargando…')));
    const mes = mesActual();
    const [inqs, pagos, reps, msgs, recs, cierres, tareasPronto, propsR] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('activo', true).order('nombre')),
      q(sb.from('pagos').select('*').gte('mes', hace12())),
      q(sb.from('reportes').select('id,inquilino_id,descripcion,urgente,estado,creado').neq('estado', 'terminado').order('urgente', { ascending: false }).order('creado')),
      q(sb.from('mensajes').select('inquilino_id,texto,creado').eq('de_admin', false).eq('leido', false).order('creado', { ascending: false })),
      opcional(sb.from('recordatorios').select('*').order('enviado', { ascending: false }).limit(8)),
      opcional(sb.from('deposito_cierres').select('inquilino_id,salida,estado,inquilinos(nombre,propiedad)').eq('estado', 'borrador').order('salida')),
      opcional(sb.from('tareas').select('*').eq('activa', true).lte('proxima', sumaDias(hoyISO(), 7)).order('proxima')),
      listaPropiedades(),
    ]);
    const [cobrosServ, pagosServ, solsNuevas, gastos] = await Promise.all([opcional(sb.from('servicio_cobros').select('*')), opcional(sb.from('servicio_pagos').select('*')),
      opcional(sb.from('solicitudes').select('id,nombre,unidad_texto,creado').eq('estado', 'nueva').order('creado', { ascending: false }).limit(30)),
      opcional(sb.from('gastos').select('fecha,monto').gte('fecha', sumaMeses(mes, -5)))]);
    const avisosPago = await opcional(sb.from('avisos_pago').select('*').eq('estado', 'nuevo').order('creado'));
    const vencsPronto = await opcional(sb.from('vencimientos').select('*').eq('activo', true).lte('fecha', sumaDias(hoyISO(), 14)).order('fecha'));
    if (!vigente()) return;
    const porId = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const servDe = Object.fromEntries(inqs.map((i) => { const c = cobrosServ.filter((x) => x.inquilino_id === i.id), p = pagosServ.filter((x) => x.inquilino_id === i.id); return [i.id, { c, p, pend: deudasServicios(c, p) }]; }));
    const pagosDe = (id) => pagos.filter((p) => p.inquilino_id === id);
    const pagadoMes = (id) => pagos.some((p) => p.inquilino_id === id && p.mes === mes && esLiquidado(p));
    const debeDe = Object.fromEntries(inqs.map((i) => [i.id, deudas(i, pagosDe(i.id))]));
    const porCobrarServ = totalServ(Object.values(servDe).flatMap((x) => x.pend));
    const porCobrar = Object.values(debeDe).flat().reduce((a, d) => a + d.total, 0) + porCobrarServ;
    const ultimoMsg = new Map();
    for (const m of msgs) if (!ultimoMsg.has(m.inquilino_id)) ultimoMsg.set(m.inquilino_id, m);
    const nombre = (id) => porId[id]?.nombre || '—';
    const porVencer = inqs.filter((i) => i.contrato_fin && diasHasta(i.contrato_fin) <= 60).sort((a, b) => a.contrato_fin.localeCompare(b.contrato_fin));

    const filasPago = inqs.map((i) => {
      const debe = debeDe[i.id], d = debe[0], pagado = pagadoMes(i.id), mios = pagosDe(i.id);
      const total = debe.reduce((a, x) => a + x.total, 0), cargos = debe.reduce((a, x) => a + Math.max(0, x.cargo - x.cargoPagado), 0);
      const abonos = debe.reduce((a, x) => a + x.abonado, 0);
      const ultimo = gruposPagos(mios).find((g) => g.filas.some((f) => f.mes === mes));
      const sv = servDe[i.id], debeServ = totalServ(sv.pend);
      const celda = h('td', {}, d ? h('button', { class: 'btn chico', onclick: () => dialogoPago(i, mios) }, 'Registrar pago')
        : ultimo ? h('div', { class: 'row', style: 'gap:12px' }, botonRecibo(ultimo, i, mios, 'Recibo PDF'),
            h('button', { class: 'link small', onclick: async (e) => { e.target.disabled = true; try { if (await borrarPago(ultimo)) render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); } e.target.disabled = false; } }, 'Deshacer')) : '',
        debeServ ? h('div', { style: 'margin-top:6px' }, h('button', { class: 'link small', type: 'button', onclick: () => dialogoPagoServicios(i, sv.c, sv.p) }, 'Pago de servicios')) : null);
      return h('tr', {},
        h('td', {}, h('a', { href: '#inquilino/' + i.id }, i.nombre)), h('td', {}, i.propiedad), h('td', { class: 'num' }, dinero(i.renta)), h('td', { class: 'num' }, i.dia_pago),
        h('td', { class: 'num' }, debe.length ? h('div', {}, h('div', { style: 'font-weight:600' }, dinero(total)),
          cargos ? h('div', { class: 'small', style: 'color:var(--bad)' }, `incluye ${dinero(cargos)} cargo`) : null,
          abonos ? h('div', { class: 'muted small' }, `ya abonó ${dinero(abonos)}`) : null,
          debe.length > 1 ? h('div', { class: 'muted small' }, `${debe.length} meses`) : null) : h('span', { class: 'muted' }, '—'),
          debeServ ? h('div', { class: 'small', style: sv.pend.some((c) => c.atrasado) ? 'color:var(--bad)' : '' }, `+ servicios ${dinero(debeServ)}`) : null),
        h('td', {}, !d ? (pagado ? h('span', { class: 'pill pagado' }, 'Pagado') : h('span', { class: 'pill terminado' }, 'Al corriente'))
          : d.abonado && !d.atrasada ? h('span', { class: 'pill en_proceso' }, 'Abono')
          : d.atrasada ? h('span', { class: 'pill urgente' }, d.abonado ? 'Atrasada · abono' : 'Atrasada')
          : h('span', { class: 'pill en_proceso' }, 'Pendiente')), celda);
    });

    // --- Pendientes de hoy: todo lo que pide atención, en orden de importancia ---
    const items = [];
    const ir = (href, txt) => h('a', { class: 'btn chico claro', href }, txt);
    const prop = (id) => porId[id]?.propiedad || '';
    const diasTxt = (n) => `${n} ${n === 1 ? 'día' : 'días'}`;
    for (const r of reps.filter((x) => x.urgente)) items.push({ p: 0, tono: 'mal', ico: 'llave', titulo: 'Urgente: ' + r.descripcion.slice(0, 70), sub: `${nombre(r.inquilino_id)} · ${prop(r.inquilino_id)} · ${fecha(r.creado)}`, pill: [r.estado, T.es.estados[r.estado]], accion: ir('#reporte/' + r.id, 'Ver reporte') });
    const atrasados = [];
    for (const i of inqs) {
      const debe = debeDe[i.id], sv = servDe[i.id], mios = pagosDe(i.id);
      const tarde = debe.find((x) => x.atrasada);
      const total = debe.reduce((a, x) => a + x.total, 0) + totalServ(sv.pend);
      if (tarde) {
        atrasados.push(i); const n = -diasHasta(tarde.vence);
        items.push({ p: 1, tono: 'mal', ico: 'dinero', titulo: `${i.nombre} debe ${dinero(total)}`, sub: `${i.propiedad || ''} · renta atrasada desde el ${fecha(tarde.vence + 'T12:00:00')} (${diasTxt(n)})`, pill: ['urgente', 'Atrasada'],
          accion: h('button', { class: 'btn chico claro', type: 'button', onclick: () => dialogoPago(i, mios) }, 'Registrar pago') });
      } else if (sv.pend.some((c) => c.atrasado)) {
        atrasados.push(i);
        items.push({ p: 3, tono: 'aviso', ico: 'dinero', titulo: `${i.nombre} debe servicios: ${dinero(totalServ(sv.pend))}`, sub: `${i.propiedad || ''} · ${sv.pend.map((c) => nombreServ(c.servicio, 'es')).join(', ')}`, pill: ['urgente', 'Atrasado'],
          accion: h('button', { class: 'btn chico claro', type: 'button', onclick: () => dialogoPagoServicios(i, sv.c, sv.p) }, 'Registrar pago') });
      }
    }
    for (const a of avisosPago) items.push({ p: 1, tono: 'aviso', ico: 'dinero', titulo: `${nombre(a.inquilino_id)} dice que pagó ${dinero(a.monto)} por ${METODO_AVISO[a.metodo] || a.metodo}`, sub: `${prop(a.inquilino_id)} · el ${fechaDia(a.fecha)}${a.nota ? ' · ' + a.nota.slice(0, 60) : ''}`, pill: ['nuevo', 'Revisar banco'],
      accion: porId[a.inquilino_id] ? h('button', { class: 'btn chico claro', type: 'button', onclick: () => registrarAviso(a, porId[a.inquilino_id], pagosDe(a.inquilino_id)) }, 'Registrar') : ir('#cobro', 'Ver') });
    for (const m of ultimoMsg.values()) items.push({ p: 2, tono: 'info', ico: 'chat', titulo: 'Mensaje de ' + nombre(m.inquilino_id), sub: m.texto.slice(0, 90), accion: ir('#inquilino/' + m.inquilino_id, 'Responder') });
    for (const s of solsNuevas) items.push({ p: 2, tono: 'info', ico: 'persona', titulo: 'Solicitud nueva: ' + s.nombre, sub: `${s.unidad_texto || 'Sin unidad específica'} · ${fecha(s.creado)}`, pill: ['nuevo', 'Nueva'], accion: ir('#solicitud-ver/' + s.id, 'Revisar') });
    for (const r of reps.filter((x) => !x.urgente)) items.push({ p: r.estado === 'nuevo' ? 3 : 5, tono: r.estado === 'nuevo' ? 'aviso' : 'info', ico: 'llave', titulo: r.descripcion.slice(0, 70), sub: `${nombre(r.inquilino_id)} · ${prop(r.inquilino_id)} · ${fecha(r.creado)}`, pill: [r.estado, T.es.estados[r.estado]], accion: ir('#reporte/' + r.id, 'Ver reporte') });
    for (const c of cierres) { const pl = plazoDeposito(c.salida), n = diasHasta(pl);
      items.push({ p: n <= 3 ? 1 : 4, tono: n <= 3 ? 'mal' : 'aviso', ico: 'casa', titulo: 'Devolver depósito de ' + (c.inquilinos ? c.inquilinos.nombre : '—'), sub: `${(c.inquilinos && c.inquilinos.propiedad) || ''} · salió el ${fechaDia(c.salida)} · antes del ${fechaDia(pl)}`, pill: [n <= 3 ? 'urgente' : 'en_proceso', n < 0 ? 'Vencido' : faltan(pl).replace('en ', 'faltan ')], accion: ir('#deposito/' + c.inquilino_id, 'Abrir') }); }
    for (const i of porVencer) { const n = diasHasta(i.contrato_fin);
      items.push({ p: n <= 30 ? 3 : 6, tono: n <= 30 ? 'aviso' : 'info', ico: 'doc', titulo: `Termina el contrato de ${i.nombre}`, sub: `${i.propiedad || ''} · ${fechaDia(i.contrato_fin)}`, pill: [n <= 30 ? 'urgente' : 'nuevo', faltan(i.contrato_fin)], accion: ir('#inquilino/' + i.id, 'Ver') }); }
    for (const x of tareasPronto) { const n = diasHasta(x.proxima);
      items.push({ p: n <= 0 ? 3 : 6, tono: n < 0 ? 'aviso' : 'info', ico: 'calendario', titulo: x.titulo, sub: (x.propiedad_id == null ? 'General' : propsR.find((p) => p.id === x.propiedad_id)?.nombre || '') + ' · ' + fechaDia(x.proxima), pill: [n < 0 ? 'urgente' : 'en_proceso', n < 0 ? 'Atrasada' : n === 0 ? 'Hoy' : `En ${diasTxt(n)}`], accion: ir('#mantenimiento', 'Ver') }); }
    for (const v of vencsPronto) { const n = diasHasta(v.fecha), [tono, txt] = faltaVenc(v);
      items.push({ p: n <= 0 ? 2 : n <= 7 ? 4 : 6, tono: n <= 0 ? 'mal' : n <= 7 ? 'aviso' : 'info', ico: 'calendario', titulo: v.titulo, sub: (propsR.find((p) => p.id === v.propiedad_id)?.nombre || '') + ' · ' + fechaDia(v.fecha) + (v.monto != null ? ' · ' + dinero(v.monto) : ''), pill: [tono, txt], accion: ir('#propiedad/' + v.propiedad_id, 'Ver') }); }
    items.sort((a, b) => a.p - b.p);
    const filaItem = (x) => h('div', { class: 'pend ' + x.tono },
      h('div', { class: 'pend-ico' }, icono(x.ico, 'currentColor', 20)),
      h('div', { class: 'pend-txt' }, h('div', { class: 'pend-tit' }, x.titulo), h('div', { class: 'muted small pend-sub' }, x.sub)),
      h('div', { class: 'pend-fin' }, x.pill ? h('span', { class: 'pill ' + x.pill[0] }, x.pill[1]) : null, x.accion));
    const VISIBLES = 7;
    const resto = h('div', { class: 'pend-lista', hidden: true }, items.slice(VISIBLES).map(filaItem));
    const verMas = items.length > VISIBLES ? h('button', { class: 'link', type: 'button', style: 'margin-top:10px', onclick: (e) => { resto.hidden = false; e.target.remove(); } }, `Ver ${items.length - VISIBLES} más`) : null;
    const secPend = h('section', { class: 'card' },
      h('div', { class: 'row between', style: 'align-items:baseline' }, h('h2', {}, 'Pendientes'), items.length ? h('span', { class: 'muted small' }, `${items.length} en total`) : null),
      items.length ? h('div', {}, h('div', { class: 'pend-lista' }, items.slice(0, VISIBLES).map(filaItem)), resto, verMas)
        : h('div', { class: 'row', style: 'gap:14px;padding:16px 0' }, h('div', { class: 'circ-ok' }, icono('check', '#fff', 26)),
          h('div', {}, h('div', { style: 'font-weight:600;font-size:18px' }, '¡Todo al día!'), h('div', { class: 'muted' }, 'No hay pagos atrasados, mensajes, reportes ni solicitudes por atender.'))));

    // --- Cobrado contra gastos, últimos 6 meses ---
    const meses6 = [5, 4, 3, 2, 1, 0].map((k) => sumaMeses(mes, -k));
    const datos = meses6.map((m) => {
      const ym = m.slice(0, 7);
      const cob = pagos.filter((p) => fechaDePago(p).slice(0, 7) === ym).reduce((a, p) => a + (+p.monto || 0), 0)
        + pagosServ.filter((p) => (p.fecha || '').slice(0, 7) === ym).reduce((a, p) => a + (+p.monto || 0), 0);
      const gas = gastos.filter((g) => (g.fecha || '').slice(0, 7) === ym).reduce((a, g) => a + (+g.monto || 0), 0);
      return { mes: m, cobrado: r2(cob), gastos: r2(gas) };
    });
    const cobradoMes = datos[5].cobrado;

    // --- Números de arriba ---
    const pagaron = inqs.filter((i) => pagadoMes(i.id)).length;
    const urgentes = reps.filter((r) => r.urgente).length;
    const hora = new Date().getHours();
    const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
    const hoyTxt = new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    const tile = (etq, valor, sub, extra) => h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, etq), h('div', { class: 'big num' }, valor), extra || null, sub ? h('div', { class: 'small tile-sub' }, sub) : null);

    pinta(paginaAdmin('resumen',
      h('div', { class: 'res-cabeza' }, h('h1', {}, saludo), h('div', { class: 'muted' }, hoyTxt.charAt(0).toUpperCase() + hoyTxt.slice(1) + ' · ' + (items.length ? `tienes ${items.length} ${items.length === 1 ? 'pendiente' : 'pendientes'}` : 'todo al día'))),
      h('div', { class: 'tiles res-tiles' },
        tile(`Cobrado en ${nombreMes(mes).split(' ')[0]}`, dinero(cobradoMes), `${pagaron} de ${inqs.length} pagaron la renta`,
          inqs.length ? h('div', { class: 'barra-prog', role: 'img', 'aria-label': `${pagaron} de ${inqs.length} pagaron` }, h('span', { style: `width:${Math.round((pagaron / inqs.length) * 100)}%` })) : null),
        tile(porCobrarServ ? 'Por cobrar (con cargos y servicios)' : 'Por cobrar (con cargos)', dinero(porCobrar),
          atrasados.length ? h('span', { style: 'color:var(--bad);font-weight:600' }, `${atrasados.length} ${atrasados.length === 1 ? 'inquilino atrasado' : 'inquilinos atrasados'}`) : 'Nadie atrasado'),
        tile('Reportes abiertos', String(reps.length), urgentes ? h('span', { style: 'color:var(--bad);font-weight:600' }, `${urgentes} ${urgentes === 1 ? 'urgente' : 'urgentes'}`) : 'Ninguno urgente'),
        tile('Mensajes nuevos', String(msgs.length), msgs.length ? `de ${ultimoMsg.size} ${ultimoMsg.size === 1 ? 'inquilino' : 'inquilinos'}` : 'Ninguno sin leer')),
      h('div', { class: 'res-grid' }, secPend, graficaMeses(datos)),
      h('section', { class: 'card', style: 'padding:0' },
        h('h2', { style: 'padding:16px 16px 4px' }, `Pagos de ${nombreMes(mes)}`),
        h('p', { class: 'muted small', style: 'margin:0;padding:0 16px 8px' }, 'Pendiente incluye rentas de meses anteriores sin pagar, el cargo por atraso de hoy y resta los abonos. Con Registrar pago anotas un pago completo o un abono, y puedes perdonar el cargo.'),
        inqs.length ? h('div', { class: 'tabla-box' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Inquilino'), h('th', { scope: 'col' }, 'Propiedad'), h('th', { scope: 'col', class: 'num' }, 'Renta'), h('th', { scope: 'col', class: 'num' }, 'Día'), h('th', { scope: 'col', class: 'num' }, 'Pendiente'), h('th', { scope: 'col' }, 'Estado'), h('th', { scope: 'col' }, h('span', { class: 'muted' }, 'Acción')))),
          h('tbody', {}, filasPago)))
          : h('p', { style: 'padding:0 16px 16px' }, 'Todavía no hay inquilinos. ', h('a', { href: '#nuevo' }, 'Agrega el primero'), '.')),
      h('details', { class: 'card' }, h('summary', { style: 'cursor:pointer;font-weight:600;min-height:28px' }, `Recordatorios de renta enviados${recs.length ? ` (últimos ${recs.length})` : ''}`),
        h('p', { class: 'muted small', style: 'margin:8px 0' }, 'Automáticos, todos los días a las 8 am: un recordatorio 3 días antes del día de pago, un aviso al día siguiente si el pago no está marcado, y otro el día que empieza el cargo por atraso. Le llegan al inquilino como mensaje en su portal' + (recs.some((r) => r.correo) ? ' y por correo.' : '. Por correo, cuando conectes tu dominio.')),
        h('div', { class: 'lista' }, recs.length ? recs.map((r) => h('a', { href: '#inquilino/' + r.inquilino_id, class: 'row between', style: 'color:inherit;font-weight:400' },
          h('div', {}, h('div', { style: 'font-weight:600' }, nombre(r.inquilino_id)), h('div', { class: 'muted small' }, `Renta de ${nombreMes(r.mes)} · ${fecha(r.enviado)}${r.correo ? ' · también por correo' : ''}`)),
          h('span', { class: 'pill ' + (r.tipo === 'antes' ? 'nuevo' : 'urgente') }, { antes: 'Recordatorio', atraso: 'Atraso', cargo: 'Cargo por atraso' }[r.tipo] || r.tipo)))
          : h('div', { class: 'muted' }, 'Todavía no se ha mandado ninguno.')))));
  }

  // Gráfica de barras: lo cobrado contra los gastos de cada mes.
  function graficaMeses(datos) {
    const corto = (m) => new Date(m + 'T12:00:00').toLocaleDateString('es-MX', { month: 'short' }).replace('.', '');
    const largo = (m) => nombreMes(m);
    const maxV = Math.max(...datos.flatMap((d) => [d.cobrado, d.gastos]), 0);
    const paso = (() => { if (!maxV) return 1000; const b = Math.pow(10, Math.floor(Math.log10(maxV / 2))); for (const f of [1, 2, 2.5, 5, 10]) if (f * b * 2 >= maxV) return f * b; return 10 * b; })();
    const tope = paso * 2;
    const k = (n) => (n >= 1000 ? '$' + (n / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 }) + 'k' : '$' + n);
    const tip = h('div', { class: 'gm-tip', hidden: true, role: 'status' });
    const area = h('div', { class: 'gm-area' });
    const mostrar = (d, col) => {
      const dif = r2(d.cobrado - d.gastos);
      tip.replaceChildren(h('div', { style: 'font-weight:600;margin-bottom:4px' }, largo(d.mes) + (d === datos[datos.length - 1] ? ' (en curso)' : '')),
        h('div', { class: 'gm-tl' }, h('i', { class: 'gm-sw cob' }), 'Cobrado', h('b', { class: 'num' }, dinero(d.cobrado))),
        h('div', { class: 'gm-tl' }, h('i', { class: 'gm-sw gas' }), 'Gastos', h('b', { class: 'num' }, dinero(d.gastos))),
        h('div', { class: 'gm-tl', style: 'border-top:1px solid var(--line);margin-top:4px;padding-top:4px' }, h('i'), 'Diferencia', h('b', { class: 'num' }, (dif < 0 ? '-' : '') + dinero(Math.abs(dif)))));
      tip.hidden = false;
      const a = area.getBoundingClientRect(), c = col.getBoundingClientRect();
      // Al lado de la columna, para no tapar las barras.
      const izq = c.left - a.left, der = izq + c.width;
      tip.style.left = (der + 196 <= a.width ? der + 6 : Math.max(0, izq - 196)) + 'px';
      for (const o of area.querySelectorAll('.gm-col')) o.classList.toggle('activo', o === col);
    };
    const ocultar = () => { tip.hidden = true; for (const o of area.querySelectorAll('.gm-col')) o.classList.remove('activo'); };
    const alto = (v) => (v > 0 ? Math.max(2, (v / tope) * 100) : 0) + '%';
    area.append(
      ...[2, 1, 0].map((n) => h('div', { class: 'gm-linea', style: `bottom:${n * 50}%` }, h('span', {}, k(paso * n)))),
      h('div', { class: 'gm-cols' }, datos.map((d, i) => {
        const col = h('div', { class: 'gm-col', tabindex: '0', 'aria-label': `${largo(d.mes)}: cobrado ${dinero(d.cobrado)}, gastos ${dinero(d.gastos)}` },
          h('div', { class: 'gm-par' }, h('div', { class: 'gm-bar cob', style: `height:${alto(d.cobrado)}` }), h('div', { class: 'gm-bar gas', style: `height:${alto(d.gastos)}` })),
          h('div', { class: 'gm-mes' + (i === datos.length - 1 ? ' actual' : '') }, corto(d.mes)));
        col.addEventListener('mouseenter', () => mostrar(d, col)); col.addEventListener('focus', () => mostrar(d, col));
        col.addEventListener('click', () => mostrar(d, col));
        return col;
      })), tip);
    area.addEventListener('mouseleave', ocultar);
    const tot = datos.reduce((a, d) => ({ c: a.c + d.cobrado, g: a.g + d.gastos }), { c: 0, g: 0 });
    return h('section', { class: 'card grafica-meses' },
      h('h2', {}, 'Cobrado y gastos'),
      h('div', { class: 'gm-leyenda' }, h('span', {}, h('i', { class: 'gm-sw cob' }), 'Cobrado'), h('span', {}, h('i', { class: 'gm-sw gas' }), 'Gastos'), h('span', { class: 'muted' }, 'últimos 6 meses')),
      area,
      h('div', { class: 'gm-pie' },
        h('div', {}, h('div', { class: 'muted small' }, 'Cobrado en 6 meses'), h('div', { class: 'num', style: 'font-weight:600' }, dinero(tot.c))),
        h('div', {}, h('div', { class: 'muted small' }, 'Gastos en 6 meses'), h('div', { class: 'num', style: 'font-weight:600' }, dinero(tot.g))),
        h('div', {}, h('div', { class: 'muted small' }, 'Diferencia'), h('div', { class: 'num', style: 'font-weight:600' }, (tot.c - tot.g < 0 ? '-' : '') + dinero(Math.abs(tot.c - tot.g))))),
      h('details', { style: 'margin-top:10px' }, h('summary', { class: 'small', style: 'cursor:pointer;color:var(--verde);font-weight:600' }, 'Ver como tabla'),
        h('div', { class: 'tabla-box' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Mes'), h('th', { scope: 'col', class: 'num' }, 'Cobrado'), h('th', { scope: 'col', class: 'num' }, 'Gastos'))),
          h('tbody', {}, datos.map((d) => h('tr', {}, h('td', {}, largo(d.mes)), h('td', { class: 'num' }, dinero(d.cobrado)), h('td', { class: 'num' }, dinero(d.gastos))))))),
        h('p', { class: 'muted small', style: 'margin:6px 0 0' }, 'Cobrado = renta, cargos y servicios por fecha de pago. Gastos = lo anotado en la pestaña Gastos.')));
  }

  async function admInquilinos(vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const inqs = await q(sb.from('inquilinos').select('*').order('activo', { ascending: false }).order('nombre'));
    if (!vigente()) return;
    pinta(paginaAdmin('inquilinos',
      h('div', { class: 'row between' }, h('h1', {}, 'Inquilinos'), h('a', { class: 'btn chico', href: '#nuevo' }, 'Agregar inquilino')),
      h('section', { class: 'card', style: 'padding:0' }, h('div', { class: 'tabla-box' }, h('table', {},
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Nombre'), h('th', { scope: 'col' }, 'Correo'), h('th', { scope: 'col' }, 'Propiedad'), h('th', { scope: 'col', class: 'num' }, 'Renta'), h('th', { scope: 'col' }, 'Enlace de pago'), h('th', { scope: 'col' }, 'Contrato hasta'), h('th', { scope: 'col' }, 'Estado'))),
        h('tbody', {}, inqs.length ? inqs.map((i) => h('tr', {},
          h('td', {}, h('a', { href: '#inquilino/' + i.id }, i.nombre)), h('td', {}, i.email), h('td', {}, i.propiedad), h('td', { class: 'num' }, dinero(i.renta)),
          h('td', {}, linkSeguro(i.link_pago) ? 'Sí' : h('span', { class: 'muted' }, 'No')),
          h('td', {}, i.contrato_fin ? h('span', { class: i.activo && diasHasta(i.contrato_fin) <= 60 ? 'urg' : '' }, fechaDia(i.contrato_fin)) : h('span', { class: 'muted' }, '—')), h('td', {}, i.activo ? 'Activo' : h('span', { class: 'muted' }, 'Inactivo'))))
          : h('tr', {}, h('td', { colspan: '7', class: 'muted' }, 'Todavía no hay inquilinos.'))))))));
  }

  const listaPropiedades = () => opcional(sb.from('propiedades').select('id,nombre,unidades').order('nombre'));
  async function admNuevo(vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const props = await listaPropiedades();
    if (!vigente()) return;
    let pre = null;
    try { pre = JSON.parse(sessionStorage.getItem('arso-prefill') || 'null'); } catch { pre = null; }
    sessionStorage.removeItem('arso-prefill');
    pinta(paginaAdmin('inquilinos', h('a', { href: '#inquilinos' }, '‹ Inquilinos'), h('h1', {}, 'Agregar inquilino'),
      pre ? aviso(`Datos tomados de la solicitud de ${pre.nombre}. Revisa el día de pago, las fechas del contrato y guarda.`) : null, admFormInquilino(null, props, pre)));
  }

  function admFormInquilino(inq, props, pre) {
    const nuevo = !inq;
    const base = inq || pre || null;
    const campo = (etq, input) => h('label', { class: 'campo' }, etq, input);
    const f = {
      nombre: h('input', { type: 'text', required: true, value: base?.nombre || '' }),
      email: h('input', { type: 'email', required: true, value: base?.email || '' }),
      propiedad_id: h('select', {}, h('option', { value: '' }, props.length ? '— Elige una propiedad —' : '— Primero agrega propiedades —'),
        props.map((p) => h('option', { value: String(p.id), selected: base?.propiedad_id === p.id }, p.nombre + (p.unidades ? ` (unidades ${p.unidades})` : '')))),
      unidad: h('input', { type: 'text', maxlength: '20', value: base?.unidad || '', placeholder: 'Ej.: 1 (opcional)' }),
      renta: h('input', { type: 'number', min: '0', step: '0.01', required: true, value: base?.renta ?? '' }),
      dia_pago: h('input', { type: 'number', min: '1', max: '31', required: true, value: base?.dia_pago ?? 1 }),
      link_pago: h('input', { type: 'url', value: base?.link_pago || '', placeholder: 'https://… (opcional)' }),
      contrato_inicio: h('input', { type: 'date', value: base?.contrato_inicio || '' }),
      contrato_fin: h('input', { type: 'date', value: base?.contrato_fin || '' }),
      cargo_tardio: h('input', { type: 'number', min: '0', step: '0.01', value: base?.cargo_tardio ?? 75 }),
      cargo_diario: h('input', { type: 'number', min: '0', step: '0.01', value: base?.cargo_diario ?? 15 }),
      dias_gracia: h('input', { type: 'number', min: '0', max: '28', step: '1', value: base?.dias_gracia ?? 5 }),
      activo: h('input', { type: 'checkbox', checked: inq ? inq.activo : true, style: 'width:22px;height:22px' }),
    };
    // Servicios compartidos: qué porcentaje de cada recibo paga (vacío = no lo comparte).
    const servI = Object.fromEntries(SERV_CONFIG.map((k) => [k, h('input', { type: 'number', min: '0', max: '100', step: '0.01', inputmode: 'decimal', placeholder: '—',
      value: +((base?.servicios || {})[k] || 0) > 0 ? String(+base.servicios[k]) : '', 'aria-label': `Porcentaje de ${nombreServ(k, 'es').toLowerCase()}` })]));
    const bloqueServ = h('details', { class: 'stack', open: configServ(base).length ? true : null, style: 'border:1px solid var(--linea, #ddd);border-radius:10px;padding:10px 14px' },
      h('summary', { style: 'font-weight:600;cursor:pointer;min-height:28px' }, 'Servicios compartidos (agua, luz, gas)' + (configServ(base).length ? ` · ${textoConfigServ(base)}` : '')),
      h('p', { class: 'muted small', style: 'margin:8px 0' }, 'Si el inquilino paga parte de los recibos, escribe qué porcentaje de cada uno (por ejemplo 50). Déjalo vacío si no lo comparte. Luego, en la pestaña Servicios, escribes el total de cada recibo y el portal le cobra su parte.'),
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px' }, SERV_CONFIG.map((k) => h('label', { class: 'campo' }, `${nombreServ(k, 'es')} (%)`, servI[k]))),
      h('div', { class: 'row', style: 'gap:14px;margin-top:8px' },
        h('button', { class: 'link small', type: 'button', onclick: () => { ['agua', 'luz', 'gas'].forEach((k) => { servI[k].value = '50'; }); } }, 'Mitad de agua, luz y gas'),
        h('button', { class: 'link small', type: 'button', onclick: () => { SERV_CONFIG.forEach((k) => { servI[k].value = ''; }); } }, 'No comparte')));
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, nuevo ? 'Guardar inquilino' : 'Guardar cambios');
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const link = f.link_pago.value.trim();
      if (link && !linkSeguro(link)) { msg.append(aviso('El enlace de pago debe empezar con https://', true)); return; }
      const ini = f.contrato_inicio.value || null, fin = f.contrato_fin.value || null;
      const servicios = {};
      for (const k of SERV_CONFIG) {
        const v = servI[k].value.trim();
        if (v === '' || +v === 0) continue;
        if (!(+v > 0 && +v <= 100)) { msg.append(aviso(`El porcentaje de ${nombreServ(k, 'es').toLowerCase()} debe ser entre 1 y 100.`, true)); return; }
        servicios[k] = r2(+v);
      }
      if (ini && fin && fin < ini) { msg.append(aviso('El contrato no puede terminar antes de empezar.', true)); return; }
      if (!f.propiedad_id.value && !inq?.propiedad) { msg.append(aviso('Elige la propiedad.', true)); return; }
      const datos = { nombre: f.nombre.value.trim(), email: f.email.value.trim().toLowerCase(),
        propiedad_id: f.propiedad_id.value ? +f.propiedad_id.value : null, unidad: f.unidad.value.trim(),
        renta: +f.renta.value, dia_pago: +f.dia_pago.value, link_pago: link || null, contrato_inicio: ini, contrato_fin: fin, activo: f.activo.checked,
        cargo_tardio: +f.cargo_tardio.value || 0, cargo_diario: +f.cargo_diario.value || 0, dias_gracia: Math.min(28, Math.max(0, Math.round(+f.dias_gracia.value || 0))) };
      const conServ = Object.keys(servicios).length > 0 || configServ(inq).length > 0;
      if (conServ) datos.servicios = servicios;
      boton.disabled = true;
      const guardar = (d) => (nuevo ? sb.from('inquilinos').insert(d).select().single() : sb.from('inquilinos').update(d).eq('id', inq.id).select().single());
      try {
        let res = await guardar(datos);
        // Si todavía no se corrió servicios.sql (o recordatorios.sql), se guarda sin esas columnas.
        let faltaServ = false;
        if (res.error && /PGRST204|42703/.test(res.error.code || '') && 'servicios' in datos) {
          const { servicios: _s, ...sinServ } = datos;
          res = await guardar(sinServ); faltaServ = !res.error;
        }
        if (res.error && /PGRST204|42703/.test(res.error.code || '')) {
          const { cargo_tardio, cargo_diario, dias_gracia, servicios: _s, ...sinCargos } = datos;
          res = await guardar(sinCargos); faltaServ = faltaServ || ('servicios' in datos && !res.error);
        }
        if (faltaServ) alert('Se guardó el inquilino, pero los servicios compartidos no: falta correr supabase/servicios.sql en Supabase.');
        if (res.error) throw res.error;
        const fila = res.data;
        location.hash = '#inquilino/' + fila.id;
        if (!nuevo) render();
      } catch (err) {
        console.error(err); boton.disabled = false;
        msg.append(aviso(err.code === '23505' ? 'Ya existe un inquilino con ese correo.' : 'No se pudo guardar. Revisa los datos.', true), err.code === '23505' ? null : detalle(err));
      }
    } },
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(240px,1fr))' },
        campo('Nombre', f.nombre), campo('Correo', f.email), campo('Propiedad', f.propiedad_id), campo('Unidad', f.unidad), campo('Renta mensual ($)', f.renta), campo('Día de pago', f.dia_pago), campo('Enlace para pagar', f.link_pago),
        campo('Contrato empieza', f.contrato_inicio), campo('Contrato termina', f.contrato_fin),
        campo('Cargo por atraso ($)', f.cargo_tardio), campo('Cargo por día de atraso ($)', f.cargo_diario), campo('Días de gracia', f.dias_gracia)),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Cargo por atraso: con día de pago 1 y 5 días de gracia, el día 6 se suma el cargo y luego el cargo por día, hasta que marques el pago. Pon 0 para no cobrar cargos a este inquilino.'),
      bloqueServ,
      h('label', { class: 'row', style: 'font-weight:600' }, f.activo, 'Activo (puede entrar al portal)'),
      h('p', { class: 'muted small', style: 'margin:0' }, 'El inquilino entra escribiendo este correo en el portal. Si quitas "Activo", ya no podrá entrar. Con la fecha de fin del contrato te avisamos por correo 60, 30 y 7 días antes.'),
      inq && !inq.propiedad_id && inq.propiedad ? h('p', { class: 'muted small', style: 'margin:0' }, `Dirección escrita antes: "${inq.propiedad}". Elige la propiedad de la lista para ligarlo.`) : null,
      h('div', { class: 'row' }, boton), msg);
    return form;
  }

  function seccionPendiente(inq, pagos) {
    const debe = deudas(inq, pagos);
    const total = debe.reduce((a, d) => a + d.total, 0);
    return h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Pendiente'), h('span', { style: 'font-weight:700;font-size:18px' }, debe.length ? dinero(total) : 'Al corriente')),
      debe.length ? h('div', { class: 'lista' }, debe.map((d) => h('div', { class: 'row between' },
        h('div', {}, h('div', {}, `Renta de ${nombreMes(d.mes)}`), h('div', { class: 'muted small' }, `vence el ${fechaDia(d.vence)}` + (d.cargo ? ` · cargo por atraso ${dinero(d.cargo)}` : '') + (d.abonado ? ` · abonado ${dinero(d.abonado)}` : ''))),
        h('span', { class: d.atrasada ? 'pill urgente' : 'pill en_proceso' }, dinero(d.total))))) : null,
      debe.length ? h('div', { class: 'row', style: 'margin-top:12px' }, h('button', { class: 'btn chico', onclick: () => dialogoPago(inq, pagos) }, 'Registrar pago')) : null);
  }

  async function admInquilino(id, vigente) {
    pinta(paginaAdmin('inquilinos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [inq, reps, pagos, docs, props, contratos, inspecciones, deps, cierres] = await Promise.all([
      q(sb.from('inquilinos').select('*').eq('id', id).maybeSingle()),
      q(sb.from('reportes').select('id,descripcion,estado,creado,urgente').eq('inquilino_id', id).order('creado', { ascending: false }).limit(20)),
      q(sb.from('pagos').select('*').eq('inquilino_id', id).gte('mes', hace12()).order('mes', { ascending: false })),
      opcional(sb.from('documentos').select('*').eq('inquilino_id', id).order('creado', { ascending: false })),
      listaPropiedades(),
      (async () => { const ids = (await opcional(sb.from('contrato_firmantes').select('contrato_id').eq('inquilino_id', id))).map((f) => f.contrato_id);
        return leerContratos((cols) => ids.length ? sb.from('contratos').select(cols).in('id', ids).order('creado', { ascending: false }) : sb.from('contratos').select(cols).eq('inquilino_id', id).order('creado', { ascending: false })); })(),
      opcional(sb.from('inspecciones').select('id,tipo,fecha,estado,areas,creado').eq('inquilino_id', id).order('creado', { ascending: false })),
      opcional(sb.from('depositos').select('*').eq('inquilino_id', id).order('recibido')),
      opcional(sb.from('deposito_cierres').select('*').eq('inquilino_id', id)),
    ]);
    const [cobrosServ, pagosServ] = await Promise.all([
      opcional(sb.from('servicio_cobros').select('*').eq('inquilino_id', id).order('vence', { ascending: false }).limit(100)),
      opcional(sb.from('servicio_pagos').select('*').eq('inquilino_id', id))]);
    const [urls, urlsServ] = await Promise.all([enlacesDocs(docs), enlacesServ(deudasServicios(cobrosServ, pagosServ))]);
    if (!vigente()) return;
    if (!inq) { pinta(paginaAdmin('inquilinos', aviso('No se encontró ese inquilino.', true))); return; }
    const lado = h('div', { class: 'stack' },
      h('details', { class: 'card' }, h('summary', { style: 'font-weight:600;cursor:pointer;min-height:32px' }, 'Datos del inquilino'), h('div', { style: 'margin-top:12px' }, admFormInquilino(inq, props))),
      h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Contratos'), h('a', { class: 'btn chico', href: '#contrato-nuevo/' + inq.id }, 'Crear contrato')),
        h('div', { class: 'lista' }, contratos.length ? contratos.map(filaContrato) : h('div', { class: 'muted' }, 'Todavía no hay contratos.'))),
      admDocumentos(inq, docs, urls),
      seccionInspecciones(inq, inspecciones),
      h('section', { class: 'card' }, h('h2', {}, 'Reportes'), h('div', { class: 'lista' }, reps.length ? reps.map((r) => h('a', { href: '#reporte/' + r.id, class: 'row between', style: 'color:inherit;font-weight:400' },
        h('span', { style: 'overflow-wrap:anywhere' }, r.urgente ? h('span', { class: 'urg' }, 'Urgente · ') : null, r.descripcion.slice(0, 60), h('span', { class: 'muted small' }, ' · ' + fecha(r.creado))),
        h('span', { class: 'pill ' + r.estado }, T.es.estados[r.estado]))) : h('div', { class: 'muted' }, 'Sin reportes.'))),
      seccionPendiente(inq, pagos),
      seccionServiciosAdm(inq, cobrosServ, pagosServ, urlsServ),
      seccionDeposito(inq, deps, cierres[0]),
      h('section', { class: 'card' }, h('h2', {}, 'Pagos registrados'), h('div', { class: 'lista' }, pagos.length ? gruposPagos(pagos).map((g) => h('div', { class: 'row between' },
        h('div', {}, h('div', {}, mesesTexto(g, 'es-MX')),
          h('div', { class: 'muted small' }, `Pago del ${fechaDia(g.fecha)}` + (g.filas.some((f) => f.liquidado === false) ? ' · abono' : '') + (g.cargo ? ` · incluye ${dinero(g.cargo)} de cargo por atraso` : '') + (g.nota ? ` · ${g.nota}` : '')),
          h('div', { class: 'row', style: 'gap:14px' }, botonRecibo(g, inq, pagos, 'Recibo PDF'),
            h('button', { class: 'link small', type: 'button', style: 'color:var(--bad)', onclick: async (e) => { e.target.disabled = true; try { if (await borrarPago(g)) render(); } catch (err) { console.error(err); alert('No se pudo borrar.'); } e.target.disabled = false; } }, 'Borrar'))),
        h('span', {}, dinero(g.monto)))) : h('div', { class: 'muted' }, 'Sin pagos registrados.'))));
    await vistaChat({ inquilinoId: id, soyAdmin: true, vigente,
      cabecera: h('div', { class: 'stack', style: 'gap:4px;margin-bottom:12px' }, h('a', { href: '#inquilinos' }, '‹ Inquilinos'), h('h1', {}, inq.nombre), h('div', { class: 'muted' }, `${inq.propiedad} · ${inq.email}`),
        inq.contrato_fin ? h('div', { class: 'muted small' }, `Contrato hasta el ${fechaDia(inq.contrato_fin)} (${faltan(inq.contrato_fin)})`) : null, h('h2', { style: 'margin-top:16px' }, 'Conversación')),
      contenedor: (chat) => paginaAdmin('inquilinos', h('div', { class: 'grid', style: 'align-items:start' }, chat, lado)) });
  }

  async function admPropiedades(vigente) {
    pinta(paginaAdmin('propiedades', h('p', { class: 'cargando' }, 'Cargando…')));
    const [props, inqs, vencs] = await Promise.all([
      listaPropiedades(),
      q(sb.from('inquilinos').select('*').eq('activo', true).order('nombre')),
      opcional(sb.from('vencimientos').select('*').eq('activo', true).order('fecha')),
    ]);
    if (!vigente()) return;
    const deProp = (id) => inqs.filter((i) => i.propiedad_id === id);
    const pronto = vencs.filter((v) => diasHasta(v.fecha) <= Math.max(30, v.avisar_dias));

    // Formulario para agregar o cambiar una propiedad.
    function formProp(p, alTerminar) {
      const nombre = h('input', { type: 'text', required: true, maxlength: '200', value: p?.nombre || '', placeholder: 'Ej.: 123 E Main St', 'aria-label': 'Nombre o dirección' });
      const unidades = h('input', { type: 'text', maxlength: '200', value: p?.unidades || '', placeholder: 'Ej.: 1 y 2 (opcional)', 'aria-label': 'Unidades' });
      const msg = h('div');
      const boton = h('button', { class: 'btn chico', type: 'submit' }, p ? 'Guardar' : 'Agregar propiedad');
      return h('form', { class: 'stack', style: 'gap:10px', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren(); boton.disabled = true;
        const datos = { nombre: nombre.value.trim(), unidades: unidades.value.trim() };
        try {
          if (p) await q(sb.from('propiedades').update(datos).eq('id', p.id));
          else await q(sb.from('propiedades').insert(datos));
          render();
        } catch (err) { console.error(err); boton.disabled = false; msg.append(aviso('No se pudo guardar. Inténtalo otra vez.', true), detalle(err)); }
      } },
        h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px' },
          h('label', { class: 'campo' }, 'Nombre o dirección', nombre), h('label', { class: 'campo' }, 'Unidades', unidades)),
        h('div', { class: 'row', style: 'gap:8px' }, boton, alTerminar ? h('button', { class: 'btn chico claro', type: 'button', onclick: alTerminar }, 'Cancelar') : null), msg);
    }

    const filas = props.map((p) => {
      const suyos = deProp(p.id);
      const fila = h('div', { class: 'row between', style: 'align-items:flex-start' });
      const ver = () => fila.replaceChildren(
        h('div', { style: 'min-width:0' },
          h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, p.nombre),
          h('div', { class: 'muted small' }, [p.unidades ? `Unidades ${p.unidades}` : null,
            suyos.length ? suyos.map((i) => i.nombre + (i.unidad ? ` (${i.unidad})` : '')).join(', ') : 'Sin inquilinos'].filter(Boolean).join(' · ')),
          (() => { const v = vencs.find((x) => x.propiedad_id === p.id); return v ? h('div', { class: 'small', style: diasHasta(v.fecha) <= 30 ? 'color:var(--bad)' : 'color:var(--muted)' }, `Próximo: ${v.titulo} · ${fechaDia(v.fecha)}`) : null; })()),
        h('div', { class: 'row', style: 'gap:8px' },
          h('a', { class: 'btn chico', href: '#propiedad/' + p.id, style: 'width:auto' }, 'Ficha'),
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: editar }, 'Cambiar'),
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async (e) => {
            const aviso2 = suyos.length ? `\n\n${suyos.length === 1 ? 'Tiene 1 inquilino' : `Tiene ${suyos.length} inquilinos`}. Seguirán en el portal con la dirección escrita, pero sin ligarse a la lista.` : '';
            if (!confirm(`¿Borrar "${p.nombre}" de la lista?${aviso2}`)) return;
            e.target.disabled = true;
            try { await q(sb.from('propiedades').delete().eq('id', p.id)); render(); }
            catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar. Inténtalo otra vez.'); }
          } }, 'Borrar')));
      function editar() { fila.replaceChildren(h('div', { style: 'flex:1' }, formProp(p, ver))); }
      ver();
      return fila;
    });

    pinta(paginaAdmin('propiedades',
      h('div', { class: 'row between' }, h('h1', {}, 'Propiedades'), h('span', { class: 'muted' }, `${props.length} en total`)),
      pronto.length ? h('section', { class: 'card stack', style: 'gap:8px' }, h('h2', { style: 'margin:0' }, 'Vencimientos próximos'),
        h('div', { class: 'lista' }, pronto.map((v) => filaVenc(v, { conProp: true, props })))) : null,
      h('section', { class: 'card' }, h('h2', {}, 'Nueva propiedad'), formProp(null)),
      h('section', { class: 'card' }, h('div', { class: 'lista' }, filas.length ? filas : h('div', { class: 'muted' }, 'Todavía no hay propiedades.'))),
      h('p', { class: 'muted small', style: 'margin:0' }, 'Si cambias el nombre de una propiedad, también se cambia en sus inquilinos. Los inquilinos no ven esta lista.')));
  }

  function admDocumentos(inq, docs, urls) {
    const lista = docs.map((d) => {
      const borrar = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async () => {
        if (!confirm(`¿Borrar "${d.nombre}"? ${inq.nombre} ya no lo podrá ver.`)) return;
        borrar.disabled = true;
        try {
          await q(sb.from('documentos').delete().eq('id', d.id));
          const { error } = await sb.storage.from('documentos').remove([d.archivo]);
          if (error) console.error(error);
          render();
        } catch (e) { console.error(e); borrar.disabled = false; alert('No se pudo borrar. Inténtalo otra vez.'); }
      } }, 'Borrar');
      const url = urls[d.archivo];
      return h('div', { class: 'row between' },
        h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, d.nombre),
          h('div', { class: 'muted small' }, (d.es_contrato ? 'Contrato · ' : '') + fecha(d.creado))),
        h('div', { class: 'row', style: 'gap:8px' },
          url ? h('a', { class: 'btn chico claro', href: url, target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, 'Abrir') : null, borrar));
    });

    const nombre = h('input', { type: 'text', required: true, maxlength: '200', placeholder: 'Ej.: Contrato 2026-2027' });
    const archivo = h('input', { type: 'file', required: true, accept: 'application/pdf,image/*', onchange: () => {
      const f = archivo.files[0];
      if (f && !nombre.value.trim()) nombre.value = f.name.replace(/\.[^.]+$/, '').slice(0, 200);
    } });
    const esContrato = h('input', { type: 'checkbox', style: 'width:22px;height:22px' });
    const msg = h('div');
    const boton = h('button', { class: 'btn chico', type: 'submit' }, 'Subir documento');
    const form = h('form', { class: 'stack', style: 'gap:12px;margin-top:16px', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const f = archivo.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { msg.append(aviso('El archivo pesa más de 20 MB. Elige otro.', true)); return; }
      const ext = (f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
      const ruta = `${inq.id}/${crypto.randomUUID()}.${ext}`;
      boton.disabled = true; boton.textContent = 'Subiendo…';
      try {
        await q(sb.storage.from('documentos').upload(ruta, f, { contentType: f.type || 'application/pdf' }));
        try { await q(sb.from('documentos').insert({ inquilino_id: inq.id, nombre: nombre.value.trim(), es_contrato: esContrato.checked, archivo: ruta })); }
        catch (err) { await sb.storage.from('documentos').remove([ruta]); throw err; }
        render();
      } catch (err) {
        console.error(err); boton.disabled = false; boton.textContent = 'Subir documento';
        msg.append(aviso(/mime|type/i.test(err.message || '') ? 'Ese tipo de archivo no se puede subir. Usa PDF o foto.' : 'No se pudo subir. Inténtalo otra vez.', true), detalle(err));
      }
    } },
      h('label', { class: 'campo' }, 'Archivo (PDF o foto)', archivo),
      h('label', { class: 'campo' }, 'Nombre', nombre),
      h('label', { class: 'row', style: 'font-weight:600' }, esContrato, 'Es el contrato'),
      h('div', {}, boton), msg);

    return h('section', { class: 'card' }, h('h2', {}, 'Documentos'),
      h('p', { class: 'muted small', style: 'margin:0 0 4px' }, `${inq.nombre} puede ver y descargar estos documentos desde su portal.`),
      h('div', { class: 'lista' }, lista.length ? lista : h('div', { class: 'muted' }, 'Todavía no hay documentos.')),
      form);
  }

  async function admReporte(id, vigente) {
    pinta(paginaAdmin('resumen', h('p', { class: 'cargando' }, 'Cargando…')));
    const num = Number(id);
    const r = Number.isInteger(num) ? await q(sb.from('reportes').select('*, inquilinos(id,nombre,propiedad,propiedad_id)').eq('id', num).maybeSingle()) : null;
    if (!vigente()) return;
    if (!r) { pinta(paginaAdmin('resumen', aviso('No se encontró ese reporte.', true))); return; }
    let foto = null;
    if (r.foto) {
      const { data } = await sb.storage.from('fotos').createSignedUrl(r.foto, 3600);
      if (data?.signedUrl) foto = h('img', { class: 'foto-rep', src: data.signedUrl, alt: 'Foto del reporte' });
    }
    if (!vigente()) return;
    const sel = h('select', { id: 'estado' }, Object.entries(T.es.estados).map(([v, txt]) => h('option', { value: v, selected: v === r.estado }, txt)));
    const msg = h('div');
    const boton = h('button', { class: 'btn chico', type: 'submit' }, 'Guardar');
    const proveedor = h('input', { type: 'text', maxlength: '150', value: r.proveedor || '', placeholder: 'Ej.: Juan el plomero' });
    const costo = h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', value: r.costo ?? '', placeholder: '0.00' });
    const cat = h('select', {}, Object.entries(CATEGORIAS).map(([k, v]) => h('option', { value: k, selected: k === 'reparaciones' }, v)));
    const aGastos = h('input', { type: 'checkbox', checked: true, style: 'width:20px;height:20px' });
    const enGastos = h('div', { class: 'small' }, r.gasto_id ? h('a', { href: '#gastos' }, '✓ Anotado en Gastos (si cambias el costo, se actualiza) ›') : null);
    pinta(paginaAdmin('resumen',
      h('a', { href: '#' }, '‹ Resumen'),
      h('div', { class: 'grid', style: 'align-items:start' },
        h('section', { class: 'card stack' },
          h('div', { class: 'row between' }, h('h1', { style: 'font-size:22px' }, `Reporte #${r.id}`), r.urgente ? h('span', { class: 'pill urgente' }, 'Urgente') : null),
          h('div', { class: 'muted' }, `${r.inquilinos?.nombre || ''} · ${r.inquilinos?.propiedad || ''} · ${fechaHora(r.creado)}`),
          h('p', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;margin:0;font-size:17px' }, r.descripcion),
          foto),
        h('form', { class: 'card stack', onsubmit: async (e) => {
          e.preventDefault(); boton.disabled = true; msg.replaceChildren();
          const monto = costo.value === '' ? null : r2(+costo.value);
          const cambios = { estado: sel.value };
          const conCosto = 'costo' in r;   // ¿ya se corrió mantenimiento.sql?
          if (conCosto) Object.assign(cambios, { costo: monto, proveedor: proveedor.value.trim(), terminado: sel.value === 'terminado' ? (r.terminado || new Date().toISOString()) : null });
          try {
            const desc = `Reporte #${r.id}: ${r.descripcion.replace(/\s+/g, ' ').slice(0, 120)}${proveedor.value.trim() ? ' · ' + proveedor.value.trim() : ''}`;
            if (conCosto && monto > 0 && aGastos.checked) {
              if (r.gasto_id) await q(sb.from('gastos').update({ monto, categoria: cat.value, descripcion: desc }).eq('id', r.gasto_id));
              else { const g = await q(sb.from('gastos').insert({ propiedad_id: r.inquilinos?.propiedad_id ?? null, fecha: hoyISO(), categoria: cat.value, monto, descripcion: desc }).select().single()); cambios.gasto_id = g.id; r.gasto_id = g.id; }
            }
            await q(sb.from('reportes').update(cambios).eq('id', r.id));
            msg.append(aviso(monto > 0 && aGastos.checked && conCosto ? 'Guardado. El costo quedó anotado en Gastos.' : 'Guardado.'));
            if (cambios.gasto_id) enGastos.replaceChildren(h('a', { href: '#gastos' }, '✓ Anotado en Gastos ›'));
          } catch (err) { console.error(err); msg.append(aviso('No se pudo guardar. ' + (err.message || ''), true)); }
          boton.disabled = false;
        } },
          h('label', { class: 'campo', for: 'estado' }, 'Estado', sel),
          'costo' in r ? h('div', { class: 'stack', style: 'gap:10px;border-top:1px solid #E6E3DB;padding-top:12px' },
            h('strong', {}, 'Costo de la reparación (opcional)'),
            h('label', { class: 'campo' }, 'Quién lo arregló', proveedor),
            h('div', { class: 'grid', style: 'gap:10px' }, h('label', { class: 'campo' }, 'Costo ($)', costo), h('label', { class: 'campo' }, 'Categoría', cat)),
            r.gasto_id ? null : h('label', { class: 'row', style: 'gap:10px;font-weight:500' }, aGastos, 'Anotarlo en Gastos de ' + (r.inquilinos?.propiedad || 'la propiedad')),
            enGastos)
            : h('p', { class: 'muted small', style: 'margin:0' }, 'Para anotar el costo de la reparación, corre supabase/mantenimiento.sql en Supabase.'),
          h('div', {}, boton), msg,
          h('a', { href: '#inquilino/' + r.inquilino_id }, `Escribirle a ${r.inquilinos?.nombre || 'el inquilino'} ›`)))));
  }

  // ======================= Contratos para firmar =======================
  const ESTADOS_CONTRATO = { borrador: ['Borrador', 'nuevo'], enviado: ['Enviado para firmar', 'en_proceso'], firmado: ['Firmado', 'terminado'] };
  const pillContrato = (estado) => h('span', { class: 'pill ' + ESTADOS_CONTRATO[estado][1] }, ESTADOS_CONTRATO[estado][0]);
  const firmantesDe = (c) => (c.contrato_firmantes || []).slice().sort((a, b) => a.orden - b.orden);
  const nombresDe = (c) => { const f = firmantesDe(c); return f.length ? f.map((x) => x.nombre).join(', ') : (c.inquilinos ? c.inquilinos.nombre : ''); };
  const filaContrato = (c) => {
    const f = firmantesDe(c), listos = f.filter((x) => x.firmado).length;
    return h('a', { href: '#contrato/' + c.id, class: 'row between', style: 'color:inherit;font-weight:400' },
      h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, c.titulo),
        h('div', { class: 'muted small' }, [nombresDe(c), c.firmado ? 'firmado el ' + fecha(c.firmado) : 'creado el ' + fecha(c.creado),
          c.estado === 'enviado' && f.length > 1 ? `${listos} de ${f.length} firmaron` : null].filter(Boolean).join(' · '))),
      pillContrato(c.estado));
  };
  // Lee contratos y, aparte, quién los firma (si ya se corrió contratos_varios.sql).
  // El nombre de la relación va escrito porque contratos e inquilinos tienen dos relaciones.
  async function leerContratos(armar) {
    const lista = await opcional(armar('id,titulo,estado,creado,firmado,inquilino_id,inquilinos!contratos_inquilino_id_fkey(nombre)'));
    if (!lista.length) return lista;
    const firm = await opcional(sb.from('contrato_firmantes').select('contrato_id,inquilino_id,nombre,email,orden,firmado').in('contrato_id', lista.map((c) => c.id)));
    return lista.map((c) => ({ ...c, contrato_firmantes: firm.filter((f) => f.contrato_id === c.id) }));
  }

  // Campos que se llenan solos en una plantilla: [clave, etiqueta, tipo]
  const CAMPOS = [
    ['inquilino', 'Nombre del inquilino', 'texto'], ['propiedad', 'Dirección de la propiedad', 'texto'], ['unidad', 'Unidad', 'texto'],
    ['renta', 'Renta mensual', 'dinero'], ['dia_pago', 'Día de pago', 'texto'], ['inicio', 'Fecha de inicio', 'fecha'], ['fin', 'Fecha de fin', 'fecha'],
    ['deposito', 'Depósito de seguridad', 'dinero'], ['prorrateo', 'Renta prorrateada', 'dinero'], ['cargo_mascota', 'Cargo por mascota', 'dinero'],
    ['cargo_tardio', 'Cargo por pago tardío', 'dinero'], ['cargo_tardio_dia', 'Cargo tardío por día', 'dinero'],
    ['ocupantes', 'Otros ocupantes', 'texto'], ['terminos_especiales', 'Términos especiales', 'largo'],
    ['arrendador', 'Arrendador (Landlord)', 'texto'], ['direccion_arrendador', 'Dirección del arrendador', 'texto'],
    ['telefono', 'Teléfono de emergencias', 'texto'], ['correo_avisos', 'Correo para avisos de salida', 'texto'], ['fecha_hoy', 'Fecha del contrato', 'fecha'],
  ];
  // Los que se guardan en la plantilla (iguales para todos los inquilinos).
  const FIJOS = ['arrendador', 'direccion_arrendador', 'telefono', 'correo_avisos', 'deposito', 'cargo_mascota', 'cargo_tardio', 'cargo_tardio_dia'];
  const etiquetaCampo = (k) => (CAMPOS.find((c) => c[0] === k) || [k, k])[1];
  const fechaUS = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}` : '');
  function valorParaContrato(k, tipo, v) {
    v = String(v ?? '').trim();
    if (tipo === 'dinero') { if (!v) return '$0.00'; const n = Number(v.replace(/[$,\s]/g, '')); return Number.isFinite(n) && /\d/.test(v) ? dinero(n) : v; }
    if (tipo === 'fecha') return fechaUS(v) || '__________';
    if (!v) return k === 'ocupantes' || k === 'terminos_especiales' ? 'None' : 'N/A';
    return v;
  }
  async function huellaDe(texto) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const fechaHoraAZ = (iso) => new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (Arizona time)';

  // ---- Diseño del contrato: el mismo para llenarlo, para el inquilino y para imprimir ----
  // Solo cambia cómo se ve. El texto que se firma (y su huella) es c.texto, sin cambios.
  const membrete = () => h('div', { class: 'membrete' }, h('img', { src: 'img/logo-horizontal.png', alt: C.empresa || 'Arso Group' }),
    h('div', { class: 'membrete-datos' }, h('div', {}, C.telefono || ''), h('div', {}, 'arsotenant.com')));
  const RE_DATO = /^([^:.;{}]{2,45}):(?:\s+(.*))?$/;   // "Monthly rent: $1,500.00"
  // Parte un texto en letras y campos. Sin hacerCampo, el texto va tal cual.
  function piezas(txt, hacerCampo) {
    if (!hacerCampo) return [txt];
    const out = []; let i = 0;
    for (const m of txt.matchAll(RE_CAMPO)) { out.push(txt.slice(i, m.index), hacerCampo(m[1])); i = m.index + m[0].length; }
    out.push(txt.slice(i));
    return out.filter((x) => x !== '');
  }
  // "# Título" es un encabezado; dos o más renglones "Dato: valor" seguidos se ven como cuadros; "- " es una lista.
  function cuerpoContrato(bloques, hacerCampo) {
    const nodos = [];
    bloques.forEach((b, n) => {
      if (b.titulo) {
        if (!n) { nodos.push(h('h1', { class: 'doc-titulo' }, piezas(b.texto, hacerCampo))); return; }
        const m = b.texto.match(/^(\d+(?:\.\d+)*)[.)]?\s+(.+)$/s);
        nodos.push(h('h2', {}, m ? [h('span', { class: 'num' }, m[1]), ' ', h('span', {}, piezas(m[2], hacerCampo))] : piezas(b.texto, hacerCampo)));
        return;
      }
      const grupos = [];
      for (const linea of b.texto.split('\n')) {
        const tipo = RE_DATO.test(linea.trim()) ? 'dato' : /^\s*[-•*]\s+/.test(linea) ? 'lista' : 'texto';
        const g = grupos[grupos.length - 1];
        if (g && g.tipo === tipo) g.lineas.push(linea); else grupos.push({ tipo, lineas: [linea] });
      }
      for (const g of grupos) {
        if (g.tipo === 'dato' && g.lineas.length > 1) {
          nodos.push(h('div', { class: 'datos' }, g.lineas.map((l) => {
            const [, etq, valor = ''] = l.trim().match(RE_DATO);
            return h('div', { class: 'dato' + (valor.length > 70 || valor.includes('{{terminos_especiales}}') ? ' largo' : '') }, h('div', { class: 'dato-etq' }, etq), h('div', { class: 'dato-valor' }, piezas(valor, hacerCampo)));
          })));
        } else if (g.tipo === 'lista') nodos.push(h('ul', {}, g.lineas.map((l) => h('li', {}, piezas(l.replace(/^\s*[-•*]\s+/, ''), hacerCampo)))));
        else nodos.push(h('p', {}, piezas(g.lineas.join('\n'), hacerCampo)));
      }
    });
    return nodos;
  }
  function documento(c, firmantes = []) {
    const art = h('article', { class: 'doc hoja' }, membrete(), cuerpoContrato(partirContrato(c.texto)));
    if (c.estado !== 'borrador') {
      const firmas = h('div', { class: 'firmas' });
      firmas.append(h('div', { class: 'firma' }, h('div', { class: 'muted small' }, 'LANDLORD'),
        h('div', { class: 'firma-nombre' }, c.arrendador_firma || '—'),
        h('div', { class: 'muted small' }, (c.estado === 'vista' ? 'Signs when sent' : 'Signed electronically') + (c.enviado ? ' · ' + fechaHoraAZ(c.enviado) : ''))));
      const lista = firmantes.length ? firmantes.slice().sort((a, b) => a.orden - b.orden)
        : [{ ...c, firmado: c.estado === 'firmado' ? c.firmado : null }];
      lista.forEach((f, i) => firmas.append(f.firmado
        ? h('div', { class: 'firma' }, h('div', { class: 'muted small' }, lista.length > 1 ? `TENANT ${i + 1}` : 'TENANT'),
            f.firma_imagen && /^data:image\/png;base64,/.test(f.firma_imagen) ? h('img', { src: f.firma_imagen, alt: 'Firma de ' + f.firma_nombre, class: 'firma-img' }) : null,
            h('div', { class: 'firma-nombre' }, f.firma_nombre),
            h('div', { class: 'muted small' }, 'Signed electronically · ' + fechaHoraAZ(f.firmado)),
            h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, [f.firma_email, f.firma_ip ? 'IP ' + f.firma_ip : null].filter(Boolean).join(' · ')))
        : h('div', { class: 'firma' }, h('div', { class: 'muted small' }, lista.length > 1 ? `TENANT ${i + 1}` : 'TENANT'),
            f.nombre ? h('div', { class: 'firma-nombre', style: 'opacity:.6' }, f.nombre) : null,
            h('div', { class: 'muted', style: 'padding:16px 0' }, 'Pending signature'))));
      art.append(firmas);
      if (c.huella) art.append(h('p', { class: 'muted small', style: 'overflow-wrap:anywhere;margin-top:16px' }, 'Document fingerprint (SHA-256): ' + c.huella));
    }
    return art;
  }

  // Cuadro para firmar con el dedo o el mouse.
  function cuadroFirma() {
    const canvas = h('canvas', { class: 'firma-pad', 'aria-label': t('dibujaFirma'), role: 'img' });
    let ctx = null, dibujando = false, hay = false, ultimo = null;
    const ajustar = () => {
      const r = canvas.getBoundingClientRect(); const ppp = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(r.width * ppp)); canvas.height = Math.max(1, Math.round(r.height * ppp));
      ctx = canvas.getContext('2d'); ctx.scale(ppp, ppp); ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1C2430';
      hay = false;
    };
    const punto = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', (e) => { if (!ctx) ajustar(); dibujando = true; ultimo = punto(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
    canvas.addEventListener('pointermove', (e) => {
      if (!dibujando) return; const p = punto(e);
      ctx.beginPath(); ctx.moveTo(...ultimo); ctx.lineTo(...p); ctx.stroke(); ultimo = p; hay = true; e.preventDefault();
    });
    const fin = () => { dibujando = false; };
    canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
    requestAnimationFrame(ajustar);
    return { canvas, borrar: ajustar, tieneFirma: () => hay,
      imagen: () => { // Copia reducida en fondo blanco para que pese poco.
        const ancho = Math.min(600, canvas.width), alto = Math.round(canvas.height * ancho / canvas.width);
        const c2 = document.createElement('canvas'); c2.width = ancho; c2.height = alto;
        const x = c2.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, ancho, alto); x.drawImage(canvas, 0, 0, ancho, alto);
        return c2.toDataURL('image/png');
      } };
  }
  const botonImprimir = (texto) => h('button', { class: 'btn claro no-print', type: 'button', style: 'width:auto', onclick: () => window.print() }, texto);

  // ---------- Inquilino: leer y firmar ----------
  async function inqContrato(id, vigente) {
    pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('contrato')), h('p', { class: 'cargando' }, '…')));
    const num = Number(id);
    const [c, firmantes] = Number.isInteger(num) ? await Promise.all([q(sb.from('contratos').select('*').eq('id', num).maybeSingle()),
      opcional(sb.from('contrato_firmantes').select('*').eq('contrato_id', num))]) : [null, []];
    if (!vigente()) return;
    if (!c) { pinta(h('div', { class: 'wrap' }, encabezadoVolver(t('contrato')), aviso(t('error'), true))); return; }
    const cuerpo = [h('h1', { style: 'font-size:22px' }, c.titulo)];
    const mia = firmantes.find((f) => f.inquilino_id === st.yo.id);
    if (c.estado === 'firmado') {
      cuerpo.push(h('div', { class: 'ok no-print', style: 'padding:8px 0' }, h('div', { class: 'circ' }, icono('check', '#23502A', 30)), h('div', { style: 'font-weight:600' }, t('yaFirmaste'))),
        h('div', { class: 'no-print' }, botonImprimir(t('imprimir'))), documento(c, firmantes));
    } else if (mia && mia.firmado) {
      const faltan = firmantes.filter((f) => !f.firmado).sort((a, b) => a.orden - b.orden).map((f) => f.nombre).join(', ');
      cuerpo.push(aviso(t('faltanFirmar')(faltan || '—')), documento(c, firmantes));
    } else {
      const nombre = h('input', { type: 'text', id: 'firma-nombre', maxlength: '200', autocomplete: 'name', value: st.yo.nombre || '' });
      const pad = cuadroFirma();
      const acepto = h('input', { type: 'checkbox', id: 'acepto' });
      const msg = h('div');
      const boton = h('button', { class: 'btn', type: 'submit' }, t('firmarBtn'));
      const form = h('form', { class: 'card stack no-print', style: 'gap:14px', onsubmit: async (e) => {
        e.preventDefault(); msg.replaceChildren();
        if (nombre.value.trim().length < 2) { msg.append(aviso(t('faltaNombre'), true)); return; }
        if (!pad.tieneFirma()) { msg.append(aviso(t('faltaFirma'), true)); return; }
        if (!acepto.checked) { msg.append(aviso(t('faltaAcepto'), true)); return; }
        boton.disabled = true; boton.textContent = t('firmando');
        try {
          await q(sb.rpc('firmar_contrato', { p_id: c.id, p_nombre: nombre.value.trim(), p_imagen: pad.imagen(), p_huella: await huellaDe(c.texto) }));
          render(); window.scrollTo(0, 0);
        } catch (err) {
          console.error(err); boton.disabled = false; boton.textContent = t('firmarBtn');
          msg.append(aviso(err.message && !/fetch/i.test(err.message) ? err.message : t('error'), true));
        }
      } },
        h('h2', { style: 'margin:0' }, t('firmarBtn')),
        h('label', { class: 'campo', for: 'firma-nombre' }, t('nombreCompleto'), nombre),
        h('div', { class: 'campo' }, t('dibujaFirma'), pad.canvas,
          h('div', {}, h('button', { class: 'link', type: 'button', onclick: pad.borrar }, t('borrarFirma')))),
        h('label', { class: 'check', for: 'acepto' }, acepto, h('span', {}, t('aceptoFirma'))),
        boton, msg);
      cuerpo.push(h('p', { class: 'muted', style: 'margin:0' }, `${t('enIngles')} ${t('leeAntes')}`), documento(c, firmantes), form);
    }
    pinta(h('div', { class: 'wrap hoja-ancha' }, encabezadoVolver(t('contrato')), h('main', { class: 'stack' }, cuerpo)));
  }

  // ---------- Editor del contrato: el documento con casillas para llenar ----------
  // En la plantilla un campo es {{renta}}. En un borrador guarda también su valor: {{renta=1500}}
  // (codificado con encodeURIComponent). Al enviarlo se cambia por el texto final.
  const RE_CAMPO = /\{\{\s*([a-z_]+)\s*(?:=([^{}]*))?\}\}/g;
  const OPCIONALES = ['unidad', 'prorrateo', 'cargo_mascota', 'ocupantes', 'terminos_especiales'];
  const tipoCampo = (k) => (CAMPOS.find((c) => c[0] === k) || [k, k, 'texto'])[2];
  const esConocido = (k) => CAMPOS.some((c) => c[0] === k);
  const conValores = (texto, v) => texto.replace(RE_CAMPO, (m, k) => (String(v[k] ?? '').trim() ? `{{${k}=${encodeURIComponent(String(v[k]))}}}` : `{{${k}}}`));
  function abrirCampos(texto) {
    const valores = {};
    const limpio = texto.replace(RE_CAMPO, (m, k, x) => {
      if (x != null) { try { valores[k] = decodeURIComponent(x); } catch { valores[k] = x; } }
      return `{{${k}}}`;
    });
    return { texto: limpio, valores };
  }
  const textoFinal = (texto, v) => texto.replace(RE_CAMPO, (m, k) => {
    if (esConocido(k)) return valorParaContrato(k, tipoCampo(k), v[k]);
    return String(v[k] ?? '').trim() || `{{${k}}}`;
  });
  function partirContrato(texto) {
    const bloques = []; let p = null;
    for (const linea of texto.split(/\r?\n/)) {
      if (/^#\s+/.test(linea)) { p = null; bloques.push({ titulo: true, texto: linea.replace(/^#\s+/, '') }); continue; }
      if (!linea.trim()) { p = null; continue; }
      if (p) p.texto += '\n' + linea; else { p = { titulo: false, texto: linea }; bloques.push(p); }
    }
    return bloques;
  }

  // plantilla: solo se llenan los datos fijos; los de cada inquilino se ven como etiqueta.
  function editorContrato(textoInicial, valoresIniciales, { plantilla = false, vista = null } = {}) {
    let bloques = partirContrato(textoInicial);
    const valores = { ...valoresIniciales };
    let casillas = [];      // { k, el } en el orden del documento
    let ultimaClave = null; // para "Siguiente dato"
    let cursor = null;      // dónde insertar un dato al cambiar el texto
    const hoja = h('article', { class: 'doc hoja' });
    const estado = h('div', { class: 'estado-doc', role: 'status' });
    const siguiente = h('button', { type: 'button', class: 'btn chico', onclick: () => irSiguiente() }, 'Siguiente dato ›');
    const bLlenar = h('button', { type: 'button', onclick: () => cambiarModo('llenar') }, 'Llenar datos');
    const bTexto = h('button', { type: 'button', onclick: () => cambiarModo('texto') }, 'Cambiar el texto');
    const bVer = vista ? h('button', { type: 'button', onclick: () => cambiarModo('ver') }, 'Como lo recibe') : null;
    const insertar = h('select', { 'aria-label': 'Insertar un dato donde está el cursor' }, h('option', { value: '' }, '+ Insertar una casilla…'),
      CAMPOS.map(([k, etq]) => h('option', { value: k }, etq)));
    const ayuda = h('p', { class: 'muted small', style: 'margin:0' });
    const barra = h('div', { class: 'barra-doc no-print' },
      h('div', { class: 'modos', role: 'group', 'aria-label': 'Qué quieres hacer' }, bLlenar, bTexto, bVer), estado, siguiente, insertar);
    let modo = null;

    const lleno = (k) => !!String(valores[k] ?? '').trim();
    const texto = () => bloques.filter((b) => b.texto.trim()).map((b) => (b.titulo ? '# ' + b.texto.trim().replace(/\n+/g, ' ') : b.texto.trim())).join('\n\n');
    const claves = () => [...new Set([...texto().matchAll(RE_CAMPO)].map((m) => m[1]))];
    const faltan = () => claves().filter((k) => !lleno(k) && !OPCIONALES.includes(k) && (!plantilla || FIJOS.includes(k)));

    // El dinero se ve como en el contrato ($1,500.00); al tocarlo se edita el número.
    const mostrar = (k, el) => (tipoCampo(k) === 'dinero' && lleno(k) && document.activeElement !== el ? valorParaContrato(k, 'dinero', valores[k]) : String(valores[k] ?? ''));
    function ajustarCasilla({ k, el }) {
      const vacio = !lleno(k), opcional_ = OPCIONALES.includes(k);
      el.classList.toggle('falta', vacio && !opcional_); el.classList.toggle('opcional', vacio && opcional_);
      if (el.tagName === 'INPUT' && el.type === 'text') el.size = Math.min(60, Math.max(3, (el.value || el.placeholder).length));
    }
    function pintarEstado() {
      if (modo !== 'llenar') return;
      const hay = casillas.length, n = faltan().length;
      estado.className = 'estado-doc ' + (n ? 'faltan' : 'listo');
      estado.textContent = !hay ? 'No hay casillas para llenar' : n ? `Falta${n === 1 ? '' : 'n'} ${n} ${n === 1 ? 'dato' : 'datos'}` : '✓ Todos los datos están llenos';
      siguiente.textContent = n ? 'Ir al siguiente que falta ›' : 'Revisar datos ›';
      siguiente.hidden = !hay;
    }
    function irSiguiente() {
      const primeras = casillas.filter((c, i) => casillas.findIndex((x) => x.k === c.k) === i);
      const pend = faltan();
      const actual = primeras.findIndex((c) => c.k === ultimaClave);
      const orden = [...primeras.slice(actual + 1), ...primeras.slice(0, actual + 1)];
      const c = pend.length ? orden.find((x) => pend.includes(x.k)) : orden[0];
      if (!c) return;
      ultimaClave = c.k;
      c.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.el.focus({ preventScroll: true });
    }
    function casilla(k) {
      const etq = etiquetaCampo(k), tipo = tipoCampo(k);
      if (plantilla && !FIJOS.includes(k)) return h('span', { class: 'dato-auto', title: 'Se llena con los datos de cada inquilino' }, etq);
      const base = { class: 'casilla', 'aria-label': etq, title: etq, 'data-campo': k, value: mostrar(k, null),
        oninput: (e) => {
          valores[k] = e.target.value;
          for (const c of casillas) if (c.k === k) { if (c.el !== e.target) c.el.value = mostrar(k, c.el); ajustarCasilla(c); }
          pintarEstado();
        },
        onfocus: (e) => { ultimaClave = k; if (tipo === 'dinero') { e.target.value = String(valores[k] ?? ''); e.target.select(); } },
        onblur: (e) => { if (tipo === 'dinero' && lleno(k)) { e.target.value = valorParaContrato(k, tipo, valores[k]); ajustarCasilla({ k, el: e.target }); } },
        onkeydown: (e) => { if (e.key === 'Enter' && tipo !== 'largo') { e.preventDefault(); irSiguiente(); } } };
      const ph = etq + (OPCIONALES.includes(k) ? ' (opcional)' : '');
      const el = tipo === 'largo' ? h('textarea', { ...base, placeholder: ph, rows: '3' })
        : h('input', { type: tipo === 'fecha' ? 'date' : 'text', placeholder: ph, autocomplete: 'off', inputmode: tipo === 'dinero' ? 'decimal' : null, ...base });
      const c = { k, el }; casillas.push(c); ajustarCasilla(c);
      return el;
    }
    // ---- Cambiar el texto: cada párrafo se edita en su lugar ----
    const ficha = (k) => h('span', { class: 'dato-ficha', contenteditable: 'false', 'data-campo': k }, etiquetaCampo(k));
    function leerParrafo(el) {
      let s = '';
      for (const n of el.childNodes) {
        if (n.nodeType === 3) s += n.data;
        else if (n.nodeName === 'BR') s += '\n';
        else if (n.dataset && n.dataset.campo) s += `{{${n.dataset.campo}}}`;
        else if (n.nodeType === 1) s += (/^(DIV|P)$/.test(n.nodeName) && s && !s.endsWith('\n') ? '\n' : '') + leerParrafo(n);
      }
      return s.replace(/\u00a0/g, ' ');
    }
    function parrafoEditable(b) {
      const el = h('div', { class: 'parrafo' + (b.titulo ? ' es-titulo' : ''), contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': b.titulo ? 'Título' : 'Párrafo',
        'data-vacio': b.titulo ? 'Escribe un título' : 'Escribe aquí', spellcheck: 'false',
        oninput: () => { b.texto = leerParrafo(el); if (!b.texto.trim() && !el.querySelector('[data-campo]')) el.replaceChildren(); },
        onbeforeinput: (e) => { // Solo texto: sin negritas ni estilos que no se guardan.
          if (e.inputType.startsWith('format')) e.preventDefault();
          else if (e.inputType === 'insertParagraph') { e.preventDefault(); if (!b.titulo) document.execCommand('insertLineBreak'); }
        },
        ondrop: (e) => e.preventDefault(),
        onpaste: (e) => {
          e.preventDefault();
          const pegado = (e.clipboardData.getData('text/plain') || '').replace(/\r\n?/g, '\n');
          const s = getSelection(); if (!s.rangeCount) return;
          const r = s.getRangeAt(0); r.deleteContents();
          const nodo = document.createTextNode(pegado); r.insertNode(nodo); r.setStartAfter(nodo); r.collapse(true); s.removeAllRanges(); s.addRange(r);
          b.texto = leerParrafo(el);
          if (/\n\s*\n|^#\s|\{\{/m.test(pegado)) { bloques = bloques.flatMap((x) => (x === b ? partirContrato((x.titulo ? '# ' : '') + x.texto) : [x])); pintar(); }
        } }, piezas(b.texto, ficha));
      return el;
    }
    const agregarTras = (b, titulo) => { const nuevo = { titulo, texto: '' }; bloques.splice(b ? bloques.indexOf(b) + 1 : bloques.length, 0, nuevo); pintar(); nuevo.el?.focus(); };
    function bloqueEditable(b) {
      b.el = parrafoEditable(b);
      return h('div', { class: 'bloque' }, b.el, h('div', { class: 'bloque-acciones' },
        h('button', { type: 'button', onclick: () => agregarTras(b, false) }, '+ Párrafo'),
        h('button', { type: 'button', onclick: () => agregarTras(b, true) }, '+ Título'),
        h('button', { type: 'button', class: 'quitar', onclick: () => { if (b.texto.trim() && !confirm('¿Borrar esta parte del contrato?')) return; bloques = bloques.filter((x) => x !== b); pintar(); } }, 'Borrar')));
    }
    // Recuerda el cursor: al abrir la lista de casillas se pierde el foco.
    const recordar = () => { const s = getSelection(); if (s.rangeCount && hoja.contains(s.anchorNode)) cursor = s.getRangeAt(0).cloneRange(); };
    hoja.addEventListener('keyup', recordar); hoja.addEventListener('mouseup', recordar); hoja.addEventListener('focusout', recordar);
    insertar.addEventListener('change', () => {
      const k = insertar.value; insertar.value = ''; if (!k) return;
      const inicio = cursor && (cursor.startContainer.nodeType === 1 ? cursor.startContainer : cursor.startContainer.parentElement);
      const el = inicio && hoja.contains(inicio) && inicio.closest('.parrafo');
      const b = el && bloques.find((x) => x.el === el);
      if (!b) { ayuda.textContent = 'Primero toca el lugar del texto donde va la casilla, y luego elígela en la lista.'; ayuda.className = 'small urg'; return; }
      const f = ficha(k); cursor.deleteContents(); cursor.insertNode(f); b.texto = leerParrafo(el);
      const r = document.createRange(); r.setStartAfter(f); r.collapse(true); cursor = r;
      el.focus(); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    });

    function pintar() {
      casillas = []; cursor = null;
      const llenando = modo === 'llenar';
      bLlenar.setAttribute('aria-pressed', String(llenando)); bTexto.setAttribute('aria-pressed', String(modo === 'texto')); bVer?.setAttribute('aria-pressed', String(modo === 'ver'));
      estado.hidden = !llenando; siguiente.hidden = !llenando; insertar.hidden = modo !== 'texto';
      ayuda.className = 'muted small';
      ayuda.textContent = modo === 'ver' ? 'Así lo verá el inquilino en su portal.' : !llenando ? 'Toca cualquier párrafo para cambiarlo. Las etiquetas azules son las casillas que se llenan: para agregar una, toca el lugar en el texto y elígela en la lista.'
        : plantilla ? 'Llena las casillas con los datos que son iguales para todos. Las etiquetas azules se llenan solas con los datos de cada inquilino.'
        : 'Amarillo: falta llenar. Verde: ya está lleno, y lo puedes cambiar. Si un dato sale varias veces, se cambia en todas.';
      if (llenando) hoja.replaceChildren(membrete(), ...cuerpoContrato(bloques, casilla));
      else if (modo === 'ver') { const v = vista(); hoja.replaceChildren(...documento({ ...v.c, texto: textoFinal(texto(), valores) }, v.firmantes).childNodes); }
      else {
        hoja.replaceChildren(membrete(), ...bloques.map(bloqueEditable));
        if (!bloques.length) hoja.append(h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, h('button', { type: 'button', class: 'btn chico', onclick: () => agregarTras(null, false) }, 'Escribir o pegar el contrato')));
      }
      pintarEstado();
    }
    function cambiarModo(m) { if (m === modo) return; bloques = partirContrato(texto()); modo = m; pintar(); }
    cambiarModo([...textoInicial.matchAll(RE_CAMPO)].length ? 'llenar' : 'texto');

    return {
      nodo: h('div', { class: 'stack', style: 'gap:10px' }, barra, ayuda, hoja),
      texto, valores: () => ({ ...valores }), faltan, final: () => textoFinal(texto(), valores), borrador: () => conValores(texto(), valores),
      poner: (nuevos) => { Object.assign(valores, nuevos); for (const c of casillas) if (c.k in nuevos) { c.el.value = mostrar(c.k, c.el); ajustarCasilla(c); } pintarEstado(); },
    };
  }

  // ---------- Arso Group: contratos y plantillas ----------
  function leerArchivoPlantilla(texto, nombreArchivo) {
    const datos = { nombre: nombreArchivo.replace(/\.[^.]+$/, '').slice(0, 200) || 'Plantilla', valores: {}, texto };
    const lineas = texto.replace(/^\uFEFF/, '').trimStart().split(/\r?\n/);
    if (lineas[0].trim() === 'ARSO-PLANTILLA') {
      const corte = lineas.findIndex((l) => l.trim() === '---');
      if (corte > 0) {
        for (const l of lineas.slice(1, corte)) {
          const m = l.match(/^([a-z_]+):\s?(.*)$/); if (!m) continue;
          if (m[1] === 'nombre') datos.nombre = m[2].trim().slice(0, 200) || datos.nombre;
          else if (FIJOS.includes(m[1])) datos.valores[m[1]] = m[2].trim();
        }
        datos.texto = lineas.slice(corte + 1).join('\n');
      }
    }
    return datos;
  }

  // Si el archivo de la plantilla se pegó completo, su encabezado no es parte del contrato: pasa a los datos.
  function sinEncabezado(texto, valores = {}) {
    if (!/^\s*ARSO-PLANTILLA\s*(\n|$)/.test(texto)) return { texto, valores };
    const d = leerArchivoPlantilla(texto, '');
    const v = { ...valores };
    for (const k of Object.keys(d.valores)) if (!String(v[k] ?? '').trim()) v[k] = d.valores[k];
    return { texto: d.texto, valores: v };
  }

  async function admContratos(vigente) {
    pinta(paginaAdmin('contratos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [plantillas, contratos, props] = await Promise.all([
      opcional(sb.from('plantillas').select('id,nombre,propiedad_id,actualizado').order('nombre')),
      leerContratos((cols) => sb.from('contratos').select(cols).order('creado', { ascending: false }).limit(100)),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    const nombreProp = (id) => props.find((p) => p.id === id)?.nombre;
    const msg = h('div');
    const archivo = h('input', { type: 'file', accept: '.txt,text/plain', class: 'no-print', 'aria-label': 'Cargar plantilla desde archivo', onchange: async () => {
      const f = archivo.files[0]; if (!f) return; msg.replaceChildren();
      try {
        const datos = leerArchivoPlantilla(await f.text(), f.name);
        const fila = await q(sb.from('plantillas').insert(datos).select('id').single());
        location.hash = '#plantilla/' + fila.id;
      } catch (err) { console.error(err); msg.append(aviso('No se pudo cargar el archivo.', true), detalle(err)); }
    } });
    const pendientes = contratos.filter((c) => c.estado !== 'firmado');
    const firmados = contratos.filter((c) => c.estado === 'firmado');
    pinta(paginaAdmin('contratos',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:12px' }, h('h1', { style: 'margin:0' }, 'Contratos'), h('a', { class: 'btn', href: '#contrato-nuevo', style: 'width:auto' }, '+ Nuevo contrato')),
      h('div', { class: 'grid', style: 'align-items:start' },
        h('section', { class: 'card' }, h('h2', {}, 'Por firmar y borradores'),
          h('div', { class: 'lista' }, pendientes.length ? pendientes.map(filaContrato) : h('div', { class: 'muted' }, 'No hay contratos pendientes.'))),
        h('section', { class: 'card' }, h('h2', {}, 'Firmados'),
          h('div', { class: 'lista' }, firmados.length ? firmados.map(filaContrato) : h('div', { class: 'muted' }, 'Todavía no hay contratos firmados.')))),
      h('section', { class: 'card' },
        h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h2', {}, 'Plantillas'), h('a', { class: 'btn chico', href: '#plantilla/nueva' }, 'Nueva plantilla')),
        h('div', { class: 'lista' }, plantillas.length ? plantillas.map((p) => h('div', { class: 'row between' },
          h('div', { style: 'min-width:0' }, h('a', { href: '#plantilla/' + p.id, style: 'font-weight:600' }, p.nombre),
            h('div', { class: 'muted small' }, (p.propiedad_id ? 'Para ' + (nombreProp(p.propiedad_id) || 'una propiedad') : 'Para todas las propiedades') + ' · cambiada el ' + fecha(p.actualizado))),
          h('a', { class: 'btn chico claro', href: '#plantilla/' + p.id, style: 'width:auto' }, 'Editar')))
          : h('div', { class: 'muted' }, 'Todavía no hay plantillas.')),
        h('div', { class: 'campo', style: 'margin-top:16px' }, 'Cargar plantilla desde archivo (.txt)', archivo), msg)));
  }

  async function admPlantilla(id, vigente) {
    pinta(paginaAdmin('contratos', h('p', { class: 'cargando' }, 'Cargando…')));
    const nueva = id === 'nueva';
    const [p, props] = await Promise.all([
      nueva ? null : q(sb.from('plantillas').select('*').eq('id', Number(id)).maybeSingle()),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    if (!nueva && !p) { pinta(paginaAdmin('contratos', aviso('No se encontró esa plantilla.', true))); return; }
    const nombre = h('input', { type: 'text', required: true, maxlength: '200', value: p?.nombre || '' });
    const prop = h('select', {}, h('option', { value: '' }, 'Todas las propiedades'),
      props.map((x) => h('option', { value: String(x.id), selected: p?.propiedad_id === x.id }, x.nombre)));
    const limpia = sinEncabezado(p?.texto || '', p?.valores || {});
    const editor = editorContrato(limpia.texto, limpia.valores, { plantilla: true });
    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar plantilla');
    const datos = () => ({ nombre: nombre.value.trim(), propiedad_id: prop.value ? +prop.value : null, texto: editor.texto(),
      valores: Object.fromEntries(FIJOS.map((k) => [k, String(editor.valores()[k] ?? '').trim()])), actualizado: new Date().toISOString() });
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      if (!editor.texto()) { msg.append(aviso('Escribe o pega el texto del contrato.', true)); return; }
      boton.disabled = true;
      try {
        if (nueva) { const fila = await q(sb.from('plantillas').insert(datos()).select('id').single()); location.hash = '#plantilla/' + fila.id; return; }
        await q(sb.from('plantillas').update(datos()).eq('id', p.id)); msg.append(aviso('Guardada.'));
      } catch (err) { console.error(err); msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
      boton.disabled = false;
    } },
      h('section', { class: 'card stack' },
        h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(240px,1fr))' },
          h('label', { class: 'campo' }, 'Nombre de la plantilla', nombre), h('label', { class: 'campo' }, 'Se usa para', prop))),
      editor.nodo,
      h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, boton,
        nueva ? null : h('button', { class: 'btn claro', type: 'button', style: 'width:auto', onclick: async (e) => {
          e.target.disabled = true;
          try { const fila = await q(sb.from('plantillas').insert({ ...datos(), nombre: (nombre.value.trim() + ' (copia)').slice(0, 200) }).select('id').single()); location.hash = '#plantilla/' + fila.id; }
          catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo copiar.', true)); }
        } }, 'Hacer una copia'),
        nueva ? null : h('button', { class: 'btn claro', type: 'button', style: 'width:auto', onclick: async (e) => {
          if (!confirm(`¿Borrar la plantilla "${p.nombre}"? Los contratos que ya hiciste con ella no cambian.`)) return;
          e.target.disabled = true;
          try { await q(sb.from('plantillas').delete().eq('id', p.id)); location.hash = '#contratos'; }
          catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo borrar.', true)); }
        } }, 'Borrar')),
      msg);
    pinta(paginaAdmin('contratos', h('a', { href: '#contratos' }, '‹ Contratos'), h('h1', {}, nueva ? 'Nueva plantilla' : 'Plantilla'), form));
  }

  async function admContratoNuevo(inqId, vigente) {
    const activa = inqId ? 'inquilinos' : 'contratos';
    pinta(paginaAdmin(activa, h('p', { class: 'cargando' }, 'Cargando…')));
    const [inqs, plantillasR, props] = await Promise.all([
      q(sb.from('inquilinos').select('*').order('nombre')),
      opcional(sb.from('plantillas').select('*').order('nombre')),
      listaPropiedades(),
    ]);
    if (!vigente()) return;
    const plantillas = plantillasR.map((p) => ({ ...p, ...sinEncabezado(p.texto, p.valores || {}) }));
    const base = inqId ? inqs.find((i) => i.id === inqId) : null;
    if (inqId && !base) { pinta(paginaAdmin(activa, aviso('No se encontró ese inquilino.', true))); return; }
    const volver = base ? h('a', { href: '#inquilino/' + base.id }, '‹ ' + base.nombre) : h('a', { href: '#contratos' }, '‹ Contratos');
    if (!plantillas.length) {
      pinta(paginaAdmin(activa, volver, h('h1', {}, 'Nuevo contrato'),
        h('section', { class: 'card' }, h('p', { style: 'margin:0' }, 'Primero agrega una plantilla en ', h('a', { href: '#contratos' }, 'Contratos'), '.'))));
      return;
    }
    const nombreProp = (i) => props.find((p) => p.id === i.propiedad_id)?.nombre || i.propiedad || '';
    const disponibles = inqs.filter((i) => i.activo || i === base);
    // ---- Inquilinos del contrato (en orden) ----
    let elegidos = base ? [base] : [];
    const listaElegidos = h('div', { class: 'stack', style: 'gap:8px' });
    const buscar = h('input', { type: 'search', placeholder: 'Busca por nombre o propiedad', 'aria-label': 'Buscar inquilino' });
    const opciones = h('div', { class: 'elegir-inq' });
    const sel = h('select', {}, plantillas.map((p) => h('option', { value: String(p.id) }, p.nombre)));
    const lugar = h('div');
    let editor = null;
    const unirNombres = (xs) => xs.length < 2 ? (xs[0] || '') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
    const plantillaActual = () => plantillas.find((p) => String(p.id) === sel.value);
    let primeroPrevio = null;
    const prellenar = (todo) => {
      const p0 = elegidos[0];
      const delInq = p0 ? { propiedad: nombreProp(p0), unidad: p0.unidad || '', renta: p0.renta, dia_pago: p0.dia_pago, inicio: p0.contrato_inicio || '', fin: p0.contrato_fin || '' } : {};
      const v = { fecha_hoy: hoyISO(), ocupantes: '', terminos_especiales: '', prorrateo: '', ...delInq, ...(plantillaActual()?.valores || {}) };
      v.inquilino = unirNombres(elegidos.map((i) => i.nombre));
      if (todo || !editor) { editor = editorContrato(plantillaActual()?.texto || '', v, { vista: () => ({ c: { estado: 'vista' }, firmantes: elegidos.map((i, n) => ({ orden: n + 1, nombre: i.nombre })) }) }); lugar.replaceChildren(editor.nodo); }
      else editor.poner(Object.fromEntries(Object.entries(v).filter(([k]) => k === 'inquilino' || (p0 !== primeroPrevio && k in delInq))));
      primeroPrevio = p0;
    };
    const sugerir = () => {
      const p0 = elegidos[0];
      const s1 = (p0 && plantillas.find((p) => p.propiedad_id && p.propiedad_id === p0.propiedad_id)) || plantillas.find((p) => !p.propiedad_id) || plantillas[0];
      sel.value = String(s1.id);
    };
    function pintarElegidos() {
      listaElegidos.replaceChildren(...(elegidos.length ? elegidos.map((i, n) => h('div', { class: 'row between inq-elegido' },
        h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, `${n + 1}. ${i.nombre}`), h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, [i.email, nombreProp(i)].filter(Boolean).join(' · '))),
        h('button', { class: 'link small', type: 'button', 'aria-label': 'Quitar a ' + i.nombre, onclick: () => { elegidos = elegidos.filter((x) => x !== i); cambio(); } }, 'Quitar')))
        : [h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no eliges inquilinos. Búscalos abajo y toca "Agregar".')]));
      const txt = buscar.value.trim().toLowerCase();
      const resto = disponibles.filter((i) => !elegidos.includes(i) && (!txt || (i.nombre + ' ' + nombreProp(i) + ' ' + (i.email || '')).toLowerCase().includes(txt)));
      // Primero los de la misma propiedad que el primer inquilino.
      const p0 = elegidos[0];
      resto.sort((a, b) => (p0 ? (b.propiedad_id === p0.propiedad_id) - (a.propiedad_id === p0.propiedad_id) : 0) || a.nombre.localeCompare(b.nombre));
      opciones.replaceChildren(...(resto.length ? resto.slice(0, 30).map((i) => h('div', { class: 'row between' },
        h('div', { style: 'min-width:0' }, h('div', {}, i.nombre), h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, nombreProp(i) || i.email || '')),
        h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => { if (elegidos.length >= 10) return; elegidos = [...elegidos, i]; buscar.value = ''; cambio(); } }, '+ Agregar')))
        : [h('p', { class: 'muted small', style: 'margin:0' }, txt ? 'No hay inquilinos con ese nombre.' : 'Ya agregaste a todos.')]));
    }
    function cambio() { const antes = sel.value; if (elegidos.length && elegidos[0] !== primeroPrevio) sugerir(); pintarElegidos(); prellenar(sel.value !== antes); }
    buscar.addEventListener('input', pintarElegidos);
    sel.addEventListener('change', () => prellenar(true));
    if (base) sugerir();
    pintarElegidos(); prellenar(true);

    const msg = h('div');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar y continuar');
    const form = h('form', { class: 'stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      if (!elegidos.length) { msg.append(aviso('Agrega por lo menos un inquilino.', true)); return; }
      const pl = plantillaActual();
      const texto = editor.borrador();
      if (!texto.trim()) { msg.append(aviso('La plantilla no tiene texto.', true)); return; }
      const titulo = `${pl.nombre} · ${elegidos.map((i) => i.nombre).join(' y ')}`.slice(0, 200);
      boton.disabled = true;
      try {
        const { data, error } = await sb.rpc('crear_contrato', { p_titulo: titulo, p_texto: texto, p_inquilinos: elegidos.map((i) => i.id) });
        if (error) {
          if (elegidos.length === 1 && /PGRST202|42883|crear_contrato/.test((error.code || '') + (error.message || ''))) {
            const fila = await q(sb.from('contratos').insert({ inquilino_id: elegidos[0].id, titulo, texto }).select('id').single());
            location.hash = '#contrato/' + fila.id; return;
          }
          throw error;
        }
        location.hash = '#contrato/' + data;
      } catch (err) {
        console.error(err); boton.disabled = false;
        msg.append(aviso(/PGRST202|42883|crear_contrato/.test((err.code || '') + (err.message || '')) ? 'Falta un paso: corre el archivo supabase/contratos_varios.sql en Supabase (ver GUIA.md) para poner varios inquilinos en un contrato.' : 'No se pudo crear.', true), detalle(err));
      }
    } },
      h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Inquilinos del contrato'),
        h('p', { class: 'muted small', style: 'margin:0' }, 'Agrega a todos los que firman (hasta 10). Cada uno recibe su propio correo y firma desde su portal. El contrato queda firmado cuando firman todos.'),
        listaElegidos,
        h('div', { class: 'stack', style: 'gap:8px;border-top:1px solid var(--line2);padding-top:12px' }, h('label', { class: 'campo' }, 'Agregar inquilino', buscar), opciones)),
      plantillas.length > 1 ? h('section', { class: 'card stack' }, h('label', { class: 'campo' }, 'Plantilla', sel)) : null,
      lugar,
      h('div', {}, boton), msg);
    pinta(paginaAdmin(activa, volver, h('h1', {}, 'Nuevo contrato'), form));
  }

  async function admContrato(id, vigente) {
    pinta(paginaAdmin('contratos', h('p', { class: 'cargando' }, 'Cargando…')));
    const num = Number(id);
    const [c, firmantesR, inqs] = Number.isInteger(num) ? await Promise.all([
      q(sb.from('contratos').select('*, inquilinos!contratos_inquilino_id_fkey(id,nombre,email)').eq('id', num).maybeSingle()),
      sb.from('contrato_firmantes').select('*').eq('contrato_id', num),
      opcional(sb.from('inquilinos').select('id,nombre,email,activo,propiedad').order('nombre'))]) : [null, {}, []];
    if (!vigente()) return;
    if (!c) { pinta(paginaAdmin('contratos', aviso('No se encontró ese contrato.', true))); return; }
    const conVarios = !firmantesR.error;   // ¿ya se corrió contratos_varios.sql?
    const inq0 = c.inquilinos || {};
    const firmantes = conVarios && firmantesR.data.length ? firmantesR.data.slice().sort((a, b) => a.orden - b.orden)
      : [{ contrato_id: c.id, inquilino_id: c.inquilino_id, orden: 1, nombre: inq0.nombre || '', email: inq0.email || '', firmado: c.estado === 'firmado' ? c.firmado : null }];
    const quienes = firmantes.map((f) => f.nombre).join(' y ');
    const msg = h('div');
    const cabeza = [h('a', { href: '#contratos', class: 'no-print' }, '‹ Contratos'),
      h('div', { class: 'row between no-print', style: 'flex-wrap:wrap' }, h('h1', { style: 'font-size:24px' }, c.titulo), pillContrato(c.estado))];

    // Deja un mensaje en el portal de cada inquilino. El correo de cada uno lo manda Supabase al enviar.
    async function avisarInquilinos() {
      const fallas = [];
      for (const f of firmantes) {
        try {
          await q(sb.from('mensajes').insert({ inquilino_id: f.inquilino_id, de_admin: true,
            texto: `Te mandamos tu contrato "${c.titulo}" para firmar. En la página de inicio del portal toca "Leer y firmar". / We sent you your lease to sign. On the portal home page tap "Read and sign".` }));
        } catch (err) { console.error(err); fallas.push(f.nombre); }
      }
      if (!conVarios) {   // Sin contratos_varios.sql: como antes, el enlace de entrada al correo.
        const { error } = await sb.auth.signInWithOtp({ email: inq0.email, options: { emailRedirectTo: location.origin + location.pathname } });
        if (error) { console.error(error); return aviso(`El correo a ${inq0.email} no salió. Detalle: ${error.message}`, true); }
      }
      return aviso(`Enviado. A cada uno le llegó su propio correo para firmar: ${firmantes.map((f) => `${f.nombre} (${f.email})`).join(', ')}.`
        + (fallas.length ? ` No se pudo dejar el mensaje en el portal de ${fallas.join(', ')}.` : ''));
    }

    // Lista de quienes firman, con su estado.
    const filaFirmante = (f, extra) => h('div', { class: 'row between inq-elegido', style: 'gap:12px;flex-wrap:wrap' },
      h('div', { style: 'min-width:0' }, h('div', { style: 'font-weight:600' }, `${f.orden}. ${f.nombre}`), h('div', { class: 'muted small', style: 'overflow-wrap:anywhere' }, f.email)),
      h('div', { class: 'row', style: 'gap:12px' }, c.estado !== 'borrador' ? (f.firmado ? h('span', { class: 'pill terminado' }, 'Firmó · ' + fecha(f.firmado)) : h('span', { class: 'pill en_proceso' }, 'Falta firmar')) : null, extra || null));

    if (c.estado === 'borrador') {
      const titulo = h('input', { type: 'text', maxlength: '200', value: c.titulo });
      const abierto = abrirCampos(c.texto);
      const limpio = sinEncabezado(abierto.texto, abierto.valores);
      const editor = editorContrato(limpio.texto, limpio.valores, { vista: () => ({ c: { estado: 'vista', arrendador_firma: firmante.value.trim() }, firmantes }) });
      const firmante = h('input', { type: 'text', maxlength: '200', autocomplete: 'name', placeholder: 'Ej.: David …' });
      const guardar = async () => { await q(sb.from('contratos').update({ titulo: titulo.value.trim() || c.titulo, texto: editor.borrador() }).eq('id', c.id)); };
      // Agregar o quitar inquilinos mientras es borrador.
      const enContrato = new Set(firmantes.map((f) => f.inquilino_id));
      const otro = h('select', { 'aria-label': 'Inquilino para agregar' }, h('option', { value: '' }, '— Elige un inquilino —'),
        inqs.filter((i) => i.activo && !enContrato.has(i.id)).map((i) => h('option', { value: i.id }, `${i.nombre}${i.propiedad ? ' · ' + i.propiedad : ''}`)));
      const secInq = h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, firmantes.length > 1 ? `Inquilinos que firman (${firmantes.length})` : 'Inquilino que firma'),
        ...firmantes.map((f) => filaFirmante(f, conVarios && firmantes.length > 1 && f.inquilino_id !== c.inquilino_id ? h('button', { class: 'link small', type: 'button', onclick: async (e) => {
          if (!confirm(`¿Quitar a ${f.nombre} de este contrato?`)) return; e.target.disabled = true;
          try { await q(sb.from('contrato_firmantes').delete().eq('contrato_id', c.id).eq('inquilino_id', f.inquilino_id)); render(); }
          catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo quitar.', true), detalle(err)); }
        } }, 'Quitar') : null)),
        conVarios ? h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap;border-top:1px solid var(--line2);padding-top:12px' }, h('div', { style: 'flex:1;min-width:220px' }, otro),
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async (e) => {
            if (!otro.value) return; e.target.disabled = true;
            try {
              await q(sb.from('contrato_firmantes').insert({ contrato_id: c.id, inquilino_id: otro.value, orden: Math.max(...firmantes.map((f) => f.orden)) + 1 }));
              render();
            } catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo agregar.', true), detalle(err)); }
          } }, '+ Agregar al contrato'))
          : h('p', { class: 'muted small', style: 'margin:0' }, 'Para agregar más inquilinos, corre supabase/contratos_varios.sql en Supabase (ver GUIA.md).'),
        firmantes.length > 1 ? h('p', { class: 'muted small', style: 'margin:0' }, 'Si agregas o quitas a alguien, revisa que el nombre en el texto del contrato también esté bien.') : null);
      const enviar = h('button', { class: 'btn', type: 'button', style: 'width:auto', onclick: async () => {
        msg.replaceChildren();
        if (firmante.value.trim().length < 2) { msg.append(aviso('Escribe tu nombre para firmar como arrendador.', true)); return; }
        if (!editor.texto()) { msg.append(aviso('El contrato no tiene texto.', true)); return; }
        const sinDato = editor.faltan();
        if (sinDato.length && !confirm('Todavía faltan estos datos:\n\n' + sinDato.map((k) => '• ' + etiquetaCampo(k)).join('\n') + '\n\n¿Enviar el contrato así?')) return;
        if (!confirm(`¿Enviar el contrato para que lo firmen?\n\n${firmantes.map((f) => `• ${f.nombre} (${f.email})`).join('\n')}\n\nA cada uno le llegará su propio correo. Ya no podrás cambiar el texto, a menos que lo regreses a borrador.`)) return;
        enviar.disabled = true;
        try {
          await q(sb.from('contratos').update({ titulo: titulo.value.trim() || c.titulo, texto: editor.final(), estado: 'enviado', arrendador_firma: firmante.value.trim() }).eq('id', c.id));
          const resultado = await avisarInquilinos();
          await admContrato(id, vigente);
          document.querySelector('main')?.prepend(resultado);
        } catch (err) { console.error(err); enviar.disabled = false; msg.append(aviso('No se pudo enviar.', true), detalle(err)); }
      } }, firmantes.length > 1 ? `Enviar a los ${firmantes.length} para firmar` : `Enviar a ${quienes} para firmar`);
      pinta(paginaAdmin('contratos', ...cabeza,
        secInq,
        editor.nodo,
        h('section', { class: 'card stack' },
          h('label', { class: 'campo' }, 'Título', titulo),
          h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' },
            h('button', { class: 'btn chico', type: 'button', onclick: async (e) => {
              msg.replaceChildren(); e.target.disabled = true;
              try { await guardar(); msg.append(aviso('Guardado.')); } catch (err) { console.error(err); msg.append(aviso('No se pudo guardar.', true), detalle(err)); }
              e.target.disabled = false;
            } }, 'Guardar cambios'),
            h('button', { class: 'btn chico claro', type: 'button', onclick: async (e) => {
              if (!confirm('¿Borrar este borrador?')) return; e.target.disabled = true;
              try { await q(sb.from('contratos').delete().eq('id', c.id)); location.hash = '#contratos'; }
              catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo borrar.', true)); }
            } }, 'Borrar borrador'))),
        h('section', { class: 'card stack' }, h('h2', { style: 'margin:0' }, 'Enviar para firmar'),
          h('p', { class: 'muted small', style: 'margin:0' }, firmantes.length > 1
            ? `Firmas tú primero como arrendador escribiendo tu nombre. A cada inquilino (${quienes}) le llegará su propio correo para entrar al portal, leer y firmar. Te avisamos por correo cada vez que alguien firme, y a todos cuando el contrato quede completo.`
            : `Firmas tú primero como arrendador escribiendo tu nombre. A ${firmantes[0].email} le llegará un correo para entrar al portal, y ahí leerá y firmará el contrato. Te avisamos por correo cuando firme.`),
          h('label', { class: 'campo' }, 'Tu nombre (firma del arrendador)', firmante), h('div', {}, enviar)),
        msg));
      return;
    }

    const acciones = h('div', { class: 'row no-print', style: 'gap:8px;flex-wrap:wrap' });
    const reenviar = (f) => h('button', { class: 'link small', type: 'button', onclick: async (e) => {
      e.target.disabled = true; msg.replaceChildren();
      if (conVarios) {
        const { error } = await sb.rpc('reenviar_contrato', { p_contrato: c.id, p_inquilino: f.inquilino_id });
        msg.append(error ? aviso('No se pudo reenviar. ' + (error.message || ''), true) : aviso(`Listo. Le volvimos a mandar el correo a ${f.nombre} (${f.email}).`));
      } else {
        const { error } = await sb.auth.signInWithOtp({ email: f.email, options: { emailRedirectTo: location.origin + location.pathname } });
        msg.append(error ? aviso('No se pudo reenviar. ' + error.message, true) : aviso(`Listo. Le volvimos a mandar el correo a ${f.email}.`));
      }
      e.target.disabled = false;
    } }, 'Reenviar correo');
    if (c.estado === 'enviado') {
      acciones.append(
        h('button', { class: 'btn chico claro', type: 'button', onclick: async (e) => {
          const yaAlguno = firmantes.some((f) => f.firmado);
          if (!confirm(yaAlguno ? '¿Regresarlo a borrador? Las firmas que ya hay se borran y todos tendrán que volver a firmar.' : '¿Regresarlo a borrador? Los inquilinos ya no lo verán hasta que lo vuelvas a enviar.')) return;
          e.target.disabled = true;
          try { await q(sb.from('contratos').update({ estado: 'borrador' }).eq('id', c.id)); render(); }
          catch (err) { console.error(err); e.target.disabled = false; msg.append(aviso('No se pudo cambiar. Quizás ya firmaron todos: recarga la página.', true)); }
        } }, 'Regresar a borrador para editar'));
    }
    acciones.append(botonImprimir('Imprimir o guardar PDF'));
    const listos = firmantes.filter((f) => f.firmado).length;
    pinta(paginaAdmin('contratos', ...cabeza,
      h('p', { class: 'muted no-print', style: 'margin:0' }, c.estado === 'firmado'
        ? `Firmado por ${firmantes.length > 1 ? 'todos' : quienes} · completo el ${fechaHora(c.firmado)} · Ya no se puede cambiar.`
        : `Enviado el ${fechaHora(c.enviado)} · ${firmantes.length > 1 ? `Firmaron ${listos} de ${firmantes.length}.` : 'Esperando su firma.'}`),
      h('section', { class: 'card stack no-print', style: 'gap:8px' }, h('h2', { style: 'margin:0' }, firmantes.length > 1 ? 'Inquilinos que firman' : 'Inquilino que firma'),
        ...firmantes.map((f) => filaFirmante(f, c.estado === 'enviado' && !f.firmado ? reenviar(f) : null))),
      acciones, msg, documento(c, conVarios ? firmantes : [])));
  }

  // ======================= Gastos por propiedad =======================
  const CATEGORIAS = {
    reparaciones: 'Reparaciones y mantenimiento', servicios: 'Servicios (agua, luz, gas)', impuestos: 'Impuestos de propiedad',
    seguro: 'Seguro', hipoteca: 'Hipoteca / intereses', hoa: 'HOA', jardineria: 'Jardinería', limpieza: 'Limpieza', plagas: 'Control de plagas',
    administracion: 'Administración', legal: 'Legal y contabilidad', publicidad: 'Publicidad', electrodomesticos: 'Electrodomésticos y muebles', otro: 'Otro',
  };
  const fechaCorta = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  function descargarCSV(nombre, filas) {
    const celda = (v) => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s) && !/^-\d+(\.\d+)?$/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const csv = '\uFEFF' + filas.map((f) => f.map(celda).join(',')).join('\r\n');
    const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: nombre });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function admGastos(anio, vigente) {
    const hoy = new Date().getFullYear();
    anio = /^\d{4}$/.test(anio || '') ? +anio : hoy;
    pinta(paginaAdmin('gastos', h('p', { class: 'cargando' }, 'Cargando…')));
    const [gastos, pagos, inqs, props] = await Promise.all([
      opcional(sb.from('gastos').select('*').gte('fecha', `${anio}-01-01`).lte('fecha', `${anio}-12-31`).order('fecha', { ascending: false }).order('id', { ascending: false })),
      q(sb.from('pagos').select('inquilino_id,monto,mes').gte('mes', `${anio}-01-01`).lte('mes', `${anio}-12-01`)),
      q(sb.from('inquilinos').select('*')),
      listaPropiedades(),
    ]);
    const { data: firmadas } = gastos.length && gastos.some((g) => g.recibo)
      ? await sb.storage.from('recibos').createSignedUrls(gastos.filter((g) => g.recibo).map((g) => g.recibo), 3600) : { data: [] };
    if (!vigente()) return;
    const urlRecibo = Object.fromEntries((firmadas || []).filter((x) => x.signedUrl).map((x) => [x.path, x.signedUrl]));
    const nombreProp = (id) => (id == null ? 'General (sin propiedad)' : props.find((p) => p.id === id)?.nombre || 'Propiedad borrada');

    // Renta cobrada por propiedad (según los pagos marcados en el portal).
    const propDeInq = Object.fromEntries(inqs.map((i) => [i.id, i.propiedad_id ?? null]));
    const porProp = new Map();
    const fila = (id) => { if (!porProp.has(id)) porProp.set(id, { renta: 0, gastos: 0 }); return porProp.get(id); };
    for (const p of pagos) fila(propDeInq[p.inquilino_id] ?? null).renta += +p.monto;
    for (const g of gastos) fila(g.propiedad_id).gastos += +g.monto;
    const totRenta = pagos.reduce((a, p) => a + +p.monto, 0), totGastos = gastos.reduce((a, g) => a + +g.monto, 0);
    const porCat = {};
    for (const g of gastos) porCat[g.categoria] = (porCat[g.categoria] || 0) + +g.monto;
    const ordenProps = [...porProp.keys()].sort((a, b) => (a == null) - (b == null) || nombreProp(a).localeCompare(nombreProp(b)));

    // --- Formulario (sirve para agregar y para cambiar) ---
    let editando = null;
    const f = {
      fecha: h('input', { type: 'date', required: true, value: anio === hoy ? hoyISO() : `${anio}-12-31` }),
      propiedad: h('select', {}, h('option', { value: '' }, 'General (sin propiedad)'), props.map((p) => h('option', { value: String(p.id) }, p.nombre))),
      categoria: h('select', {}, Object.entries(CATEGORIAS).map(([k, v]) => h('option', { value: k }, v))),
      monto: h('input', { type: 'number', min: '0.01', step: '0.01', required: true, placeholder: 'Ej.: 250.00' }),
      descripcion: h('input', { type: 'text', maxlength: '500', placeholder: 'Ej.: Plomero, fuga en el baño' }),
      recibo: h('input', { type: 'file', accept: 'application/pdf,image/*' }),
    };
    f.categoria.value = 'reparaciones';
    const msg = h('div');
    const titulo = h('h2', { style: 'margin:0' }, 'Anotar un gasto');
    const boton = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar gasto');
    const cancelar = h('button', { class: 'btn claro', type: 'button', style: 'width:auto;display:none', onclick: () => render() }, 'Cancelar');
    const notaRecibo = h('span', { class: 'muted small' });
    function editar(g) {
      editando = g; titulo.textContent = 'Cambiar gasto'; boton.textContent = 'Guardar cambios'; cancelar.style.display = '';
      f.fecha.value = g.fecha; f.propiedad.value = g.propiedad_id == null ? '' : String(g.propiedad_id); f.categoria.value = g.categoria;
      f.monto.value = g.monto; f.descripcion.value = g.descripcion; f.recibo.value = '';
      notaRecibo.textContent = g.recibo ? 'Ya tiene recibo. Si eliges otro archivo, se reemplaza.' : '';
      form.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.monto.focus({ preventScroll: true });
    }
    const form = h('form', { class: 'card stack', onsubmit: async (e) => {
      e.preventDefault(); msg.replaceChildren();
      const archivo = f.recibo.files[0];
      if (archivo && archivo.size > 20 * 1024 * 1024) { msg.append(aviso('El recibo pesa más de 20 MB. Elige otro.', true)); return; }
      const datos = { fecha: f.fecha.value, propiedad_id: f.propiedad.value ? +f.propiedad.value : null, categoria: f.categoria.value,
        monto: Math.round(+f.monto.value * 100) / 100, descripcion: f.descripcion.value.trim() };
      if (!(datos.monto > 0)) { msg.append(aviso('Escribe el monto.', true)); return; }
      boton.disabled = true;
      let nuevo = null;
      try {
        if (archivo) {
          const ext = (archivo.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
          nuevo = `${datos.fecha.slice(0, 4)}/${crypto.randomUUID()}.${ext}`;
          await q(sb.storage.from('recibos').upload(nuevo, archivo, { contentType: archivo.type || 'application/pdf' }));
          datos.recibo = nuevo;
        }
        if (editando) await q(sb.from('gastos').update(datos).eq('id', editando.id));
        else await q(sb.from('gastos').insert(datos));
        if (editando?.recibo && nuevo) await sb.storage.from('recibos').remove([editando.recibo]);
        const y = datos.fecha.slice(0, 4);
        if (+y !== anio) location.hash = '#gastos/' + y; else render();
      } catch (err) {
        console.error(err); boton.disabled = false;
        if (nuevo) await sb.storage.from('recibos').remove([nuevo]);
        msg.append(aviso(/mime|type/i.test(err.message || '') ? 'Ese tipo de archivo no se puede subir. Usa PDF o foto.' : 'No se pudo guardar. Inténtalo otra vez.', true), detalle(err));
      }
    } },
      titulo,
      h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fit,minmax(200px,1fr))' },
        h('label', { class: 'campo' }, 'Fecha', f.fecha), h('label', { class: 'campo' }, 'Propiedad', f.propiedad),
        h('label', { class: 'campo' }, 'Categoría', f.categoria), h('label', { class: 'campo' }, 'Monto ($)', f.monto)),
      h('label', { class: 'campo' }, 'Nota (opcional)', f.descripcion),
      h('label', { class: 'campo' }, 'Recibo: foto o PDF (opcional)', f.recibo, notaRecibo),
      h('div', { class: 'row', style: 'gap:8px' }, boton, cancelar), msg);

    // --- Lista con filtro por propiedad ---
    const filtro = h('select', { 'aria-label': 'Filtrar por propiedad' }, h('option', { value: 'todas' }, 'Todas las propiedades'),
      h('option', { value: '' }, 'General (sin propiedad)'), props.map((p) => h('option', { value: String(p.id) }, p.nombre)));
    const lista = h('div', { class: 'tabla-box' });
    const totalFiltro = h('span', { class: 'muted' });
    function pintarLista() {
      const v = filtro.value;
      const visibles = gastos.filter((g) => v === 'todas' || (v === '' ? g.propiedad_id == null : g.propiedad_id === +v));
      totalFiltro.textContent = `${visibles.length} ${visibles.length === 1 ? 'gasto' : 'gastos'} · ${dinero(visibles.reduce((a, g) => a + +g.monto, 0))}`;
      lista.replaceChildren(visibles.length ? h('table', {},
        h('thead', {}, h('tr', {}, ['Fecha', 'Propiedad', 'Categoría', 'Nota'].map((x) => h('th', { scope: 'col' }, x)), h('th', { scope: 'col', class: 'num' }, 'Monto'), h('th', { scope: 'col' }, h('span', { class: 'muted' }, 'Acciones')))),
        h('tbody', {}, visibles.map((g) => h('tr', {},
          h('td', { style: 'white-space:nowrap' }, fechaCorta(g.fecha)), h('td', { style: 'min-width:120px' }, nombreProp(g.propiedad_id)), h('td', { style: 'min-width:120px' }, CATEGORIAS[g.categoria]),
          h('td', { style: 'min-width:160px' }, g.descripcion || h('span', { class: 'muted' }, '—')), h('td', { class: 'num' }, dinero(g.monto)),
          h('td', {}, h('div', { class: 'row', style: 'gap:6px;flex-wrap:nowrap' },
            g.recibo && urlRecibo[g.recibo] ? h('a', { class: 'btn chico claro', href: urlRecibo[g.recibo], target: '_blank', rel: 'noopener noreferrer', style: 'width:auto' }, 'Recibo') : null,
            h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: () => editar(g) }, 'Cambiar'),
            h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async (e) => {
              if (!confirm(`¿Borrar el gasto de ${dinero(g.monto)} del ${fechaCorta(g.fecha)}?`)) return;
              e.target.disabled = true;
              try { await q(sb.from('gastos').delete().eq('id', g.id)); if (g.recibo) await sb.storage.from('recibos').remove([g.recibo]); render(); }
              catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar. Inténtalo otra vez.'); }
            } }, 'Borrar')))))))
        : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, 'No hay gastos aquí.'));
    }
    filtro.addEventListener('change', pintarLista);
    pintarLista();

    const anios = h('select', { 'aria-label': 'Año', onchange: (e) => { location.hash = '#gastos/' + e.target.value; } },
      [...new Set([hoy + 1, hoy, hoy - 1, hoy - 2, hoy - 3, hoy - 4, anio])].sort((a, b) => b - a).map((y) => h('option', { value: String(y), selected: y === anio }, String(y))));
    const csv = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto;white-space:nowrap', onclick: () => descargarCSV(`gastos-${anio}.csv`,
      [['Fecha', 'Propiedad', 'Categoría', 'Nota', 'Monto', 'Recibo'],
        ...[...gastos].reverse().map((g) => [g.fecha, nombreProp(g.propiedad_id), CATEGORIAS[g.categoria], g.descripcion, (+g.monto).toFixed(2), g.recibo ? 'Sí' : 'No'])]) }, 'Descargar para Excel');
    const neto = totRenta - totGastos;

    pinta(paginaAdmin('gastos',
      h('div', { class: 'row between', style: 'flex-wrap:wrap' }, h('h1', {}, 'Gastos'), h('div', { class: 'row', style: 'gap:8px' }, anios, csv)),
      h('div', { class: 'tiles' },
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, `Renta cobrada en ${anio}`), h('div', { class: 'big' }, dinero(totRenta))),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, `Gastos en ${anio}`), h('div', { class: 'big' }, dinero(totGastos))),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Te queda'), h('div', { class: 'big', style: neto < 0 ? 'color:var(--bad)' : '' }, dinero(neto)))),
      form,
      h('div', { class: 'grid', style: 'align-items:start' },
        h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 4px' }, 'Por propiedad'),
          ordenProps.length ? h('div', { class: 'tabla-box' }, h('table', {},
            h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Propiedad'), h('th', { scope: 'col', class: 'num' }, 'Renta'), h('th', { scope: 'col', class: 'num' }, 'Gastos'), h('th', { scope: 'col', class: 'num' }, 'Te queda'))),
            h('tbody', {}, ordenProps.map((id) => { const x = porProp.get(id); return h('tr', {},
              h('td', {}, h('button', { class: 'link', type: 'button', style: 'min-height:0;padding:0;text-align:left', onclick: () => { filtro.value = id == null ? '' : String(id); pintarLista(); filtro.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, id == null ? 'General / sin propiedad' : nombreProp(id))),
              h('td', { class: 'num' }, dinero(x.renta)), h('td', { class: 'num' }, dinero(x.gastos)),
              h('td', { class: 'num', style: x.renta - x.gastos < 0 ? 'color:var(--bad);font-weight:600' : 'font-weight:600' }, dinero(x.renta - x.gastos))); }),
              h('tr', { style: 'font-weight:700' }, h('td', {}, 'Total'), h('td', { class: 'num' }, dinero(totRenta)), h('td', { class: 'num' }, dinero(totGastos)), h('td', { class: 'num' }, dinero(neto))))))
            : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, 'Todavía no hay renta ni gastos en este año.'),
          h('p', { class: 'muted small', style: 'padding:0 16px 16px;margin:0' }, 'La renta sale de los pagos que marcas en Resumen, según la propiedad de cada inquilino.')),
        h('section', { class: 'card' }, h('h2', {}, 'Por categoría'),
          h('div', { class: 'lista' }, Object.keys(porCat).length ? Object.entries(porCat).sort((a, b) => b[1] - a[1]).map(([k, v]) =>
            h('div', { class: 'row between' }, h('span', {}, CATEGORIAS[k]), h('span', { style: 'font-variant-numeric:tabular-nums;font-weight:600' }, dinero(v))))
            : h('div', { class: 'muted' }, 'Sin gastos.')))),
      h('section', { class: 'card', style: 'padding:0' },
        h('div', { class: 'row between', style: 'padding:16px 16px 8px;flex-wrap:wrap' }, h('h2', { style: 'margin:0' }, `Gastos de ${anio}`), h('div', { class: 'row', style: 'gap:10px' }, totalFiltro, filtro)),
        lista)));
  }

  // ---------- Reporte de impuestos (Schedule E, base de efectivo) ----------
  // Línea del Schedule E (Form 1040) a la que normalmente va cada categoría de gasto.
  const LINEAS_E = [
    ['5', 'Advertising', 'Publicidad', ['publicidad']],
    ['7', 'Cleaning and maintenance', 'Limpieza y mantenimiento', ['limpieza', 'jardineria', 'plagas']],
    ['9', 'Insurance', 'Seguro', ['seguro']],
    ['10', 'Legal and other professional fees', 'Legal y contabilidad', ['legal']],
    ['11', 'Management fees', 'Administración', ['administracion']],
    ['12', 'Mortgage interest paid to banks', 'Intereses de hipoteca', ['hipoteca']],
    ['14', 'Repairs', 'Reparaciones', ['reparaciones']],
    ['16', 'Taxes', 'Impuestos de propiedad', ['impuestos']],
    ['17', 'Utilities', 'Servicios (agua, luz, gas)', ['servicios']],
    ['19', 'Other: HOA', 'Otros: HOA', ['hoa']],
    ['19', 'Other: appliances & furniture', 'Otros: electrodomésticos y muebles', ['electrodomesticos']],
    ['19', 'Other', 'Otros', ['otro']],
  ];

  async function admImpuestos(anioTxt, vigente) {
    const hoy = new Date();
    const anio = /^\d{4}$/.test(anioTxt || '') ? +anioTxt : (hoy.getMonth() < 3 ? hoy.getFullYear() - 1 : hoy.getFullYear());
    pinta(paginaAdmin('impuestos', h('p', { class: 'cargando' }, 'Cargando…')));
    const ini = `${anio}-01-01`, fin = `${anio}-12-31`;
    const [pagosTodos, gastos, inqs, props, cierres, deps] = await Promise.all([
      q(sb.from('pagos').select('*').gte('mes', `${anio - 1}-01-01`).lte('mes', `${anio + 1}-12-01`)),
      opcional(sb.from('gastos').select('*').gte('fecha', ini).lte('fecha', fin).order('fecha')),
      q(sb.from('inquilinos').select('id,nombre,propiedad,propiedad_id')),
      listaPropiedades(),
      opcional(sb.from('deposito_cierres').select('*').eq('estado', 'cerrado').gte('devuelto_fecha', ini).lte('devuelto_fecha', fin)),
      opcional(sb.from('depositos').select('inquilino_id,monto')),
    ]);
    if (!vigente()) return;
    // Base de efectivo: cuenta lo que se cobró dentro del año (por fecha de pago).
    const pagos = pagosTodos.filter((p) => { const f = fechaDePago(p); return f >= ini && f <= fin; });
    const inqDe = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const propDe = (inqId) => (inqDe[inqId] ? inqDe[inqId].propiedad_id ?? null : null);
    const nombreProp = (id) => (id == null ? 'General / sin propiedad' : props.find((p) => p.id === id)?.nombre || 'Propiedad borrada');
    const cols = new Map();
    const col = (id) => { if (!cols.has(id)) cols.set(id, { renta: 0, cargos: 0, retenido: 0, gastos: {}, totalGastos: 0 }); return cols.get(id); };
    for (const p of pagos) { const c = col(propDe(p.inquilino_id)); const cargo = +p.cargo || 0; c.renta += (+p.monto || 0) - cargo; c.cargos += cargo; }
    // Depósito que te quedaste (descuentos) cuenta como ingreso el año en que liquidas.
    const retenidos = cierres.map((ci) => {
      const total = deps.filter((d) => d.inquilino_id === ci.inquilino_id).reduce((a, d) => a + +d.monto, 0);
      return { ci, monto: r2(Math.min(total, totalDesc(ci))) };
    }).filter((x) => x.monto > 0);
    for (const x of retenidos) col(propDe(x.ci.inquilino_id)).retenido += x.monto;
    for (const g of gastos) { const c = col(g.propiedad_id); c.gastos[g.categoria] = (c.gastos[g.categoria] || 0) + +g.monto; c.totalGastos += +g.monto; }
    const ids = [...cols.keys()].sort((a, b) => (a == null) - (b == null) || nombreProp(a).localeCompare(nombreProp(b)));
    const ingresos = (c) => r2(c.renta + c.cargos + c.retenido);
    const suma = (fn) => r2(ids.reduce((a, id) => a + fn(cols.get(id)), 0));
    const totIng = suma(ingresos), totGas = suma((c) => c.totalGastos), neto = r2(totIng - totGas);
    const lineaDe = (c, l) => r2(l[3].reduce((a, k) => a + (c.gastos[k] || 0), 0));
    const usadas = LINEAS_E.filter((l) => ids.some((id) => lineaDe(cols.get(id), l)));

    const sinProp = cols.has(null) ? cols.get(null) : null;
    const avisos = [
      sinProp && ingresos(sinProp) ? `Hay ${dinero(ingresos(sinProp))} de renta de inquilinos sin propiedad asignada. Asígnales su propiedad en Inquilinos para que salga en la columna correcta.` : null,
      sinProp && sinProp.totalGastos ? `Hay ${dinero(sinProp.totalGastos)} de gastos "General / sin propiedad". Tu contador los reparte entre las propiedades.` : null,
      gastos.some((g) => g.categoria === 'hipoteca') ? 'Hipoteca: solo los intereses se deducen, no el pago a capital. Revisa con tu contador el Form 1098 del banco.' : null,
      gastos.some((g) => g.categoria === 'electrodomesticos') ? 'Electrodomésticos y muebles: según el monto, tu contador puede deducirlos de una vez o depreciarlos (línea 18).' : null,
    ].filter(Boolean);

    const anios = h('select', { 'aria-label': 'Año', style: 'width:auto', onchange: (e) => { location.hash = '#impuestos/' + e.target.value; } },
      [...new Set([hoy.getFullYear(), hoy.getFullYear() - 1, hoy.getFullYear() - 2, hoy.getFullYear() - 3, anio])].sort((a, b) => b - a).map((y) => h('option', { value: String(y), selected: y === anio }, String(y))));
    const n2 = (v) => (+v || 0).toFixed(2);
    const csvResumen = () => descargarCSV(`schedule-e-${anio}.csv`, [
      [`Reporte de rentas ${anio} (Schedule E, base de efectivo)`, ...ids.map(nombreProp), 'Total'],
      ['Línea 3 · Rents received: renta', ...ids.map((id) => n2(cols.get(id).renta)), n2(suma((c) => c.renta))],
      ['Línea 3 · Rents received: cargos por atraso', ...ids.map((id) => n2(cols.get(id).cargos)), n2(suma((c) => c.cargos))],
      ['Línea 3 · Rents received: depósitos retenidos', ...ids.map((id) => n2(cols.get(id).retenido)), n2(suma((c) => c.retenido))],
      ['Total ingresos', ...ids.map((id) => n2(ingresos(cols.get(id)))), n2(totIng)],
      ...usadas.map((l) => [`Línea ${l[0]} · ${l[1]} (${l[2]})`, ...ids.map((id) => n2(lineaDe(cols.get(id), l))), n2(suma((c) => lineaDe(c, l)))]),
      ['Total gastos', ...ids.map((id) => n2(cols.get(id).totalGastos)), n2(totGas)],
      ['Ganancia (pérdida) antes de depreciación', ...ids.map((id) => n2(ingresos(cols.get(id)) - cols.get(id).totalGastos)), n2(neto)],
    ]);
    const csvIngresos = () => descargarCSV(`ingresos-${anio}.csv`, [['Fecha de pago', 'Inquilino', 'Propiedad', 'Concepto', 'Mes', 'Monto'],
      ...[...pagos].sort(ordenPagos).flatMap((p) => {
        const i = inqDe[p.inquilino_id] || {}, cargo = +p.cargo || 0, filas = [];
        if ((+p.monto || 0) - cargo > 0 || !cargo) filas.push([fechaDePago(p), i.nombre || '', nombreProp(propDe(p.inquilino_id)), p.liquidado === false ? 'Renta (abono)' : 'Renta', p.mes.slice(0, 7), n2((+p.monto || 0) - cargo)]);
        if (cargo) filas.push([fechaDePago(p), i.nombre || '', nombreProp(propDe(p.inquilino_id)), 'Cargo por atraso', p.mes.slice(0, 7), n2(cargo)]);
        return filas;
      }),
      ...retenidos.map((x) => [x.ci.devuelto_fecha, (inqDe[x.ci.inquilino_id] || {}).nombre || '', nombreProp(propDe(x.ci.inquilino_id)), 'Depósito retenido', '', n2(x.monto)])]);
    const csvGastos = () => descargarCSV(`gastos-${anio}.csv`, [['Fecha', 'Propiedad', 'Categoría', 'Línea Schedule E', 'Nota', 'Monto', 'Recibo'],
      ...gastos.map((g) => { const l = LINEAS_E.find((x) => x[3].includes(g.categoria)); return [g.fecha, nombreProp(g.propiedad_id), CATEGORIAS[g.categoria], l ? `${l[0]} · ${l[1]}` : '', g.descripcion, n2(g.monto), g.recibo ? 'Sí' : 'No']; })]);
    const boton = (txt, fn) => h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto;white-space:nowrap', onclick: fn }, txt);

    const th = (x, num) => h('th', { scope: 'col', class: num ? 'num' : null }, x);
    const celda = (v, extra) => h('td', { class: 'num', style: extra || '' }, v ? dinero(v) : h('span', { class: 'muted' }, '—'));
    const filaE = (etq, fn, estilo) => h('tr', { style: estilo || '' }, h('th', { scope: 'row', style: 'text-align:left;font-weight:inherit;min-width:220px' }, etq), ids.map((id) => celda(fn(cols.get(id)))), celda(suma(fn), 'font-weight:700'));

    pinta(paginaAdmin('impuestos',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, `Reporte de impuestos ${anio}`),
        h('div', { class: 'row no-print', style: 'gap:8px;flex-wrap:wrap;align-items:center' }, anios, botonImprimir('Imprimir o guardar PDF'))),
      h('p', { class: 'muted', style: 'margin:0' }, 'Ingresos y gastos de cada propiedad, acomodados en las líneas del Schedule E (Form 1040) para tu contador. Cuenta lo que se cobró y se pagó dentro del año.'),
      h('div', { class: 'tiles' },
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Ingresos por rentas'), h('div', { class: 'big' }, dinero(totIng))),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Gastos deducibles'), h('div', { class: 'big' }, dinero(totGas))),
        h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, 'Ganancia antes de depreciación'), h('div', { class: 'big', style: neto < 0 ? 'color:var(--bad)' : '' }, dinero(neto)))),
      avisos.length ? h('section', { class: 'card stack', style: 'gap:6px' }, h('h2', { style: 'margin:0' }, 'Revisa antes de mandarlo'), avisos.map((a) => h('div', { class: 'small' }, '• ' + a))) : null,
      h('section', { class: 'card stack no-print', style: 'gap:8px' }, h('h2', { style: 'margin:0' }, 'Para tu contador'),
        h('p', { class: 'muted small', style: 'margin:0' }, 'Se abren en Excel o Google Sheets.'),
        h('div', { class: 'row', style: 'gap:8px;flex-wrap:wrap' }, boton('Resumen Schedule E', csvResumen), boton('Detalle de ingresos', csvIngresos), boton('Detalle de gastos', csvGastos))),
      h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 4px' }, 'Schedule E por propiedad'),
        ids.length ? h('div', { class: 'tabla-box' }, h('table', { class: 'tabla-e' },
          h('thead', {}, h('tr', {}, th('Línea'), ids.map((id) => th(nombreProp(id), true)), th('Total', true))),
          h('tbody', {},
            filaE('3 · Renta cobrada', (c) => c.renta),
            filaE('3 · Cargos por atraso', (c) => c.cargos),
            retenidos.length ? filaE('3 · Depósitos retenidos', (c) => c.retenido) : null,
            filaE('Total ingresos', ingresos, 'font-weight:700;background:#F4F2EC'),
            usadas.map((l) => filaE(`${l[0]} · ${l[2]}`, (c) => lineaDe(c, l))),
            filaE('Total gastos', (c) => c.totalGastos, 'font-weight:700;background:#F4F2EC'),
            filaE('Ganancia (pérdida)', (c) => r2(ingresos(c) - c.totalGastos), 'font-weight:700'))))
          : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, `No hay pagos ni gastos registrados en ${anio}.`)),
      h('section', { class: 'card stack', style: 'gap:6px' }, h('h2', { style: 'margin:0' }, 'Lo que este reporte no incluye'),
        ['Depreciación de las casas y mejoras grandes (línea 18): tu contador la calcula con el precio de compra.',
          'Millas y viajes a las propiedades (línea 6), comisiones (línea 8) y materiales (línea 15), si no los anotaste en Gastos.',
          'Pagos que no marcaste en el portal, y depósitos que todavía tienes en garantía (esos no son ingreso).',
          'Esto es una ayuda para organizar tus números, no asesoría fiscal. Tu contador decide cómo declararlos.'].map((x) => h('div', { class: 'small muted' }, '• ' + x)))));
  }

  // ======================= Resultados por propiedad =======================
  // Base de efectivo: lo que entró (pagos de renta y de servicios, por fecha de pago) contra lo que salió (gastos, por fecha).
  // Los pagos a tiempo se miden por mes de renta: a tiempo si se cubrió antes de que empezara el cargo por atraso.
  async function admResultados(periodo, vigente) {
    pinta(paginaAdmin('resultados', h('p', { class: 'cargando' }, 'Cargando…')));
    const hoy = hoyISO(), actual = mesActual();
    const dinero0 = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Math.round(+n || 0));
    const esAnio = /^\d{4}$/.test(periodo || '');
    const meses = [];
    if (esAnio) { for (let m = 1; m <= 12; m++) { const x = `${periodo}-${String(m).padStart(2, '0')}-01`; if (x <= actual) meses.push(x); } }
    else for (let k = 11; k >= 0; k--) { const d = new Date(actual + 'T12:00:00'); d.setMonth(d.getMonth() - k); meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`); }
    if (!meses.length) meses.push(`${periodo}-01-01`);
    const ini = meses[0], finMes = meses[meses.length - 1];
    const fin = isoLocal(new Date(+finMes.slice(0, 4), +finMes.slice(5, 7), 0));   // último día del último mes
    const desde = sumaDias(ini, -400);
    const [pagos, gastos, inqs, props, sPagos, sCobros] = await Promise.all([
      q(sb.from('pagos').select('*').gte('mes', desde.slice(0, 8) + '01')),
      opcional(sb.from('gastos').select('id,propiedad_id,fecha,categoria,monto').gte('fecha', ini).lte('fecha', fin)),
      q(sb.from('inquilinos').select('*')),
      listaPropiedades(),
      opcional(sb.from('servicio_pagos').select('cobro_id,inquilino_id,monto,fecha').gte('fecha', ini).lte('fecha', fin)),
      opcional(sb.from('servicio_cobros').select('id,propiedad_id,inquilino_id')),
    ]);
    if (!vigente()) return;
    const inqDe = Object.fromEntries(inqs.map((i) => [i.id, i]));
    const propDeInq = (id) => (inqDe[id] ? inqDe[id].propiedad_id ?? null : null);
    const cobroDe = Object.fromEntries(sCobros.map((c) => [c.id, c]));
    const nombreProp = (id) => (id == null ? 'Sin propiedad' : props.find((p) => p.id === id)?.nombre || 'Propiedad borrada');
    const mesDe = (fecha) => fecha.slice(0, 8) + '01';
    // Por propiedad y por mes.
    const P = new Map();
    const prop = (id) => { if (!P.has(id)) P.set(id, { id, renta: 0, cargos: 0, servicios: 0, gastos: 0, porMes: Object.fromEntries(meses.map((m) => [m, { ent: 0, sal: 0 }])), porCat: {}, rentados: new Set(), aTiempo: 0, tarde: 0, debe: 0 }); return P.get(id); };
    for (const p of props) prop(p.id);
    for (const p of pagos) {
      const f = fechaDePago(p); if (f < ini || f > fin) continue;
      const c = prop(propDeInq(p.inquilino_id)), cargo = +p.cargo || 0;
      c.renta += (+p.monto || 0) - cargo; c.cargos += cargo; if (c.porMes[mesDe(f)]) c.porMes[mesDe(f)].ent += +p.monto || 0;
    }
    for (const s of sPagos) {
      const co = cobroDe[s.cobro_id]; const c = prop(co && co.propiedad_id != null ? co.propiedad_id : propDeInq(s.inquilino_id));
      c.servicios += +s.monto; if (c.porMes[mesDe(s.fecha)]) c.porMes[mesDe(s.fecha)].ent += +s.monto;
    }
    for (const g of gastos) {
      const c = prop(g.propiedad_id); c.gastos += +g.monto; c.porCat[g.categoria] = (c.porCat[g.categoria] || 0) + +g.monto;
      if (c.porMes[mesDe(g.fecha)]) c.porMes[mesDe(g.fecha)].sal += +g.monto;
    }
    // Cada inquilino: meses que se le cobraron en el periodo, si pagó a tiempo, y cuánto debe hoy.
    const ultimoPago = {}, primerPago = {};
    for (const p of pagos) {
      if (!ultimoPago[p.inquilino_id] || p.mes > ultimoPago[p.inquilino_id]) ultimoPago[p.inquilino_id] = p.mes;
      if (!primerPago[p.inquilino_id] || p.mes < primerPago[p.inquilino_id]) primerPago[p.inquilino_id] = p.mes;
    }
    const gente = [];
    for (const i of inqs) {
      if (!(+i.renta > 0)) continue;
      const alta = i.creado ? isoLocal(new Date(i.creado)) : '';
      const tope = i.activo ? actual : (ultimoPago[i.id] || '');
      const propios = pagos.filter((p) => p.inquilino_id === i.id);
      const fila = { inq: i, meses: 0, aTiempo: 0, tarde: 0, diasTarde: [], cargos: 0, debe: 0 };
      for (const mes of meses) {
        const vence = venceRenta(mes, i.dia_pago);
        if (mes > tope) continue;
        if (i.contrato_inicio && i.contrato_inicio > vence) continue;
        if (i.contrato_fin && i.contrato_fin < mes) continue;
        const filas = propios.filter((p) => p.mes === mes).sort(ordenPagos);
        // Meses de antes de que empezaran los registros del portal no cuentan.
        if (!filas.length && ((alta && vence < alta) || !primerPago[i.id] || mes < primerPago[i.id])) continue;
        prop(i.propiedad_id ?? null).rentados.add(mes);
        if (vence > hoy) continue;   // todavía no vence
        fila.meses++;
        let acum = 0, cubierta = null;
        for (const p of filas) { acum += (+p.monto || 0) - (+p.cargo || 0); if (esLiquidado(p) || acum >= +i.renta - 0.005) { cubierta = fechaDePago(p); break; } }
        const limite = sumaDias(vence, tieneCargos(i) ? +i.dias_gracia || 0 : 0);
        const atraso = entreDias(vence, cubierta || hoy);
        if (cubierta && cubierta < limite) fila.aTiempo++;   // el cargo empieza el día límite
        else if (cubierta || hoy >= limite) { fila.tarde++; fila.diasTarde.push(Math.max(1, atraso)); }
        else fila.meses--;   // dentro de la gracia y sin pagar: aún no cuenta
        fila.cargos += filas.reduce((a, p) => a + (+p.cargo || 0), 0);
      }
      if (i.activo) fila.debe = r2(deudas(i, pagos).reduce((a, d) => a + d.total, 0));
      const c = prop(i.propiedad_id ?? null); c.aTiempo += fila.aTiempo; c.tarde += fila.tarde; c.debe += fila.debe;
      if (fila.meses || fila.debe) gente.push(fila);
    }
    const ent = (c) => r2(c.renta + c.cargos + c.servicios), gan = (c) => r2(ent(c) - c.gastos);
    const lista = [...P.values()].filter((c) => c.id != null || ent(c) || c.gastos).sort((a, b) => gan(b) - gan(a));
    const conMov = lista.filter((c) => ent(c) || c.gastos);
    const tot = lista.reduce((a, c) => ({ ent: a.ent + ent(c), sal: a.sal + c.gastos, aT: a.aT + c.aTiempo, ta: a.ta + c.tarde, debe: a.debe + c.debe }), { ent: 0, sal: 0, aT: 0, ta: 0, debe: 0 });
    const pctTxt = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—');
    const nombreMesC = (m) => new Date(m + 'T12:00:00').toLocaleDateString('es-MX', { month: 'short', year: '2-digit' }).replace('.', '');
    const titulo = esAnio ? `Resultados ${periodo}` : 'Resultados de los últimos 12 meses';
    const rango = `${new Date(ini + 'T12:00:00').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })} a ${new Date(finMes + 'T12:00:00').toLocaleDateString('es-MX', { month: 'long', year: 'numeric' })}`;
    const y = new Date().getFullYear();
    const sel = h('select', { 'aria-label': 'Periodo', style: 'width:auto', onchange: (e) => { location.hash = '#resultados' + (e.target.value ? '/' + e.target.value : ''); } },
      h('option', { value: '', selected: !esAnio }, 'Últimos 12 meses'), [y, y - 1, y - 2, y - 3].map((a) => h('option', { value: String(a), selected: periodo === String(a) }, String(a))));
    const tile = (t, v, sub, color) => h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, t), h('div', { class: 'big', style: color ? `color:${color}` : '' }, v), sub ? h('div', { class: 'tile-sub small' }, sub) : null);
    const neto = r2(tot.ent - tot.sal);
    const mejor = conMov[0], peor = conMov.length > 1 ? conMov[conMov.length - 1] : null;

    // Detalle de una propiedad (se abre al tocar la fila).
    const detalleProp = (c) => h('div', { class: 'stack', style: 'gap:12px;padding:4px 0 8px' },
      h('div', { class: 'tabla-box' }, h('table', { class: 'tabla-e' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Mes'), h('th', { class: 'num' }, 'Entró'), h('th', { class: 'num' }, 'Salió'), h('th', { class: 'num' }, 'Ganancia'), h('th', {}, 'Rentada'))),
        h('tbody', {}, meses.map((m) => { const x = c.porMes[m], n = r2(x.ent - x.sal); return h('tr', {}, h('td', {}, nombreMesC(m)), h('td', { class: 'num' }, x.ent ? dinero0(x.ent) : '—'),
          h('td', { class: 'num' }, x.sal ? dinero0(x.sal) : '—'), h('td', { class: 'num', style: n < 0 ? 'color:var(--bad);font-weight:600' : 'font-weight:600' }, x.ent || x.sal ? dinero0(n) : '—'),
          h('td', {}, c.rentados.has(m) ? 'Sí' : h('span', { class: 'pill pendiente' }, 'Vacía'))); })))),
      Object.keys(c.porCat).length ? h('div', { class: 'stack', style: 'gap:4px' }, h('div', { style: 'font-weight:600' }, 'En qué se gastó'),
        Object.entries(c.porCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => h('div', { class: 'row between small' }, h('span', {}, CATEGORIAS[k] || k), h('strong', { class: 'num' }, dinero0(v))))) : null,
      c.id != null ? h('a', { href: '#gastos', class: 'small' }, 'Ver gastos ›') : null);

    const filaProp = (c) => {
      const abierto = h('tr', { hidden: true }, h('td', { colspan: '8', style: 'background:#FAF9F6' }, detalleProp(c)));
      const btn = h('button', { class: 'link', type: 'button', 'aria-expanded': 'false', style: 'text-align:left;padding:0;min-height:36px', onclick: () => {
        abierto.hidden = !abierto.hidden; btn.setAttribute('aria-expanded', String(!abierto.hidden)); btn.querySelector('span').textContent = abierto.hidden ? '▸ ' : '▾ ';
      } }, h('span', {}, '▸ '), nombreProp(c.id));
      const m = ent(c) ? gan(c) / ent(c) : NaN;
      return [h('tr', {},
        h('td', {}, btn),
        h('td', { class: 'num' }, dinero0(ent(c))), h('td', { class: 'num' }, dinero0(c.gastos)),
        h('td', { class: 'num', style: `font-weight:700;color:${gan(c) < 0 ? 'var(--bad)' : 'var(--verde-ink)'}` }, dinero0(gan(c))),
        h('td', { class: 'num' }, Number.isFinite(m) ? Math.round(m * 100) + '%' : '—'),
        h('td', { class: 'num' }, `${c.rentados.size} de ${meses.length}`),
        h('td', { class: 'num' }, pctTxt(c.aTiempo, c.aTiempo + c.tarde)),
        h('td', { class: 'num', style: c.debe ? 'color:var(--bad);font-weight:600' : '' }, c.debe ? dinero0(c.debe) : '—')), abierto];
    };

    // Totales por mes (todas las propiedades).
    const totMes = meses.map((m) => { const e = lista.reduce((a, c) => a + c.porMes[m].ent, 0), s = lista.reduce((a, c) => a + c.porMes[m].sal, 0); return { m, e: r2(e), s: r2(s), n: r2(e - s) }; });

    gente.sort((a, b) => b.tarde - a.tarde || (b.diasTarde.length ? b.diasTarde.reduce((x, d) => x + d, 0) / b.diasTarde.length : 0) - (a.diasTarde.length ? a.diasTarde.reduce((x, d) => x + d, 0) / a.diasTarde.length : 0) || b.debe - a.debe);
    const prom = (xs) => (xs.length ? Math.round(xs.reduce((a, d) => a + d, 0) / xs.length) : 0);

    const csv = () => descargarCSV(`resultados-${esAnio ? periodo : 'ultimos-12-meses'}.csv`, [
      ['Propiedad', 'Renta cobrada', 'Cargos por atraso', 'Servicios cobrados', 'Total entró', 'Gastos', 'Ganancia', 'Meses rentada', 'Meses del periodo', 'Pagos a tiempo', 'Pagos tarde', 'Deben hoy'],
      ...lista.map((c) => [nombreProp(c.id), r2(c.renta), r2(c.cargos), r2(c.servicios), ent(c), r2(c.gastos), gan(c), c.rentados.size, meses.length, c.aTiempo, c.tarde, r2(c.debe)]),
      [], ['Mes', 'Entró', 'Salió', 'Ganancia'], ...totMes.map((x) => [x.m.slice(0, 7), x.e, x.s, x.n]),
      [], ['Inquilino', 'Propiedad', 'Meses', 'A tiempo', 'Tarde', 'Días de atraso promedio', 'Cargos pagados', 'Debe hoy'],
      ...gente.map((g) => [g.inq.nombre, nombreProp(g.inq.propiedad_id ?? null), g.meses, g.aTiempo, g.tarde, prom(g.diasTarde), r2(g.cargos), g.debe])]);

    pinta(paginaAdmin('resultados',
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px' }, h('h1', {}, titulo),
        h('div', { class: 'row no-print', style: 'gap:8px;flex-wrap:wrap;align-items:center' }, sel,
          h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: csv }, 'Descargar (CSV)'))),
      h('p', { class: 'muted', style: 'margin:0' }, `${rango}. Cuenta el dinero que entró (renta, cargos por atraso y servicios) y el que salió (gastos), por la fecha en que se pagó.`),
      h('div', { class: 'tiles' },
        tile('Entró', dinero0(tot.ent)), tile('Salió', dinero0(tot.sal)),
        tile('Ganancia', dinero0(neto), tot.ent ? `${Math.round(neto / tot.ent * 100)}% de lo que entró` : null, neto < 0 ? 'var(--bad)' : 'var(--verde-ink)'),
        tile('Pagos a tiempo', pctTxt(tot.aT, tot.aT + tot.ta), `${tot.aT} a tiempo · ${tot.ta} tarde`),
        tile('Te deben hoy', dinero0(tot.debe), null, tot.debe ? 'var(--bad)' : null)),
      conMov.length > 1 ? h('div', { class: 'grid2' },
        h('div', { class: 'card', style: 'border-left:4px solid var(--verde)' }, h('div', { class: 'muted small' }, 'La que más te deja'), h('div', { style: 'font-weight:700;font-size:18px' }, nombreProp(mejor.id)), h('div', { class: 'small' }, `${dinero0(gan(mejor))} de ganancia`)),
        h('div', { class: 'card', style: `border-left:4px solid ${gan(peor) < 0 ? 'var(--bad)' : 'var(--gold)'}` }, h('div', { class: 'muted small' }, 'La que menos te deja'), h('div', { style: 'font-weight:700;font-size:18px' }, nombreProp(peor.id)),
          h('div', { class: 'small' }, `${dinero0(gan(peor))} de ganancia` + (Object.keys(peor.porCat).length ? ` · gasto más grande: ${CATEGORIAS[Object.entries(peor.porCat).sort((a, b) => b[1] - a[1])[0][0]] || 'otro'}` : '')))) : null,
      h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 0' }, 'Por propiedad'),
        h('p', { class: 'muted small', style: 'margin:4px 16px 8px' }, 'Toca una propiedad para verla mes por mes.'),
        lista.length ? h('div', { class: 'tabla-box' }, h('table', { class: 'tabla-e' },
          h('thead', {}, h('tr', {}, ['Propiedad', 'Entró', 'Salió', 'Ganancia', 'Margen', 'Meses rentada', 'A tiempo', 'Deben hoy'].map((x, i) => h('th', { class: i ? 'num' : null }, x)))),
          h('tbody', {}, lista.map(filaProp)),
          h('tfoot', {}, h('tr', {}, h('th', {}, 'Total'), h('th', { class: 'num' }, dinero0(tot.ent)), h('th', { class: 'num' }, dinero0(tot.sal)), h('th', { class: 'num' }, dinero0(neto)),
            h('th', { class: 'num' }, tot.ent ? Math.round(neto / tot.ent * 100) + '%' : '—'), h('th'), h('th', { class: 'num' }, pctTxt(tot.aT, tot.aT + tot.ta)), h('th', { class: 'num' }, tot.debe ? dinero0(tot.debe) : '—')))))
          : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, 'Todavía no hay propiedades. Agrégalas en Propiedades.')),
      h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 4px' }, 'Mes por mes (todas las propiedades)'),
        h('div', { class: 'tabla-box' }, h('table', { class: 'tabla-e' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Mes'), h('th', { class: 'num' }, 'Entró'), h('th', { class: 'num' }, 'Salió'), h('th', { class: 'num' }, 'Ganancia'))),
          h('tbody', {}, totMes.map((x) => h('tr', {}, h('td', {}, nombreMesC(x.m)), h('td', { class: 'num' }, dinero0(x.e)), h('td', { class: 'num' }, dinero0(x.s)),
            h('td', { class: 'num', style: `font-weight:600;${x.n < 0 ? 'color:var(--bad)' : ''}` }, dinero0(x.n)))))))),
      h('section', { class: 'card', style: 'padding:0' }, h('h2', { style: 'padding:16px 16px 0' }, 'Cómo pagan tus inquilinos'),
        h('p', { class: 'muted small', style: 'margin:4px 16px 8px' }, 'A tiempo = pagó la renta completa antes de que empezara el cargo por atraso. Los que más se atrasan salen primero.'),
        gente.length ? h('div', { class: 'tabla-box' }, h('table', { class: 'tabla-e' },
          h('thead', {}, h('tr', {}, ['Inquilino', 'Propiedad', 'A tiempo', 'Tarde', 'Atraso promedio', 'Cargos pagados', 'Debe hoy'].map((x, i) => h('th', { class: i > 1 ? 'num' : null }, x)))),
          h('tbody', {}, gente.map((g) => h('tr', {},
            h('td', {}, h('a', { href: '#inquilino/' + g.inq.id }, g.inq.nombre), g.inq.activo ? null : h('span', { class: 'muted small' }, ' · ya no renta')),
            h('td', { class: 'muted' }, nombreProp(g.inq.propiedad_id ?? null)),
            h('td', { class: 'num' }, `${g.aTiempo} de ${g.meses}`),
            h('td', { class: 'num' }, g.tarde ? h('span', { class: 'pill ' + (g.tarde >= 3 ? 'urgente' : 'en_proceso') }, String(g.tarde)) : '—'),
            h('td', { class: 'num' }, g.diasTarde.length ? `${prom(g.diasTarde)} ${prom(g.diasTarde) === 1 ? 'día' : 'días'}` : '—'),
            h('td', { class: 'num' }, g.cargos ? dinero0(g.cargos) : '—'),
            h('td', { class: 'num', style: g.debe ? 'color:var(--bad);font-weight:600' : '' }, g.debe ? dinero0(g.debe) : '—'))))))
          : h('p', { class: 'muted', style: 'padding:0 16px 16px;margin:0' }, 'Todavía no hay meses de renta en este periodo.')),
      h('p', { class: 'muted small', style: 'margin:0' }, 'No incluye depósitos (no son ganancia mientras los tengas en garantía) ni depreciación. Para impuestos usa Dinero › Impuestos.')));
  }

  // ======================= Ficha de cada propiedad y vencimientos =======================
  const TIPOS_VENC = { seguro: 'Seguro', impuesto: 'Impuesto de la propiedad', hoa: 'HOA', hipoteca: 'Hipoteca', garantia: 'Garantía', licencia: 'Licencia o permiso', inspeccion: 'Inspección', servicio: 'Servicio o contrato', otro: 'Otro' };
  const REPITE = [[0, 'No se repite'], [1, 'Cada mes'], [3, 'Cada 3 meses'], [6, 'Cada 6 meses'], [12, 'Cada año'], [24, 'Cada 2 años']];
  const HOA_CADA = { mensual: ['Mensual', 1], trimestral: ['Trimestral', 3], semestral: ['Semestral', 6], anual: ['Anual', 12] };
  const faltaVenc = (v) => { const n = diasHasta(v.fecha); return n < 0 ? ['urgente', `Venció hace ${-n} ${n === -1 ? 'día' : 'días'}`] : n === 0 ? ['urgente', 'Vence hoy'] : n <= 30 ? ['en_proceso', `En ${n} ${n === 1 ? 'día' : 'días'}`] : ['nuevo', fechaDia(v.fecha)]; };
  // Marca un vencimiento como listo: si se repite, pasa a la siguiente fecha; si no, se archiva.
  async function vencListo(v) {
    const cambios = v.cada_meses ? { fecha: sumaMeses(v.fecha, v.cada_meses), hecho: hoyISO() } : { activo: false, hecho: hoyISO() };
    if (v.cada_meses) { while (cambios.fecha < hoyISO()) cambios.fecha = sumaMeses(cambios.fecha, v.cada_meses); }
    const msg = v.cada_meses ? `¿Marcar "${v.titulo}" como listo?\n\nLa siguiente fecha será el ${fechaDia(cambios.fecha)}.` : `¿Marcar "${v.titulo}" como listo? Ya no se va a avisar.`;
    if (!confirm(msg)) return false;
    await q(sb.from('vencimientos').update(cambios).eq('id', v.id));
    return true;
  }
  function filaVenc(v, { conProp, props = [], extra = null } = {}) {
    const [tono, txt] = faltaVenc(v);
    const listo = h('button', { class: 'btn chico claro', type: 'button', style: 'width:auto', onclick: async () => {
      listo.disabled = true; try { if (await vencListo(v)) render(); else listo.disabled = false; } catch (e) { console.error(e); listo.disabled = false; alert('No se pudo guardar.'); }
    } }, 'Listo');
    return h('div', { class: 'row between', style: 'align-items:flex-start;gap:12px' },
      h('div', { style: 'min-width:0' },
        h('div', { style: 'font-weight:600;overflow-wrap:anywhere' }, v.titulo),
        h('div', { class: 'muted small' }, [conProp ? h('a', { href: '#propiedad/' + v.propiedad_id }, props.find((p) => p.id === v.propiedad_id)?.nombre || 'Propiedad') : null,
          conProp ? ' · ' : null, TIPOS_VENC[v.tipo] || 'Otro', ' · ', fechaDia(v.fecha), v.cada_meses ? ' · ' + (REPITE.find((r) => r[0] === v.cada_meses)?.[1] || `cada ${v.cada_meses} meses`).toLowerCase() : '',
          v.monto != null ? ' · ' + dinero(v.monto) : '', v.nota ? ' · ' + v.nota : ''])),
      h('div', { class: 'row', style: 'gap:8px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end' }, h('span', { class: 'pill ' + tono }, txt), listo, extra));
  }
  // Próxima fecha de una mitad del impuesto de Arizona (último día sin recargo: 1 nov y 1 may).
  const proximaFecha = (mm) => { const y = new Date().getFullYear(); const d = `${y}-${mm}`; return d >= hoyISO() ? d : `${y + 1}-${mm}`; };

  async function admFicha(id, vigente) {
    pinta(paginaAdmin('propiedades', h('p', { class: 'cargando' }, 'Cargando…')));
    const pid = Number(id);
    const [props, fichas, vencs, inqs, tareas] = await Promise.all([
      listaPropiedades(),
      Number.isInteger(pid) ? q(sb.from('propiedad_fichas').select('*').eq('propiedad_id', pid)) : [],
      Number.isInteger(pid) ? q(sb.from('vencimientos').select('*').eq('propiedad_id', pid).order('fecha')) : [],
      q(sb.from('inquilinos').select('id,nombre,unidad,renta,propiedad_id,activo').eq('activo', true).eq('propiedad_id', pid)),
      opcional(sb.from('tareas').select('id,titulo,proxima,cada_meses,activa').eq('propiedad_id', pid).eq('activa', true).order('proxima')),
    ]);
    if (!vigente()) return;
    const p = props.find((x) => x.id === pid);
    if (!p) { pinta(paginaAdmin('propiedades', h('a', { href: '#propiedades' }, '‹ Propiedades'), aviso('No se encontró esa propiedad.', true))); return; }
    const f = fichas[0] || { propiedad_id: pid, hoa_cada: 'mensual', escrow: false };
    const activos = vencs.filter((v) => v.activo), deClave = (k) => vencs.find((v) => v.clave === k);
    const msg = h('div');

    // ---- Campos de la ficha ----
    const I = {};
    const num0 = (k, ph) => (I[k] = h('input', { type: 'number', min: '0', step: 'any', inputmode: 'decimal', value: f[k] ?? '', placeholder: ph || '' }));
    const txt0 = (k, max, ph) => (I[k] = h('input', { type: 'text', maxlength: String(max), value: f[k] || '', placeholder: ph || '' }));
    const fch0 = (k) => (I[k] = h('input', { type: 'date', value: f[k] || '' }));
    const L = (t, i, ayuda) => h('label', { class: 'campo' }, t, i, ayuda ? h('span', { class: 'muted small', style: 'font-weight:400' }, ayuda) : null);
    I.escrow = h('input', { type: 'checkbox', checked: !!f.escrow, style: 'width:22px;height:22px' });
    I.hoa_cada = h('select', {}, Object.entries(HOA_CADA).map(([k, [t]]) => h('option', { value: k, selected: f.hoa_cada === k }, t)));
    const seg = deClave('seguro');
    const seguroVence = h('input', { type: 'date', value: seg && seg.activo ? seg.fecha : '' });
    const impAvisar = h('input', { type: 'checkbox', checked: !!deClave('impuesto1'), style: 'width:22px;height:22px' });
    I.notas = h('textarea', { maxlength: '5000', style: 'min-height:80px', value: f.notas || '' });

    const bGuardar = h('button', { class: 'btn', type: 'submit', style: 'width:auto' }, 'Guardar ficha');
    const guardar = async (e) => {
      e.preventDefault(); msg.replaceChildren(); bGuardar.disabled = true;
      const n = (v) => (v === '' ? null : r2(+v));
      const datos = { propiedad_id: pid, escrow: I.escrow.checked, hoa_cada: I.hoa_cada.value, notas: I.notas.value };
      for (const k of ['direccion', 'parcela', 'banco', 'aseguradora', 'poliza', 'agente', 'hoa_nombre', 'hoa_contacto']) datos[k] = I[k].value.trim();
      for (const k of ['compra_precio', 'valor_estimado', 'pago_mensual', 'saldo', 'prima_anual', 'impuesto_anual', 'hoa_cuota']) datos[k] = n(I[k].value);
      datos.tasa = I.tasa.value === '' ? null : Math.round(+I.tasa.value * 1000) / 1000;
      for (const k of ['compra_fecha', 'saldo_fecha', 'termina']) datos[k] = I[k].value || null;
      try {
        await q(sb.from('propiedad_fichas').upsert(datos, { onConflict: 'propiedad_id' }));
        // Seguro: una fecha de renovación que se repite cada año.
        if (seguroVence.value) await q(sb.from('vencimientos').upsert({ propiedad_id: pid, clave: 'seguro', tipo: 'seguro', titulo: 'Renovación del seguro' + (datos.aseguradora ? ` (${datos.aseguradora})` : ''),
          fecha: seguroVence.value, cada_meses: 12, avisar_dias: 30, monto: datos.prima_anual, activo: true }, { onConflict: 'propiedad_id,clave' }));
        else if (seg) await q(sb.from('vencimientos').delete().eq('id', seg.id));
        // Impuesto de Arizona: dos mitades. Si ya existen, solo se cambia el monto (para no perder lo que ya marcaste listo).
        const mitad = datos.impuesto_anual != null ? r2(datos.impuesto_anual / 2) : null;
        if (impAvisar.checked && !datos.escrow) {
          for (const [k, mm, t] of [['impuesto1', '11-01', 'Impuesto: 1ª mitad (sin recargo hasta el 1 de noviembre)'], ['impuesto2', '05-01', 'Impuesto: 2ª mitad (sin recargo hasta el 1 de mayo)']]) {
            const ya = deClave(k);
            if (ya) await q(sb.from('vencimientos').update({ monto: mitad, activo: true }).eq('id', ya.id));
            else await q(sb.from('vencimientos').insert({ propiedad_id: pid, clave: k, tipo: 'impuesto', titulo: t, fecha: proximaFecha(mm), cada_meses: 12, avisar_dias: 30, monto: mitad }));
          }
        } else {
          const ids = ['impuesto1', 'impuesto2'].map(deClave).filter(Boolean).map((v) => v.id);
          if (ids.length) await q(sb.from('vencimientos').delete().in('id', ids));
        }
        render();
      } catch (err) { console.error(err); bGuardar.disabled = false; msg.append(aviso('No se pudo guardar la ficha.', true), detalle(err)); window.scrollTo(0, 0); }
    };

    // ---- Números arriba ----
    const renta = inqs.reduce((a, i) => a + (+i.renta || 0), 0);
    const hoaMes = f.hoa_cuota ? +f.hoa_cuota / HOA_CADA[f.hoa_cada || 'mensual'][1] : 0;
    const fijoMes = r2((+f.pago_mensual || 0) + (f.escrow ? 0 : (+f.prima_anual || 0) / 12 + (+f.impuesto_anual || 0) / 12) + hoaMes);
    const equity = f.valor_estimado != null ? r2(+f.valor_estimado - (+f.saldo || 0)) : null;
    const tile = (t, v, sub, color) => h('div', { class: 'card tile' }, h('div', { class: 'muted small' }, t), h('div', { class: 'big', style: color ? `color:${color}` : '' }, v), sub ? h('div', { class: 'tile-sub small' }, sub) : null);
    const flujo = r2(renta - fijoMes);

    // ---- Agregar vencimiento ----
    const nv = { tipo: h('select', {}, Object.entries(TIPOS_VENC).map(([k, t]) => h('option', { value: k, selected: k === 'garantia' }, t))),
      titulo: h('input', { type: 'text', maxlength: '150', placeholder: 'Ej.: Garantía del calentador (Rheem)', required: true }),
      fecha: h('input', { type: 'date', required: true }),
      cada: h('select', {}, REPITE.map(([k, t]) => h('option', { value: String(k) }, t))),
      avisar: h('select', {}, [[7, '7 días antes'], [15, '15 días antes'], [30, '30 días antes'], [60, '60 días antes'], [90, '90 días antes']].map(([k, t]) => h('option', { value: String(k), selected: k === 30 }, t))),
      monto: h('input', { type: 'number', min: '0', step: '0.01', inputmode: 'decimal', placeholder: 'Opcional' }),
      nota: h('input', { type: 'text', maxlength: '1000', placeholder: 'Ej.: Modelo, número de serie, teléfono (opcional)' }) };
    const msgV = h('div'), bV = h('button', { class: 'btn chico', type: 'submit' }, 'Agregar');
    const formV = h('form', { class: 'stack', style: 'gap:12px', onsubmit: async (e) => {
      e.preventDefault(); msgV.replaceChildren();
      if (!nv.titulo.value.trim() || !nv.fecha.value) { msgV.append(aviso('Escribe qué es y la fecha.', true)); return; }
      bV.disabled = true;
      try {
        await q(sb.from('vencimientos').insert({ propiedad_id: pid, tipo: nv.tipo.value, titulo: nv.titulo.value.trim(), fecha: nv.fecha.value, cada_meses: +nv.cada.value,
          avisar_dias: +nv.avisar.value, monto: nv.monto.value === '' ? null : r2(+nv.monto.value), nota: nv.nota.value.trim() }));
        render();
      } catch (err) { console.error(err); bV.disabled = false; msgV.append(aviso('No se pudo agregar.', true), detalle(err)); }
    } },
      h('div', { class: 'grid2' }, L('Tipo', nv.tipo), L('Qué es', nv.titulo), L('Fecha en que vence', nv.fecha)),
      h('div', { class: 'grid2' }, L('Se repite', nv.cada), L('Avisarme', nv.avisar), L('Monto ($)', nv.monto)), L('Nota', nv.nota), h('div', {}, bV), msgV);
    const borrarV = (v) => h('button', { class: 'link small', type: 'button', onclick: async (e) => {
      if (!confirm(`¿Borrar "${v.titulo}"?`)) return; e.target.disabled = true;
      try { await q(sb.from('vencimientos').delete().eq('id', v.id)); render(); } catch (err) { console.error(err); e.target.disabled = false; alert('No se pudo borrar.'); }
    } }, 'Borrar');
    const pasados = vencs.filter((v) => !v.activo);

    const seccion = (titulo, ...c) => h('section', { class: 'card stack', style: 'gap:12px' }, h('h2', { style: 'margin:0' }, titulo), ...c);
    pinta(paginaAdmin('propiedades',
      h('a', { href: '#propiedades' }, '‹ Propiedades'),
      h('div', { class: 'row between', style: 'flex-wrap:wrap;gap:8px;align-items:flex-start' },
        h('div', { style: 'min-width:0' }, h('h1', { style: 'overflow-wrap:anywhere' }, p.nombre),
          h('div', { class: 'muted' }, [p.unidades ? `Unidades ${p.unidades}` : null, inqs.length ? inqs.map((i) => i.nombre + (i.unidad ? ` (${i.unidad})` : '')).join(', ') : 'Sin inquilinos'].filter(Boolean).join(' · '))),
        h('a', { class: 'btn chico claro', href: '#resultados', style: 'width:auto' }, 'Ver resultados ›')),
      msg,
      h('div', { class: 'tiles' },
        tile('Renta al mes', dinero(renta), inqs.length ? `${inqs.length} ${inqs.length === 1 ? 'inquilino' : 'inquilinos'}` : 'Vacía', inqs.length ? null : 'var(--bad)'),
        tile('Gastos fijos al mes', dinero(fijoMes), f.escrow ? 'Hipoteca (con seguro e impuesto) + HOA' : 'Hipoteca + seguro + impuesto + HOA'),
        tile('Te queda al mes', dinero(flujo), 'antes de reparaciones', flujo < 0 ? 'var(--bad)' : 'var(--verde-ink)'),
        tile('Tu parte de la casa (equity)', equity != null ? dinero(equity) : '—', equity != null ? `Valor ${dinero(f.valor_estimado)} − hipoteca ${dinero(f.saldo || 0)}` : 'Escribe el valor estimado')),
      seccion('Vencimientos y garantías',
        h('p', { class: 'muted small', style: 'margin:0' }, 'Te llega un correo antes de cada fecha, 7 días antes y el mismo día. Cuando lo pagues o lo renueves, toca "Listo".'),
        activos.length ? h('div', { class: 'lista' }, activos.map((v) => filaVenc(v, { extra: borrarV(v) })))
          : h('p', { class: 'muted', style: 'margin:0' }, 'Todavía no hay fechas. Pon la renovación del seguro abajo en la ficha, o agrega una aquí.'),
        h('details', {}, h('summary', { style: 'cursor:pointer;font-weight:600;color:var(--verde);min-height:44px;display:flex;align-items:center' }, '+ Agregar una fecha o garantía'), formV),
        pasados.length ? h('details', {}, h('summary', { class: 'muted small', style: 'cursor:pointer;min-height:36px;display:flex;align-items:center' }, `Ya terminados (${pasados.length})`),
          h('div', { class: 'lista' }, pasados.map((v) => h('div', { class: 'row between small' }, h('span', {}, `${v.titulo} · ${fechaDia(v.fecha)}`, v.hecho ? h('span', { class: 'muted' }, ` · listo el ${fechaDia(v.hecho)}`) : null), borrarV(v))))) : null),
      h('form', { class: 'stack', onsubmit: guardar },
        h('div', { class: 'ficha-grid' },
          seccion('La casa', L('Dirección completa', txt0('direccion', 300, 'Ej.: 1234 E Main St, Tucson, AZ 85710')), L('Número de parcela (APN)', txt0('parcela', 60, 'Ej.: 123-45-678A')),
            h('div', { class: 'grid2' }, L('Fecha de compra', fch0('compra_fecha')), L('Precio de compra ($)', num0('compra_precio'))), L('Valor estimado hoy ($)', num0('valor_estimado'), 'Por ejemplo, el de Zillow o de un avalúo.')),
          seccion('Hipoteca', L('Banco', txt0('banco', 120, 'Ej.: Chase')),
            h('div', { class: 'grid2' }, L('Pago al mes ($)', num0('pago_mensual')), L('Interés (% al año)', num0('tasa'))),
            h('div', { class: 'grid2' }, L('Lo que debes ($)', num0('saldo')), L('A la fecha', fch0('saldo_fecha'))), L('Se termina de pagar', fch0('termina')),
            h('label', { class: 'row', style: 'font-weight:600;gap:10px' }, I.escrow, 'El banco paga el seguro y el impuesto (escrow)')),
          seccion('Seguro', h('div', { class: 'grid2' }, L('Aseguradora', txt0('aseguradora', 120, 'Ej.: State Farm')), L('Número de póliza', txt0('poliza', 60))),
            h('div', { class: 'grid2' }, L('Costo al año ($)', num0('prima_anual')), L('Se renueva el', seguroVence, 'Te avisamos 30 días antes.')), L('Agente y teléfono', txt0('agente', 200, 'Ej.: Laura Pérez · (520) 555-0100'))),
          seccion('Impuesto de la propiedad', L('Impuesto al año ($)', num0('impuesto_anual')),
            h('label', { class: 'row', style: 'font-weight:600;gap:10px;align-items:flex-start' }, impAvisar, h('span', {}, 'Avisarme de las fechas de pago',
              h('span', { class: 'muted small', style: 'display:block;font-weight:400' }, 'Arizona: la 1ª mitad sin recargo hasta el 1 de noviembre y la 2ª hasta el 1 de mayo. Si el banco lo paga (escrow), no se avisa.')))),
          seccion('HOA', L('Nombre de la HOA', txt0('hoa_nombre', 120)), h('div', { class: 'grid2' }, L('Cuota ($)', num0('hoa_cuota')), L('Se paga', I.hoa_cada)), L('Contacto', txt0('hoa_contacto', 200, 'Ej.: administradora, teléfono o correo'))),
          seccion('Notas', I.notas, h('p', { class: 'muted small', style: 'margin:0' }, 'No guardes aquí contraseñas ni números de cuenta completos.'))),
        h('div', { class: 'row', style: 'gap:12px' }, bGuardar, f.actualizado ? h('span', { class: 'muted small' }, `Guardada el ${fecha(f.actualizado)}`) : null)),
      seccion('Mantenimiento preventivo',
        tareas.length ? h('div', { class: 'lista' }, tareas.map((t) => h('div', { class: 'row between' }, h('span', {}, t.titulo), h('span', { class: 'muted small' }, 'Toca el ' + fechaDia(t.proxima)))))
          : h('p', { class: 'muted', style: 'margin:0' }, 'No hay tareas de mantenimiento para esta casa (filtros, aire acondicionado, plagas…).'),
        h('a', { href: '#mantenimiento' }, 'Ir a Mantenimiento ›'))));
  }

  init().catch(fallo);
})();
