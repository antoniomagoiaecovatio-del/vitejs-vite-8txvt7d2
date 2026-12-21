// Excel descargable: parte de la planilla original (public/plantilla-presupuesto-postventa.xlsx) y completa
// la configuración y los datos del presupuesto. Las fórmulas se conservan, así que se puede seguir editando a mano.
//
// Cambios respecto de la planilla original:
//  - La fecha es un valor fijo (la original usa HOY() y cambia cada vez que se abre).
//  - Los vehículos del traslado (hasta 6, cada uno con sus km y peajes) se cargan en una hoja nueva "Traslados".
//  - Los vehículos, consumos y precios de combustible salen de Solicitudes (igual que en la herramienta): van en una
//    hoja nueva "Vehículos" y las fórmulas del combustible la usan, así que no hay límite de vehículos.
//  - Los viáticos usan las tarifas de Solicitudes (por los días de cada grupo, nunca menos que noches + 1; en el día /
//    con pernocte + regreso; con comisión de la tarjeta prepaga). Las tarifas van al pie de la hoja Configuración (filas 35 a 40; la 40 es el modo "Otro monto")
//    y las fórmulas de viáticos las leen.
//  - Se completan las fórmulas de total de las filas 6 a 9 de "Repuestos - Servicios" (en la original estaban vacías,
//    por lo que un repuesto cargado en esas filas no se sumaba), y el total de la hoja pasa a ser una SUMA simple.
//  - La hoja "Repuestos - Servicios" suma la columna "Al costo" (Sí / No): esas filas pasan al cliente sin el
//    coeficiente de ganancia.
import { num } from './calculo'
import { MAX_TRASLADOS } from './config'
import { diarioManualARS } from '../../solicitudes/lib/viaticos'
import { slug, descargarArchivo } from './formato'

function fechaExcel(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number)
  return y ? new Date(Date.UTC(y, m - 1, d)) : new Date()
}

// La descripción puede ser larga o tener renglones: la celda se une hasta el borde derecho de la tabla, ajusta el
// texto y la fila toma el alto necesario (Excel no lo calcula solo en celdas unidas).
function acomodarDescripcion(wb, texto) {
  for (const [hoja, fila, hasta] of [['Ingreso de Datos', 8, 'D'], ['Presupuesto Interno', 7, 'E'], ['Presupuesto Cliente', 10, 'E']]) {
    const ws = wb.getWorksheet(hoja)
    const celda = ws.getCell(`C${fila}`)
    const estilo = structuredClone(celda.style)
    // En "Ingreso de Datos" la columna D traía una ayuda ("← Detalle breve…"): se saca para usar ese espacio
    for (let c = 'D'.charCodeAt(0); c <= hasta.charCodeAt(0); c++) ws.getCell(`${String.fromCharCode(c)}${fila}`).value = null
    ws.mergeCells(`C${fila}:${hasta}${fila}`)

    let ancho = 0
    for (let c = 'C'.charCodeAt(0); c <= hasta.charCodeAt(0); c++) ancho += ws.getColumn(String.fromCharCode(c)).width || 9
    const letra = estilo.font?.size || 11
    const porRenglon = Math.max(10, Math.floor((ancho * 11) / letra))
    const renglones = String(texto || '').split('\n').reduce((s, p) => s + Math.max(1, Math.ceil(p.length / porRenglon)), 0)
    const alto = Math.min(409, Math.ceil(renglones * letra * 1.4) + 6)

    const vertical = renglones > 1 ? 'top' : 'middle'
    celda.style = { ...estilo, alignment: { ...estilo.alignment, horizontal: 'left', vertical, wrapText: true } }
    const rotulo = ws.getCell(`B${fila}`)
    rotulo.style = { ...structuredClone(rotulo.style), alignment: { ...rotulo.alignment, vertical } }
    const row = ws.getRow(fila)
    row.height = Math.max(row.height || 15, alto)
  }
}

// Columna "Al costo" y fórmulas de precio al cliente que la respetan
function marcarAlCosto(wb, repuestos) {
  const rp = wb.getWorksheet('Repuestos - Servicios')
  const pc = wb.getWorksheet('Presupuesto Cliente')
  const pi = wb.getWorksheet('Presupuesto Interno')
  rp.getColumn('F').width = 12
  rp.getCell('F5').value = 'Al costo'
  rp.getCell('F5').style = structuredClone(rp.getCell('E5').style)
  for (let i = 0; i < 20; i++) {
    const r = 6 + i
    const celda = rp.getCell(`F${r}`)
    celda.style = { ...structuredClone(rp.getCell(`D${r}`).style), numFmt: 'General', alignment: { horizontal: 'center', vertical: 'middle' } }
    celda.value = repuestos[i]?.alCosto ? 'Sí' : null
    celda.dataValidation = { type: 'list', allowBlank: true, formulae: ['"Sí,No"'] }
    // Fila 20 a 39 del presupuesto del cliente = fila 6 a 25 de la hoja de repuestos
    pc.getCell(`E${20 + i}`).value = {
      formula: `IFERROR(IF('Repuestos - Servicios'!B${r}="","",'Repuestos - Servicios'!E${r}*(1+IF('Repuestos - Servicios'!F${r}="Sí",0,Configuración!C6))),"")`,
    }
  }
  const sinPase = `SUMIF('Repuestos - Servicios'!F6:F25,"Sí",'Repuestos - Servicios'!E6:E25)`
  pc.getCell('E15').value = { formula: `IFERROR('Repuestos - Servicios'!E27*(1+Configuración!C6)-${sinPase}*Configuración!C6,0)` }
  pi.getCell('E21').value = { formula: `IFERROR(E20*(1+Configuración!C6)-${sinPase}*Configuración!C6,0)` }
}

// Hoja "Traslados": un renglón por vehículo (hasta MAX_TRASLADOS) con sus km y peajes; el presupuesto interno suma todo.
function hojaTraslados(wb, traslados, flota, ultima) {
  const ws = wb.addWorksheet('Traslados')
  const ing = wb.getWorksheet('Ingreso de Datos')
  const rp = wb.getWorksheet('Repuestos - Servicios')
  const entrada = structuredClone(ing.getCell('C12').style)
  const encabezado = structuredClone(rp.getCell('E5').style)
  const calculada = structuredClone(rp.getCell('E6').style)
  ws.columns = [{ width: 3 }, { width: 30 }, { width: 18 }, { width: 16 }, { width: 12 }, { width: 15 }, { width: 19 }, { width: 15 }]
  ws.getCell('B2').value = 'TRASLADO Y LOGÍSTICA – VEHÍCULOS'
  ws.getCell('B2').font = { bold: true, size: 13, color: { argb: 'FF1D3C44' } }
  ws.getCell('B3').value = `Completá solo las celdas amarillas, desde la primera fila (hasta ${MAX_TRASLADOS} vehículos). Los totales van a «Presupuesto Interno».`
  ws.getCell('B3').font = { italic: true, color: { argb: 'FF5C6F72' } }
  ;['Vehículo', 'Km (ida y vuelta)', 'Peajes (cantidad)', 'L/100 km', 'Precio (ARS/L)', 'Combustible (USD)', 'Peajes (USD)'].forEach((t, i) => {
    const c = ws.getCell(5, 2 + i)
    c.value = t
    c.style = structuredClone(encabezado)
  })
  const veh = (r) => `MATCH($B${r},'Vehículos'!$A$2:$A$${ultima},0)`
  for (let i = 0; i < MAX_TRASLADOS; i++) {
    const r = 6 + i
    const t = traslados[i]
    ws.getCell(`B${r}`).value = t && flota.some((v) => v.nombre === t.vehiculo) ? t.vehiculo : null
    ws.getCell(`C${r}`).value = t ? num(t.km) : null
    ws.getCell(`D${r}`).value = t ? num(t.peajes) : null
    for (const col of ['B', 'C', 'D']) ws.getCell(`${col}${r}`).style = { ...structuredClone(entrada), numFmt: 'General' }
    ws.getCell(`B${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: [`'Vehículos'!$A$2:$A$${ultima}`] }
    const formulas = {
      E: [`IFERROR(INDEX('Vehículos'!$B$2:$B$${ultima},${veh(r)}),0)`, '0.00'],
      F: [`IFERROR(INDEX('Vehículos'!$D$2:$D$${ultima},${veh(r)}),0)`, '#,##0'],
      G: [`IFERROR(C${r}*(E${r}/100)*F${r}/Configuración!$C$5,0)`, '#,##0.00'],
      H: [`IFERROR(D${r}*Configuración!$C$14/Configuración!$C$5,0)`, '#,##0.00'],
    }
    for (const [col, [formula, numFmt]] of Object.entries(formulas)) {
      ws.getCell(`${col}${r}`).value = { formula }
      ws.getCell(`${col}${r}`).style = { ...structuredClone(calculada), numFmt }
    }
  }
  ws.pageSetup = { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  const f = 6 + MAX_TRASLADOS
  ws.getCell(`B${f}`).value = 'TOTAL'
  for (const [col, numFmt] of [['C', 'General'], ['D', 'General'], ['G', '#,##0.00'], ['H', '#,##0.00']]) {
    ws.getCell(`${col}${f}`).value = { formula: `SUM(${col}6:${col}${f - 1})` }
    ws.getCell(`${col}${f}`).numFmt = numFmt
  }
  for (const col of ['B', 'C', 'D', 'G', 'H']) ws.getCell(`${col}${f}`).font = { bold: true }
  return f
}

export async function generarExcel(plantilla, { d, config, flota, tarifas, validezTexto, notas }) {
  const calcManual = d.viaticoModo === 'manual' ? diarioManualARS({ moneda: d.viaticoMoneda, monto: d.viaticoMonto, tipoCambio: config.tipoCambio }) : null
  const { default: ExcelJS } = await import('exceljs')
  const wb = new ExcelJS.Workbook()
  await wb.xlsx.load(plantilla)

  // ── Hoja nueva con la flota (de Solicitudes)
  const hv = wb.addWorksheet('Vehículos')
  hv.columns = [{ width: 30 }, { width: 20 }, { width: 18 }, { width: 16 }]
  hv.addRow(['Vehículo', 'Consumo (L/100 km)', 'Combustible', 'Precio (ARS/L)'])
  hv.getRow(1).eachCell((c) => {
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D3C44' } }
    c.alignment = { vertical: 'middle' }
  })
  flota.forEach((v) => hv.addRow([v.nombre, Number(v.consumo.toFixed(2)), v.combustible, v.precioLitro]))
  hv.getColumn(2).numFmt = '0.00'
  hv.getColumn(4).numFmt = '#,##0'
  hv.addRow([])
  hv.addRow(['Datos tomados de la herramienta Solicitudes de combustible (vehículos, km/l y precios de combustible).'])
  hv.getCell(`A${flota.length + 3}`).font = { italic: true, color: { argb: 'FF5C6F72' } }
  const ultima = Math.max(2, flota.length + 1)

  // ── Configuración
  const cf = wb.getWorksheet('Configuración')
  cf.getCell('C5').value = num(config.tipoCambio) ?? 0
  cf.getCell('C6').value = (num(config.ganancia) ?? 0) / 100
  cf.getCell('B9').value = 'Precios de combustible: ver hoja «Vehículos»'
  for (const c of ['C9', 'B10', 'C10', 'B11', 'C11']) cf.getCell(c).value = null
  cf.getCell('B12').value = 'Viáticos: ver tarifas al pie (método Solicitudes)'
  cf.getCell('C12').value = null
  // Tarifas de viáticos (de Solicitudes), al pie de la hoja
  const copiar = (origen, destino) => {
    cf.getCell(destino).style = structuredClone(cf.getCell(origen).style)
  }
  copiar('B16', 'B35')
  copiar('B16', 'C35')
  cf.getCell('B35').value = 'VIÁTICOS (método de Solicitudes)'
  ;[
    ['Viático en el día (ARS)', tarifas.dia],
    ['Día con pernocte (ARS)', tarifas.pernocte],
    ['Día de regreso (ARS)', tarifas.regreso],
    ['Comisión tarjeta prepaga (%)', tarifas.comision],
  ].forEach(([rot, v], i) => {
    const r = 36 + i
    copiar('B9', `B${r}`)
    copiar('C9', `C${r}`)
    cf.getCell(`B${r}`).value = rot
    cf.getCell(`C${r}`).value = v
  })
  // Modo "Otro monto": valor fijo por día en pesos (0 = se usan las tarifas automáticas de arriba)
  copiar('B9', 'B40')
  copiar('C9', 'C40')
  cf.getCell('B40').value = 'Otro monto por día (ARS, 0 = automático)'
  cf.getCell('C40').value = calcManual ? Math.round(calcManual) : 0
  cf.getColumn('B').width = Math.max(cf.getColumn('B').width || 0, 38)
  cf.getCell('C13').value = num(config.alojamientoNoche) ?? 0
  cf.getCell('C14').value = num(config.peaje) ?? 0
  cf.getCell('C17').value = num(config.moIngenieroUsd) ?? 0
  cf.getCell('C18').value = num(config.moTecnicoUsd) ?? 0
  for (let r = 22; r <= 26; r++) for (const c of ['B', 'C', 'D']) cf.getCell(`${c}${r}`).value = null
  cf.getCell('B22').value = 'Ver hoja «Vehículos»'

  // ── Combustible y peajes: se suman los vehículos de la hoja Traslados
  const pi = wb.getWorksheet('Presupuesto Interno')
  const fTotal = hojaTraslados(wb, d.traslados || [], flota, ultima)
  const c10 = pi.getCell('C10')
  const e10 = pi.getCell('E10')
  const e11 = pi.getCell('E11')
  const rango = `Traslados!$B$6:$B$${fTotal - 1}`
  c10.value = {
    ...(typeof c10.value === 'object' ? c10.value : {}),
    formula: `IF(COUNTA(${rango})>1,COUNTA(${rango})&" vehículos · detalle en la hoja «Traslados»",IFERROR("Vehículo: "&Traslados!B6&" | "&TEXT(Traslados!E6,"0.00")&" L/100km | "&TEXT(Traslados!F6,"#,##0")&" ARS/L","—"))`,
  }
  e10.value = { ...(typeof e10.value === 'object' ? e10.value : {}), formula: `Traslados!G${fTotal}` }
  e11.value = { ...(typeof e11.value === 'object' ? e11.value : {}), formula: `Traslados!H${fTotal}` }

  // Viáticos (igual que calculo.js): cada grupo cobra por sus días, nunca menos que noches + 1. Sin noches, todos son
  // viajes en el día; con noches: noches × pernocte + regreso + los días restantes en el día (con comisión, en pesos enteros)
  const noches = "INT('Ingreso de Datos'!C22)"
  const k = '(1+Configuración!C39/100)'
  const enElDia = `ROUND(Configuración!C36*${k},0)`
  const conV = "IF('Ingreso de Datos'!C23=\"Sí\",1,0)"
  // [fila del presupuesto interno, celda de cantidad, celda de días]
  for (const [fila, cantidad, diasGrupo] of [[15, 'C16', 'C17'], [16, 'C18', 'C19']]) {
    const dias = `MAX(ROUNDUP('Ingreso de Datos'!${diasGrupo},0),${noches}+1)`
    const porPersona = `IF(Configuración!C40>0,${dias}*ROUND(Configuración!C40*${k},0),IF(${noches}=0,${dias}*${enElDia},${noches}*ROUND(Configuración!C37*${k},0)+ROUND(Configuración!C38*${k},0)+(${dias}-${noches}-1)*${enElDia}))`
    pi.getCell(`C${fila}`).value = {
      formula: `IF('Ingreso de Datos'!C23="Sí",${dias}&IF(${dias}=1," día"," días")&" · ARS "&TEXT(${porPersona},"#,##0")&"/persona (incl. "&TEXT(Configuración!C39,"0")&"% comisión)","No incluidos")`,
    }
    pi.getCell(`D${fila}`).value = { formula: `'Ingreso de Datos'!${cantidad}` }
    pi.getCell(`E${fila}`).value = { formula: `IFERROR('Ingreso de Datos'!${cantidad}*${porPersona}/Configuración!C5*${conV},0)` }
  }

  // ── Ingreso de Datos
  const ws = wb.getWorksheet('Ingreso de Datos')
  ws.getCell('C5').value = d.cliente || null
  ws.getCell('C6').value = fechaExcel(d.fecha)
  ws.getCell('C7').value = d.obra || null
  ws.getCell('C8').value = d.descripcion || null
  acomodarDescripcion(wb, d.descripcion)
  ws.getCell('C9').value = d.tipo
  // El traslado se carga en la hoja Traslados (varios vehículos); acá quedan los totales
  ws.getCell('C11').value = 'Ver hoja «Traslados»'
  ws.getCell('C12').value = { formula: `SUM(Traslados!C6:C${5 + MAX_TRASLADOS})` }
  ws.getCell('C13').value = { formula: `SUM(Traslados!D6:D${5 + MAX_TRASLADOS})` }
  ws.getCell('D11').value = '  ← Vehículos, km y peajes: hoja «Traslados»'
  ws.getCell('D11').style = structuredClone(ws.getCell('D12').style)
  ws.getCell('D12').value = '  ← total de todos los vehículos'
  ws.getCell('D13').value = '  ← total de todos los vehículos'
  ws.getCell('D13').style = structuredClone(ws.getCell('D12').style)
  ws.getCell('C16').value = num(d.ingenieros) ?? 0
  ws.getCell('C17').value = num(d.diasIngenieros) ?? 0
  ws.getCell('C18').value = num(d.tecnicos) ?? 0
  ws.getCell('C19').value = num(d.diasTecnicos) ?? 0
  ws.getCell('C22').value = num(d.noches) ?? 0
  ws.getCell('C23').value = d.viaticos ? 'Sí' : 'No'
  // La lista desplegable de vehículos pasa a la hoja Traslados
  ws.dataValidations.model['C11'] = undefined

  // ── Repuestos / actividades (hasta 20 filas, de la 6 a la 25)
  const rp = wb.getWorksheet('Repuestos - Servicios')
  for (let r = 6; r <= 9; r++) {
    rp.getCell(`E${r}`).value = { formula: `IFERROR(IF(C${r}="","",C${r}*D${r}),"")` }
    rp.getCell(`E${r}`).style = structuredClone(rp.getCell('E10').style)
  }
  rp.getCell('E27').value = { formula: 'IFERROR(SUM(E6:E25),0)' }
  ;(d.repuestos || []).slice(0, 20).forEach((f, i) => {
    const r = 6 + i
    rp.getCell(`B${r}`).value = String(f.desc || '').trim() || null
    rp.getCell(`C${r}`).value = num(f.cant)
    rp.getCell(`D${r}`).value = String(f.precio ?? '').trim() === '' ? null : num(f.precio)
  })
  marcarAlCosto(wb, d.repuestos || [])

  // ── Presupuesto Cliente: condiciones y notas
  const pc = wb.getWorksheet('Presupuesto Cliente')
  const lineas = [...notas]
  if (validezTexto) lineas.splice(Math.min(1, lineas.length), 0, validezTexto)
  pc.getCell('C41').value = lineas.map((l) => `• ${l}`).join('\n')

  wb.calcProperties = { fullCalcOnLoad: true }
  return wb.xlsx.writeBuffer()
}

export async function descargarExcel({ d, config, flota, tarifas, validezTexto, notas }) {
  const resp = await fetch('/plantilla-presupuesto-postventa.xlsx')
  if (!resp.ok) throw new Error('No se encontró la plantilla de Excel')
  const buf = await generarExcel(await resp.arrayBuffer(), { d, config, flota, tarifas, validezTexto, notas })
  descargarArchivo(buf, `Presupuesto_${slug(d.tipo)}_${slug(d.cliente) || 'cliente'}_${d.fecha || ''}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
}
