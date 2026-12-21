import { TARIFAS_DEFECTO, viaticoPersona, diarioManualARS } from '../../solicitudes/lib/viaticos'

// Cálculo del presupuesto: reproduce las fórmulas de la planilla "Presupuestador_PostVenta" (hojas
// Presupuesto Interno y Presupuesto Cliente). Todo en USD; los valores en pesos se convierten con el tipo de cambio.

/** Número escrito con coma decimal ("11,76", "1.234,5") → Number; vacío o inválido → null */
export function num(v) {
  if (v === null || v === undefined) return null
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  let s = String(v).trim().replace(/\s/g, '')
  if (s === '') return null
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
const n0 = (v) => num(v) ?? 0

export const textoDias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`

/** "2 viajes en el día", "2 días: 1 con pernocte + regreso", etc. */
export function repartoViatico({ dias, noches, enElDia }) {
  const viajes = (n) => `${n} ${n === 1 ? 'viaje' : 'viajes'} en el día`
  if (!noches) return viajes(enElDia)
  return `${textoDias(dias)}: ${noches} con pernocte + regreso${enElDia ? ` + ${viajes(enElDia)}` : ''}`
}

/**
 * @param d       datos del presupuesto (ver datosVacios)
 * @param config  parámetros (ver CONFIG_INICIAL)
 * @param flota   vehículos [{ nombre, consumo (L/100 km), combustible, precioLitro (ARS/L) }] (ver flota.js)
 * @param tarifas viáticos de Solicitudes { dia, regreso, pernocte, comision } (ver flota.js)
 */
export function calcular(d, config, flota = [], tarifas = TARIFAS_DEFECTO) {
  const tc = n0(config.tipoCambio)
  const g = n0(config.ganancia) / 100
  const aUsd = (ars) => (tc > 0 ? ars / tc : 0)

  // Traslados: cada vehículo con sus km y sus peajes. Todo se suma.
  const traslados = (d.traslados?.length ? d.traslados : [{}]).map((t) => {
    const veh = flota.find((v) => v.nombre === t.vehiculo)
    const consumo = veh ? n0(veh.consumo) : 0
    const precioLitro = veh ? n0(veh.precioLitro) : 0
    const km = n0(t.km)
    const litros = (km * consumo) / 100
    const cantPeajes = n0(t.peajes)
    return {
      nombre: String(t.vehiculo || ''),
      veh,
      consumo,
      precioLitro,
      km,
      litros,
      combustible: aUsd(litros * precioLitro),
      cantPeajes,
      peajes: aUsd(cantPeajes * n0(config.peaje)),
      usado: !!(t.vehiculo || km || cantPeajes),
    }
  })
  const suma = (campo) => traslados.reduce((s, t) => s + t[campo], 0)
  const km = suma('km')
  const litros = suma('litros')
  const combustible = suma('combustible')
  const cantPeajes = suma('cantPeajes')
  const peajes = suma('peajes')

  const nIng = n0(d.ingenieros)
  const dIng = n0(d.diasIngenieros)
  const nTec = n0(d.tecnicos)
  const dTec = n0(d.diasTecnicos)
  const jornadasIng = nIng * dIng
  const jornadasTec = nTec * dTec
  const moIng = jornadasIng * n0(config.moIngenieroUsd)
  const moTec = jornadasTec * n0(config.moTecnicoUsd)

  const personasNoche = n0(d.noches) * (nIng + nTec)
  const alojamiento = aUsd(personasNoche * n0(config.alojamientoNoche))

  // Viáticos: tarifas de Solicitudes. Cada grupo cobra por sus días de trabajo (fracciones hacia arriba)
  // y nunca menos que noches + 1. Cada noche paga "con pernocte"; si hubo noches, un día paga "de regreso";
  // los demás días son viajes "en el día". La comisión de la tarjeta prepaga va incluida en cada monto.
  const noches = Math.max(0, Math.floor(n0(d.noches)))
  const personas = nIng + nTec
  const manual = d.viaticoModo === 'manual'
  // "Otro monto": valor por día (en pesos, o en USD convertido con el tipo de cambio del presupuesto), sin comisión
  const diarioManual = manual ? diarioManualARS({ moneda: d.viaticoMoneda, monto: d.viaticoMonto, tipoCambio: config.tipoCambio }) : null
  const viaticoDe = (diasTrabajo) => {
    const dias = Math.max(Math.ceil(diasTrabajo), noches + 1)
    const enElDia = noches > 0 ? dias - noches - 1 : dias
    const auto = (n) => viaticoPersona({ dias: n, modo: 'auto', t: tarifas }) ?? 0
    const porPersonaArs = manual
      ? viaticoPersona({ dias, modo: 'manual', t: tarifas, diarioManual }) ?? 0
      : enElDia * auto(1) + (noches > 0 ? auto(noches + 1) : 0)
    return { dias, noches, enElDia, porPersonaArs }
  }
  const viaticoIng = viaticoDe(dIng)
  const viaticoTec = viaticoDe(dTec)
  const conViaticos = d.viaticos ? 1 : 0
  const viaticosIng = aUsd(nIng * viaticoIng.porPersonaArs) * conViaticos
  const viaticosTec = aUsd(nTec * viaticoTec.porPersonaArs) * conViaticos
  const viaticos = viaticosIng + viaticosTec

  // Repuestos / actividades: cantidad × costo unitario (una fila suma si tiene cantidad).
  // Una fila marcada "al costo" no lleva el coeficiente de ganancia: al cliente se le cobra lo que cuesta.
  const filas = (d.repuestos || []).map((r) => {
    const cant = num(r.cant)
    const precio = n0(r.precio)
    const total = cant === null ? null : cant * precio
    const alCosto = !!r.alCosto
    const pase = alCosto ? 1 : 1 + g
    return {
      desc: String(r.desc || '').trim(),
      cant,
      precio,
      total,
      alCosto,
      precioCliente: precio * pase,
      totalCliente: total === null ? null : total * pase,
      usada: cant !== null || String(r.desc || '').trim() !== '',
    }
  })
  const repuestos = filas.reduce((s, f) => s + (f.total ?? 0), 0)
  const sinPase = filas.reduce((s, f) => s + (f.alCosto ? f.total ?? 0 : 0), 0) // parte de los repuestos que va al costo

  const subtotalServicio = combustible + peajes + moIng + moTec + alojamiento + viaticos
  const totalInterno = subtotalServicio + repuestos
  const servicioCliente = subtotalServicio * (1 + g)
  const repuestosCliente = filas.reduce((s, f) => s + (f.totalCliente ?? 0), 0)
  const totalCliente = servicioCliente + repuestosCliente
  // IVA: se detalla aparte en el presupuesto del cliente (el total sin IVA es el de la planilla)
  const ivaPct = n0(config.iva)
  const iva = (totalCliente * ivaPct) / 100
  const totalConIva = totalCliente + iva

  return {
    tc,
    g,
    traslados,
    km,
    litros,
    combustible,
    cantPeajes,
    peajes,
    moIng,
    moTec,
    alojamiento,
    viaticosIng,
    viaticosTec,
    viaticos,
    jornadasIng,
    jornadasTec,
    personasNoche,
    viaticoIng,
    viaticoTec,
    personas,
    manual,
    diarioManual,
    tarifas,
    filas,
    repuestos,
    sinPase,
    subtotalServicio,
    totalInterno,
    servicioCliente,
    repuestosCliente,
    totalCliente,
    ivaPct,
    iva,
    totalConIva,
    ganancia: totalCliente - totalInterno,
    margenSobrePrecio: totalCliente > 0 ? (totalCliente - totalInterno) / totalCliente : 0,
  }
}
