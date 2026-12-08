export const DIVISA_DISCOUNT = 0.25

export const PAYMENT_METHODS = [
  {
    id: 'pago_movil',
    label: 'Pago móvil',
    currency: 'VES',
    fields: [
      { key: 'banco', label: 'Banco' },
      { key: 'telefono', label: 'Teléfono' },
      { key: 'cedula', label: 'Cédula' },
      { key: 'rif', label: 'RIF' },
      { key: 'titular', label: 'Titular' },
    ],
    referenceLabel: 'Referencia / nº de operación',
    referencePlaceholder: 'Ej. 48930211',
    payerLabel: 'Teléfono que pagó',
    payerPlaceholder: '0412-…',
  },
  {
    id: 'transferencia',
    label: 'Transferencia',
    currency: 'VES',
    fields: [
      { key: 'banco', label: 'Banco' },
      { key: 'cuenta', label: 'Nº de cuenta' },
      { key: 'tipo', label: 'Tipo de cuenta' },
      { key: 'rif', label: 'RIF' },
      { key: 'titular', label: 'Titular' },
    ],
    referenceLabel: 'Referencia de la transferencia',
    referencePlaceholder: 'Ej. 000123456789',
    payerLabel: 'Banco y titular de origen',
    payerPlaceholder: 'Ej. Mercantil · Ana Pérez',
  },
  {
    id: 'binance',
    label: 'Binance',
    currency: 'USD',
    fields: [
      { key: 'usuario', label: 'Correo / usuario' },
      { key: 'payId', label: 'Binance Pay ID' },
      { key: 'red', label: 'Moneda' },
      { key: 'titular', label: 'Titular' },
    ],
    referenceLabel: 'ID de la orden / TxID',
    referencePlaceholder: 'Ej. 2849301122',
    payerLabel: 'Correo o usuario Binance que pagó',
    payerPlaceholder: 'tucorreo@…',
  },
  {
    id: 'zelle',
    label: 'Zelle',
    currency: 'USD',
    fields: [
      { key: 'correo', label: 'Correo Zelle' },
      { key: 'titular', label: 'Titular' },
    ],
    referenceLabel: 'Código de confirmación',
    referencePlaceholder: 'Ej. ZL8F2K…',
    payerLabel: 'Titular de la cuenta Zelle que pagó',
    payerPlaceholder: 'Nombre y apellido',
  },
  {
    id: 'mercantil_panama',
    label: 'Mercantil Panamá',
    currency: 'USD',
    fields: [
      { key: 'banco', label: 'Banco' },
      { key: 'cuenta', label: 'Nº de cuenta' },
      { key: 'tipo', label: 'Tipo de cuenta' },
      { key: 'titular', label: 'Titular' },
    ],
    referenceLabel: 'Nº de referencia',
    referencePlaceholder: 'Ej. 7781203',
    payerLabel: 'Titular de la cuenta de origen',
    payerPlaceholder: 'Nombre y apellido',
  },
]

export const PAYMENT_ACCOUNTS = {
  pago_movil: {
    banco: 'Banesco',
    telefono: '0412-555-0199',
    cedula: 'V-12.345.678',
    rif: 'J-50123456-7',
    titular: 'El Palacio de los Detalles C.A.',
    nota: 'Envía el monto exacto en bolívares y escribe tu nombre en el concepto.',
  },
  transferencia: {
    banco: 'Banesco',
    cuenta: '0134-0000-00-0000000000',
    tipo: 'Corriente',
    rif: 'J-50123456-7',
    titular: 'El Palacio de los Detalles C.A.',
    nota: 'Transfiere el monto exacto en bolívares a tasa BCV del día.',
  },
  binance: {
    usuario: 'pagos@palaciodetalles.com',
    payId: '000000000',
    red: 'USDT',
    titular: 'El Palacio de los Detalles',
    nota: 'Envía el monto en USDT por Binance Pay.',
  },
  zelle: {
    correo: 'pagos@palaciodetalles.com',
    titular: 'El Palacio de los Detalles LLC',
    nota: 'Escribe tu nombre y nº de pedido en el memo.',
  },
  mercantil_panama: {
    banco: 'Mercantil Banco (Panamá)',
    cuenta: '0000000000',
    tipo: 'Ahorro',
    titular: 'El Palacio de los Detalles',
    nota: 'Transferencia en USD desde Mercantil Panamá.',
  },
}

export function getPaymentMethod(id) {
  return PAYMENT_METHODS.find((m) => m.id === id) || PAYMENT_METHODS[0]
}

export const DELIVERY_ZONES = [
  { id: 'centro', name: 'Centro', fee: 3, eta: '1–2 h' },
  { id: 'norte', name: 'Zona Norte', fee: 5, eta: '2–3 h' },
  { id: 'sur', name: 'Zona Sur', fee: 5, eta: '2–3 h' },
  { id: 'este', name: 'Zona Este', fee: 6, eta: '2–4 h' },
  { id: 'oeste', name: 'Zona Oeste', fee: 6, eta: '2–4 h' },
  { id: 'fuera', name: 'Fuera de ciudad', fee: 12, eta: '24–48 h' },
]

export const ORDER_STATUS = {
  pending: 'Pendiente de verificar',
  verified: 'Pago verificado',
  rejected: 'Pago rechazado',
  delivered: 'Entregado / listo',
}
