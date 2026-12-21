// Vuelve a cargar un presupuesto a partir de su PDF INTERNO.
//  - Los PDF nuevos llevan los datos completos adentro (ver marcarDatos): se recuperan tal cual.
//  - Los PDF anteriores se leen texto por texto, según el diseño de construirInterno (pdf.js). Esos no incluyen
//    las notas ni la validez (quedan las de siempre).
// Solo hace falta entender PDF generados por esta herramienta (jsPDF), así que no usa librerías.
import { datosVacios, FILAS_REPUESTOS, TIPOS_SERVICIO, trasladosDe } from './config'

const MARCA = 'SOLTRACK1:'

/** Texto para guardar en las propiedades del PDF interno (nunca en el del cliente: son datos de costos) */
export function marcarDatos(d, totalInterno) {
  const bytes = new TextEncoder().encode(JSON.stringify({ d, totalInterno }))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return MARCA + btoa(bin)
}

const filaVacia = () => ({ desc: '', cant: '', precio: '', alCosto: false })
const completarFilas = (filas) => Array.from({ length: FILAS_REPUESTOS }, (_, i) => ({ ...filaVacia(), ...(filas[i] || {}) }))
const texto = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')

// Toma solo los campos conocidos y con el tipo esperado
function sanear(origen) {
  const d = datosVacios('')
  for (const k of Object.keys(d)) {
    const v = origen?.[k]
    if (k === 'traslados') continue // más abajo (también se leen los PDF de un solo vehículo)
    if (v === undefined) continue
    if (k === 'viaticos') d[k] = !!v
    else if (k === 'notas') d[k] = Array.isArray(v) ? v.map(texto) : d[k]
    else if (k === 'repuestos') d[k] = completarFilas((Array.isArray(v) ? v : []).map((r) => ({ desc: texto(r?.desc), cant: texto(r?.cant), precio: texto(r?.precio), alCosto: !!r?.alCosto })))
    else d[k] = texto(v)
  }
  d.traslados = trasladosDe(origen)
  if (!TIPOS_SERVICIO.includes(d.tipo)) d.tipo = TIPOS_SERVICIO[0]
  return d
}

// ───────────────────────────── lectura del PDF ─────────────────────────────

const MM = 25.4 / 72

// Un carácter por byte. (TextDecoder('latin1') no sirve: en realidad es windows-1252 y cambia los bytes 0x80–0x9F.)
function aTexto(buffer) {
  const bytes = new Uint8Array(buffer)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return s
}

async function inflar(latin) {
  const bytes = Uint8Array.from(latin, (c) => c.charCodeAt(0))
  const flujo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))
  return aTexto(await new Response(flujo).arrayBuffer())
}

const deHex = (h) => {
  let s = ''
  for (let i = 0; i + 4 <= h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16))
  return s
}

// Tabla "código de glifo → carácter" de una fuente (ToUnicode)
function leerCMap(t) {
  const mapa = new Map()
  for (const [, bloque] of t.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const [, a, b] of bloque.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) mapa.set(parseInt(a, 16), deHex(b))
  }
  for (const [, bloque] of t.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const [, a, b, c] of bloque.matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
      const desde = parseInt(a, 16)
      for (let k = desde; k <= parseInt(b, 16); k++) mapa.set(k, String.fromCharCode(parseInt(c, 16) + k - desde))
    }
  }
  return mapa
}

/** Textos del PDF con su posición en mm desde arriba a la izquierda: [{ t, x, y, pag }] */
async function leerTextos(pdf) {
  const objetos = new Map()
  for (const [, id, cuerpo] of pdf.matchAll(/(?:^|\n)(\d+) 0 obj\s*([\s\S]*?)endobj/g)) objetos.set(id, cuerpo)

  const flujo = async (id) => {
    const cuerpo = objetos.get(id) || ''
    const i = cuerpo.indexOf('stream')
    const largo = Number(/\/Length (\d+)/.exec(cuerpo.slice(0, i))?.[1])
    if (i < 0 || !largo) return ''
    const inicio = i + (cuerpo[i + 6] === '\r' ? 8 : 7)
    const datos = cuerpo.slice(inicio, inicio + largo)
    return /FlateDecode/.test(cuerpo.slice(0, i)) ? inflar(datos) : datos
  }

  const fuentes = new Map() // "F15" → mapa de caracteres
  for (const cuerpo of objetos.values()) {
    const lista = /\/Font\s*<<([\s\S]*?)>>/.exec(cuerpo)?.[1]
    if (!lista) continue
    for (const [, nombre, id] of lista.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
      const cmap = /\/ToUnicode (\d+) 0 R/.exec(objetos.get(id) || '')?.[1]
      if (cmap) fuentes.set(nombre, leerCMap(await flujo(cmap)))
    }
  }

  const paginas = [...objetos.values()].map((c) => /\/Type\s*\/Pages[\s\S]*?\/Kids\s*\[([^\]]*)\]/.exec(c)?.[1]).find(Boolean)
  const textos = []
  const ids = [...(paginas || '').matchAll(/(\d+) 0 R/g)].map((m) => m[1])
  for (const [pag, id] of ids.entries()) {
    const pagina = objetos.get(id) || ''
    const alto = Number(/\/MediaBox\s*\[\s*0 0 [\d.]+ ([\d.]+)/.exec(pagina)?.[1]) || 841.89
    const contenido = await flujo(/\/Contents (\d+) 0 R/.exec(pagina)?.[1])
    for (const [, bloque] of contenido.matchAll(/\bBT\b([\s\S]*?)\bET\b/g)) {
      const mapa = fuentes.get(/\/(F\d+) [\d.]+ Tf/.exec(bloque)?.[1])
      const pos = /(-?[\d.]+) (-?[\d.]+) Td/.exec(bloque)
      const hex = /<([0-9a-fA-F]*)>\s*Tj/.exec(bloque)?.[1]
      if (!mapa || !pos || hex === undefined) continue
      let t = ''
      for (let i = 0; i + 4 <= hex.length; i += 4) t += mapa.get(parseInt(hex.slice(i, i + 4), 16)) ?? ''
      textos.push({ t, x: Number(pos[1]) * MM, y: (alto - Number(pos[2])) * MM, pag })
    }
  }
  return textos
}

// ───────────────────────────── interpretación ─────────────────────────────

const cerca = (a, b, tol = 0.6) => Math.abs(a - b) <= tol
const orden = (a, b) => a.pag - b.pag || a.y - b.y || a.x - b.x
/** "1.234,50" → 1234.5 (números tal como los escribe el PDF) */
const esNum = (s) => {
  const n = Number(String(s ?? '').replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}
const comoCargado = (n) => String(n).replace('.', ',')
const oVacio = (s) => (esNum(s) ? comoCargado(esNum(s)) : '')

function interpretar(textos) {
  const titulo = textos.find((i) => i.t.startsWith('PRESUPUESTO '))?.t || ''
  const tipoPdf = /^PRESUPUESTO INTERNO DE (.+)$/.exec(titulo)?.[1]
  if (!tipoPdf) {
    if (titulo) throw new Error('Ese es el PDF para el cliente. Subí el "PDF interno" (el archivo dice INTERNO).')
    throw new Error('No parece un PDF interno del presupuestador.')
  }
  const d = datosVacios('')
  d.tipo = TIPOS_SERVICIO.find((t) => t.toUpperCase() === tipoPdf) || d.tipo

  // Cabecera: rótulos a la izquierda y valores en x = 46 mm (la descripción puede ocupar varias líneas)
  const rotulos = ['Cliente:', 'Fecha:', 'Obra:', 'Descripción:', 'Tipo de cambio:'].map((r) => textos.find((i) => i.pag === 0 && i.t === r))
  const cabecera = (n) => {
    const desde = rotulos[n]
    const hasta = rotulos[n + 1]
    if (!desde || !hasta) return ''
    const v = textos
      .filter((i) => i.pag === 0 && cerca(i.x, 46) && i.y >= desde.y - 0.5 && i.y < hasta.y - 0.5)
      .sort(orden)
      .map((i) => i.t)
      .join(' ')
      .trim()
    return v === '—' ? '' : v
  }
  d.cliente = cabecera(0)
  const f = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(cabecera(1))
  d.fecha = f ? `${f[3]}-${f[2]}-${f[1]}` : ''
  d.obra = cabecera(2)
  d.descripcion = cabecera(3)

  // Tabla de conceptos: nombre en x = 19 mm, detalle en x = 66 mm (centrado en la fila), cantidad a la derecha
  const conceptos = textos.filter((i) => cerca(i.x, 19) && /^(Combustible|Peajes|Mano de obra|Alojamiento|Viáticos|Repuestos|Materiales)/.test(i.t))
  const detalles = textos.filter((i) => cerca(i.x, 66))
  const fila = (nombre) => {
    const c = conceptos.find((i) => i.t === nombre)
    if (!c) return { det: '', cant: '' }
    const masCercano = (i) => conceptos.filter((k) => k.pag === i.pag).sort((a, b) => Math.abs(a.y - i.y) - Math.abs(b.y - i.y))[0]
    return {
      det: detalles.filter((i) => i.pag === c.pag && masCercano(i) === c && Math.abs(i.y - c.y) <= 8).sort(orden).map((i) => i.t).join(' '),
      cant: textos.find((i) => i.pag === c.pag && cerca(i.y, c.y) && i.x > 100 && i.x < 168 && !cerca(i.x, 66))?.t || '',
    }
  }

  const comb = fila('Combustible')
  // Los PDF sin los datos adentro son de un solo vehículo
  d.traslados = [{
    vehiculo: comb.det && comb.det !== '—' ? comb.det.split(' | ')[0].trim() : '',
    km: oVacio(/^([\d.,]+) km$/.exec(comb.cant)?.[1]),
    peajes: oVacio(fila('Peajes').cant),
  }]
  for (const [nombre, personas, dias] of [['Mano de obra – Ingenieros', 'ingenieros', 'diasIngenieros'], ['Mano de obra – Técnicos', 'tecnicos', 'diasTecnicos']]) {
    const m = /· ([\d.]+) (?:ingenieros?|técnicos?) × ([\d.,]+) días/.exec(fila(nombre).det)
    d[personas] = oVacio(m?.[1])
    d[dias] = oVacio(m?.[2])
  }
  d.noches = oVacio(/· ([\d.]+) noches? ×/.exec(fila('Alojamiento').det)?.[1])

  const viatico = fila('Viáticos – Técnicos').det || fila('Viáticos – Ingenieros').det
  d.viaticos = !viatico.startsWith('No incluidos')
  const otro = /× ARS ([\d.]+) \(otro monto, incl\. ([\d.,]+) % comisión\)/.exec(viatico)
  if (otro) {
    d.viaticoModo = 'manual'
    d.viaticoMoneda = 'ARS'
    d.viaticoMonto = String(Math.round(esNum(otro[1]) / (1 + esNum(otro[2]) / 100)))
  }

  // Repuestos: "cantidad × precio" a la derecha; la descripción en x = 20 mm, a veces en varias líneas
  const filas = textos
    .filter((i) => i.x > 120 && /^[\d.,]+ × [\d.,]+$/.test(i.t))
    .sort(orden)
    .map((r) => {
      const lineas = []
      let y = r.y
      for (const i of textos.filter((k) => k.pag === r.pag && cerca(k.x, 20) && k.y >= r.y - 0.5).sort(orden)) {
        if (i.y - y > 5) break
        lineas.push(i.t)
        y = i.y
      }
      const [cant, precio] = r.t.split(' × ')
      const desc = lineas.join(' ').trim()
      return { desc: desc === '—' ? '' : desc, cant, precio: comoCargado(esNum(precio)) }
    })
  d.repuestos = completarFilas(filas)

  const rotuloTotal = textos.find((i) => i.t === 'TOTAL INTERNO (costo)')
  const valorTotal = rotuloTotal && textos.find((i) => i.pag === rotuloTotal.pag && cerca(i.y, rotuloTotal.y) && i.t.startsWith('USD '))
  return { d, totalPdf: valorTotal ? esNum(valorTotal.t.slice(4)) : null }
}

/**
 * @param contenido ArrayBuffer del PDF
 * @returns {{ d, totalPdf: number|null, completo: boolean }} completo = trae también notas y validez
 */
export async function leerPdfInterno(contenido) {
  const pdf = aTexto(contenido)
  if (!pdf.startsWith('%PDF')) throw new Error('El archivo no es un PDF.')
  const marca = /SOLTRACK1:([A-Za-z0-9+/=]+)/.exec(pdf)?.[1]
  if (marca) {
    const bytes = Uint8Array.from(atob(marca), (c) => c.charCodeAt(0))
    const { d, totalInterno } = JSON.parse(new TextDecoder().decode(bytes))
    return { d: sanear(d), totalPdf: Number.isFinite(totalInterno) ? totalInterno : null, completo: true }
  }
  return { ...interpretar(await leerTextos(pdf)), completo: false }
}
