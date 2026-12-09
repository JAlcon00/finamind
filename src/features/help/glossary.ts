/**
 * "¿Qué significa?": las palabras de dinero que la app todavía usa, explicadas como se las
 * explicarías a un amigo. Si agregas una palabra nueva a la app que no sea de todos los días,
 * agrégala aquí y en docs/LENGUAJE.md.
 */
export interface GlossaryEntry {
  term: string;
  meaning: string;
  /** Ejemplo corto con pesos, opcional. */
  example?: string;
}

export const GLOSSARY: GlossaryEntry[] = [
  {
    term: 'Apartados',
    meaning: 'Son como sobres: cada vez que te pagan, separo tu dinero en partes. Una para tus pagos fijos, otra para ahorrar y lo que sobra es para gastar.',
    example: 'Ganas $10,000: $5,000 para pagos fijos, $2,000 para ahorro y $3,000 para gastar.',
  },
  {
    term: 'De tu pago',
    meaning:
      'Cada vez que te pagan te digo cuánto separar para pagos fijos, ahorro y para gastar. Si antes de tu siguiente pago vence la renta o la tarjeta y no has juntado lo suficiente, aparto más para pagos fijos y te aviso de dónde lo tomé.',
    example: 'Te pagan $2,000 el viernes: $1,000 para pagos fijos, $400 para ahorro y $600 para gastar.',
  },
  {
    term: 'Pagos fijos',
    meaning: 'Lo que pagas siempre, aunque no quieras: renta, luz, internet, celular, seguros, colegiaturas.',
  },
  {
    term: 'Para gastar',
    meaning: 'Lo que te queda después de tus pagos fijos y tu ahorro. Lo puedes usar en lo que quieras sin descuadrarte.',
  },
  {
    term: '¿Cómo vas?',
    meaning: 'Una calificación de 0 a 100 de cómo va tu dinero, con colores como un semáforo: verde vas bien, amarillo con cuidado, rojo hay que actuar.',
  },
  {
    term: 'Saldo',
    meaning: 'Cuánto dinero hay en una cuenta ahorita. En una tarjeta de crédito, es cuánto le debes al banco.',
  },
  {
    term: 'Tarjeta de crédito',
    meaning: 'Dinero que el banco te presta. Si no lo regresas completo a tiempo, te cobra intereses.',
  },
  {
    term: 'Límite de crédito',
    meaning: 'Lo máximo que te presta la tarjeta. Lo sano es usar 30% o menos.',
    example: 'Si te prestan $20,000, trata de no deber más de $6,000.',
  },
  {
    term: 'Día de corte',
    meaning: 'El día que el banco cierra tus compras del mes y te manda la cuenta. Lo que compres después se cobra hasta el siguiente mes.',
  },
  {
    term: 'Último día para pagar',
    meaning: 'La fecha hasta la que puedes pagar tu tarjeta. Si pagas todo antes, no te cobran nada extra.',
  },
  {
    term: 'Estado de cuenta',
    meaning: 'El resumen que te manda el banco cada mes: qué compraste, cuánto debes, el pago mínimo y la fecha para pagar.',
  },
  {
    term: 'Pago mínimo',
    meaning: 'Lo menos que puedes pagar para que no te multen. Ojo: lo que no pagas te cobra intereses y la deuda crece.',
    example: 'Si debes $10,000 y solo pagas el mínimo cada mes, puedes tardar años y pagar mucho más.',
  },
  {
    term: 'Intereses',
    meaning: 'Lo que el banco te cobra por prestarte. Entre más tardes en pagar, más pagas.',
  },
  {
    term: 'Interés anual (tasa)',
    meaning: 'Qué tanto te cobra el banco al año por lo que le debes, en porcentaje. Viene en tu estado de cuenta.',
    example: 'Con 60% al año, deber $10,000 todo un año te cuesta unos $6,000 más IVA.',
  },
  {
    term: 'Meses sin intereses',
    meaning: 'Pagas una compra en partes iguales y no te cobran extra, siempre que pagues cada mes a tiempo.',
  },
  {
    term: 'Préstamo',
    meaning: 'Dinero que te prestaron (para un auto, una casa, en una tienda o de un banco) y que pagas en mensualidades. Su mensualidad se aparta sola en tus pagos fijos.',
    example: 'Si debes $30,000 y pagas $3,000 al mes, terminas en unos 10 meses más lo que sumen los intereses.',
  },
  {
    term: 'Abonar de más',
    meaning: 'Pagarle a un préstamo más que la mensualidad. Lo extra baja lo que debes, así terminas antes y pagas menos intereses.',
  },
  {
    term: 'Dinero extra',
    meaning: 'Lo que no llega siempre: aguinaldo, utilidades, bonos, una venta. Lo anotas cuando llega.',
  },
  {
    term: 'Meta',
    meaning: 'Algo para lo que estás juntando dinero, con cuánto quieres y para cuándo. Te digo cuánto guardar cada vez.',
  },
  {
    term: 'Fondo de emergencia',
    meaning: 'Dinero guardado solo para imprevistos (doctor, quedarte sin trabajo). Lo ideal: lo que gastas en 3 a 6 meses.',
  },
  {
    term: 'Uso de tu límite',
    meaning: 'Qué parte de tu límite de crédito traes ocupada. Usar 30% o menos es sano: los bancos lo ven bien y no te ahorcas.',
    example: 'Con límite de $10,000, traer $3,000 o menos es usar 30% o menos.',
  },
  {
    term: 'Logros y puntos',
    meaning:
      'Medallas que ganas por cuidar tu dinero: terminar bien tus periodos, guardar en tus metas, pagar tus deudas y anotar tus movimientos. Hay de Bronce (10 puntos), Plata (25), Oro (50) y Esmeralda (100). Lo que ganas se queda aunque después bajes.',
    example: 'Terminas 3 quincenas seguidas en "Vas bien": ganas Racha verde, de Plata, y sumas 25 puntos.',
  },
  {
    term: 'Movimiento',
    meaning: 'Cualquier cosa que anotas: un gasto, un ingreso, un pago de tarjeta o dinero que guardas en una meta.',
  },
];
