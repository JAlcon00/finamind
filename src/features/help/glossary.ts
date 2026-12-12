/**
 * "¿Qué significa?": las palabras de dinero que la app todavía usa, explicadas como se las
 * explicarías a un amigo. Si agregas una palabra nueva a la app que no sea de todos los días,
 * agrégala aquí y en docs/LENGUAJE.md.
 *
 * Cada entrada también alimenta los botones "?" de la app (`<HelpButton topic="…" />`): el mismo
 * texto se ve en la pantalla ¿Qué significa? y al tocar el "?" junto a la palabra.
 */
export interface GlossaryEntry {
  term: string;
  meaning: string;
  /** "¿Por qué importa?": por qué la app lo hace así o por qué te conviene saberlo. */
  why?: string;
  /** Un consejo corto y práctico. */
  tip?: string;
  /** Ejemplo corto con pesos, opcional. */
  example?: string;
}

/** Las entradas por clave, en el orden en que se ven en ¿Qué significa?. */
export const HELP = {
  apartados: {
    term: 'Apartados',
    meaning: 'Son como sobres: cada vez que te pagan, separo tu dinero en partes. Una para tus pagos fijos, otra para ahorrar y lo que sobra es para gastar.',
    why: 'Si todo tu dinero está junto, es fácil gastarte lo de la renta sin darte cuenta. Separarlo desde que te pagan te dice cuánto puedes gastar de verdad.',
    tip: 'Una regla fácil para empezar: la mitad para pagos fijos, una parte para ahorro (aunque sea poquito) y lo demás para gastar. Luego la ajustas a tu vida.',
    example: 'Ganas $10,000: $5,000 para pagos fijos, $2,000 para ahorro y $3,000 para gastar.',
  },
  prioridad: {
    term: '¿Qué va primero?',
    meaning: 'Si un pago no alcanza para todos tus apartados, lleno primero el de arriba, luego el que sigue, y así.',
    why: 'Así nunca te quedas sin lo de la renta o la luz por haber apartado para otras cosas.',
    tip: 'Pon arriba lo que no puede faltar (pagos fijos) y después el ahorro. Lo que sobra es para gastar.',
  },
  deTuPago: {
    term: 'De tu pago',
    meaning:
      'Cada vez que te pagan te digo cuánto separar para pagos fijos, ahorro y para gastar. Si antes de tu siguiente pago vence la renta o la tarjeta y no has juntado lo suficiente, aparto más para pagos fijos y te aviso de dónde lo tomé.',
    why: 'No todos los pagos caen el mismo día que te pagan. Mirar lo que vence antes de tu siguiente pago evita que te agarre sin dinero.',
    tip: 'Haz el reparto el mismo día que te pagan, antes de gastar en otra cosa. Si puedes, pasa el ahorro a otra cuenta para no tocarlo.',
    example: 'Te pagan $2,000 el viernes: $1,000 para pagos fijos, $400 para ahorro y $600 para gastar.',
  },
  ahorroAMeta: {
    term: 'Mandar tu ahorro a una meta',
    meaning:
      'Cuando te pagan te digo cuánto guardar. Si tienes metas, te pregunto si ese dinero va directo a una de ellas o repartido entre todas. Al decir que sí, se guarda en la meta y su barra avanza.',
    why: 'Si el ahorro se queda suelto es fácil gastarlo. Ponerle nombre (el viaje, el celular, el fondo para emergencias) te ayuda a no tocarlo y ver cuánto te falta.',
    tip: 'Si tienes varias metas, "Repartir entre todas" le da más a la que necesita más cada semana o quincena para llegar a tiempo.',
    example: 'Te pagan y te toca guardar $400. Tocas "Sí, mandarlo a Viaje" y tu meta Viaje sube $400.',
  },
  pagosFijos: {
    term: 'Pagos fijos',
    meaning: 'Lo que pagas siempre, aunque no quieras: renta, luz, internet, celular, seguros, colegiaturas.',
    why: 'Es lo primero que se aparta porque no puedes dejar de pagarlo. Entre menos se lleven de lo que ganas, más libre te queda.',
    tip: 'Revisa una vez al año si puedes bajar alguno: plan del celular, suscripciones que ya no usas o un seguro más barato.',
  },
  paraGastar: {
    term: 'Para gastar',
    meaning: 'Lo que te queda después de tus pagos fijos y tu ahorro. Lo puedes usar en lo que quieras sin descuadrarte.',
    why: 'Saber este número te deja disfrutar sin culpa: si está en verde, ese dinero ya es tuyo para gastar.',
    tip: 'Si a media quincena ya se te acabó, no lo tomes del ahorro: mejor fíjate en qué se fue para ajustarlo la siguiente vez.',
  },
  puedesGastarHoy: {
    term: 'Puedes gastar hoy',
    meaning: 'Lo que te queda de tu apartado para gastar en estos días, ya contando lo que llevas gastado.',
    why: 'Es el número más importante del día: si gastas menos que esto, no tocas lo de tus pagos fijos ni tu ahorro.',
    tip: 'Antes de una compra que no tenías pensada, ve este número. Si te deja en cero, mejor espera a tu siguiente pago.',
  },
  comoVas: {
    term: '¿Cómo vas?',
    meaning: 'Una calificación de 0 a 100 de cómo va tu dinero, con colores como un semáforo: verde vas bien, amarillo con cuidado, rojo hay que actuar.',
    why: 'Junta en un solo número varias cosas: si gastas a buen ritmo, cuánto se llevan tus pagos fijos, si ahorras y cuánto debes. Abajo de la calificación te digo qué la sube o la baja.',
    tip: 'Lo que más la sube: no gastarte lo de "Para gastar" antes de tiempo, guardar algo cada vez que te pagan y usar poco tu tarjeta.',
  },
  saldo: {
    term: 'Saldo',
    meaning: 'Cuánto dinero hay en una cuenta ahorita. En una tarjeta de crédito, es cuánto le debes al banco.',
    why: 'Si tus saldos aquí se parecen a los del banco, todo lo demás (lo que puedes gastar, ¿Cómo vas?) te sale bien.',
    tip: 'Una vez a la semana compara tus saldos con la app del banco. Si no cuadran, seguro falta anotar algo.',
  },
  tarjetaCredito: {
    term: 'Tarjeta de crédito',
    meaning: 'Dinero que el banco te presta. Si no lo regresas completo a tiempo, te cobra intereses.',
    why: 'Bien usada te da tiempo para pagar sin costo; mal usada es de las deudas más caras que hay.',
    tip: 'Úsala solo para lo que ya tienes apartado y paga todo lo que debes antes del último día. Así nunca pagas intereses.',
  },
  limite: {
    term: 'Límite de crédito',
    meaning: 'Lo máximo que te presta la tarjeta. Lo sano es usar 30% o menos.',
    why: 'Que el banco te preste $20,000 no quiere decir que puedas pagarlos. El límite es del banco; lo que te alcanza lo dicen tus apartados.',
    example: 'Si te prestan $20,000, trata de no deber más de $6,000.',
  },
  usoLimite: {
    term: 'Uso de tu límite',
    meaning: 'Qué parte de tu límite de crédito traes ocupada. Usar 30% o menos es sano: los bancos lo ven bien y no te ahorcas.',
    why: 'Los bancos y el Buró de Crédito ven cuánto de tu límite usas. Usar mucho los hace pensar que vives del crédito, aunque pagues a tiempo.',
    tip: 'Si ya pasas del 30%, pagar un poco a media quincena lo baja rápido.',
    example: 'Con límite de $10,000, traer $3,000 o menos es usar 30% o menos.',
  },
  corte: {
    term: 'Día de corte',
    meaning: 'El día que el banco cierra tus compras del mes y te manda la cuenta. Lo que compres después se cobra hasta el siguiente mes.',
    why: 'Con este día sé qué compras entran en tu siguiente pago de la tarjeta y te aviso antes de que cierre.',
    tip: 'Una compra grande justo después del corte te da casi dos meses para pagarla sin intereses.',
  },
  ultimoDia: {
    term: 'Último día para pagar',
    meaning: 'La fecha hasta la que puedes pagar tu tarjeta. Si pagas todo antes, no te cobran nada extra.',
    why: 'Pasarte un solo día te cuesta comisión, intereses y una marca en el Buró de Crédito. Por eso te lo recuerdo.',
    tip: 'Paga dos o tres días antes: las transferencias a veces tardan en llegar.',
  },
  estadoCuenta: {
    term: 'Estado de cuenta',
    meaning: 'El resumen que te manda el banco cada mes: qué compraste, cuánto debes, el pago mínimo y la fecha para pagar.',
    why: 'Ahí vienen los números que te pido para tu tarjeta: cuánto debes, el pago mínimo, la tasa de interés y las fechas.',
    tip: 'Busca la línea "pago para no generar intereses": es lo que tienes que pagar para no pagar nada extra.',
  },
  pagoMinimo: {
    term: 'Pago mínimo',
    meaning: 'Lo menos que puedes pagar para que no te multen. Ojo: lo que no pagas te cobra intereses y la deuda crece.',
    why: 'El banco gana más si solo pagas el mínimo. Te lo pido para avisarte cuánto te cuesta quedarte ahí.',
    tip: 'Si no puedes pagar todo, paga lo más que puedas arriba del mínimo. Cada peso extra baja los intereses del mes que sigue.',
    example: 'Si debes $10,000 y solo pagas el mínimo cada mes, puedes tardar años y pagar mucho más.',
  },
  intereses: {
    term: 'Intereses',
    meaning: 'Lo que el banco te cobra por prestarte. Entre más tardes en pagar, más pagas.',
    why: 'Los intereses se cobran sobre lo que sigues debiendo, así que una deuda que no bajas crece sola cada mes.',
    tip: 'Si tienes varias deudas, paga el mínimo en todas y lo que te sobre ponlo en la que cobra más interés.',
  },
  tasa: {
    term: 'Interés anual (tasa)',
    meaning: 'Qué tanto te cobra el banco al año por lo que le debes, en porcentaje. Viene en tu estado de cuenta.',
    why: 'Con ella calculo cuánto te cuesta deber y cuánto tardas en terminar de pagar.',
    tip: 'No la confundas con el CAT: el CAT suma además comisiones y seguros, por eso es más alto. Aquí va la tasa.',
    example: 'Con 60% al año, deber $10,000 todo un año te cuesta unos $6,000 más IVA.',
  },
  cat: {
    term: 'CAT',
    meaning: 'Quiere decir Costo Anual Total: lo que de verdad te cuesta un crédito al año, sumando intereses, comisiones y seguros, en porcentaje.',
    why: 'Los bancos en México deben mostrarlo para que compares. Dos tarjetas con la misma tasa pueden tener CAT distinto por las comisiones.',
    tip: 'Para elegir entre dos créditos, compara el CAT: entre más bajo, más barato. Para tus números aquí, usa la tasa de interés.',
  },
  msi: {
    term: 'Meses sin intereses',
    meaning: 'Pagas una compra en partes iguales y no te cobran extra, siempre que pagues cada mes a tiempo.',
    why: 'Cada mensualidad se suma a lo que debes pagar de tu tarjeta. Por eso las cuento en tus pagos fijos hasta que terminas.',
    tip: 'Úsalos para cosas que duran más que los pagos (un refri, no una cena). Y cuidado con juntar muchas: los meses se suman.',
  },
  prestamo: {
    term: 'Préstamo',
    meaning: 'Dinero que te prestaron (para un auto, una casa, en una tienda o de un banco) y que pagas en mensualidades. Su mensualidad se aparta sola en tus pagos fijos.',
    why: 'Así la mensualidad nunca te toma por sorpresa: ya está apartada desde que te pagan.',
    example: 'Si debes $30,000 y pagas $3,000 al mes, terminas en unos 10 meses más lo que sumen los intereses.',
  },
  abonarDeMas: {
    term: 'Abonar de más',
    meaning: 'Pagarle a un préstamo más que la mensualidad. Lo extra baja lo que debes, así terminas antes y pagas menos intereses.',
    tip: 'Pregunta a tu banco que el abono extra sea "a capital" (a lo que debes), no a adelantar mensualidades.',
  },
  planDejarDeDeber: {
    term: 'Plan para dejar de deber',
    meaning: 'Un calendario de pagos para terminar de pagar tu tarjeta con lo que te alcanza cada mes, sin dejar de cubrir tus pagos fijos.',
    why: 'Pagar solo el mínimo puede tardar años. Con un plan sabes cuánto poner y en qué mes terminas.',
    tip: 'Mientras sigues el plan, no le cargues compras nuevas a esa tarjeta: si no, el plan se alarga.',
  },
  dineroExtra: {
    term: 'Dinero extra',
    meaning: 'Lo que no llega siempre: aguinaldo, utilidades, bonos, una venta. Lo anotas cuando llega.',
    why: 'Lo separo aparte de tu sueldo porque no sabes si va a volver a llegar: cuenta para los días en que llega, pero no lo espero cada vez que te pagan.',
    tip: 'Un buen uso: una parte para tus deudas o tu fondo de emergencia y otra para darte un gusto.',
  },
  meta: {
    term: 'Meta',
    meaning: 'Algo para lo que estás juntando dinero, con cuánto quieres y para cuándo. Te digo cuánto guardar cada vez.',
    why: 'Ponerle nombre, monto y fecha hace que ahorrar sea más fácil: sabes para qué es y cuánto falta.',
    tip: 'Mejor poquito cada vez que te pagan que mucho de golpe. Lo importante es no saltarte ninguna.',
  },
  rendimiento: {
    term: 'Rendimiento',
    meaning: 'Lo que te paga el banco por dejarle tu dinero guardado. Se dice en % al año, pero se gana un poquito cada día.',
    why: 'Cada día ganas también sobre lo que ganaste antes (eso es el interés compuesto). Por eso tu meta crece sola y te pido guardar un poco menos.',
    tip: 'Busca en tu app del banco la tasa "anual" de tu cajita o cuenta de ahorro. Lo que te muestro es aproximado: el banco puede retener un poquito de impuesto.',
    example: 'Con $10,000 al 13% al año ganas como $3.56 al día y casi $1,388 en un año.',
  },
  fondoEmergencia: {
    term: 'Fondo de emergencia',
    meaning: 'Dinero guardado solo para imprevistos (doctor, quedarte sin trabajo). Lo ideal: lo que gastas en 3 a 6 meses.',
    why: 'Sin él, cualquier imprevisto termina en la tarjeta de crédito y en intereses.',
    tip: 'Si apenas empiezas, ponte como primera meta juntar lo de un mes de gastos.',
  },
  teSobro: {
    term: 'Te sobró dinero',
    meaning: 'Cuando termina tu semana, quincena o mes y no te gastaste todo lo de "Para gastar", te pregunto qué hacer con lo que quedó.',
    why: 'Si no decides, ese dinero se gasta solo. Mandarlo a una meta lo convierte en ahorro.',
    tip: 'Aunque sea una parte, guárdala: así ahorras sin sentir que te quitas algo.',
  },
  logros: {
    term: 'Logros y puntos',
    meaning:
      'Medallas que ganas por cuidar tu dinero: terminar bien tus periodos, guardar en tus metas, pagar tus deudas y anotar tus movimientos. Hay de Bronce (10 puntos), Plata (25), Oro (50) y Esmeralda (100). Lo que ganas se queda aunque después bajes.',
    why: 'Cuidar tu dinero cuesta trabajo y los resultados tardan. Las medallas te muestran que vas avanzando.',
    example: 'Terminas 3 quincenas seguidas en "Vas bien": ganas Racha verde, de Plata, y sumas 25 puntos.',
  },
  movimiento: {
    term: 'Movimiento',
    meaning: 'Cualquier cosa que anotas: un gasto, un ingreso, un pago de tarjeta o dinero que guardas en una meta.',
    why: 'Todo lo que ves en la app sale de lo que anotas. Si falta algo, los números no cuadran.',
    tip: 'Anota al momento, aunque sea el monto. La categoría y la nota las puedes poner después.',
  },
} as const satisfies Record<string, GlossaryEntry>;

/** Clave de una entrada, para `<HelpButton topic="…" />`. */
export type HelpTopic = keyof typeof HELP;

/** Todas las entradas, para la pantalla ¿Qué significa?. */
export const GLOSSARY: GlossaryEntry[] = Object.values(HELP);
