import React, { Suspense, lazy, useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import * as Recharts from 'recharts';

import { Card } from './components/Card/Card';
import BenchmarkObras from './BenchmarkObras';
import ProyectoDetalle from './ProyectoDetalle';
import { calcularDesvios, colorEscala, tDesvio, mezclarColores, tendenciaLineal } from './utils/categoriasObras';
import { Badge } from './components/Badge/Badge';
import { registrarUso } from './auth/registroUso';
import { Button } from './components/Button/Button';
import { Callout } from './components/Callout/Callout';
import { SelectNative } from './components/SelectNative/SelectNative';
import { Input } from './components/Input/Input';
import { Checkbox } from './components/Checkbox/Checkbox';
import { TabNavigation, TabNavigationLink } from './components/TabNavigation/TabNavigation';
import { cx } from './utils/cx';
import { VEHICULOS_FLOTA, CATEGORIAS_VEHICULOS } from './data/vehiculosCombustible';

// Herramienta de solicitudes (usa Supabase y exceljs): se carga recién al entrar.
const Solicitudes = lazy(() => import('./solicitudes/Solicitudes'));
// Dimensionamiento de cables (usa ECharts): también se carga recién al entrar.
const Cables = lazy(() => import('./cables/Cables'));
// Presupuestador de visitas postventa (usa Supabase, jsPDF y exceljs): también se carga recién al entrar.
const Presupuestador = lazy(() => import('./presupuestador/Presupuestador'));
// Accesos de usuarios (qué herramienta con clave puede usar cada persona; solo administradores).
const Accesos = lazy(() => import('./accesos/Accesos'));
// Pide usuario, contraseña y permiso para herramientas que viven dentro de este archivo (Estimador de obras FV).
const Protegida = lazy(() => import('./auth/Protegida'));
import {
  RiBuilding2Line,
  RiFlashlightLine,
  RiSunLine,
  RiDashboardLine,
  RiTrophyLine,
  RiAlarmWarningLine,
  RiHammerLine,
  RiBarChartBoxLine,
  RiPieChartLine,
  RiLineChartLine,
  RiArrowRightSLine,
  RiArrowLeftSLine,
  RiFullscreenLine,
  RiHome2Line,
  RiGasStationLine,
  RiLockLine,
  RiToolsLine,
  RiFullscreenExitLine,
  RiListCheck,
  RiTimerLine,
  RiTeamLine,
  RiTimerFlashLine,
  RiCalendarLine,
  RiCalculatorLine,
  RiMapPinLine,
  RiFileList3Line,
  RiShieldUserLine,
  RiCalendarCheckLine,
  RiExternalLinkLine,
  RiLockUnlockLine,
} from '@remixicon/react';

const {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  ReferenceLine,
  ReferenceArea,
  Sector,
  LabelList,
  ComposedChart,
  Area,
  AreaChart,
  Line,
  LineChart,



} = Recharts;

const APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbx8LT6AEIsYWbVKx6S3_Jp8jO8_5OPaBHsSnWqI-SJhYHOEvYnX7jg0wA0usewxdF6AZg/exec';

  const POTENCIA_INSTALADA_API_URL =
  APPS_SCRIPT_URL + '?action=potencia_instalada';

  const PERSONAL_OPERACIONES_API_URL =
  APPS_SCRIPT_URL + '?action=personal_operaciones';

// Planilla "Estado de Proyectos FV": su script (ApiTablero.gs) entrega Estado de
// Proyectos y Comparativa MO. Ya no se usa la planilla vieja del tablero de obras.
const ESTADO_PROYECTOS_BASE_URL =
  'https://script.google.com/macros/s/AKfycby6RTrgCfvbB1fz6iGla7okFT3wdQY1-sWe0-Lg_qdqBnxAl5gUiRuKjy9VuxTzTXhcHw/exec';

const ESTADO_PROYECTOS_API_URL =
  ESTADO_PROYECTOS_BASE_URL + '?action=estado_proyectos';

const COMPARATIVA_MO_API_URL =
  ESTADO_PROYECTOS_BASE_URL + '?action=comparativa_mo';

const PROCESO_API_URL = ESTADO_PROYECTOS_BASE_URL + '?action=proceso';

const INDICADOR_ESTRUCTURA_BIPOSTE = 1.15;

const esObraTercerizada = (nombre) => {
  const key = normalizeKey(nombre);
  return OBRAS_TERCERIZADAS.some((t) => key.includes(t));
};

// Obras ejecutadas por terceros: su potencia se muestra aparte y no entra en
// kWp/persona ni en la correlación con la dotación propia. Se detectan si el
// nombre de la obra contiene alguno de estos textos (sin tildes ni mayúsculas).
const OBRAS_TERCERIZADAS = ['teknal'];
const OBRAS_TERCERIZADAS_LABEL = 'Teknal';
const POTENCIA_TODOS_LOS_MESES = 'todos';
const PERSONAL_TODOS_LOS_MESES = 'todos';
const PERSONAL_TODOS_LOS_ANIOS = 'todos';



const VISTA_POTENCIA_POR_OBRA = 'por_obra';
const VISTA_POTENCIA_RELACION_PERSONAL = 'relacion_personal';

// Etapas de la tabla de Estado de Proyectos. Los planos pasaron a ser parte de
// Ingeniería (ya no hay etapa "c"). Las marcadas `post` son posteriores a la
// obra: no cuentan en el avance.
const ETAPAS_COLS = [
  { key: 'a', label: 'Relevamiento', grupo: 'proyecto' },
  { key: 'b', label: 'Ingeniería', grupo: 'proyecto' },
  { key: 'd', label: 'Mat. Primarios', grupo: 'proyecto' },
  { key: 'f', label: 'Mat. Secundarios', grupo: 'proyecto' },
  { key: 'g', label: 'Obra Civil', grupo: 'obra' },
  { key: 'h', label: 'Armado y Montaje de Estructuras', grupo: 'obra' },
  { key: 'i', label: 'Montaje de Paneles', grupo: 'obra' },
  { key: 'j', label: 'Cableado de CC', grupo: 'obra' },
  { key: 'k', label: 'Montaje de Inversores y Tableros', grupo: 'obra' },
  { key: 'l', label: 'Cableado de CA', grupo: 'obra' },
  { key: 'm', label: 'Puesta en Marcha', grupo: 'obra' },
  { key: 'ct', label: 'Carpeta Técnica', grupo: 'doc' },
  { key: 'ug', label: 'Trámite UG', grupo: 'doc' },
];

// Tres bloques con colores bien distintos: lo que se prepara en oficina (proyecto),
// la ejecución en campo (obra) y el cierre administrativo (documentación).
const ETAPAS_GRUPOS = {
  proyecto: { label: 'Proyecto', color: '#4fc3f7', tint: 'rgba(79,195,247,0.07)', head: '#12303f' },
  obra: { label: 'Obra', color: '#95de1d', tint: 'rgba(149,222,29,0.06)', head: '#1a3318' },
  doc: { label: 'Documentación', color: '#b794f6', tint: 'rgba(183,148,246,0.09)', head: '#2a2140' },
};
const ETAPAS_GRUPOS_LISTA = Object.keys(ETAPAS_GRUPOS).map((id) => ({
  id,
  ...ETAPAS_GRUPOS[id],
  n: ETAPAS_COLS.filter((c) => c.grupo === id).length,
}));
// Proceso de cada etapa de obra (hoja "Proceso" de la planilla). Estos datos son
// los de respaldo: si la planilla responde, se usan los de la planilla.
const PROCESO_OBRA_DEFAULT = [
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Preparación de terreno",
    "descripcion": "Limpieza y nivelación del terreno para estructura en suelo."
  },
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Construcción de pilotes",
    "descripcion": "Excavación y hormigonado de pilotes para estructura de suelo."
  },
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Replanteo de puntos",
    "descripcion": "Medición, escuadrado y colocación de estacas de estructura."
  },
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Hincado/roscado de estructura",
    "descripcion": "Servicio terciarizado para instalación de estructura mediante hincado/roscado directo en el terreno."
  },
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Zanjeo para cables",
    "descripcion": "Excavación de zanjas para tendido de cables subterráneo."
  },
  {
    "etapa_n": 1,
    "etapa": "Obra Civil",
    "actividad": "Cámaras de inspección",
    "descripcion": "Construcción de cámaras de hormigón para inspección de cables."
  },
  {
    "etapa_n": 2,
    "etapa": "Armado y Montaje de Estructuras",
    "actividad": "Instalación en techo",
    "descripcion": "Colocación de anclajes (fijaciones tipo \"L\", cubos para techo grafado, bloques de hormigón,patas regulables) y montaje de perfiles."
  },
  {
    "etapa_n": 2,
    "etapa": "Armado y Montaje de Estructuras",
    "actividad": "Instalación en suelo",
    "descripcion": "Armado de estructuras, colocación de perfiles y refuerzos estructurales."
  },
  {
    "etapa_n": 2,
    "etapa": "Armado y Montaje de Estructuras",
    "actividad": "Instalación en cocheras",
    "descripcion": "Colocación de perfiles (P37/P38) y fijación a la estructura existente."
  },
  {
    "etapa_n": 2,
    "etapa": "Armado y Montaje de Estructuras",
    "actividad": "Escuadrado y alineado",
    "descripcion": "Verificación y ajuste de alineación de estructuras."
  },
  {
    "etapa_n": 3,
    "etapa": "Montaje de Paneles",
    "actividad": "Elevación de paneles",
    "descripcion": "Uso de tijera, autoelevador u otros equipos para trabajo en altura."
  },
  {
    "etapa_n": 3,
    "etapa": "Montaje de Paneles",
    "actividad": "Montaje y alineación",
    "descripcion": "Instalación, alineación, escuadrado de paneles y ajuste de herrajes."
  },
  {
    "etapa_n": 3,
    "etapa": "Montaje de Paneles",
    "actividad": "Conexión de strings",
    "descripcion": "Interconexión eléctrica y armado de cadenas de paneles solares."
  },
  {
    "etapa_n": 4,
    "etapa": "Cableado de CC",
    "actividad": "Crimpeado de conectores",
    "descripcion": "Instalación y crimpeado de conectores MC4 para cables CC."
  },
  {
    "etapa_n": 4,
    "etapa": "Cableado de CC",
    "actividad": "Canalizaciones de CC",
    "descripcion": "Colocación de bandejas portacables, cañería DAISA y otros canalizaciones"
  },
  {
    "etapa_n": 4,
    "etapa": "Cableado de CC",
    "actividad": "Identificación y etiquetado",
    "descripcion": "Marcado y etiquetado de todas las cadenas de strings."
  },
  {
    "etapa_n": 4,
    "etapa": "Cableado de CC",
    "actividad": "Tendido de cables CC",
    "descripcion": "Instalación de cables de corriente continua hasta los inversores."
  },
  {
    "etapa_n": 4,
    "etapa": "Cableado de CC",
    "actividad": "Verificación de strings",
    "descripcion": "Medición de voltajes de las distintas cadenas de paneles."
  },
  {
    "etapa_n": 5,
    "etapa": "Montaje de Inversores y Tableros",
    "actividad": "Colocación de perchas",
    "descripcion": "Montaje de percha para inversor"
  },
  {
    "etapa_n": 5,
    "etapa": "Montaje de Inversores y Tableros",
    "actividad": "Montaje de equipos",
    "descripcion": "Instalación física de inversor y tableros eléctricos."
  },
  {
    "etapa_n": 5,
    "etapa": "Montaje de Inversores y Tableros",
    "actividad": "Armado de tableros",
    "descripcion": "Instalación y conexión de protecciones (térmicas, fusibles, descargadores, puestas a tierra)."
  },
  {
    "etapa_n": 6,
    "etapa": "Cableado de CA",
    "actividad": "Tendido de cables CA",
    "descripcion": "Instalación a través de bandejas, cañerías o tendido subterráneo."
  },
  {
    "etapa_n": 6,
    "etapa": "Cableado de CA",
    "actividad": "Conexión principal",
    "descripcion": "Cableado entre tablero de CA y punto de inyección. (Requiere de un corte programado)"
  },
  {
    "etapa_n": 6,
    "etapa": "Cableado de CA",
    "actividad": "Medidor de potencia",
    "descripcion": "Conexión de equipos de medición de energía."
  },
  {
    "etapa_n": 7,
    "etapa": "Puesta en Marcha",
    "actividad": "Comisionamiento",
    "descripcion": "Configuración en app de monitoreo (FusionSolar, VRM, etc.).  Ajuste de parámetros de instalación y funcionamiento."
  },
  {
    "etapa_n": 7,
    "etapa": "Puesta en Marcha",
    "actividad": "Creación de planta",
    "descripcion": "Registro del sistema e invitación a usuarios de planta."
  },
  {
    "etapa_n": 7,
    "etapa": "Puesta en Marcha",
    "actividad": "Pruebas finales",
    "descripcion": "Ajustes y verificación del correcto funcionamiento del sistema."
  }
];

// Etapa N° de la hoja "Proceso" -> clave de la columna en la tabla.
const PROCESO_KEY_POR_N = { 1: 'g', 2: 'h', 3: 'i', 4: 'j', 5: 'k', 6: 'l', 7: 'm' };

// Agrupa las filas del proceso por columna: { g: [{actividad, descripcion}], ... }
const agruparProceso = (rows) => {
  const porNombre = {};
  ETAPAS_COLS.forEach((c) => {
    porNombre[normalizeKey(c.label)] = c.key;
  });
  const out = {};
  (rows || []).forEach((r) => {
    const key = PROCESO_KEY_POR_N[r.etapa_n] || porNombre[normalizeKey(r.etapa)];
    if (!key) return;
    (out[key] = out[key] || []).push({
      actividad: cleanText(r.actividad),
      descripcion: cleanText(r.descripcion),
    });
  });
  return out;
};

const URL_ESTADO_PROYECTOS_FV =
  'https://docs.google.com/spreadsheets/d/1G2IY_RXQUh9MZIWAvdg3J-KnOtXSA5wylt1iG8T8UN0/edit';
const URL_REGISTRO_MO =
  'https://docs.google.com/spreadsheets/d/1Pw6aBP9jKTpBCSGrhaU3xYeLQBdPRNOtlBAEtyMdYeg/edit';

// De dónde salen los datos de cada pestaña, para que cualquiera que mire el
// tablero sepa en qué planilla corregirlos. Completar `url` con el enlace de la
// planilla (si se copia con la pestaña abierta, el enlace lleva a esa hoja).
const FUENTES_DATOS = {
  dashboard: { planilla: 'Registro Diario de MO', url: URL_REGISTRO_MO },
  estadoProyectos: { planilla: 'Estado de Proyectos FV', hoja: 'Proyectos', url: URL_ESTADO_PROYECTOS_FV + '#gid=1345996249' },
  potenciaInstalada: { planilla: 'Registro Diario de MO', url: URL_REGISTRO_MO },
  personalOperaciones: { planilla: 'Registro Diario de MO', url: URL_REGISTRO_MO },
  comparativaMO: { planilla: 'Estado de Proyectos FV', hoja: 'Comparativa MO', url: URL_ESTADO_PROYECTOS_FV + '#gid=1618812909' },
};

// Barra de pestañas del panel: con muchas pestañas (y en pantallas de notebook) no entran todas, así que se desplaza
// horizontalmente dentro de su propia franja, sin ensanchar la página. La pestaña activa se acerca a la vista.
function ContenedorTabs({ activa, children }) {
  const caja = useRef(null);
  useEffect(() => {
    const el = caja.current?.querySelector('[data-active]');
    if (el && caja.current) {
      const c = caja.current.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (r.left < c.left || r.right > c.right) {
        caja.current.scrollLeft += r.left - c.left - (c.width - r.width) / 2;
      }
    }
  }, [activa]);
  return (
    <div ref={caja} className="max-w-full overflow-x-auto [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin]">
      {children}
    </div>
  );
}

// Nombre del programa en el encabezado: al tocarlo se abre una ventana que explica qué significa.
function NombreSoltrack() {
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    if (!abierto) return undefined;
    const h = (e) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [abierto]);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        title="¿Qué significa Soltrack?"
        className="flex cursor-pointer items-center gap-3 text-left transition-opacity hover:opacity-80"
      >
        <img src="/logo/soltrack-horizontal-oscuro.svg" alt="Soltrack" className="h-8 w-auto" />
        <span className="hidden border-l border-white/15 pl-3 text-xs text-gray-500 md:block">Indicadores de gestión fotovoltaica</span>
      </button>
      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[100] grid place-items-center bg-black/60 p-4" onClick={() => setAbierto(false)}>
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Qué significa Soltrack"
              className="w-full max-w-md rounded-2xl border border-white/10 p-6 text-white shadow-2xl"
              style={{ background: 'linear-gradient(135deg, #123138 0%, #1d4a50 60%, #24604f 100%)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center gap-3">
                <img src="/logo/soltrack-icono-oscuro.svg" alt="" className="size-10 shrink-0" />
                <h2 className="text-2xl font-extrabold tracking-tight">Soltrack</h2>
                <span className="rounded-full border border-[#95de1d]/40 bg-[#95de1d]/10 px-2.5 py-0.5 text-xs font-semibold text-[#95de1d]">
                  Sol + Track
                </span>
              </div>
              <p className="text-sm leading-relaxed text-gray-100">
                Nace de <b>Sol</b> + <b>Track</b> (seguimiento): seguir cada obra fotovoltaica, del presupuesto a la energía instalada.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-gray-300">
                Como un <b className="text-gray-100">seguidor solar</b> que gira para apuntar siempre al sol, orienta todos los tableros y herramientas hacia un mismo punto: cada obra.
              </p>
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setAbierto(false)}
                  className="cursor-pointer rounded-lg bg-[#95de1d] px-4 py-1.5 text-sm font-bold text-gray-900 transition hover:bg-[#a8ee3a]"
                >
                  Entendido
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

function FuenteDatos({ tab }) {
  const f = FUENTES_DATOS[tab];
  if (!f) return null;
  return (
    <div
      style={{
        marginTop: 10,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '2px 8px',
        fontSize: 12,
        color: '#8fa6a9',
      }}
    >
      <span>Fuente de los datos:</span>
      {f.url ? (
        <a
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          title="Abrir la planilla de Google Sheets (se abre en otra pestaña)"
          style={{ color: '#4fc3f7', fontWeight: 700, textDecoration: 'underline' }}
        >
          {f.planilla} ↗
        </a>
      ) : (
        <b style={{ color: '#e3eaea' }}>{f.planilla}</b>
      )}
      {f.hoja && <span>· hoja “{f.hoja}”</span>}
      <span style={{ opacity: 0.75 }}>
        · Para corregir un dato, editalo en esa planilla y tocá Actualizar.
      </span>
    </div>
  );
}

const esPrimeraDelGrupo = (i) => i === 0 || ETAPAS_COLS[i - 1].grupo !== ETAPAS_COLS[i].grupo;

const DASHBOARD_TABS = [
  ['dashboard', 'KPIs de Obras', RiBarChartBoxLine],
  ['estadoProyectos', 'Estado de Proyectos FV', RiListCheck],
  ['potenciaInstalada', 'Potencia Instalada por año', RiSunLine],
  ['personalOperaciones', 'Personal Operaciones', RiTeamLine],
  ['comparativaMO', 'Comparativa MO', RiPieChartLine],
  ['estimador', 'Estimar duración de obras FV', RiCalculatorLine],
  ['solicitudes', 'Solicitudes', RiGasStationLine],
  ['cables', 'Dimensionamiento de cables', RiFlashlightLine],
  ['presupuestador', 'Presupuestador postventa', RiFileList3Line],
  ['accesos', 'Accesos y uso', RiShieldUserLine],
];

// Accesos directos a planillas de Google: se abren en otra pestaña (no son pestañas del panel).
const ACCESOS_EXTERNOS = [
  {
    id: 'parteDiario',
    label: 'Parte diario',
    icono: RiCalendarCheckLine,
    color: '#f472b6',
    descripcion: 'Planilla de Google con el trabajo asignado al personal, día por día. Se abre en otra pestaña.',
    url: 'https://docs.google.com/spreadsheets/d/10QdjRag7-CceU58zB6AfM-TlWrTTE0Sg1qYg1YV7180/edit?usp=sharing',
  },
];

// ── Portada ("Inicio") ──
// Cada pestaña del panel con su color y una descripción corta para la portada.
const INFO_TABS = {
  dashboard: {
    color: '#95de1d',
    descripcion: 'Hs MO / kWp por obra, evolución en el tiempo, capacidad y estado de las obras.',
  },
  estadoProyectos: {
    color: '#4fc3f7',
    descripcion: 'Avance de cada proyecto y de sus etapas de ejecución.',
  },
  potenciaInstalada: {
    color: '#ffc933',
    descripcion: 'Potencia solar instalada mes a mes, por obra y por año.',
  },
  personalOperaciones: {
    color: '#9b7bff',
    descripcion: 'Dotación, altas y bajas del personal de operaciones.',
  },
  comparativaMO: {
    color: '#22d3c5',
    descripcion: 'Mano de obra prevista vs. real: días y costos por obra.',
  },
  solicitudes: {
    color: '#ff6b6b',
    nombre: 'Solicitudes de combustible y viáticos',
    descripcion:
      'Armá los pedidos de combustible (RPO 03 20) y de viáticos (RPS 01 02) y descargá el Excel listo para enviar.',
    conClave: true,
  },
  cables: {
    color: '#4fc3f7',
    nombre: 'Dimensionamiento de cables',
    descripcion:
      'Calculá la sección del conductor y la protección (BT y fotovoltaica) por ampacidad, caída de tensión y cortocircuito, y compará costos Cu vs Al.',
    conClave: true,
  },
  presupuestador: {
    color: '#b794f6',
    nombre: 'Presupuestador de visitas postventa',
    descripcion:
      'Presupuestá una visita o intervención postventa (traslado, mano de obra, viáticos y repuestos) y descargá el PDF para el cliente, el interno y el Excel.',
    conClave: true,
  },
  accesos: {
    color: '#94a3b8',
    nombre: 'Accesos y uso',
    descripcion: 'Elegí qué herramientas con clave puede usar cada persona y mirá cuánto usa cada una el programa. Solo para administradores.',
    conClave: true,
  },
  estimador: {
    color: '#ff9f4a',
    nombre: 'Estimador y presupuestador de obras FV',
    descripcion:
      'Estimá la duración de una obra y presupuestá mano de obra, viáticos, alojamiento y combustible.',
    conClave: true,
  },
};

const GRUPOS_INICIO = [
  {
    titulo: 'Indicadores y Tableros',
    descripcion: 'Seguimiento de las obras, los proyectos, la potencia instalada, el personal y la mano de obra.',
    color: '#95de1d',
    icono: RiBarChartBoxLine,
    foto: '/fotos/indicadores.jpg',
    fotoTam: 'cover',
    fotoPos: '50% 45%',
    tabs: ['dashboard', 'estadoProyectos', 'potenciaInstalada', 'personalOperaciones', 'comparativaMO'],
  },
  {
    titulo: 'Herramientas',
    descripcion: 'Calculadoras y solicitudes para planificar, presupuestar, dimensionar y pedir.',
    color: '#ff9f4a',
    icono: RiToolsLine,
    foto: '/fotos/herramientas.jpg',
    // Más grande que el banner y corrida para que el techo con paneles quede a la derecha, sin tapar el texto
    fotoTam: '150% auto',
    fotoPos: '18% 41%',
    tabs: ['estimador', 'solicitudes', 'cables', 'presupuestador', 'parteDiario', 'accesos'],
  },
];

// La pestaña activa se guarda en la dirección (#/estimador): se puede
// compartir el link de una sección y el botón "atrás" del navegador funciona.
const tabDesdeHash = () => {
  const id = String(window.location.hash || '').replace(/^#\/?/, '');
  return id === 'inicio' || DASHBOARD_TABS.some((t) => t[0] === id) ? id : 'inicio';
};

const HsMoColor = (val) => {
  if (val === null || val === undefined) return '#8fa6a9';
  if (val <= 5) return '#95de1d';
  if (val <= 8) return '#c7ee8a';
  if (val <= 12) return '#ffc933';
  if (val <= 18) return '#ff9f4a';
  return '#ff5f5f';
};

const TIPO_COLORS = {
  'En techo': '#4fc3f7',
  'En suelo': '#ffc933',
  'Cochera Solar': '#22d3c5',
  Residencial: '#9b7bff',
  Industrial: '#4fc3f7',
  Comercio: '#22d3c5',
  Agro: '#ff8fb1',
  'Parque solar': '#ffc933',
  'Sector público': '#ff5f5f',
  'Sector publico': '#ff5f5f',
};
const OBRA_COLORS = [
  '#4fc3f7',
  '#95de1d',
  '#ff9f4a',
  '#a855f7',
  '#ff5f5f',
  '#14b8a6',
  '#ffc933',
  '#ff8fb1',
  '#06b6d4',
  '#84cc16',
  '#6366f1',
  '#f43f5e',
  '#22d3c5',
  '#eab308',
  '#9b7bff',
  '#0ea5e9',
  '#65a30d',
  '#dc2626',
  '#7c3aed',
  '#0891b2',
  '#92400e',
  '#be123c',
  '#166534',
  '#1d4ed8',
  '#4c1d95',
  '#78350f',
];

const getObraColor = (obra, index = 0) => {
  const key = cleanText(obra);
  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = key.charCodeAt(i) + ((hash << 5) - hash);
  }

  const colorIndex = Math.abs(hash + index) % OBRA_COLORS.length;
  return OBRA_COLORS[colorIndex];
};
const formatKwp = (v) => {
  const n = Number(v) || 0;

  if (n >= 1000) {
    return `${(n / 1000).toFixed(2)} MWp`;
  }

  return `${Math.round(n)} kWp`;
};

const formatPercent = (v) => {
  const n = Number(v) || 0;
  return `${n.toFixed(1).replace('.0', '')}%`;
};

const calcularPorcentajesEnteros = (items) => {
  const total = items.reduce((acc, item) => acc + Number(item.value || 0), 0);

  if (total <= 0) {
    return items.map((item) => ({
      ...item,
      porcentaje: 0,
      porcentajeEntero: 0,
    }));
  }

  const data = items.map((item) => ({
    ...item,
    porcentaje: (Number(item.value || 0) / total) * 100,
  }));

  const redondeados = data.map((item) => ({
    ...item,
    porcentajeEntero: Math.round(item.porcentaje),
  }));

  const sumaRedondeada = redondeados.reduce(
    (acc, item) => acc + item.porcentajeEntero,
    0
  );

  const diferencia = 100 - sumaRedondeada;

  if (diferencia !== 0 && redondeados.length > 0) {
    const indexMayor = redondeados.reduce(
      (maxIndex, item, index, array) =>
        Number(item.value || 0) > Number(array[maxIndex].value || 0)
          ? index
          : maxIndex,
      0
    );

    redondeados[indexMayor] = {
      ...redondeados[indexMayor],
      porcentajeEntero:
        redondeados[indexMayor].porcentajeEntero + diferencia,
    };
  }

  return redondeados;
};

// Kernel gaussiano estándar, usado por la estimación de densidad (KDE).
const gaussianoKernel = (u) => Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);

// Ancho de banda por la regla de Silverman: h = 0.9 · desvío · n^(-1/5), con
// un piso mínimo para que nunca sea 0 (obras con valor casi idéntico) ni tan
// angosto que la curva se vea con un pico por cada obra en vez de una
// campana suavizada.
const calcularAnchoBanda = (valores) => {
  const n = valores.length;
  if (n < 2) return 0;

  const min = Math.min(...valores);
  const max = Math.max(...valores);
  if (min === max) return 0;

  const media = valores.reduce((s, v) => s + v, 0) / n;
  const varianza =
    valores.reduce((s, v) => s + (v - media) ** 2, 0) / (n - 1);
  const desvio = Math.sqrt(varianza);

  return Math.max(0.9 * desvio * Math.pow(n, -1 / 5), (max - min) / 40);
};

// Densidad KDE en un punto x dado un ancho de banda h ya calculado.
const densidadKDE = (x, valores, h) => {
  const n = valores.length;
  if (h === 0) return valores.includes(x) ? 1 : 0;
  return (
    valores.reduce((acc, v) => acc + gaussianoKernel((x - v) / h), 0) /
    (n * h)
  );
};

// Encuentra el pico (la "moda") de la curva de densidad, escaneando todo el
// rango de los datos con margen. Es el valor donde se concentra la mayoría
// de los casos — a diferencia del promedio simple, no se deja arrastrar por
// 1 o 2 obras atípicas (muy simples o muy complejas).
const encontrarPicoDensidad = (valores, h, pasos = 200) => {
  const min = Math.min(...valores);
  const max = Math.max(...valores);

  if (min === max) return min;

  const margen = (max - min) * 0.15 + h;
  const desde = min - margen;
  const hasta = max + margen;
  const paso = (hasta - desde) / pasos;

  let pico = { x: desde, densidad: -Infinity };

  for (let i = 0; i <= pasos; i++) {
    const x = desde + i * paso;
    const densidad = densidadKDE(x, valores, h);
    if (densidad > pico.densidad) pico = { x, densidad };
  }

  return pico.x;
};

// Genera los puntos de la curva de densidad solo entre "desde" y "hasta"
// (para graficar únicamente el tramo que interesa: entre el mejor caso y
// el típico, no toda la cola de obras más complejas).
const curvaDensidadEntre = (valores, h, desde, hasta, pasos = 50) => {
  if (desde >= hasta) {
    return [{ x: desde, densidad: densidadKDE(desde, valores, h) }];
  }

  const paso = (hasta - desde) / pasos;
  const puntos = [];

  for (let i = 0; i <= pasos; i++) {
    const x = desde + i * paso;
    puntos.push({ x, densidad: densidadKDE(x, valores, h) });
  }

  return puntos;
};

const formatDias = (v) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  return `${Number(v).toFixed(1).replace('.0', '')} días`;
};

const formatSignedDias = (v) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1).replace('.0', '')} días`;
};

const formatUsdAbs = (v) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';

  return `USD ${Math.abs(Number(v)).toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
};



// "+USD 715" / "−USD 5.720" (positivo = gastó de más).
const formatUsdSigned = (v) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';

  const n = Number(v);
  const sign = n > 0 ? '+' : n < 0 ? '−' : '';

  return `${sign}USD ${Math.abs(n).toLocaleString('es-AR', {
    maximumFractionDigits: 0,
  })}`;
};

// Para ejes: 18070 -> "18k", -5720 -> "−5,7k".
const formatUsdK = (v) => {
  const n = Number(v);

  if (!Number.isFinite(n)) return '';
  if (n === 0) return '0';

  const abs = Math.abs(n);
  const texto =
    abs >= 1000
      ? `${(abs / 1000).toFixed(1).replace('.0', '').replace('.', ',')}k`
      : String(Math.round(abs));

  return `${n < 0 ? '−' : ''}${texto}`;
};

const formatMeses = (v) => {
  if (v === null || v === undefined || v === '') return '—';

  const n = Number(v);

  if (Number.isNaN(n)) return '—';

  return `${n.toFixed(1).replace('.0', '')} meses`;
};

const formatRotacion = (v) => {
  if (v === null || v === undefined || v === '') return '—';

  const n = Number(v);

  if (Number.isNaN(n)) return '—';

  return `${n.toFixed(1).replace('.0', '')}%`;
};
const getYearFromDateText = (value) => {
  if (!value) return null;

  const txt = String(value).trim();

  // Formato esperado: dd/mm/yyyy
  const match = txt.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (!match) return null;

  return Number(match[3]);
};
const parseDateText = (value) => {
  if (!value) return null;

  const txt = String(value).trim();
  const match = txt.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);

  if (!match) return null;

  const dia = Number(match[1]);
  const mes = Number(match[2]);
  const anio = Number(match[3]);

  return new Date(anio, mes - 1, dia);
};

const toInputDate = (value) => {
  const d = parseDateText(value);
  if (!d) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Clave para cruzar el nombre de una obra entre planillas (sin tildes, mayúsculas ni signos).
const claveObra = (n) =>
  normalizeKey(n)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const getMonthLabel = (value) => {
  const d = parseDateText(value);
  if (!d) return 'Sin fecha';

  return d.toLocaleDateString('es-AR', {
    month: 'short',
    year: '2-digit',
  });
};

const getMonthKey = (value) => {
  const d = parseDateText(value);
  if (!d) return '9999-99';

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const getPowerRange = (kwp) => {
  if (kwp === null || kwp === undefined || kwp === '') return 'sin_dato';

  const n = Number(kwp);

  if (Number.isNaN(n) || n <= 0) return 'sin_dato';
  if (n <= 12) return 'chica';
  if (n <= 40) return 'mediana';
  if (n <= 300) return 'grande';
  return 'parque';
};

const getPowerRangeLabel = (range) => {
  switch (range) {
    case 'chica':
      return 'Chica (hasta 12 kWp)';
    case 'mediana':
      return 'Mediana (13–40 kWp)';
    case 'grande':
      return 'Grande (41–300 kWp)';
    case 'parque':
      return 'Parque solar (>300 kWp)';
    default:
      return 'Sin rango';
  }
};
const getDeviationPct = (real, referencia) => {
  // Number(null) es 0: sin este control, un dato faltante daba -100%.
  if (real === null || real === undefined || real === '') return null;
  if (referencia === null || referencia === undefined || referencia === '')
    return null;

  const r = Number(real);
  const ref = Number(referencia);

  if (Number.isNaN(r) || Number.isNaN(ref) || ref === 0) return null;

  return ((r - ref) / ref) * 100;
};

const formatSignedPercent = (v) => {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';

  const n = Number(v);
  const sign = n > 0 ? '+' : '';

  return `${sign}${n.toFixed(1).replace('.0', '')}%`;
};

const parseNum = (v) => {
  if (v === null || v === undefined || v === '') return NaN;

  let s = String(v).trim();

  if (!s || s.toLowerCase() === 'n/a') return NaN;

  s = s.replace(/[^\d,.-]/g, '');

  if (!s || s === '-' || s === ',' || s === '.') return NaN;

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  // Formato argentino: 18.000,50 => 18000.50
  if (hasComma) {
    s = s.replace(/\./g, '').replace(',', '.');
    return Number(s);
  }

  // Si hay puntos y el último grupo tiene 3 dígitos,
  // asumimos separador de miles: 18.000 => 18000
  if (hasDot) {
    const parts = s.split('.');
    const last = parts[parts.length - 1];

    if (parts.length > 2 || last.length === 3) {
      s = s.replace(/\./g, '');
      return Number(s);
    }

    return Number(s);
  }

  return Number(s);
};

const cleanText = (v) => {
  if (v === null || v === undefined) return '';
  const txt = String(v).trim();
  if (!txt || txt.toLowerCase() === 'undefined' || txt.toLowerCase() === 'null')
    return '';
  return txt;
};

const normalizeKey = (v) =>
  cleanText(v)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const canonicalFromList = (v, list) => {
  const key = normalizeKey(v);
  return list.find((x) => normalizeKey(x) === key) || '';
};

const IMPLANTACIONES_VALIDAS = [
  'En techo',
  'En suelo',
  'Cochera Solar',
  'Residencial',
];

const TIPOS_CLIENTE_VALIDOS = [
  'Industrial',
  'Residencial',
  'Comercio',
  'Agro',
  'Parque solar',
  'Sector público',
  'Sector publico',
];

const ESTRUCTURAS_VALIDAS = [
  'Perfil C',
  'Coplanar',
  'Perfil P37 / P38',
  'Estructura Baratec',
  'Regulable',
  'Triangular c/ contrapesos',
  'Estructura BT roscada',
  'RS10',
  'Estructura BT cementada',
  'Estructura  BT cementada',
  'Estructura BT Hincada',
  'Triangular',
  'Telescópica',
];

const isImplantacion = (v) => !!canonicalFromList(v, IMPLANTACIONES_VALIDAS);
const isEstructura = (v) => !!canonicalFromList(v, ESTRUCTURAS_VALIDAS);

// Los números JSON se respetan tal cual (parseNum interpretaría 1.125 como
// 1125); los textos con formato regional pasan por parseNum.
const toFiniteNumber = (v) => {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'number' ? v : parseNum(v);
  return Number.isFinite(n) ? n : null;
};

const normalizarObra = (o) => {
  const tipo = cleanText(o.tipo);
  const implantacionOriginal = cleanText(o.implantacion);
  const estructuraOriginal = cleanText(o.estructura);
  const tipoClienteOriginal = cleanText(o.tipo_cliente);

  const posiblesValores = [
    tipo,
    implantacionOriginal,
    estructuraOriginal,
    tipoClienteOriginal,
  ];

  const implantacion =
    posiblesValores
      .map((v) => canonicalFromList(v, IMPLANTACIONES_VALIDAS))
      .find(Boolean) || '';

  const estructura =
    posiblesValores
      .map((v) => canonicalFromList(v, ESTRUCTURAS_VALIDAS))
      .find(Boolean) || '';

  const tipo_cliente =
    posiblesValores
      .map((v) => canonicalFromList(v, TIPOS_CLIENTE_VALIDOS))
      .find(Boolean) || '';

  return {
    ...o,
    nombre: cleanText(o.nombre),
    kwp: toFiniteNumber(o.kwp) ?? 0,
    estado: cleanText(o.estado),
    avance: toFiniteNumber(o.avance) ?? 0,
    hs_mo_kwp: toFiniteNumber(o.hs_mo_kwp),
    tipo,
    implantacion,
    estructura,
    tipo_cliente,
  };
};

const parseProjectPercent = (v) => {
  if (v === null || v === undefined || v === '') return 0;
  const n = toFiniteNumber(v) ?? 0;
  return Math.max(0, Math.min(100, n));
};

const normalizarEstadoProyecto = (p) => {
  const etapasBase = Array.isArray(p.etapas_lista)
    ? p.etapas_lista
    : Object.entries(p.etapas || {}).map(([key, avance]) => ({
        key,
        nombre: key,
        avance,
      }));
  // Carpeta Técnica y Trámite UG (posteriores a la obra) viajan aparte.
  const etapasLista = [
    ...etapasBase,
    ...(Array.isArray(p.documentacion) ? p.documentacion : []),
  ];

      return {
        id_proyecto: cleanText(p.id_proyecto || p.id || p.codigo),
      
        // Se unifican los espacios dobles ("ETAPA  II") para que los nombres coincidan entre hojas.
        nombre_proyecto: cleanText(
          p.nombre_proyecto || p.nombre || p.proyecto
        ).replace(/\s+/g, ' '),
      
        fecha_inicio: cleanText(p.fecha_inicio),
        fecha_fin: cleanText(p.fecha_fin),
        fecha_fin_tramite_ug: cleanText(p.fecha_fin_tramite_ug),

        fecha_venta: cleanText(
          p.fecha_venta ||
            p.fechaVenta ||
            p['Fecha de Venta'] ||
            p['Fecha Venta']
        ),
      
        ubicacion: cleanText(
          p.ubicacion || p.lugar || p.localidad
        ),

    capacidad_kwp: (() => {
      const posiblesCampos = [
        'capacidad_kwp',
        'capacidad_kWp',
        'capacidadKwp',
        'capacidad',
        'kwp',
        'kWp',
        'KWP',
        'potencia_kwp',
        'potencia_kWp',
        'potenciaKwp',
        'potencia',
        'Capacidad kWp',
        'Capacidad KWP',
        'CAPACIDAD KWP',
        'Capacidad',
        'Potencia kWp',
        'Potencia KWP',
        'POTENCIA KWP',
        'Potencia',
      ];

      for (const campo of posiblesCampos) {
        const n = toFiniteNumber(p[campo]);
        if (n !== null) return n;
      }

      const campoDetectado = Object.keys(p).find((key) => {
        const k = normalizeKey(key);
        return (
          (k.includes('capacidad') &&
            (k.includes('kwp') || k.includes('kw'))) ||
          (k.includes('potencia') && (k.includes('kwp') || k.includes('kw')))
        );
      });

      if (campoDetectado) {
        const n = toFiniteNumber(p[campoDetectado]);
        if (n !== null) return n;
      }

      return null;
    })(),

    estado: cleanText(p.estado),
    avance: parseProjectPercent(p.avance),
    responsable: cleanText(p.responsable),
    observaciones: cleanText(p.observaciones),
    responsable_observacion: cleanText(p.responsable_observacion),
    ultima_actualizacion: cleanText(p.ultima_actualizacion),
    documentacion_avance:
      p.documentacion_avance === null || p.documentacion_avance === undefined
        ? null
        : parseProjectPercent(p.documentacion_avance),
    etapas_lista: etapasLista.map((etapa) => {
      // "N/A" (la etapa no aplica a esa obra) y etapa sin cargar (null) no son 0 %.
      const sinDato =
        etapa.avance === null || etapa.avance === undefined || etapa.avance === '';
      return {
        key: cleanText(etapa.key || etapa.nombre),
        nombre: cleanText(etapa.nombre || etapa.key),
        na: Boolean(etapa.na),
        avance: etapa.na || sinDato ? null : parseProjectPercent(etapa.avance),
        subitems: Array.isArray(etapa.subitems) ? etapa.subitems : undefined,
      };
    }),
  };
};

const normalizarComparativaMO = (p) => {
  // Los números JSON no pasan por parseNum: 81.075 se leería como 81075.
  const toNumberOrNull = (v) => toFiniteNumber(v);

  /*
   * DATOS ECONÓMICOS DE MANO DE OBRA
   *
   * Se aceptan tanto los nombres originales del Apps Script
   * como los alias utilizados por el dashboard.
   */

  const presupuestoMoUsd = toNumberOrNull(
    p.presupuesto_mo_usd ??
      p.monto_presupuestado_mo ??
      p['PRESUPUESTO MO (USD)'] ??
      p['Presupuesto MO (USD)'] ??
      p['MONTO PRESUPUESTADO MO'] ??
      p['MONTO PRESUPUESTADO MO (USD)'] ??
      null
  );

  const gastoMoRealUsd = toNumberOrNull(
    p.gasto_mo_real_usd ??
      p.monto_gastado_mo ??
      p['COSTO REAL MO (USD)'] ??
      p['GASTO REAL MO (USD)'] ??
      p['MONTO GASTADO MO'] ??
      p['MONTO GASTADO MO (USD)'] ??
      null
  );

  const diferenciaMonto = toNumberOrNull(
    p.diferencia_con_presupuesto_monto ??
      p.diferencia_presupuesto_monto ??
      p['DIFERENCIA CON PRESUPUESTO (MONTO)'] ??
      p['Diferencia con presupuesto (monto)'] ??
      null
  );

  const diferenciaPct = toNumberOrNull(
    p.desvio_costo_mo_pct ??
      p.diferencia_presupuesto_pct ??
      p['DIFERENCIA CON PRESUPUESTO (%)'] ??
      p['DIFERENCIA CON PRESUPUESTO (PORCENTAJE)'] ??
      null
  );

  return {
    id: p.id,

    obra: cleanText(
      p.obra ||
        p.nombre ||
        p.proyecto
    ).replace(/\s+/g, ' '),

    fecha_inicio: cleanText(
      p.fecha_inicio ||
        p.fecha ||
        p.inicio
    ),

    potencia_kwp: toNumberOrNull(
      p['POTENCIA SOLAR (kWp)'] ??
        p['POTENCIA SOLAR (KWP)'] ??
        p['Potencia solar (kWp)'] ??
        p.potencia_kwp ??
        p.potencia_kWp ??
        p.potencia ??
        p.kwp ??
        null
    ),

    dias_presupuestados: toNumberOrNull(
      p.dias_presupuestados
    ),

    dias_planificados: toNumberOrNull(
      p.dias_planificados
    ),

    dias_reales: toNumberOrNull(
      p.dias_reales
    ),

    diferencia_real_vs_presupuesto: toNumberOrNull(
      p.diferencia_real_vs_presupuesto
    ),

    diferencia_real_vs_planificado: toNumberOrNull(
      p.diferencia_real_vs_planificado
    ),

    desvio_real_vs_presupuesto_pct: toNumberOrNull(
      p.desvio_real_vs_presupuesto_pct
    ),

    desvio_real_vs_planificado_pct: toNumberOrNull(
      p.desvio_real_vs_planificado_pct
    ),

    /*
     * Campos económicos normalizados.
     * Estos son los nombres utilizados posteriormente
     * por las tarjetas globales.
     */

    presupuesto_mo_usd: presupuestoMoUsd,

    gasto_mo_real_usd: gastoMoRealUsd,

    diferencia_con_presupuesto_monto:
      diferenciaMonto,

    diferencia_presupuesto_pct:
      diferenciaPct,

    costo_instalador_dia: toNumberOrNull(
      p.costo_instalador_dia
    ),

    estado_dias: cleanText(
      p.estado_dias ||
        p.estado ||
        'Sin estado'
    ),
  };
};

const esComparativaMOReal = (p) => Boolean(cleanText(p.obra));

const esProyectoReal = (p) =>
  Boolean(cleanText(p.nombre_proyecto) && cleanText(p.estado));

// Estado de Proyectos tarda ~30 s en el Apps Script, por eso el margen amplio.
const JSONP_TIMEOUT_MS = 90000;

// Google Apps Script devuelve a veces un error transitorio ("No se pudo abrir
// el archivo en este momento"). Se reintenta antes de mostrar el error.
const fetchJsonp = async (url, intentos = 3) => {
  for (let i = 0; i < intentos; i++) {
    try {
      return await fetchJsonpUnaVez(url);
    } catch (e) {
      if (!e.reintentable || i === intentos - 1) throw e;
      await new Promise((resolve) => window.setTimeout(resolve, 2000 * (i + 1)));
    }
  }
  return null;
};

const fetchJsonpUnaVez = (url) => {
  return new Promise((resolve, reject) => {
    const callbackName = `jsonpCallback_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2)}`;
    const script = document.createElement('script');
    const separator = url.includes('?') ? '&' : '?';
    script.src = `${url}${separator}callback=${callbackName}&t=${Date.now()}`;
    script.async = true;

    const timeout = window.setTimeout(() => {
      cleanup();
      // Si la respuesta llega tarde, evita "callback is not a function".
      window[callbackName] = () => {
        delete window[callbackName];
      };
      reject(
        new Error(
          `Timeout JSONP: la API no respondió en ${JSONP_TIMEOUT_MS / 1000} segundos.`
        )
      );
    }, JSONP_TIMEOUT_MS);

    function cleanup() {
      window.clearTimeout(timeout);
      delete window[callbackName];
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[callbackName] = (payload) => {
      cleanup();
      resolve(payload);
    };
    script.onerror = () => {
      cleanup();
      const err = new Error('No se pudo cargar JSONP desde Apps Script.');
      err.reintentable = true;
      reject(err);
    };
    document.body.appendChild(script);
  });
};

// Devuelve la etapa completa (con sus subítems: planos, SOC, provisión...) para una letra de etapa.
const getEtapaItem = (etapas_lista, letraKey) =>
  (etapas_lista || []).find((e) => {
    const k = normalizeKey(e.key || e.nombre);
    return k.startsWith(letraKey + '_') || k.startsWith(letraKey + ' ') || k === letraKey;
  });

// Color de cada segmento (plano / ítem de materiales): hecho, en curso, sin empezar, no aplica.
const subitemColor = (s) =>
  s.na ? '#3b5d65' : s.avance >= 100 ? '#16a34a' : s.avance > 0 ? '#e5a91c' : '#dc2626';

const subitemTexto = (s) =>
  `${s.na ? '—' : s.avance >= 100 ? '✔' : s.avance > 0 ? '◐' : '✘'} ${s.nombre}: ${
    s.na ? 'no aplica' : `${Math.round(s.avance)}%`
  }`;

// Dado un proyecto, devuelve el avance (0-100 | null) para una letra de etapa (a, b, c...)
const getEtapaAvance = (etapas_lista, letraKey) => {
  if (!etapas_lista || !etapas_lista.length) return null;
  const match = etapas_lista.find((e) => {
    const k = normalizeKey(e.key || e.nombre);
    return (
      k.startsWith(letraKey + '_') ||
      k.startsWith(letraKey + ' ') ||
      k === letraKey
    );
  });
  if (match === undefined) return null;
  if (match.na) return 'NA'; // la etapa no aplica a esa obra
  if (match.avance === null || match.avance === undefined) return null; // sin cargar
  const n = Number(match.avance);
  return Number.isNaN(n) ? null : n;
};

// ¿El proyecto tiene todo terminado y solo le falta el Trámite UG?
// Las demás etapas tienen que estar al 100 % (o no aplicar); el Trámite UG, pendiente (menos de 100 % o sin cargar).
const faltaSoloTramiteUG = (p) => {
  const ug = getEtapaAvance(p.etapas_lista, 'ug');
  if (ug === 'NA' || (typeof ug === 'number' && ug >= 100)) return false;
  return ETAPAS_COLS.filter((c) => c.key !== 'ug').every((c) => {
    const v = getEtapaAvance(p.etapas_lista, c.key);
    return v === 'NA' || (typeof v === 'number' && v >= 100);
  });
};

// Colores sólidos (no tintes al 10%) para que cada etapa se distinga de
// un vistazo, tipo "barra de datos" de Sheets/Excel: el color llena la
// celda en proporción al avance.
const etapaCellStyle = (val) => {
  if (val === null) return { fill: 'transparent', border: '#2c5059' };

  if (val >= 100) return { fill: '#16a34a', border: '#95de1d' };
  if (val >= 60) return { fill: '#2563eb', border: '#4fc3f7' };
  if (val >= 20) return { fill: '#e5a91c', border: '#ffc933' };

  // 1-19% y 0%: mismo color de alerta.
  return { fill: '#dc2626', border: '#ff5f5f' };
};

function HsLabel({ value, color = '#f4f8f8' }) {
  return (
    <span>
      <span className="font-extrabold" style={{ color }}>
        {value}
      </span>
      <span className="ml-1 text-[0.75em] font-light text-gray-400 dark:text-gray-500">
        HS MO / kWp
      </span>
    </span>
  );
}

const ESTADO_OBRA_BADGE_VARIANT = {
  'En marcha': 'success',
  'En obra': 'warning',
  'Parte solar finalizada': 'default',
  'Sin empezar': 'neutral',
};

function EstadoBadge({ estado }) {
  return (
    <Badge variant={ESTADO_OBRA_BADGE_VARIANT[estado] || 'neutral'}>
      {estado || '—'}
    </Badge>
  );
}

const ESTADO_PROYECTO_BADGE_VARIANT = {
  Finalizado: 'success',
  'En Ejecución': 'default',
  'En ejecucion': 'default',
  Pendiente: 'warning',
  Demorado: 'error',
};

function EstadoProyectoBadge({ estado }) {
  return (
    <Badge
      variant={ESTADO_PROYECTO_BADGE_VARIANT[estado] || 'neutral'}
      className="whitespace-nowrap"
    >
      {estado || 'Sin estado'}
    </Badge>
  );
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Mes absoluto (año × 12 + mes) -> "mar-25"
const labelMesAbs = (ym) =>
  `${MESES_CORTOS[((ym % 12) + 12) % 12]}-${String(Math.floor(ym / 12)).slice(-2)}`;

// Tooltip de la evolución del Hs MO/kWp: la obra, su mes de inicio y su valor.
function TooltipEvolucionHs({ active, payload }) {
  if (!active || !payload?.length) return null;
  const o = payload[0].payload;
  if (!o) return null;

  return (
    <div className="rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-0.5 max-w-[200px] font-semibold text-white">{o.nombre}</p>
      <p className="m-0 text-gray-400">Inicio: {o.mes}</p>
      <p className="m-0 text-white">
        <span className="font-bold" style={{ color: o.fill }}>
          {o.hs.toFixed(2)}
        </span>
        <span className="ml-1 font-light text-gray-400">HS MO / kWp</span>
      </p>
    </div>
  );
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-gray-800 bg-gray-900 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 max-w-[180px] text-gray-400">{label}</p>
      <p className="m-0 text-white">
        <span className="font-bold">
          {Number(payload[0].value).toFixed(2)}
        </span>
        <span className="ml-1 font-light text-gray-400">
          HS MO / kWp instalados
        </span>
      </p>
    </div>
  );
}


const renderPiePercentLabel = ({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  payload,
}) => {
  const porcentaje = payload?.porcentajeEntero ?? 0;

  if (porcentaje < 4) return null; // Oculta etiquetas muy chicas

  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="#f4f8f8"
      textAnchor="middle"
      dominantBaseline="central"
      style={{ fontSize: 12, fontWeight: 700 }}
    >
      {`${porcentaje}%`}
    </text>
  );
};

const pctFmt = (a, b) =>
  b > 0 ? `${((a / b) * 100).toFixed(1)}%` : '—';

// Donut interactivo dibujado en SVG (grosor de cada sector según su peso, como
// en los gráficos radiales de referencia): al pasar el mouse por un sector,
// ese sector se agranda, los demás se atenúan y el centro muestra su nombre y
// porcentaje. Sin selección, el centro muestra el total.
const DonutInteractivo = ({
  data,
  height = 250,
  fmtValor,
  centroBig,
  centroSmall,
}) => {
  const [activo, setActivo] = useState(null);
  const total = data.reduce((t, d) => t + (Number(d.value) || 0), 0);
  const maxV = Math.max(...data.map((d) => Number(d.value) || 0), 1);
  const R_INT = 54;
  const GROSOR_MIN = 20;
  const GROSOR_EXTRA = 34;
  const CRECE = 12;
  const GAP = data.length > 1 ? 3 : 0; // grados entre sectores
  const rad = (g) => (g * Math.PI) / 180;
  const pt = (r, g) => [r * Math.cos(rad(g)), r * Math.sin(rad(g))];

  // ángulos de cada sector (arrancando arriba, sentido horario)
  let acum = -90;
  const arcos = data.map((d) => {
    const frac = total > 0 ? (Number(d.value) || 0) / total : 0;
    const ini = acum;
    const fin = acum + frac * 360;
    acum = fin;
    return { ini, fin, frac };
  });

  const camino = (a, rOut, rIn) => {
    let g0 = a.ini + GAP / 2;
    let g1 = a.fin - GAP / 2;
    if (g1 - g0 < 1) {
      g0 = a.ini;
      g1 = a.fin;
    }
    if (g1 - g0 >= 359.99) g1 = g0 + 359.99;
    const grande = g1 - g0 > 180 ? 1 : 0;
    const [x0, y0] = pt(rOut, g0);
    const [x1, y1] = pt(rOut, g1);
    const [x2, y2] = pt(rIn, g1);
    const [x3, y3] = pt(rIn, g0);
    return `M${x0} ${y0} A${rOut} ${rOut} 0 ${grande} 1 ${x1} ${y1} L${x2} ${y2} A${rIn} ${rIn} 0 ${grande} 0 ${x3} ${y3} Z`;
  };

  const d = activo !== null ? data[activo] : null;
  const pctDe = (x) =>
    x.porcentajeEntero != null
      ? `${x.porcentajeEntero}%`
      : total > 0
      ? `${Math.round((x.value / total) * 100)}%`
      : '—';

  return (
    <div
      style={{ position: 'relative', height }}
      onMouseLeave={() => setActivo(null)}
    >
      <svg
        viewBox="-150 -125 300 250"
        width="100%"
        height="100%"
        style={{ overflow: 'visible' }}
      >
        {data.map((e, i) => {
          const ratio = (Number(e.value) || 0) / maxV;
          const rOut =
            R_INT + GROSOR_MIN + GROSOR_EXTRA * ratio + (activo === i ? CRECE : 0);
          const rIn = activo === i ? R_INT - 2 : R_INT;
          return (
            <path
              key={`${e.name}-${i}`}
              d={camino(arcos[i], rOut, rIn)}
              fill={e.fill}
              stroke={e.fill}
              strokeWidth={5}
              strokeLinejoin="round"
              fillOpacity={activo === null || activo === i ? 1 : 0.3}
              strokeOpacity={activo === null || activo === i ? 1 : 0.3}
              style={{
                cursor: 'pointer',
                transition: 'fill-opacity 150ms, stroke-opacity 150ms',
                filter:
                  activo === i ? `drop-shadow(0 0 8px ${e.fill}aa)` : 'none',
              }}
              onMouseEnter={() => setActivo(i)}
              onClick={() => setActivo(activo === i ? null : i)}
            />
          );
        })}
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
          textAlign: 'center',
          padding: '0 30%',
        }}
      >
        {d ? (
          <>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: d.fill,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                lineHeight: 1.15,
              }}
            >
              {d.name}
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, lineHeight: 1.1 }}>
              {pctDe(d)}
            </div>
          </>
        ) : (
          <>
            <div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1.1 }}>
              {centroBig}
            </div>
            {centroSmall && (
              <div
                style={{
                  fontSize: 9,
                  color: '#8fa6a9',
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                {centroSmall}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

// Ventana emergente reutilizable para las tarjetas de KPIs.
const VentanaKpi = ({ titulo, subtitulo, onClose, children }) => (
  <div
    className="fixed inset-0 z-50 flex animate-dialog-overlay-show items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      onClick={(e) => e.stopPropagation()}
      className="modal-pop max-h-[85vh] w-full max-w-[640px] overflow-hidden rounded-2xl border border-white/10 bg-gray-900 shadow-2xl shadow-black/60"
    >
      <div
        className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4"
        style={{
          background:
            'linear-gradient(110deg, #123138 0%, #1d4a50 60%, #24604f 100%)',
        }}
      >
        <div>
          <div className="text-base font-bold">{titulo}</div>
          {subtitulo && <div className="text-xs text-gray-400">{subtitulo}</div>}
        </div>
        <button
          onClick={onClose}
          aria-label="Cerrar"
          className="flex size-8 items-center justify-center rounded-lg text-lg text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          ✕
        </button>
      </div>
      <div className="max-h-[calc(85vh-72px)] space-y-3 overflow-y-auto p-4">
        {children}
      </div>
    </div>
  </div>
);

const S = {
  app: {
    minHeight: '100vh',
    background: '#16323a',
    color: '#f4f8f8',
    fontFamily: 'system-ui, sans-serif',
  },
  header: {
    background: '#1d3c44',
    borderBottom: '1px solid #2c5059',
    padding: '12px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  logoIcon: {
    width: 32,
    height: 32,
    background: '#e5a91c',
    borderRadius: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  main: {
    maxWidth: 1760,
    margin: '0 auto',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  tabBar: {
    maxWidth: 1760,
    margin: '0 auto',
    padding: '16px 24px 0',
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    overflowX: 'auto',
  },
  tabBtn: {
    border: '1px solid #3b5d65',
    borderRadius: 10,
    padding: '9px 14px',
    fontSize: 13,
    color: '#e3eaea',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  kpis: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4,1fr)',
    gap: 16,
  },
  kpi: {
    background: '#1d3c44',
    border: '1px solid #2c5059',
    borderRadius: 16,
    padding: '20px 24px',
    boxShadow:
      '0 10px 15px -3px rgba(0,0,0,0.35), 0 4px 6px -4px rgba(0,0,0,0.35)',
  },
  row2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 },
  row3: { display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 16 },
  card: {
    background: '#1d3c44',
    border: '1px solid #2c5059',
    borderRadius: 16,
    padding: '20px 24px',
    boxShadow:
      '0 10px 15px -3px rgba(0,0,0,0.35), 0 4px 6px -4px rgba(0,0,0,0.35)',
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    marginBottom: 16,
    color: '#b9c7c9',
  },
  input: {
    background: '#16323a',
    border: '1px solid #3b5d65',
    borderRadius: 8,
    padding: '6px 10px',
    fontSize: 12,
    color: '#e3eaea',
    outline: 'none',
  },
  estimatorInput: {
    background: '#16323a',
    border: '1px solid #3b5d65',
    borderRadius: 8,
    padding: '10px 12px',
    fontSize: 13,
    color: '#e3eaea',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
  },
  label: {
    display: 'block',
    fontSize: 12,
    color: '#f4f8f8',
    fontWeight: 700,
    marginBottom: 4,
  },
  help: { fontSize: 11, color: '#8fa6a9', marginTop: 4, lineHeight: 1.35 },
  btn: {
    background: '#16323a',
    border: '1px solid #3b5d65',
    borderRadius: 8,
    padding: '7px 13px',
    fontSize: 12,
    color: '#e3eaea',
    cursor: 'pointer',
  },
  primaryBtn: {
    background: '#e5a91c',
    border: '1px solid #ffc933',
    borderRadius: 8,
    padding: '11px 16px',
    fontSize: 13,
    color: '#fff',
    cursor: 'pointer',
    fontWeight: 700,
    boxShadow: '0 6px 16px -4px rgba(217,119,6,0.45)',
  },
  secondaryBtn: {
    background: '#16323a',
    border: '1px solid #4fc3f7',
    borderRadius: 8,
    padding: '11px 16px',
    fontSize: 13,
    color: '#4fc3f7',
    cursor: 'pointer',
    fontWeight: 700,
  },
  thead: {
    display: 'grid',
    gridTemplateColumns: 'minmax(150px,2fr) minmax(70px,.7fr) minmax(110px,1.1fr) minmax(80px,.8fr) minmax(110px,1fr) minmax(120px,1fr) minmax(90px,1fr) minmax(90px,.9fr) minmax(120px,1.3fr)',
    gap: 6,
    fontSize: 11,
    color: '#8fa6a9',
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
    padding: '8px 14px',
    borderBottom: '1px solid #2c5059',
  },
  trow: {
    display: 'grid',
    gridTemplateColumns: 'minmax(150px,2fr) minmax(70px,.7fr) minmax(110px,1.1fr) minmax(80px,.8fr) minmax(110px,1fr) minmax(120px,1fr) minmax(90px,1fr) minmax(90px,.9fr) minmax(120px,1.3fr)',
    gap: 6,
    fontSize: 13,
    padding: '5px 14px',
    alignItems: 'center',
  },
  formGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: {
    textAlign: 'left',
    color: '#b9c7c9',
    borderBottom: '1px solid #3b5d65',
    padding: '8px',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  td: { borderBottom: '1px solid #2c5059', padding: '8px', color: '#e3eaea' },
};
function PotenciaInstaladaTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;

  const visibles = payload
    .filter((p) => Number(p.value) > 0)
    .sort((a, b) => Number(b.value) - Number(a.value));

  if (!visibles.length) return null;

  return (
    <div
      style={{
        background: '#2c5059',
        border: '1px solid #3b5d65',
        borderRadius: 8,
        padding: '10px 12px',
        fontSize: 12,
        maxWidth: 300,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
        {visibles.slice(0, 12).map((p) => {
          const color = p.color || p.fill || '#b9c7c9';

          return (
            <div
              key={p.name}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
                color: '#e3eaea',
              }}
            >
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 2,
                    background: color,
                    flexShrink: 0,
                  }}
                />

                <span
                  style={{
                    color: '#b9c7c9',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    minWidth: 0,
                  }}
                >
                  {p.name}
                </span>
              </span>

              <strong style={{ color: '#f4f8f8', whiteSpace: 'nowrap' }}>
                {formatKwp(p.value)}
              </strong>
            </div>
          );
        })}

        {visibles.length > 12 && (
          <div style={{ color: '#8fa6a9', marginTop: 4 }}>
            + {visibles.length - 12} obras más
          </div>
        )}
      </div>
    </div>
  );
}

function PotenciaPersonalTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  const row = payload[0]?.payload || {};

  return (
    <div
      style={{
        background: '#2c5059',
        border: '1px solid #3b5d65',
        borderRadius: 8,
        padding: '10px 12px',
        fontSize: 12,
        minWidth: 220,
      }}
    >
      <div
        style={{
          color: '#b9c7c9',
          marginBottom: 8,
          fontWeight: 700,
        }}
      >
        {label}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <span style={{ color: '#b9c7c9' }}>Potencia Ecovatio</span>
          <strong style={{ color: '#4fc3f7' }}>
            {formatKwp(row.kwp_propio ?? row.total_kwp)}
          </strong>
        </div>

        {Number(row.kwp_tercerizado) > 0 && (
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <span style={{ color: '#b9c7c9' }}>Tercerizada</span>
            <strong style={{ color: '#9b7bff' }}>
              {formatKwp(row.kwp_tercerizado)}
            </strong>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <span style={{ color: '#b9c7c9' }}>Dotación promedio</span>
          <strong style={{ color: '#ffc933' }}>
            {row.dotacion_promedio != null
              ? Number(row.dotacion_promedio).toFixed(1).replace('.0', '')
              : '—'}
          </strong>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 14,
          }}
        >
          <span style={{ color: '#b9c7c9' }}>kWp por persona</span>
          <strong style={{ color: '#95de1d' }}>
            {row.kwp_por_persona != null
              ? formatKwp(row.kwp_por_persona)
              : '—'}
          </strong>
        </div>
      </div>
    </div>
  );
}
// Semáforo de desvío (real vs previsto): rojo = más de +10%, azul = dentro de
// ±10%, verde = más de 10% por debajo, gris = sin dato.
const colorDesvioMO = (pct) => {
  if (pct === null || pct === undefined || !Number.isFinite(Number(pct)))
    return '#8fa6a9';
  if (pct > 10) return '#ff5f5f';
  if (pct < -10) return '#95de1d';
  return '#4fc3f7';
};

const OPCIONES_POTENCIA_LABELS = [
  'chica',
  'mediana',
  'grande',
  'parque',
].map(getPowerRangeLabel);

// ── Estimador de obras: jornadas, calendario y costo de mano de obra ──
// Horario de trabajo. Por defecto: lunes a viernes de 8 a 17 hs con 1 h de
// almuerzo (8 hs efectivas) y sábado de 8 a 13 hs (5 hs). Se puede cambiar en
// el formulario ("Horario de trabajo: Personalizado"); todo el cálculo usa
// horario.horasDia y horario.horasSabado.
// La mano de obra se presupuesta solo por los días EFECTIVOS de trabajo: los
// días de descanso (sábado o domingo en el lugar) no se cobran. Cualquier día
// trabajado se paga como un día completo, sin importar cuántas horas tenga
// (un sábado de 5 hs o una jornada de 6 a 12 cuestan igual que un día de 8
// hs): el costo es "por día", no por hora.
const HORARIO_ESTANDAR = {
  inicio: 8,
  fin: 17,
  almuerzo: 1,
  sabInicio: 8,
  sabFin: 13,
};

// 6 -> "6", 6.5 -> "6:30"
const fmtHora = (h) => {
  const horas = Math.floor(h + 1e-9);
  const min = Math.round((h - horas) * 60);
  return min ? `${horas}:${String(min).padStart(2, '0')}` : String(horas);
};

const construirHorario = (b) => {
  const horasDia = b.fin - b.inicio - b.almuerzo;
  const horasSabado = b.sabFin - b.sabInicio;

  return {
    ...b,
    horasDia,
    horasSabado,
    textoLV: `${fmtHora(b.inicio)} a ${fmtHora(b.fin)} hs`,
    textoSab: `${fmtHora(b.sabInicio)} a ${fmtHora(b.sabFin)} hs`,
    estandar:
      b.inicio === HORARIO_ESTANDAR.inicio &&
      b.fin === HORARIO_ESTANDAR.fin &&
      b.almuerzo === HORARIO_ESTANDAR.almuerzo &&
      b.sabInicio === HORARIO_ESTANDAR.sabInicio &&
      b.sabFin === HORARIO_ESTANDAR.sabFin,
  };
};

const HORARIO_POR_DEFECTO = construirHorario(HORARIO_ESTANDAR);

// Los textos de las jornadas están escritos con el horario estándar ("8 a 17
// hs", "8 a 13 hs", "{HS}" = horas del sábado): esta función los reemplaza por
// el horario elegido (una sola pasada, para no pisar un reemplazo con otro).
const aplicarHorario = (texto, h = HORARIO_POR_DEFECTO) =>
  String(texto).replace(/8 a 17 hs|8 a 13 hs|\{HS\}/g, (m) =>
    m === '8 a 17 hs' ? h.textoLV : m === '8 a 13 hs' ? h.textoSab : String(h.horasSabado)
  );

// "06:30" -> 6.5 (NaN si no es una hora válida)
const parseHora = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return NaN;
  const h = Number(m[1]) + Number(m[2]) / 60;
  return h <= 24 ? h : NaN;
};

// Arma y valida el horario que se cargó en el formulario. Si el modo es
// "estándar" no mira los campos personalizados.
const horarioDesdeForm = (form, trabajaSabado) => {
  if (form.horarioModo !== 'personalizado') {
    return { horario: HORARIO_POR_DEFECTO, error: null };
  }

  const inicio = parseHora(form.horaInicio);
  const fin = parseHora(form.horaFin);
  const almuerzo = String(form.almuerzo).trim() === '' ? 0 : parseNum(form.almuerzo);
  let sabInicio = HORARIO_ESTANDAR.sabInicio;
  let sabFin = HORARIO_ESTANDAR.sabFin;

  if (Number.isNaN(inicio) || Number.isNaN(fin)) {
    return { horario: HORARIO_POR_DEFECTO, error: 'Completá la hora de inicio y la de fin de la jornada.' };
  }
  if (fin <= inicio) {
    return { horario: HORARIO_POR_DEFECTO, error: 'La hora de fin de la jornada tiene que ser posterior a la de inicio.' };
  }
  if (Number.isNaN(almuerzo) || almuerzo < 0) {
    return { horario: HORARIO_POR_DEFECTO, error: 'El tiempo de almuerzo tiene que ser un número de horas (0 o más).' };
  }
  if (fin - inicio - almuerzo < 1) {
    return { horario: HORARIO_POR_DEFECTO, error: 'La jornada tiene que tener al menos 1 hora efectiva de trabajo.' };
  }

  if (trabajaSabado) {
    sabInicio = parseHora(form.sabInicio);
    sabFin = parseHora(form.sabFin);

    if (Number.isNaN(sabInicio) || Number.isNaN(sabFin)) {
      return { horario: HORARIO_POR_DEFECTO, error: 'Completá la hora de inicio y la de fin del sábado.' };
    }
    if (sabFin - sabInicio < 1) {
      return { horario: HORARIO_POR_DEFECTO, error: 'El sábado tiene que tener al menos 1 hora de trabajo (fin posterior al inicio).' };
    }
  }

  return {
    horario: construirHorario({ inicio, fin, almuerzo, sabInicio, sabFin }),
    error: null,
  };
};

// Reglas de las jornadas:
// - Se trabaja de lunes a viernes en el horario elegido (por defecto 8 a 17 hs,
//   8 hs efectivas).
// - Los viajes (ida y vuelta) se hacen SIEMPRE de lunes a viernes, dentro del
//   horario de trabajo, y se descuentan de las horas efectivas del día.
// - Los descansos en el lugar son SIEMPRE sábado o domingo.
const JORNADAS_OBRA = {
  lv: {
    label: 'Lunes a viernes, 8 a 17 hs',
    detalle:
      'Jornada estándar. Los traslados se hacen dentro del horario de 8 a 17 hs y se descuentan de las horas efectivas.',
    trabajaSabado: false,
    seQuedaEnLugar: false,
  },
  lv_descanso: {
    label: 'Lunes a viernes, 8 a 17 hs, con fin de semana de descanso en el lugar',
    detalle:
      'Se quedan en el lugar dos semanas seguidas (el fin de semana descansan allí, sin cobrar esos días) y vuelven el viernes de la 2ª semana.',
    trabajaSabado: false,
    seQuedaEnLugar: true,
  },
  lv_sab: {
    label: 'Lunes a viernes, 8 a 17 hs + sábado 8 a 13 hs, en el lugar',
    detalle:
      'Trabajan también el sábado de la 1ª semana de 8 a 13 hs; el domingo descansan en el lugar (sin cobrar) y vuelven el viernes de la 2ª semana.',
    trabajaSabado: true,
    seQuedaEnLugar: true,
  },
  lv_sab_vuelta_sab: {
    label:
      'Lunes a viernes, 8 a 17 hs + sábado 8 a 13 hs, en el lugar, con vuelta el sábado al finalizar',
    detalle:
      'Igual que la 3, pero si la obra termina un sábado vuelven ese mismo sábado (dentro de las {HS} hs de 8 a 13) en vez de esperar al lunes. Solo es posible si el viaje de vuelta más el traslado al alojamiento entra en esas {HS} hs.',
    trabajaSabado: true,
    seQuedaEnLugar: true,
    vueltaSabado: true,
  },
  lv_sab_continua: {
    label:
      'Lunes a viernes, 8 a 17 hs + sábado 8 a 13 hs, en el lugar hasta finalizar la obra',
    detalle:
      'Se quedan en la obra de corrido, trabajando también todos los sábados de 8 a 13 hs, y vuelven recién cuando terminan (sin cortes de 2 semanas). Los domingos descansan en el lugar (sin cobrar mano de obra, pero con viáticos y alojamiento). Si la obra termina un sábado, vuelven ese mismo día solo si el viaje entra en las {HS} hs.',
    trabajaSabado: true,
    seQuedaEnLugar: true,
    vueltaSabado: true,
    continua: true,
  },
};

const NOMBRES_DIA_SEMANA = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

// Arma el calendario de la obra día por día a partir del primer día de trabajo
// y suma las horas efectivas de cada día (horario.horasDia, sábado
// horario.horasSabado, menos traslados).
//
// - Jornada 1 (modalidad diaria): ida y vuelta todos los días.
// - Jornada 1 (modalidad semanal): ida el primer día laborable de la semana y
//   vuelta el viernes (o el último día de la obra); cada día se viaja entre el
//   alojamiento y la obra.
// - Jornadas 2 y 3: estadías de 2 semanas corridas. Ida el primer día
//   laborable, descanso en el lugar el sábado y el domingo entre la 1ª y la 2ª
//   semana, vuelta el viernes de la 2ª semana. Si al terminar la 1ª semana ya
//   no queda trabajo, esa última estadía es una "semana suelta" en modalidad 1
//   (vuelven el último día y el fin de semana lo pasan en casa).
//
// Los viajes son siempre de lunes a viernes y los descansos, sábado o domingo.
const generarPlanObra = (
  diasTrabajo,
  jornada,
  modalidad,
  G,
  H,
  fechaInicioTexto,
  conDetalle,
  usarVueltaSabado = true,
  horario = HORARIO_POR_DEFECTO
) => {
  let inicio = null;

  if (fechaInicioTexto) {
    const [a, m, d] = String(fechaInicioTexto).split('-').map(Number);
    if (a && m && d) inicio = new Date(a, m - 1, d);
  }

  // Sin fecha se simula desde un lunes cualquiera: solo interesa contar días.
  const conFecha = inicio !== null;
  const cursor = conFecha ? new Date(inicio) : new Date(2024, 0, 1);

  // Si la fecha cae en fin de semana, se corre al lunes siguiente.
  while (cursor.getDay() === 6 || cursor.getDay() === 0) {
    cursor.setDate(cursor.getDate() + 1);
  }

  const primerDia = new Date(cursor);
  const diaInicio = cursor.getDay();
  const seQueda = jornada.seQuedaEnLugar;
  // Vuelta el sábado: solo si el viaje (vuelta + alojamiento) entra en las
  // horas del sábado.
  const permiteVueltaSabado =
    seQueda &&
    jornada.vueltaSabado &&
    usarVueltaSabado &&
    G + H <= horario.horasSabado + 1e-9;

  let dia = diaInicio; // 0 = domingo ... 6 = sábado
  let estado = 'casa'; // 'casa' | 'estadia'
  let semanaEnBloque = 0;
  let bloqueId = 0;
  let nuevaSemana = true;
  let trabajados = 0;
  let pagados = 0;
  let descansoEnLugar = 0;
  let domingosEnLugar = 0;
  let nochesFueraDeCasa = 0;
  let viajesRedondos = 0;
  let horasEfectivas = 0;
  let diasSoloViaje = 0;
  let desplazamiento = 0;
  let desplazamientoUltimoTrabajo = 0;
  let guardia = 0;
  const celdas = [];

  // Días de la semana anteriores al primer día de trabajo (columnas vacías).
  if (conDetalle) {
    for (let i = 0; i < (diaInicio + 6) % 7; i++) {
      celdas.push({ tipo: 'fin', texto: '', fecha: null });
    }
  }

  while (trabajados < diasTrabajo && guardia++ < 20000) {
    const laborable = dia >= 1 && dia <= 5;

    // Lunes: la estadía en curso pasa a su 2ª semana.
    if (seQueda && !jornada.continua && dia === 1 && estado === 'estadia') {
      semanaEnBloque = 2;
    }
    if (!seQueda && dia === 1) nuevaSemana = true;

    let nuevoBloque = false;

    if (seQueda && estado === 'casa' && laborable) {
      estado = 'estadia';
      semanaEnBloque = 1;
      bloqueId += 1;
      nuevoBloque = true;
    }

    // El sábado solo se trabaja si la estadía sigue después: no se viaja los
    // sábados, salvo en la jornada con vuelta el sábado (donde puede ser el
    // último día de la obra, en la 1ª o en la 2ª semana de la estadía).
    const sabadoEsUltimo = trabajados + 1 === diasTrabajo;
    const sabadoTrabajado =
      seQueda &&
      jornada.trabajaSabado &&
      estado === 'estadia' &&
      dia === 6 &&
      ((semanaEnBloque === 1 && (!sabadoEsUltimo || permiteVueltaSabado)) ||
        (semanaEnBloque === 2 && sabadoEsUltimo && permiteVueltaSabado));

    let celda = null;

    if (laborable || sabadoTrabajado) {
      trabajados += 1;
      pagados += 1;
      desplazamientoUltimoTrabajo = desplazamiento;

      let esPrimero;
      let esUltimo;

      if (seQueda) {
        esPrimero = nuevoBloque;
        // Viernes de la 2ª semana: vuelven, salvo que quede un solo día de
        // trabajo y se pueda terminar el sábado y volver ese día.
        esUltimo =
          trabajados === diasTrabajo ||
          (semanaEnBloque === 2 &&
            dia === 5 &&
            !(permiteVueltaSabado && diasTrabajo - trabajados === 1));
      } else if (modalidad === '1') {
        esPrimero = true;
        esUltimo = true;
      } else {
        esPrimero = nuevaSemana;
        esUltimo = dia === 5 || trabajados === diasTrabajo;
        nuevaSemana = false;
      }

      const tipo =
        esPrimero && esUltimo
          ? 'idavuelta'
          : esPrimero
          ? 'ida'
          : esUltimo
          ? 'vuelta'
          : 'trabajo';

      // Toda noche entre un día "fuera de casa" y el siguiente, salvo la del
      // día en que vuelven a casa (ese día duermen en su casa).
      if (tipo !== 'vuelta' && tipo !== 'idavuelta') nochesFueraDeCasa += 1;
      // Un "viaje redondo" (ida y vuelta entre el obrador y la obra) por cada
      // vez que salen de su casa hacia la obra.
      if (tipo === 'ida' || tipo === 'idavuelta') viajesRedondos += 1;

      const horasBase = dia === 6 ? horario.horasSabado : horario.horasDia;
      const perdida =
        tipo === 'idavuelta' ? 2 * G : tipo === 'trabajo' ? 2 * H : G + H;

      horasEfectivas += Math.max(horasBase - perdida, 0);

      // Día en el que el viaje consume toda la jornada.
      if (horasBase - perdida <= 1e-9) diasSoloViaje += 1;

      if (conDetalle) {
        const base = dia === 6 ? `Trabajo ${horario.textoSab}` : 'Trabajo';
        // Si el traslado empresa ↔ obra de ese día deja menos de 1 hora de
        // trabajo (más de 7 hs en una jornada de 8), se muestra solo "Viaje",
        // sin sumarle "+ trabajo".
        const viajeLargo = G > horario.horasDia - 1;

        celda = {
          tipo,
          dia,
          bloqueId: seQueda ? bloqueId : null,
          semana: seQueda ? semanaEnBloque : null,
          texto:
            !seQueda && modalidad === '1'
              ? 'Ida + trabajo + vuelta'
              : tipo === 'idavuelta'
              ? `Ida, ${base.toLowerCase()} y vuelta`
              : tipo === 'ida'
              ? viajeLargo
                ? 'Viaje'
                : `Ida + ${base.toLowerCase()}`
              : tipo === 'vuelta'
              ? viajeLargo
                ? 'Viaje'
                : `${base} + vuelta a casa`
              : base,
        };
      }

      // Viernes de la 2ª semana: vuelven a casa.
      if (seQueda && esUltimo && semanaEnBloque === 2) estado = 'casa';
    } else if (
      seQueda &&
      estado === 'estadia' &&
      semanaEnBloque === 1 &&
      (dia === 6 || dia === 0)
    ) {
      // Fin de semana entre la 1ª y la 2ª semana: descansan en el lugar.
      // No se cobra como mano de obra (sea sábado o domingo), pero sí cuenta
      // para los viáticos y el alojamiento: siguen fuera de casa.
      pagados += 1;
      descansoEnLugar += 1;
      if (dia === 0) domingosEnLugar += 1;
      nochesFueraDeCasa += 1;

      if (conDetalle) {
        celda = {
          tipo: 'descanso',
          dia,
          bloqueId,
          semana: semanaEnBloque,
          texto: 'Descanso en el lugar',
        };
      }
    } else if (conDetalle) {
      celda = { tipo: 'casa', dia, bloqueId: null, semana: null, texto: 'En casa' };
    }

    if (conDetalle) {
      celda.fecha = conFecha
        ? new Date(
            primerDia.getFullYear(),
            primerDia.getMonth(),
            primerDia.getDate() + desplazamiento
          )
        : null;
      celdas.push(celda);
    }

    desplazamiento += 1;
    dia = (dia + 1) % 7;
  }

  const diasCorridos = desplazamientoUltimoTrabajo + 1;
  const ultimoTrabajo = new Date(
    primerDia.getFullYear(),
    primerDia.getMonth(),
    primerDia.getDate() + desplazamientoUltimoTrabajo
  );

  const resultado = {
    horasEfectivas,
    diasSoloViaje,
    // Días efectivos de trabajo: es lo único que se presupuesta como mano de
    // obra. Los días de descanso en el lugar no se cobran.
    diasTrabajados: trabajados,
    // "Fuera de casa" = días de trabajo + descanso en el lugar (no cuenta los
    // fines de semana en casa entre estadías). Base de los viáticos.
    diasFueraDeCasa: pagados,
    diasDescansoEnLugar: descansoEnLugar,
    domingosEnLugar,
    // Noches fuera de casa: base del alojamiento.
    nochesFueraDeCasa,
    // Viajes redondos (obrador ↔ obra): base del combustible.
    viajesRedondos,
    diasCorridos,
    fechaInicio: conFecha ? primerDia : null,
    fechaFin: conFecha ? ultimoTrabajo : null,
  };

  if (!conDetalle) return resultado;

  // Completa la última semana con días fuera de la obra.
  while (celdas.length % 7 !== 0) {
    celdas.push({ tipo: 'fin', texto: '', fecha: null });
  }

  // Última estadía: ¿fue una semana suelta o llegó a la 2ª semana?
  const trabajos = celdas.filter((c) => ['ida', 'trabajo', 'vuelta', 'idavuelta'].includes(c.tipo));
  const ultimaCelda = trabajos[trabajos.length - 1];
  const ultimoBloqueEsSuelto =
    seQueda && !jornada.continua && ultimaCelda && ultimaCelda.semana === 1;
  const terminaEnSabado = Boolean(ultimaCelda && ultimaCelda.dia === 6);
  const bloqueCompleto = Boolean(
    ultimaCelda &&
      ultimaCelda.semana === 2 &&
      (ultimaCelda.dia === 5 || ultimaCelda.dia === 6)
  );

  const cronograma = [];

  for (let i = 0; i < celdas.length; i += 7) {
    const semanaCeldas = celdas.slice(i, i + 7);
    const conBloque = semanaCeldas.find((c) => c.bloqueId);
    let etiqueta = '';

    if (seQueda && jornada.continua && conBloque) {
      etiqueta = `Estadía continua · semana ${i / 7 + 1}`;
    } else if (seQueda && conBloque) {
      etiqueta =
        conBloque.bloqueId === bloqueId && ultimoBloqueEsSuelto
          ? terminaEnSabado
            ? 'Semana suelta · vuelta el sábado'
            : 'Semana suelta · modalidad 1'
          : `Estadía · semana ${conBloque.semana} de 2`;
    } else if (!seQueda && semanaCeldas.some((c) => c.dia)) {
      etiqueta = 'Lunes a viernes';
    }

    cronograma.push({ numero: i / 7 + 1, etiqueta, celdas: semanaCeldas });
  }

  let composicion;

  if (seQueda && jornada.continua) {
    composicion = `1 estadía continua de ${cronograma.length} ${
      cronograma.length === 1 ? 'semana' : 'semanas'
    } (ida el primer día, vuelta ${
      terminaEnSabado
        ? 'el sábado, al terminar la obra'
        : `el ${NOMBRES_DIA_SEMANA[ultimaCelda ? ultimaCelda.dia : 5]}, al terminar la obra`
    })`;
  } else if (seQueda) {
    const completos = bloqueCompleto ? bloqueId : bloqueId - 1;
    const partes = [];

    if (completos > 0) {
      partes.push(
        `${completos} ${completos === 1 ? 'estadía' : 'estadías'} de 2 semanas`
      );
    }
    if (ultimoBloqueEsSuelto) {
      partes.push(
        terminaEnSabado
          ? '1 semana suelta de lunes a sábado (vuelven el sábado, sin descanso en el lugar)'
          : '1 semana suelta en modalidad 1 (lunes a viernes, el fin de semana en casa)'
      );
    } else if (ultimaCelda && !bloqueCompleto) {
      partes.push(
        `1 estadía de 2 semanas con la 2ª semana parcial (hasta el ${
          NOMBRES_DIA_SEMANA[ultimaCelda.dia]
        })`
      );
    }

    composicion = partes.join(' + ');
  } else {
    const semanasObra = cronograma.filter((sem) => sem.etiqueta).length;

    composicion = `${semanasObra} ${
      semanasObra === 1 ? 'semana' : 'semanas'
    } de lunes a viernes`;
  }

  return {
    ...resultado,
    semanas: cronograma.length,
    cronograma,
    composicion,
    terminaEnSabado,
  };
};

// Los traslados se hacen siempre dentro del horario de trabajo: tienen que
// caber en las horas del día en que se realizan.
const errorDeCabida = (jornada, modalidad, G, H, horario = HORARIO_POR_DEFECTO) => {
  const hd = horario.horasDia;
  const hdTexto = String(Math.round(hd * 100) / 100).replace('.', ',');

  if (!jornada.seQuedaEnLugar && modalidad === '1') {
    return 2 * G > hd
      ? `El traslado diario (ida y vuelta) no cabe en la jornada de ${hdTexto} hs.`
      : null;
  }

  // El sábado trabajado es un día intermedio: el traslado diario alojamiento
  // ↔ obra tiene que caber en esas horas.
  const horasDiaCorto = jornada.trabajaSabado ? horario.horasSabado : hd;

  if (G + H > hd) {
    return `El día de ida y el de vuelta no alcanzan para viajar y trasladarse al alojamiento dentro de la jornada de ${hdTexto} hs.`;
  }
  if (2 * H > horasDiaCorto) {
    return `El traslado diario alojamiento ↔ obra no cabe en la jornada${
      jornada.trabajaSabado ? ` del sábado (${horario.horasSabado} hs)` : ''
    }.`;
  }

  return null;
};

const LIMITE_DIAS_OBRA = 5000;

// Cálculo completo:
// 1. Horas por operario = potencia × indicador ÷ operarios.
// 2. Días de trabajo: se suman las horas efectivas de cada día del calendario
//    (descontando los viajes de ida, de vuelta y al alojamiento) hasta cubrir
//    las horas por operario.
// 3. Coeficiente de seguridad sobre esos días (siempre hacia arriba).
// 4. Con los días finales se arma el calendario y se cuentan los días de pago.
const calcularPlanObra = (p) => {
  const jornada = JORNADAS_OBRA[p.jornada] || JORNADAS_OBRA.lv;
  const modalidad = jornada.seQuedaEnLugar ? '2' : p.modalidad;

  const horario = p.horario || HORARIO_POR_DEFECTO;
  const errorCabida = errorDeCabida(jornada, modalidad, p.G, p.H, horario);

  if (errorCabida) return { error: errorCabida };

  const horasTotales = p.B * p.D;
  const horasPorOperario = horasTotales / p.C;

  // Jornada con vuelta el sábado: es una posibilidad, no una obligación. Se
  // evalúa el plan con y sin vuelta el sábado y se usa el que convenga
  // (terminar un sábado rinde solo las horas de la mañana, pero ahorra días).
  const variantes =
    jornada.vueltaSabado && p.G + p.H <= horario.horasSabado + 1e-9
      ? [false, true]
      : [true];

  const generar = (n, conDetalle, usarVueltaSabado) =>
    generarPlanObra(
      n,
      jornada,
      modalidad,
      p.G,
      p.H,
      p.fechaInicio,
      conDetalle,
      usarVueltaSabado,
      horario
    );

  const horasMaximas = (n) =>
    Math.max(...variantes.map((v) => generar(n, false, v).horasEfectivas));

  let diasNecesarios = 0;
  let horasPlanBase = 0;

  for (let n = 1; n <= LIMITE_DIAS_OBRA; n++) {
    const horas = horasMaximas(n);

    if (horas + 1e-9 >= horasPorOperario) {
      diasNecesarios = n;
      horasPlanBase = horas;
      break;
    }
  }

  if (!diasNecesarios) {
    return { error: 'El traslado consume todas las horas laborales.' };
  }

  // Prueba de que N es el mínimo: con un día menos no alcanzan las horas.
  const horasUnDiaMenos = diasNecesarios > 1 ? horasMaximas(diasNecesarios - 1) : 0;

  const factorSeguridad = 1 + p.XS / 100;
  const diasConSeguridad = Math.ceil(diasNecesarios * factorSeguridad);
  const diasHombre = diasConSeguridad * p.C;

  // Entre las variantes que cubren las horas se elige la que termina antes en
  // el calendario (menos días corridos): la mano de obra ya se paga igual en
  // todas (solo días efectivos de trabajo), así que terminar antes solo suma
  // beneficios — ahorra viáticos y noches de alojamiento.
  const candidatos = variantes.map((v) => generar(diasConSeguridad, true, v));
  const suficientes = candidatos.filter(
    (c) => c.horasEfectivas + 1e-9 >= horasPorOperario
  );
  const calendario = (suficientes.length ? suficientes : candidatos).reduce(
    (mejor, c) => (c.diasCorridos < mejor.diasCorridos ? c : mejor)
  );

  let costo = null;

  if (Number.isFinite(p.tarifaInstalador)) {
    // Mano de obra: solo los días efectivos de trabajo (ni los de descanso
    // en el lugar). Un sábado trabajado paga el mismo día completo que uno
    // de lunes a viernes.
    const instaladores = p.C * p.tarifaInstalador * calendario.diasTrabajados;
    const supervisor =
      p.supervisor && Number.isFinite(p.tarifaSupervisor)
        ? p.tarifaSupervisor * calendario.diasTrabajados
        : 0;
    const totalMO = instaladores + supervisor;

    // Viáticos y alojamiento: por persona (instaladores + supervisor, si
    // viaja con ellos), para todos los días/noches fuera de casa — incluye
    // los de descanso en el lugar, que no se pagan como mano de obra pero sí
    // generan ese gasto.
    const personas = p.C + (p.supervisor ? 1 : 0);
    const viaticos = Number.isFinite(p.viatico)
      ? personas * p.viatico * calendario.diasFueraDeCasa
      : null;
    const alojamiento = Number.isFinite(p.alojamiento)
      ? personas * p.alojamiento * calendario.nochesFueraDeCasa
      : null;

    // Combustible: 2 × distancia (ida y vuelta) × viajes redondos = km
    // totales del trayecto obrador ↔ obra. Cada vehículo elegido gasta según
    // su propio consumo (km/l) y el precio de su combustible; si viajan N
    // unidades del mismo vehículo, gastan N veces esos litros.
    const kmTotales =
      Number.isFinite(p.distanciaKm) && p.vehiculos && p.vehiculos.length
        ? 2 * p.distanciaKm * calendario.viajesRedondos
        : 0;
    const combustibleDetalle =
      kmTotales > 0
        ? p.vehiculos.map((v) => {
            const litros = (kmTotales / v.kmPorLitro) * v.cantidad;
            return { ...v, litros, costo: litros * v.precioLitroUsd };
          })
        : [];
    const combustible = combustibleDetalle.length
      ? combustibleDetalle.reduce((s, v) => s + v.costo, 0)
      : null;

    const total =
      totalMO + (viaticos || 0) + (alojamiento || 0) + (combustible || 0);

    costo = {
      instaladores,
      supervisor,
      viaticos,
      alojamiento,
      combustible,
      combustibleDetalle,
      kmTotales,
      totalMO,
      total,
      porKwpMO: totalMO / p.B,
      porKwp: total / p.B,
      tarifaInstalador: p.tarifaInstalador,
      tarifaSupervisor: p.supervisor ? p.tarifaSupervisor : null,
      tarifaViatico: Number.isFinite(p.viatico) ? p.viatico : null,
      tarifaAlojamiento: Number.isFinite(p.alojamiento) ? p.alojamiento : null,
      distanciaKm: Number.isFinite(p.distanciaKm) ? p.distanciaKm : null,
      personas,
    };
  }

  return {
    jornada: p.jornada,
    modalidad,
    horasTotales,
    horasPorOperario,
    horasDiarias: horasPlanBase / diasNecesarios,
    horasPlanBase,
    horasUnDiaMenos,
    diasNecesarios,
    diasConSeguridad,
    diasHombre,
    factorSeguridad,
    calendario,
    costo,
    // Solo para la jornada con vuelta el sábado (null en las demás).
    vueltaSabadoDisponible: jornada.vueltaSabado
      ? p.G + p.H <= horario.horasSabado + 1e-9
      : null,
    horario,
  };
};

// Cuándo se viaja de ida y de vuelta según la jornada. Todos los traslados se
// hacen dentro del horario de trabajo y se descuentan de las horas efectivas.
const descripcionViajeBase = (clave, modalidad) => {
  if (clave === 'lv_descanso') {
    return 'Ida el lunes de la 1ª semana y vuelta el viernes de la 2ª semana, dentro del horario de 8 a 17 hs. El sábado y el domingo de la 1ª semana descansan en el lugar. Si la obra dura más, el ciclo se repite.';
  }

  if (clave === 'lv_sab') {
    return 'Ida el lunes de la 1ª semana y vuelta el viernes de la 2ª semana, dentro del horario de 8 a 17 hs. El sábado de la 1ª semana trabajan de 8 a 13 hs y el domingo descansan en el lugar. Si la obra dura más, el ciclo se repite.';
  }

  if (clave === 'lv_sab_continua') {
    return 'Ida el primer día (lunes a viernes, dentro del horario de 8 a 17 hs) y vuelta recién cuando termina la obra, sin cortes de 2 semanas. Trabajan de lunes a viernes y también los sábados de 8 a 13 hs; los domingos descansan en el lugar. Si la obra termina un sábado, vuelven ese mismo día solo si el viaje entra en las 5 hs; si no, el último día de trabajo es el viernes o el lunes siguiente.';
  }

  if (clave === 'lv_sab_vuelta_sab') {
    return 'Ida el lunes de la 1ª semana y vuelta el viernes de la 2ª semana, dentro del horario de 8 a 17 hs. El sábado de la 1ª semana trabajan de 8 a 13 hs y el domingo descansan en el lugar. Si la obra termina un sábado, vuelven ese mismo sábado (dentro de las 5 hs de 8 a 13) en lugar de esperar al lunes. Si la obra dura más, el ciclo se repite.';
  }

  return modalidad === '1'
    ? 'Ida y vuelta todos los días, dentro del horario de 8 a 17 hs.'
    : 'Ida el lunes y vuelta el viernes, dentro del horario de 8 a 17 hs. Cada día se viaja entre el alojamiento y la obra. Sábado y domingo en casa.';
};

const descripcionViaje = (clave, modalidad, horario) =>
  aplicarHorario(descripcionViajeBase(clave, modalidad), horario);

const TIPOS_CRONOGRAMA = {
  ida: { color: '#4fc3f7', leyenda: 'Ida a la obra' },
  vuelta: { color: '#9b7bff', leyenda: 'Vuelta a casa' },
  idavuelta: { color: '#4fc3f7', leyenda: 'Ida y vuelta' },
  trabajo: { color: '#95de1d', leyenda: 'Trabajo' },
  descanso: { color: '#ffc933', leyenda: 'Descanso en el lugar' },
  casa: { color: '#8fa6a9', leyenda: 'En casa' },
  fin: { color: '#3b5d65', leyenda: 'Fuera de la obra' },
};

// Semanas de la jornada, día por día (lunes a domingo). G es el traslado
// empresa ↔ obra de ese día: si deja menos de 1 hora de trabajo (más de 7 hs
// en una jornada de 8), el viaje consume casi toda la jornada y se muestra
// solo "Viaje", sin sumarle "+ trabajo".
const cronogramaJornadaBase = (clave, modalidad, G, horasDia) => {
  const viajeLargo = Number.isFinite(Number(G)) && Number(G) > horasDia - 1;
  const c = (tipo, texto) => ({ tipo, texto });
  const trabajo = c('trabajo', 'Trabajo');
  const casa = c('casa', 'En casa');
  const ida = c('ida', viajeLargo ? 'Viaje' : 'Ida + trabajo');
  const vuelta = c('vuelta', viajeLargo ? 'Viaje' : 'Trabajo + vuelta a casa');

  if (clave === 'lv_descanso') {
    return [
      [
        ida,
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        c('descanso', 'Descanso en el lugar'),
        c('descanso', 'Descanso en el lugar'),
      ],
      [trabajo, trabajo, trabajo, trabajo, vuelta, casa, casa],
    ];
  }

  if (clave === 'lv_sab') {
    return [
      [
        ida,
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        c('trabajo', 'Trabajo 8 a 13 hs'),
        c('descanso', 'Descanso en el lugar'),
      ],
      [trabajo, trabajo, trabajo, trabajo, vuelta, casa, casa],
    ];
  }

  if (clave === 'lv_sab_continua') {
    const sabado = c('trabajo', 'Trabajo 8 a 13 hs');
    const domingo = c('descanso', 'Descanso en el lugar');

    return [
      [ida, trabajo, trabajo, trabajo, trabajo, sabado, domingo],
      [
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        c('vuelta', viajeLargo ? 'Si la obra termina: viaje' : 'Si termina: trabajo + vuelta'),
        c('vuelta', viajeLargo ? 'Si la obra termina: viaje' : 'Si termina: trabajo 8 a 13 hs + vuelta'),
        domingo,
      ],
      [
        c('trabajo', 'Y así hasta terminar'),
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        sabado,
        domingo,
      ],
    ];
  }

  if (clave === 'lv_sab_vuelta_sab') {
    return [
      [
        ida,
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        c('trabajo', 'Trabajo 8 a 13 hs'),
        c('descanso', 'Descanso en el lugar'),
      ],
      [
        trabajo,
        trabajo,
        trabajo,
        trabajo,
        vuelta,
        c(
          'vuelta',
          viajeLargo
            ? 'Si la obra termina: viaje'
            : 'Si la obra termina: trabajo 8 a 13 hs + vuelta'
        ),
        casa,
      ],
    ];
  }

  if (modalidad === '1') {
    const idaVuelta = c('idavuelta', 'Ida + trabajo + vuelta');

    return [[idaVuelta, idaVuelta, idaVuelta, idaVuelta, idaVuelta, casa, casa]];
  }

  return [[ida, trabajo, trabajo, trabajo, vuelta, casa, casa]];
};

const cronogramaJornada = (clave, modalidad, G, horario = HORARIO_POR_DEFECTO) =>
  cronogramaJornadaBase(clave, modalidad, G, horario.horasDia).map((semana) =>
    semana.map((c) => ({ ...c, texto: aplicarHorario(c.texto, horario) }))
  );

const formatFechaCorta = (fecha) =>
  fecha
    ? fecha.toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      })
    : '—';

// ── Informe imprimible de la estimación (PDF) ──
const NOMBRES_CORTOS_JORNADA = {
  lv: 'Lunes a viernes, 8 a 17 hs',
  lv_descanso: 'L–V 8 a 17 hs · estadía de 2 semanas, descanso en el lugar',
  lv_sab: 'L–V 8 a 17 hs + sábado 8 a 13 hs · estadía de 2 semanas',
  lv_sab_vuelta_sab:
    'L–V 8 a 17 hs + sábado 8 a 13 hs · estadía de 2 semanas, vuelta el sábado al finalizar',
  lv_sab_continua:
    'L–V 8 a 17 hs + sábado 8 a 13 hs · estadía continua en la obra, vuelta al finalizar',
};

// Resumen breve de cuándo se viaja (el detalle está en el calendario).
const viajeResumen = (r) => {
  if (r.jornada === 'lv') {
    return String(r.modalidad) === '1'
      ? 'Ida y vuelta todos los días, dentro del horario de 8 a 17 hs.'
      : 'Ida el lunes y vuelta el viernes; a diario se viaja entre el alojamiento y la obra.';
  }

  if (r.jornada === 'lv_sab_continua') {
    return 'Ida el primer día y vuelta recién al finalizar la obra, sin cortes. Se trabaja también los sábados; los domingos se descansa en el lugar.';
  }

  return `Ida el lunes y vuelta el viernes de la 2ª semana${
    r.jornada === 'lv_sab_vuelta_sab'
      ? ' (o el sábado, si la obra termina ese día)'
      : ''
  }. Fines de semana en el lugar, dentro de cada estadía.`;
};

const construirHtmlInforme = (r) => {
  const esc = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

  const num = (v, dec = 1) =>
    Number(v || 0).toLocaleString('es-AR', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec,
    });
  const ent = (v) => num(v, 0);
  const usd = (v) => `USD ${ent(v)}`;

  const jornada = JORNADAS_OBRA[r.jornada] || JORNADAS_OBRA.lv;
  const cal = r.calendario;
  const costo = r.costo;
  const unidad = jornada.trabajaSabado ? 'días de trabajo' : 'días hábiles';
  const fecha = new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const plural = (n, uno, varios) => (Number(n) === 1 ? uno : varios);

  // ── Datos del proyecto ──
  const hechos = [
    ['Potencia', `${num(r.potencia, 2)} kWp`],
    ...(r.tipoClienteRef && r.tipoClienteRef !== 'Todos los clientes'
      ? [['Tipo de cliente', r.tipoClienteRef]]
      : []),
    ...(r.implantacionRef && r.implantacionRef !== 'Todas las implantaciones'
      ? [['Implantación', r.implantacionRef]]
      : []),
    ...(r.estructuraRef && r.estructuraRef !== 'Todas las estructuras'
      ? [['Estructura', r.estructuraRef]]
      : []),
    ['Indicador de mano de obra', `${num(r.indicador, 2)} hs MO/kWp`],
    ['Coeficiente de seguridad', `${num(r.seguridad, 0)}%`],
    [
      'Jornada',
      aplicarHorario(NOMBRES_CORTOS_JORNADA[r.jornada] || jornada.label, r.horario),
    ],
    [
      'Horario de trabajo',
      `${r.horario.textoLV}${
        jornada.trabajaSabado ? ` · sábado ${r.horario.textoSab}` : ''
      } · ${num(r.horario.horasDia, 1)} hs efectivas por día`,
    ],
    [
      'Traslados',
      String(r.modalidad) === '1'
        ? `${num(r.trasladoEmpresa, 1)} hs por tramo`
        : `${num(r.trasladoEmpresa, 1)} hs empresa ↔ obra · ${num(
            r.trasladoAlojamiento,
            1
          )} hs alojamiento ↔ obra`,
    ],
  ];

  // Los datos se acomodan solos en filas y se estiran para no dejar huecos.
  const hechosHtml = hechos
    .map(
      ([l, v]) =>
        `<div class="hecho${l === 'Jornada' ? ' j' : ''}${
          l === 'Traslados' ? ' t' : ''
        }"><div class="l">${esc(l)}</div><div class="v">${esc(v)}</div></div>`
    )
    .join('');

  // ── Pasos del cálculo del plazo ──
  const sinMargen = Number(r.seguridad) === 0;
  const pasos = [
    [
      'Horas de mano de obra',
      `${num(r.horasTotales, 1)} hs`,
      `${num(r.potencia, 2)} kWp × ${num(r.indicador, 2)} hs MO/kWp`,
    ],
    [
      'Horas por operario',
      `${num(r.horasPorOperario, 1)} hs`,
      `${num(r.horasTotales, 1)} hs ÷ ${ent(r.operarios)} ${plural(
        r.operarios,
        'operario',
        'operarios'
      )}`,
    ],
    [
      'Días necesarios',
      `${ent(r.diasNecesarios)} ${plural(r.diasNecesarios, 'día', 'días')}`,
      `En ${ent(r.diasNecesarios)} días se acumulan ${num(
        r.horasPlanBase,
        1
      )} hs efectivas${
        r.diasNecesarios > 1
          ? `; con ${ent(r.diasNecesarios - 1)}, ${num(r.horasUnDiaMenos, 1)} hs (no alcanza)`
          : ''
      }`,
    ],
    [
      sinMargen ? 'Plazo final' : 'Con margen de seguridad',
      `${ent(r.diasConSeguridad)} ${plural(r.diasConSeguridad, 'día', 'días')}`,
      sinMargen
        ? `${ent(r.diasHombre)} días-hombre`
        : `+${num(r.seguridad, 0)}% · ${ent(r.diasHombre)} días-hombre`,
    ],
  ];

  // ── Calendario ──
  const tiposUsados = [
    ...new Set(cal.cronograma.flatMap((sem) => sem.celdas.map((c) => c.tipo))),
  ].filter((t) => t !== 'fin');

  const filasCalendario = cal.cronograma
    .map((sem) => {
      const celdas = sem.celdas
        .map((c) => {
          if (c.tipo === 'fin') return '<td class="vacia"></td>';

          const color = TIPOS_CRONOGRAMA[c.tipo].color;
          const dia = c.fecha
            ? `<span class="fd">${c.fecha.getDate()}/${c.fecha.getMonth() + 1}</span>`
            : '';

          return `<td style="background:${color}22;border:1px solid ${color}70">${dia}${esc(
            c.texto
          )}</td>`;
        })
        .join('');

      return `<tr><td class="sem"><b>Semana ${sem.numero}</b><span>${esc(
        sem.etiqueta
      )}</span></td>${celdas}</tr>`;
    })
    .join('');

  const leyenda = tiposUsados
    .map(
      (t) =>
        `<span><i style="background:${TIPOS_CRONOGRAMA[t].color}"></i>${TIPOS_CRONOGRAMA[t].leyenda}</span>`
    )
    .join('');

  // ── Costo ──
  // "Días fuera de casa" (base de los viáticos) se compone de los días
  // efectivos de trabajo (los únicos que se pagan como mano de obra) más los
  // de descanso en el lugar (no se pagan, pero sí generan gasto de viáticos).
  const segmentos = [
    ['Días de trabajo', cal.diasTrabajados, '#95de1d'],
    ['Descanso en el lugar (sin cobrar)', cal.diasDescansoEnLugar, '#ffc933'],
  ].filter((seg) => seg[1] > 0);

  const barraPago = segmentos
    .map(
      (seg) =>
        `<div style="flex:${seg[1]};background:${seg[2]}" title="${seg[0]}"></div>`
    )
    .join('');

  const detallePago = segmentos
    .map(
      (seg) =>
        `<div><i style="background:${seg[2]}"></i><span>${seg[0]}</span><b>${ent(seg[1])}</b></div>`
    )
    .join('');

  const fila = (nombre, detalle, importe, clase) =>
    `<div class="fila${clase ? ' ' + clase : ''}"><div class="f-nombre">${esc(
      nombre
    )}</div><div class="f-det">${esc(detalle)}</div><div class="f-imp">${importe}</div></div>`;

  const seccionCosto = costo
    ? `
    <section class="sec costo">
      <div class="sec-t">Costo estimado</div>

      <div class="caja">
        ${fila(
          'Instaladores',
          `${ent(r.operarios)} ${plural(r.operarios, 'persona', 'personas')} × ${usd(
            costo.tarifaInstalador
          )} por día × ${ent(cal.diasTrabajados)} días de trabajo`,
          usd(costo.instaladores)
        )}
        ${fila(
          'Supervisor',
          r.conSupervisor
            ? `1 persona × ${usd(costo.tarifaSupervisor)} por día × ${ent(
                cal.diasTrabajados
              )} días de trabajo`
            : 'No incluido',
          r.conSupervisor ? usd(costo.supervisor) : '—'
        )}
        ${
          costo.viaticos !== null
            ? fila(
                'Viáticos',
                `${ent(costo.personas)} ${plural(
                  costo.personas,
                  'persona',
                  'personas'
                )} × ${usd(costo.tarifaViatico)} por día × ${ent(
                  cal.diasFueraDeCasa
                )} días fuera de casa`,
                usd(costo.viaticos)
              )
            : ''
        }
        ${
          costo.alojamiento !== null
            ? fila(
                'Alojamiento',
                `${ent(costo.personas)} ${plural(
                  costo.personas,
                  'persona',
                  'personas'
                )} × ${usd(costo.tarifaAlojamiento)} por noche × ${ent(
                  cal.nochesFueraDeCasa
                )} noches`,
                usd(costo.alojamiento)
              )
            : ''
        }
        ${
          costo.combustible !== null
            ? fila(
                'Combustible',
                `${costo.combustibleDetalle.length} ${plural(
                  costo.combustibleDetalle.length,
                  'vehículo',
                  'vehículos'
                )} × ${ent(costo.kmTotales)} km totales`,
                usd(costo.combustible)
              )
            : ''
        }

        ${fila('Total estimado', '', usd(costo.total), 'total')}

        ${fila(
          'Costo por kWp',
          `${usd(costo.total)} ÷ ${num(r.potencia, 2)} kWp`,
          `${usd(costo.porKwp)} / kWp`
        )}
      </div>

      ${
        segmentos.length > 1
          ? `<div class="pago">
        <div class="pago-t">De dónde salen los <b>${ent(
          cal.diasFueraDeCasa
        )} días fuera de casa</b> (base de los viáticos)</div>
        <div class="barra">${barraPago}</div>
        <div class="pago-l">${detallePago}</div>
      </div>`
          : ''
      }
    </section>`
    : `
    <section class="sec costo">
      <div class="sec-t">Costo estimado</div>
      <div class="aviso">No se calculó el costo: falta ingresar el valor de mano de obra por día en la calculadora.</div>
    </section>`;

  const incluye = costo
    ? `Mano de obra ${
        r.conSupervisor ? 'de instaladores y supervisor' : 'de instaladores'
      }: solo los ${ent(cal.diasTrabajados)} días efectivos de trabajo (los de descanso en el lugar no se pagan).${
        costo.viaticos !== null ||
        costo.alojamiento !== null ||
        costo.combustible !== null
          ? ` Incluye también ${[
              costo.viaticos !== null ? 'viáticos' : '',
              costo.alojamiento !== null ? 'alojamiento' : '',
              costo.combustible !== null ? 'combustible' : '',
            ]
              .filter(Boolean)
              .join(' y ')}.`
          : ' No incluye materiales, viáticos, alojamiento ni combustible.'
      }`
    : 'Plazo de ejecución estimado.';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Estimación de obra - ${esc(r.nombre)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; }
    body {
      font-family: Inter, "Segoe UI", Arial, sans-serif;
      color: #243238;
      font-size: 10.5px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    b, strong { color: #173f44; }

    .top {
      position: relative; overflow: hidden;
      background: #173f44; color: #fff; border-radius: 14px;
      padding: 18px 22px 17px; margin-bottom: 12px;
      display: grid; grid-template-columns: 1fr auto; gap: 16px; align-items: end;
    }
    .top::after {
      content: ""; position: absolute; top: -50px; right: -30px;
      width: 240px; height: 170px; background: rgba(255,255,255,.06);
      transform: rotate(-16deg); border-radius: 28px;
    }
    .top > * { position: relative; z-index: 1; }
    .brand { color: #9be21b; font-weight: 800; letter-spacing: .24em; font-size: 17px; margin-bottom: 11px; }
    .top h1 { margin: 0; font-size: 19px; font-weight: 750; line-height: 1.15; }
    .top .sub { color: #c5d6d8; font-size: 10px; margin-top: 3px; }
    .meta { text-align: right; color: #c5d6d8; font-size: 10px; }
    .meta strong { display: block; color: #fff; font-size: 12.5px; }

    .kpis { display: grid; grid-template-columns: 1.55fr 1fr 1fr; gap: 10px; }
    .kpi { border: 1px solid #dfe8e7; border-radius: 12px; padding: 13px 15px; }
    .kpi.main { background: #f2f8e8; border-color: #d7e9ba; border-left: 6px solid #9be21b; }
    .lab { font-size: 8px; font-weight: 800; letter-spacing: .11em; text-transform: uppercase; color: #56706b; margin-bottom: 4px; }
    .val { font-size: 25px; font-weight: 800; color: #173f44; line-height: 1.1; letter-spacing: -.01em; }
    .val small { font-size: 12px; font-weight: 700; color: #56706b; letter-spacing: 0; }
    .kpi .s { font-size: 9.5px; color: #647572; margin-top: 5px; line-height: 1.4; }
    .kpi .s b { color: #173f44; }

    .sec { margin-top: 15px; break-inside: avoid; }
    .sec-t {
      display: flex; align-items: center; gap: 7px; margin-bottom: 8px;
      font-size: 9px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; color: #173f44;
    }
    .sec-t::before { content: ""; width: 7px; height: 7px; border-radius: 2px; background: #9be21b; }
    .nota { color: #647572; font-size: 9px; margin-top: 6px; line-height: 1.45; }

    .hechos { display: flex; flex-wrap: wrap; gap: 1px; background: #e6eeed; border: 1px solid #e6eeed; border-radius: 12px; overflow: hidden; }
    .hecho { background: #fff; padding: 8px 12px; flex: 1 1 22%; min-width: 0; }
    .hecho.j { flex: 2.4 1 45%; }
    .hecho.t { flex: 1 1 100%; }
    .hecho .l { font-size: 7.5px; text-transform: uppercase; letter-spacing: .07em; color: #72817e; }
    .hecho .v { font-weight: 700; color: #173f44; font-size: 10px; line-height: 1.3; }

    .pasos { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #dfe8e7; border-radius: 12px; overflow: hidden; }
    .paso { padding: 11px 12px; border-right: 1px solid #eaf0ef; }
    .paso:last-child { border-right: none; background: #f7faf3; }
    .paso .n { color: #8fcf18; font-size: 8px; font-weight: 800; }
    .paso .t { font-size: 8.5px; color: #647572; margin: 1px 0 3px; }
    .paso .v { font-size: 17px; font-weight: 800; color: #173f44; line-height: 1.1; }
    .paso .d { font-size: 8.3px; color: #72817e; margin-top: 4px; line-height: 1.35; }

    .cal { width: 100%; border-collapse: separate; border-spacing: 3px; table-layout: fixed; }
    .cal th { font-size: 8px; color: #72817e; font-weight: 700; padding-bottom: 2px; }
    .cal td { font-size: 8px; line-height: 1.2; text-align: center; padding: 4px 3px; border-radius: 6px; color: #243238; height: 34px; vertical-align: middle; }
    .cal td.vacia { border: 1px dashed #e3eaea; }
    .cal td.sem { text-align: left; width: 82px; padding-left: 0; color: #647572; }
    .cal td.sem b { display: block; font-size: 8px; }
    .cal td.sem span { display: block; font-size: 7px; line-height: 1.2; }
    .cal tr { break-inside: avoid; }
    .fd { display: block; font-size: 7px; color: #72817e; }
    .leyenda { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 8px; font-size: 8.5px; color: #647572; }
    .leyenda i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }

    .caja { border: 1px solid #dfe8e7; border-radius: 12px; overflow: hidden; }
    .fila { display: grid; grid-template-columns: 135px 1fr auto; gap: 14px; align-items: center; padding: 11px 15px; border-bottom: 1px solid #eaf0ef; }
    .fila:last-child { border-bottom: none; }
    .f-nombre { font-weight: 700; color: #173f44; }
    .f-det { color: #647572; font-size: 9.5px; }
    .f-imp { font-weight: 800; color: #173f44; font-size: 12px; text-align: right; white-space: nowrap; }
    .fila.total { background: #173f44; }
    .fila.total .f-nombre { color: #fff; font-size: 12.5px; white-space: nowrap; }
    .fila.total .f-imp { font-size: 15px; }
    .fila.total .f-imp { color: #9be21b; }

    .pago { margin-top: 12px; border: 1px solid #dfe8e7; border-radius: 12px; padding: 12px 15px; }
    .pago-t { color: #647572; font-size: 9.5px; margin-bottom: 7px; }
    .barra { display: flex; gap: 2px; height: 9px; border-radius: 5px; overflow: hidden; }
    .pago-l { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 8px; font-size: 9px; color: #647572; }
    .pago-l div { display: flex; align-items: center; gap: 5px; }
    .pago-l i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }
    .pago-l b { margin-left: 2px; }

    .aviso { border: 1px dashed #cfdcdb; border-radius: 12px; padding: 14px 16px; color: #647572; }

    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .bloque { border: 1px solid #dfe8e7; border-radius: 12px; padding: 11px 14px; font-size: 9.5px; color: #4d615f; }
    .bloque .lab { margin-bottom: 3px; }
    .consideracion { margin-top: 10px; border-left: 3px solid #9be21b; background: #f7f9f9; padding: 9px 12px; font-size: 8.8px; color: #596b68; line-height: 1.5; }

    .pie { margin-top: 14px; padding-top: 8px; border-top: 1px solid #dfe8e7; display: flex; justify-content: space-between; align-items: flex-end; font-size: 8px; color: #70807d; }
    .pie .marca { color: #78b409; font-weight: 800; letter-spacing: .1em; }
  </style>
</head>

<body>
  <main>
    <header class="top">
      <div>
        <div class="brand">ECOVATIO</div>
        <h1>Estimación de obra fotovoltaica</h1>
        <div class="sub">Duración y costo de mano de obra · para planificación y cotización</div>
      </div>
      <div class="meta">
        <strong>${esc(r.nombre)}</strong>
        ${esc(r.lugar)}<br />
        Generado el ${fecha}
      </div>
    </header>

    <section class="kpis">
      <div class="kpi main">
        <div class="lab">Plazo de ejecución</div>
        <div class="val">${ent(r.diasConSeguridad)} <small>${unidad}</small></div>
        <div class="s"><b>${ent(cal.diasCorridos)} días corridos</b> · ${ent(cal.semanas)} ${plural(
    cal.semanas,
    'semana',
    'semanas'
  )}${
    cal.fechaInicio
      ? `<br />${formatFechaCorta(cal.fechaInicio)} → ${formatFechaCorta(cal.fechaFin)}`
      : ''
  }</div>
      </div>

      <div class="kpi">
        <div class="lab">Mano de obra</div>
        <div class="val">${costo ? usd(costo.total) : '—'}</div>
        <div class="s">${
          costo ? `<b>${usd(costo.porKwp)}</b> por kWp` : 'Sin valor de MO ingresado'
        }</div>
      </div>

      <div class="kpi">
        <div class="lab">Cuadrilla</div>
        <div class="val">${ent(r.operarios)} <small>${plural(
    r.operarios,
    'operario',
    'operarios'
  )}</small></div>
        <div class="s">${
          r.conSupervisor ? '+ 1 supervisor' : 'Sin supervisor'
        }<br /><b>${ent(r.diasHombre)}</b> días-hombre</div>
      </div>
    </section>

    <section class="sec">
      <div class="sec-t">El proyecto</div>
      <div class="hechos">
        ${hechosHtml}
      </div>
    </section>

    <section class="sec">
      <div class="sec-t">Cómo se calculó el plazo</div>
      <div class="pasos">
        ${pasos
          .map(
            ([t, v, d], i) => `
        <div class="paso">
          <div class="n">0${i + 1}</div>
          <div class="t">${esc(t)}</div>
          <div class="v">${esc(v)}</div>
          <div class="d">${esc(d)}</div>
        </div>`
          )
          .join('')}
      </div>
      <div class="nota">Las horas efectivas descuentan el tiempo de viaje (ida, vuelta y traslado diario al alojamiento), que se hace dentro del horario de trabajo.${
        cal.diasSoloViaje > 0
          ? ` ${cal.diasSoloViaje} de los ${ent(r.diasConSeguridad)} días son de solo viaje, sin horas efectivas de trabajo.`
          : ''
      }</div>
    </section>

    ${seccionCosto}

    <section class="sec">
      <div class="dos">
        <div class="bloque">
          <div class="lab">Incluye</div>
          ${esc(incluye)}
        </div>
        <div class="bloque">
          <div class="lab">No incluye</div>
          Materiales, alojamiento, viáticos ni gastos de traslado.
        </div>
      </div>
    </section>

    <section class="sec">
      <div class="sec-t">Cómo se compone la obra</div>
      <div class="nota" style="margin:0 0 7px">${esc(cal.composicion)}. ${esc(
    aplicarHorario(viajeResumen(r), r.horario)
  )}</div>
      <table class="cal">
        <thead>
          <tr><th></th><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th><th>Dom</th></tr>
        </thead>
        <tbody>${filasCalendario}</tbody>
      </table>
      <div class="leyenda">${leyenda}</div>
    </section>

    <div class="consideracion">
      <strong>Consideración comercial:</strong> estimación basada en indicadores históricos de obras
      fotovoltaicas ejecutadas y en las condiciones ingresadas. El plazo puede variar por condiciones
      del sitio, clima, accesos, disponibilidad de materiales, interferencias con terceros o cambios
      en el alcance.
    </div>

    <footer class="pie">
      <div>Uso interno · Áreas Comercial, Ingeniería y Operaciones<br />Documento generado desde Soltrack.</div>
      <div class="marca">ECOVATIO</div>
    </footer>
  </main>

  <script>
    window.onload = function () {
      window.setTimeout(function () { window.print(); }, 300);
    };
  </script>
</body>
</html>`;
};

// Cronograma semanal: filas = semanas, columnas = lunes a domingo.
// `semanas` = [{ etiqueta?, celdas: [{ tipo, texto, fecha? }] }]
function CronogramaSemanas({ semanas }) {
  const dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const conEtiquetas = semanas.some((sem) => sem.etiqueta);
  const conNumeros = semanas.length > 1;
  const columnaIzquierda = conEtiquetas ? '118px' : '58px';
  const tiposUsados = [
    ...new Set(semanas.flatMap((sem) => sem.celdas.map((c) => c.tipo))),
  ].filter((tipo) => tipo !== 'fin');

  return (
    <>
      <div style={{ overflowX: 'auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: conNumeros
              ? `${columnaIzquierda} repeat(7, minmax(64px, 1fr))`
              : 'repeat(7, minmax(64px, 1fr))',
            gap: 4,
            minWidth: 520,
          }}
        >
          {conNumeros && <div />}
          {dias.map((d) => (
            <div
              key={d}
              style={{
                textAlign: 'center',
                fontSize: 10,
                color: '#8fa6a9',
                fontWeight: 700,
              }}
            >
              {d}
            </div>
          ))}

          {semanas.map((sem, i) => (
            <React.Fragment key={i}>
              {conNumeros && (
                <div
                  style={{
                    fontSize: 10,
                    color: '#b9c7c9',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    lineHeight: 1.3,
                  }}
                >
                  <strong style={{ color: '#d5dfe0' }}>Semana {i + 1}</strong>
                  {sem.etiqueta && <span>{sem.etiqueta}</span>}
                </div>
              )}

              {sem.celdas.map((celda, j) => {
                const { color } = TIPOS_CRONOGRAMA[celda.tipo];
                const vacia = celda.tipo === 'fin';

                return (
                  <div
                    key={j}
                    style={{
                      background: vacia ? 'transparent' : `${color}22`,
                      border: vacia ? '1px dashed #2c5059' : `1px solid ${color}66`,
                      borderRadius: 6,
                      padding: '4px 3px',
                      fontSize: 10,
                      lineHeight: 1.25,
                      textAlign: 'center',
                      color: '#e3eaea',
                      minHeight: 44,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 2,
                    }}
                  >
                    {celda.fecha && (
                      <span style={{ fontSize: 9, color: '#b9c7c9' }}>
                        {celda.fecha.getDate()}/{celda.fecha.getMonth() + 1}
                      </span>
                    )}
                    {celda.texto}
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          marginTop: 10,
          fontSize: 11,
          color: '#b9c7c9',
        }}
      >
        {tiposUsados.map((tipo) => (
          <span key={tipo} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: TIPOS_CRONOGRAMA[tipo].color,
              }}
            />
            {TIPOS_CRONOGRAMA[tipo].leyenda}
          </span>
        ))}
      </div>
    </>
  );
}

// Filtro desplegable con selección múltiple. Lista vacía = "todos".
function MultiSelectFilter({
  allLabel,
  options,
  selected,
  onChange,
  align = 'left',
  minWidth = 170,
  searchable = false,
}) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const opcionesVisibles = searchable
    ? options.filter((o) => normalizeKey(o).includes(normalizeKey(query)))
    : options;

  useEffect(() => {
    if (!open) return undefined;

    const cerrarAlClickearAfuera = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };

    document.addEventListener('mousedown', cerrarAlClickearAfuera);
    return () =>
      document.removeEventListener('mousedown', cerrarAlClickearAfuera);
  }, [open]);

  const toggle = (opcion) =>
    onChange(
      selected.includes(opcion)
        ? selected.filter((item) => item !== opcion)
        : [...selected, opcion]
    );

  const resumen =
    selected.length === 0
      ? allLabel
      : selected.length === 1
      ? selected[0]
      : `${selected.length} seleccionados`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setQuery('');
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        style={{ minWidth }}
        className={cx(
          'flex h-8 items-center justify-between gap-3 truncate rounded-md border px-2.5 text-left text-sm shadow-xs outline-hidden transition-all',
          'bg-white dark:bg-gray-950',
          'text-gray-900 dark:text-gray-50',
          'hover:bg-gray-50 dark:hover:bg-gray-950/50',
          selected.length > 0
            ? 'border-amber-500 text-amber-600 dark:border-amber-500 dark:text-amber-500'
            : 'border-gray-300 dark:border-gray-800',
        )}
        title="Seleccionar una o varias opciones"
      >
        <span className="truncate">{resumen}</span>
        <span className="text-gray-400 dark:text-gray-600">▾</span>
      </button>

      {open && (
        <div
          style={{ minWidth: Math.max(minWidth, 230) }}
          className={cx(
            'absolute top-[calc(100%+6px)] z-50 max-h-80 overflow-y-auto rounded-md border p-2 shadow-lg',
            'border-gray-300 bg-white dark:border-gray-800 dark:bg-gray-950',
            align === 'right' ? 'right-0' : 'left-0',
          )}
        >
          <label className="mb-1 flex cursor-pointer items-center gap-2 border-b border-gray-200 px-2 py-1.5 text-sm dark:border-gray-800">
            <Checkbox
              checked={selected.length === 0}
              onCheckedChange={() => onChange([])}
            />
            <span className="text-gray-900 dark:text-gray-50">{allLabel}</span>
          </label>

          {searchable && (
            <Input
              autoFocus
              placeholder="Buscar..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="my-1.5"
            />
          )}

          {opcionesVisibles.map((opcion) => (
            <label
              key={opcion}
              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-gray-50 dark:hover:bg-gray-900"
            >
              <Checkbox
                checked={selected.includes(opcion)}
                onCheckedChange={() => toggle(opcion)}
              />
              <span className="text-gray-900 dark:text-gray-50">{opcion}</span>
            </label>
          ))}

          {opcionesVisibles.length === 0 && (
            <div className="p-2 text-sm text-gray-500 dark:text-gray-500">
              Sin opciones disponibles.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [potenciaInstalada, setPotenciaInstalada] = useState([]);
const [aniosPotencia, setAniosPotencia] = useState([]);
const [anioPotenciaSeleccionado, setAnioPotenciaSeleccionado] = useState('');
const [loadingPotencia, setLoadingPotencia] = useState(false);
const [errorPotencia, setErrorPotencia] = useState(null);
const [lastUpdatePotencia, setLastUpdatePotencia] = useState(null);
const [vistaPotencia, setVistaPotencia] = useState(
  VISTA_POTENCIA_POR_OBRA
);
const [personalOperaciones, setPersonalOperaciones] = useState({
  resumen: null,
  actuales: [],
  bajas: [],
  bajas_historicas: [],
  dotacion_mensual: [],
});

const [comparativaMO, setComparativaMO] = useState([]);
const [loadingComparativaMO, setLoadingComparativaMO] = useState(false);
const [errorComparativaMO, setErrorComparativaMO] = useState(null);
const [lastUpdateComparativaMO, setLastUpdateComparativaMO] = useState(null);
const [busquedaComparativaMO, setBusquedaComparativaMO] = useState('');
const [obrasExcluidasComparativaMO, setObrasExcluidasComparativaMO] =
  useState([]);

const [refComparativaMO, setRefComparativaMO] = useState('presupuesto');
const [ordenMO, setOrdenMO] = useState({ campo: 'fecha_input', dir: 'desc' });
const [ordenGraficoMO, setOrdenGraficoMO] = useState('desvio');
const [metricaMO, setMetricaMO] = useState('usd');


  const [fechaDesdeComparativaMO, setFechaDesdeComparativaMO] = useState('');
const [fechaHastaComparativaMO, setFechaHastaComparativaMO] = useState('');
const [rangoPotenciaComparativaMO, setRangoPotenciaComparativaMO] = useState(
  []
);

const [loadingPersonal, setLoadingPersonal] = useState(false);
const [errorPersonal, setErrorPersonal] = useState(null);
const [lastUpdatePersonal, setLastUpdatePersonal] = useState(null);
const [anioPersonalSeleccionado, setAnioPersonalSeleccionado] = useState(
  PERSONAL_TODOS_LOS_MESES
);
const [anioTablaPersonalSeleccionado, setAnioTablaPersonalSeleccionado] =
  useState(PERSONAL_TODOS_LOS_ANIOS);
  const [tabActiva, setTabActiva] = useState(tabDesdeHash);
  useEffect(() => {
    const nuevo = `#/${tabActiva}`;
    if (window.location.hash !== nuevo) window.location.hash = nuevo;
    window.scrollTo(0, 0);
  }, [tabActiva]);
  // Cambio de sección con una breve animación de salida; la nueva sección
  // entra con otra (ver `main` en globals.css).
  const [saliendo, setSaliendo] = useState(false);
  const irA = (id) => {
    if (saliendo || id === tabActiva) return;
    setSaliendo(true);
    window.setTimeout(() => {
      setTabActiva(id);
      setSaliendo(false);
    }, 170);
  };
  useEffect(() => {
    const alCambiarHash = () => setTabActiva(tabDesdeHash());
    window.addEventListener('hashchange', alCambiarHash);
    return () => window.removeEventListener('hashchange', alCambiarHash);
  }, []);
  const [obras, setObras] = useState([]);
  const [proyectosEstado, setProyectosEstado] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [loadingProyectos, setLoadingProyectos] = useState(false);
  const [errorProyectos, setErrorProyectos] = useState(null);
  const [lastUpdateProyectos, setLastUpdateProyectos] = useState(null);
  // Filtros de la tabla de obras: listas de valores elegidos ([] = todos).
  const [filtroEstado, setFiltroEstado] = useState([]);
  const [filtroTipoCliente, setFiltroTipoCliente] = useState([]);
  const [filtroImplantacion, setFiltroImplantacion] = useState([]);
  const [filtroEstructura, setFiltroEstructura] = useState([]);
  const [filtroObras, setFiltroObras] = useState([]);
  const [filtroPotencia, setFiltroPotencia] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [
    filtrosEstadoProyecto,
    setFiltrosEstadoProyecto,
  ] = useState([]);

  const [
    filtrosEstadoTablaProyecto,
    setFiltrosEstadoTablaProyecto,
  ] = useState([]);

// Oculta los proyectos terminados a los que únicamente les falta el Trámite UG
  const [ocultarFaltaUG, setOcultarFaltaUG] = useState(false);
const [busquedaProyecto, setBusquedaProyecto] = useState('');
  const [filtroResponsable, setFiltroResponsable] = useState('');
  // Ventana con el proceso de una etapa de obra: { key, label, proyecto?, avance? }
  const [procesoAbierto, setProcesoAbierto] = useState(null);
  // Proyecto cuya ficha (observaciones + proceso desplegado) está abierta.
  const [proyectoAbierto, setProyectoAbierto] = useState(null);
  const [procesoRows, setProcesoRows] = useState(PROCESO_OBRA_DEFAULT);
  const procesoCargado = useRef(false);
  // Diagrama de flujo de todas las etapas de obra (se abre desde el título "Obra").
  const [diagramaAbierto, setDiagramaAbierto] = useState(false);

  useEffect(() => {
    if (!procesoAbierto && !diagramaAbierto && !proyectoAbierto) return undefined;
    // Se pide a la planilla una sola vez; mientras tanto se muestra el respaldo.
    if (!procesoCargado.current) {
      procesoCargado.current = true;
      fetchJsonp(PROCESO_API_URL, 1)
        .then((json) => {
          if (json?.ok !== false && Array.isArray(json?.data) && json.data.length) {
            setProcesoRows(json.data);
          }
        })
        .catch(() => {});
    }
    const alTeclear = (e) => {
      if (e.key !== 'Escape') return;
      // Primero se cierra el detalle de una etapa; el diagrama queda debajo.
      if (procesoAbierto) setProcesoAbierto(null);
      else if (diagramaAbierto) setDiagramaAbierto(false);
      else setProyectoAbierto(null);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [procesoAbierto, diagramaAbierto, proyectoAbierto]);

  const procesoPorEtapa = useMemo(() => agruparProceso(procesoRows), [procesoRows]);
  const [sortField, setSortField] = useState('fecha_inicio');
  const [sortDir, setSortDir] = useState('desc');   // por defecto: obras más recientes primero
  const [criterioGraficoKwp, setCriterioGraficoKwp] =
  useState('implantacion');
  // Fórmula del gráfico: 'kwp' (pesa la potencia) u 'obras' (cada obra pesa igual).
  const [metricaGrafico, setMetricaGrafico] = useState('kwp');

  // Obra de referencia resaltada al pasar el mouse por una barra de la campana.
  const [refHover, setRefHover] = useState(null);
  // Ventana abierta desde una tarjeta de KPIs: 'activas' | 'hs' | 'capacidad'.
  const [modalKpi, setModalKpi] = useState(null);
  // Gráfico de Hs MO/kWp: 'obras' (por obra) o 'tiempo' (evolución mensual).
  const [vistaHs, setVistaHs] = useState('obras');
  // Orden del gráfico por obra: 'valor' (menor a mayor) o 'fecha' (más recientes primero).
  const [ordenGraficoObras, setOrdenGraficoObras] = useState('valor');
  // Año de la evolución: 'todo' o un año (ej. '2025').
  const [anioHs, setAnioHs] = useState('todo');
  // Tipos de instalación de la evolución (se pueden elegir varios; vacío = todas).
  const [implHs, setImplHs] = useState([]);
  // Rangos de potencia de la evolución (se pueden elegir varios; vacío = todos).
  const [rangoHs, setRangoHs] = useState([]);
  // Gráfico de Hs MO/kWp ampliado a pantalla completa.
  const [hsPantalla, setHsPantalla] = useState(false);
  useEffect(() => {
    if (!hsPantalla) return undefined;
    const alTeclear = (e) => {
      if (e.key === 'Escape') setHsPantalla(false);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [hsPantalla]);
  useEffect(() => {
    if (!modalKpi) return undefined;
    const alTeclear = (e) => {
      if (e.key === 'Escape') setModalKpi(null);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [modalKpi]);
  const [formEstimacion, setFormEstimacion] = useState({
    nombre: '',
    potencia: '',
    operarios: '',
    indicador: '',
    lugar: '',
    modalidad: '1',
    trasladoEmpresa: '',
    trasladoAlojamiento: 'N/A',
    seguridad: '10',
    jornada: 'lv',
    supervisor: 'no',
    tarifaInstalador: '',
    tarifaSupervisor: '',
    viaticoPorDia: '',
    alojamientoPorNoche: '',
    presupuestarCombustible: 'no',
    distanciaKm: '',
    vehiculos: {},
    horarioModo: 'estandar',
    horaInicio: '08:00',
    horaFin: '17:00',
    almuerzo: '1',
    sabInicio: '08:00',
    sabFin: '13:00',
    fechaInicio: '',
    tipoClienteRef: 'Todos los clientes',
    implantacionRef: 'Todas las implantaciones',
    estructuraRef: 'Todas las estructuras',
    potenciaRef: 'Todas las potencias',
  });
  const [resultadoEstimacion, setResultadoEstimacion] = useState(null);
  const [errorEstimacion, setErrorEstimacion] = useState('');
  const [simOperarios, setSimOperarios] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch(APPS_SCRIPT_URL);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.obras?.length) {
        setObras(json.obras.map(normalizarObra));
        setLastUpdate(new Date(json.timestamp).toLocaleString('es-AR'));
        setError(null);
      } else {
        setError('La fuente de datos de obras respondió sin obras.');
      }
    } catch (e) {
      setError('No se pudo conectar con la fuente de datos de obras.');
    } finally {
      setLoading(false);
    }
  };

  const fetchEstadoProyectos = async () => {
    setLoadingProyectos(true);

    try {
      const json = await fetchJsonp(ESTADO_PROYECTOS_API_URL);

      if (json && json.ok === false) {
        throw new Error(json.error || 'La API devolvió ok=false.');
      }

      const rows = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.proyectos)
        ? json.proyectos
        : Array.isArray(json?.rows)
        ? json.rows
        : Array.isArray(json)
        ? json
        : [];

        

      const proyectosNormalizados = rows
        .map(normalizarEstadoProyecto)
        .filter(esProyectoReal);

      setProyectosEstado(proyectosNormalizados);

      setLastUpdateProyectos(
        json?.updated_at || json?.timestamp
          ? new Date(json.updated_at || json.timestamp).toLocaleString('es-AR')
          : new Date().toLocaleString('es-AR')
      );

      setErrorProyectos(
        proyectosNormalizados.length
          ? null
          : 'La API conecta, pero no hay proyectos reales. Revisá en consola si llegan nombre_proyecto y estado.'
      );
    } catch (e) {
      console.error('Error Estado Proyectos:', e);
      // Se conservan los últimos datos cargados (si los hay) en vez de vaciar la pantalla.
      setErrorProyectos(
        `No se pudo actualizar Estado de Proyectos (Google no respondió). Si ya había datos, se muestran los últimos cargados. ${e?.message || ''}`
      );
    } finally {
      setLoadingProyectos(false);
    }
  };

  const fetchPotenciaInstalada = async () => {
    setLoadingPotencia(true);
  
    try {
      const json = await fetchJsonp(POTENCIA_INSTALADA_API_URL);

      if (json && json.ok === false) {
        throw new Error(json.error || 'La API devolvió ok=false.');
      }
  
      if (json?.obras && json?.costos && !json?.data) {
        throw new Error(
          'La API respondió el dashboard normal, no potencia_instalada. Revisá que el doGet esté leyendo action=potencia_instalada y que la Web App esté publicada con la última versión.'
        );
      }
  
      const data = Array.isArray(json?.data) ? json.data : [];
      const anios = Array.isArray(json?.anios_disponibles)
        ? json.anios_disponibles
        : data.map((x) => x.anio).filter(Boolean);
  
      setPotenciaInstalada(data);
      setAniosPotencia(anios);
  
      setAnioPotenciaSeleccionado((prev) => {
        if (prev === POTENCIA_TODOS_LOS_MESES) return prev;
        if (prev && anios.includes(Number(prev))) return prev;
        return anios.length ? String(Math.max(...anios)) : '';
      });
  
      setLastUpdatePotencia(
        json?.timestamp
          ? new Date(json.timestamp).toLocaleString('es-AR')
          : new Date().toLocaleString('es-AR')
      );
  
      if (!data.length) {
        const hojas = Array.isArray(json?.hojas_detectadas)
          ? json.hojas_detectadas.join(', ')
          : 'ninguna';
  
        setErrorPotencia(
          `La API conecta, pero no hay datos de potencia instalada. Hojas detectadas: ${hojas}.`
        );
      } else {
        setErrorPotencia(null);
      }
    } catch (e) {
      console.error('Error Potencia Instalada:', e);
  
      // Se conservan los últimos datos cargados (si los hay).
      setErrorPotencia(
        `No se pudo actualizar potencia instalada (Google no respondió). Si ya había datos, se muestran los últimos cargados. ${e?.message || ''}`
      );
    } finally {
      setLoadingPotencia(false);
    }
  };

  const fetchPersonalOperaciones = async () => {
    setLoadingPersonal(true);
  
    try {
      const json = await fetchJsonp(PERSONAL_OPERACIONES_API_URL);

      if (json && json.ok === false) {
        throw new Error(json.error || 'La API devolvió ok=false.');
      }
  
      if (json?.obras && json?.costos && !json?.data) {
        throw new Error(
          'La API respondió el dashboard normal, no personal_operaciones. Revisá que la URL tenga action=personal_operaciones y que la Web App esté publicada con la última versión.'
        );
      }

      
  


      const data = json?.data || {
        resumen: null,
        actuales: [],
        bajas: [],
        bajas_historicas: [],
        dotacion_mensual: [],
      };
      
      setPersonalOperaciones({
        resumen: data.resumen || null,
        actuales: Array.isArray(data.actuales) ? data.actuales : [],
        bajas: Array.isArray(data.bajas) ? data.bajas : [],
        bajas_historicas: Array.isArray(data.bajas_historicas)
          ? data.bajas_historicas
          : [],
        dotacion_mensual: Array.isArray(data.dotacion_mensual)
          ? data.dotacion_mensual
          : [],
      });
  
      setLastUpdatePersonal(
        json?.timestamp
          ? new Date(json.timestamp).toLocaleString('es-AR')
          : new Date().toLocaleString('es-AR')
      );
  
      setErrorPersonal(null);
    } catch (e) {
      console.error('Error Personal Operaciones:', e);
  
      // Se conservan los últimos datos cargados (si los hay).
      setErrorPersonal(
        `No se pudo actualizar la información de personal (Google no respondió). Si ya había datos, se muestran los últimos cargados. ${e?.message || ''}`
      );
    } finally {
      setLoadingPersonal(false);
    }
  };

  const fetchComparativaMO = async () => {
    setLoadingComparativaMO(true);
  
    try {
      const json = await fetchJsonp(COMPARATIVA_MO_API_URL);

      if (json && json.ok === false) {
        throw new Error(json.error || 'La API devolvió ok=false.');
      }
  
      const rows = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.rows)
        ? json.rows
        : Array.isArray(json)
        ? json
        : [];
  
       
   


      const data = rows
        .map(normalizarComparativaMO)
        .filter(esComparativaMOReal);



      setComparativaMO(data);
  
      setLastUpdateComparativaMO(
        json?.updated_at || json?.timestamp
          ? new Date(json.updated_at || json.timestamp).toLocaleString('es-AR')
          : new Date().toLocaleString('es-AR')
      );
  
      setErrorComparativaMO(
        data.length
          ? null
          : 'La API conecta, pero no hay obras reales para comparar.'
      );
    } catch (e) {
      console.error('Error Comparativa MO:', e);
  
      // Se conservan los últimos datos cargados (si los hay).
      setErrorComparativaMO(
        `No se pudo actualizar la comparativa de mano de obra (Google no respondió). Si ya había datos, se muestran los últimos cargados. ${
          e?.message || ''
        }`
      );
    } finally {
      setLoadingComparativaMO(false);
    }
  };

  const fetchAllData = async () => {
    await Promise.all([
      fetchData(),
      fetchPotenciaInstalada(),
      fetchPersonalOperaciones(),
      // Mismo Apps Script: primero la rápida, después la lenta, para que
      // Estado de Proyectos no retrase a Comparativa MO.
      (async () => {
        await fetchComparativaMO();
        await fetchEstadoProyectos();
      })(),
    ]);
  };

  useEffect(() => {
    fetchAllData();
    const iv = setInterval(() => {
      // No refresca con la pestaña del navegador oculta.
      if (!document.hidden) fetchAllData();
    }, 5 * 60 * 1000);
    return () => clearInterval(iv);
  }, []);

  const indicadoresHistoricos = useMemo(() => {
    const valores = obras
      .map((o) => o.hs_mo_kwp)
      .filter((v) => v !== null && v !== undefined && !Number.isNaN(Number(v)))
      .map(Number);
    if (!valores.length) return { promedio: null, mejor: null, peor: null };
    return {
      promedio: valores.reduce((s, v) => s + v, 0) / valores.length,
      mejor: Math.min(...valores),
      peor: Math.max(...valores),
    };
  }, [obras]);

  const estados = useMemo(
    () => [
      'Todos los estados',
      ...new Set(obras.map((o) => o.estado).filter(Boolean)),
    ],
    [obras]
  );
  const tiposCliente = useMemo(
    () => [
      'Todos los clientes',
      ...new Set(
        obras.map((o) => o.tipo_cliente).filter((v) => v && v !== 'undefined')
      ),
    ],
    [obras]
  );
  const implantaciones = useMemo(
    () => [
      'Todas las implantaciones',
      ...new Set(
        obras.map((o) => o.implantacion).filter((v) => v && isImplantacion(v))
      ),
    ],
    [obras]
  );

  const opcionesObrasDashboard = useMemo(
    () =>
      [...new Set(obras.map((o) => o.nombre).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [obras]
  );

  const estructurasDashboard = useMemo(() => {
    const filtradas = obras.filter((o) => {
      const coincideCliente =
        filtroTipoCliente.length === 0 ||
        filtroTipoCliente.includes(o.tipo_cliente);
      const coincideImplantacion =
        filtroImplantacion.length === 0 ||
        filtroImplantacion.includes(o.implantacion);
      return coincideCliente && coincideImplantacion && o.estructura;
    });
    return [
      ...new Set(
        filtradas.map((o) => o.estructura).filter((v) => v && isEstructura(v))
      ),
    ];
  }, [obras, filtroTipoCliente, filtroImplantacion]);

  // Si al cambiar cliente/implantación una estructura elegida deja de existir,
  // se quita de la selección.
  useEffect(() => {
    setFiltroEstructura((seleccionadas) => {
      const vigentes = seleccionadas.filter((e) =>
        estructurasDashboard.includes(e)
      );
      return vigentes.length === seleccionadas.length
        ? seleccionadas
        : vigentes;
    });
  }, [estructurasDashboard]);

  const estructurasEstimador = useMemo(() => {
    const filtradas = obras.filter((o) => {
      const coincideCliente =
        formEstimacion.tipoClienteRef === 'Todos los clientes' ||
        o.tipo_cliente === formEstimacion.tipoClienteRef;
      const coincideImplantacion =
        formEstimacion.implantacionRef === 'Todas las implantaciones' ||
        o.implantacion === formEstimacion.implantacionRef;
      return coincideCliente && coincideImplantacion && o.estructura;
    });
    return [
      'Todas las estructuras',
      ...new Set(
        filtradas.map((o) => o.estructura).filter((v) => v && isEstructura(v))
      ),
    ];
  }, [obras, formEstimacion.tipoClienteRef, formEstimacion.implantacionRef]);

  useEffect(() => {
    if (!estructurasEstimador.includes(formEstimacion.estructuraRef))
      setFormEstimacion((p) => ({
        ...p,
        estructuraRef: 'Todas las estructuras',
      }));
  }, [estructurasEstimador, formEstimacion.estructuraRef]);

  const indicadorSugerido = useMemo(() => {
    const similares = obras.filter((o) => {
      const coincideCliente =
        formEstimacion.tipoClienteRef === 'Todos los clientes' ||
        o.tipo_cliente === formEstimacion.tipoClienteRef;
      const coincideImplantacion =
        formEstimacion.implantacionRef === 'Todas las implantaciones' ||
        o.implantacion === formEstimacion.implantacionRef;
      const coincideEstructura =
        formEstimacion.estructuraRef === 'Todas las estructuras' ||
        o.estructura === formEstimacion.estructuraRef;
      const coincidePotencia =
        formEstimacion.potenciaRef === 'Todas las potencias' ||
        getPowerRangeLabel(getPowerRange(o.kwp)) === formEstimacion.potenciaRef;
      return (
        coincideCliente &&
        coincideImplantacion &&
        coincideEstructura &&
        coincidePotencia &&
        o.hs_mo_kwp != null &&
        !Number.isNaN(Number(o.hs_mo_kwp)) &&
        // Se descartan las obras "Alto" (12-18) y "Crítico" (>18) del
        // gráfico de Hs MO/kWp por obra (naranja y rojo): son casos
        // atípicos que no deberían influir en la sugerencia de cotización.
        Number(o.hs_mo_kwp) <= 12
      );
    });
    const valores = similares.map((o) => Number(o.hs_mo_kwp));
    if (!valores.length)
      return {
        cantidad: 0,
        promedio: null,
        sugerido: null,
        mejor: null,
        peor: null,
        curva: [],
        referencias: [],
      };

    const mejor = Math.min(...valores);
    const peor = Math.max(...valores);
    const promedio = valores.reduce((s, v) => s + v, 0) / valores.length;
    const h = calcularAnchoBanda(valores);

    // "Sugerido" es el promedio ponderado por kWp de las obras similares
    // (ya sin las "Alto" y "Crítico"): cada obra pesa según su potencia, así
    // que equivale a las Hs MO totales sobre los kWp totales. Es estable
    // aunque haya pocas obras y siempre queda entre el Mejor y el Peor.
    const pesos = similares.map((o) => {
      const w = Number(o.kwp);
      return Number.isFinite(w) && w > 0 ? w : 0;
    });
    const sumaPesos = pesos.reduce((s, w) => s + w, 0);
    const sugerido =
      sumaPesos > 0
        ? valores.reduce((s, v, i) => s + v * pesos[i], 0) / sumaPesos
        : promedio;

    // Campana completa (con margen a los costados), no acotada a
    // Mejor-Peor.
    const margen = (peor - mejor) * 0.15 + h;
    const puntos = curvaDensidadEntre(
      valores,
      h,
      mejor - margen,
      peor + margen,
      60
    );

    // Obras históricas que entran en el cálculo (se muestran en segundo plano
    // dentro de la campana para que se vea de dónde sale el Sugerido).
    const referencias = similares
      .map((o, i) => ({
        nombre: o.nombre,
        valor: valores[i],
        kwp: pesos[i],
      }))
      .sort((a, b) => a.valor - b.valor);

    return {
      cantidad: valores.length,
      promedio,
      mejor,
      sugerido,
      peor,
      curva: puntos,
      referencias,
    };
  }, [
    obras,
    formEstimacion.tipoClienteRef,
    formEstimacion.implantacionRef,
    formEstimacion.estructuraRef,
    formEstimacion.potenciaRef,
  ]);

  // Desvío de cada obra contra el promedio de su categoría (rango de potencia × implantación).
  const desviosObras = useMemo(() => calcularDesvios(obras), [obras]);

  const fechaInicioObras = useMemo(() => {
    const out = new Map();
    comparativaMO.forEach((r) => {
      const f = toInputDate(r.fecha_inicio);
      if (f && r.obra) out.set(claveObra(r.obra), { fecha: f, exacta: true });
    });
    const primerMes = new Map();
    potenciaInstalada.forEach((a) =>
      (a.meses || []).forEach((m) =>
        (m.obras || []).forEach((ob) => {
          const k = claveObra(ob.obra);
          const ym = Number(a.anio) * 12 + (Number(m.mes_numero) - 1);
          if (k && Number.isFinite(ym) && (!primerMes.has(k) || ym < primerMes.get(k))) primerMes.set(k, ym);
        })
      )
    );
    primerMes.forEach((ym, k) => {
      if (out.has(k)) return;
      out.set(k, { fecha: `${Math.floor(ym / 12)}-${String((ym % 12) + 1).padStart(2, '0')}-01`, exacta: false });
    });
    return out;
  }, [comparativaMO, potenciaInstalada]);

  const obrasFiltradas = useMemo(
    () =>
      obras
        .filter(
          (o) =>
            (filtroEstado.length === 0 || filtroEstado.includes(o.estado)) &&
            (filtroTipoCliente.length === 0 ||
              filtroTipoCliente.includes(o.tipo_cliente)) &&
            (filtroImplantacion.length === 0 ||
              filtroImplantacion.includes(o.implantacion)) &&
            (filtroEstructura.length === 0 ||
              filtroEstructura.includes(o.estructura)) &&
            (filtroObras.length === 0 || filtroObras.includes(o.nombre)) &&
            (filtroPotencia.length === 0 ||
              filtroPotencia.includes(
                getPowerRangeLabel(getPowerRange(o.kwp))
              )) &&
            (busqueda === '' ||
              o.nombre.toLowerCase().includes(busqueda.toLowerCase()))
        )
        .map((o) => {
          const f = fechaInicioObras.get(claveObra(o.nombre));
          const dv = desviosObras.get(o.nombre);
          return {
            ...o,
            fecha_inicio: f ? f.fecha : null,
            fecha_exacta: f ? f.exacta : false,
            desvio: dv && dv.pct !== null ? dv.pct : null,
            orden: obras.indexOf(o),
          };
        })
        .sort((a, b) => {
          if (sortField === 'fecha_inicio') {
            // Cronológico por fecha de inicio. Las obras sin fecha van al final; si ninguna tiene fecha
            // (por ejemplo, mientras cargan los datos) se usa el orden de la planilla, que ya es cronológico.
            const dir = sortDir === 'asc' ? 1 : -1;
            if (a.fecha_inicio && b.fecha_inicio) {
              return dir * (a.fecha_inicio.localeCompare(b.fecha_inicio) || a.orden - b.orden);
            }
            if (a.fecha_inicio) return -1;
            if (b.fecha_inicio) return 1;
            return dir * (a.orden - b.orden);
          }
          const av = a[sortField];
          const bv = b[sortField];
          const faltaA = av === null || av === undefined || av === '';
          const faltaB = bv === null || bv === undefined || bv === '';
          if (faltaA || faltaB) return faltaA && faltaB ? 0 : faltaA ? 1 : -1;
          if (typeof av === 'string' || typeof bv === 'string') {
            const c = String(av).localeCompare(String(bv), 'es');
            return sortDir === 'asc' ? c : -c;
          }
          return sortDir === 'asc' ? av - bv : bv - av;
        }),
    [
      obras,
      fechaInicioObras,
      desviosObras,
      filtroEstado,
      filtroTipoCliente,
      filtroImplantacion,
      filtroEstructura,
      filtroObras,
      filtroPotencia,
      busqueda,
      sortField,
      sortDir,
    ]
  );


  // Al tocar una celda del tablero de doble entrada: se filtra el detalle de obras y se baja hasta él.
  const seleccionarCategoria = (rangoLabel, impl) => {
    setFiltroPotencia(rangoLabel ? [rangoLabel] : []);
    setFiltroImplantacion(impl ? [impl] : []);
    setTimeout(() => {
      const el = document.getElementById('detalle-obras');
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el.classList.remove('destello-seccion');
      void el.offsetWidth;
      el.classList.add('destello-seccion');
      setTimeout(() => el.classList.remove('destello-seccion'), 2400);
    }, 60);
  };

  const resumenTabla = useMemo(() => {
    const totalKwpTabla = obrasFiltradas.reduce(
      (s, o) => s + (Number(o.kwp) || 0),
      0
    );
    // Ponderado por kWp (horas totales sobre kWp totales), igual que el tablero de categorías.
    const obrasConHs = obrasFiltradas.filter((o) => o.hs_mo_kwp != null);
    const kwpConHs = obrasConHs.reduce((s, o) => s + (Number(o.kwp) || 0), 0);
    const promedioHsTabla = kwpConHs
      ? obrasConHs.reduce((s, o) => s + Number(o.hs_mo_kwp) * (Number(o.kwp) || 0), 0) /
        kwpConHs
      : null;
    return { totalKwpTabla, promedioHsTabla };
  }, [obrasFiltradas]);

  const stats = useMemo(() => {
    const listaActivas = obras
      .filter(
        (o) => o.estado === 'En obra' || o.estado === 'Parte solar finalizada'
      )
      .sort(
        (a, b) =>
          (Number(b.avance) || 0) - (Number(a.avance) || 0) ||
          (Number(b.kwp) || 0) - (Number(a.kwp) || 0)
      );
    const activas = listaActivas.length;
    const totalKwp = obras.reduce((s, o) => s + (Number(o.kwp) || 0), 0);
    const kwpInstalado = obras
      .filter((o) => o.avance === 100)
      .reduce((s, o) => s + (Number(o.kwp) || 0), 0);
    const conHs = obras.filter((o) => o.hs_mo_kwp != null);
    const promedioSimpleHs = conHs.length
      ? conHs.reduce((s, o) => s + Number(o.hs_mo_kwp), 0) / conHs.length
      : null;
    // Detalle para las ventanas de "Prom. HS MO/kWp" y "Capacidad total".
    const listaHs = [...conHs].sort(
      (a, b) => Number(a.hs_mo_kwp) - Number(b.hs_mo_kwp)
    );
    const sumaKwpHs = conHs.reduce((s, o) => s + (Number(o.kwp) || 0), 0);
    const hsPonderado = sumaKwpHs
      ? conHs.reduce(
          (s, o) => s + Number(o.hs_mo_kwp) * (Number(o.kwp) || 0),
          0
        ) / sumaKwpHs
      : null;
    // El promedio general que se muestra es el ponderado por kWp.
    const avgHs = hsPonderado != null ? hsPonderado.toFixed(1) : '-';
    const porEstado = Object.values(
      obras.reduce((acc, o) => {
        const k = o.estado || 'Sin estado';
        if (!acc[k]) acc[k] = { estado: k, obras: 0, kwp: 0 };
        acc[k].obras += 1;
        acc[k].kwp += Number(o.kwp) || 0;
        return acc;
      }, {})
    ).sort((a, b) => b.kwp - a.kwp);
    const obrasInstaladas = obras.filter((o) => o.avance === 100).length;
    return {
      activas,
      listaActivas,
      totalKwp,
      kwpInstalado,
      avgHs,
      listaHs,
      promedioSimpleHs,
      porEstado,
      obrasInstaladas,
    };
  }, [obras]);

  // Potencia instalada según las hojas PI (la misma que muestra la solapa
  // "Potencia Instalada por año" en la vista "Todos"): así el KPI de la
  // pantalla principal coincide con esa solapa.
  const potenciaTotalInstalada = useMemo(() => {
    const meses = potenciaInstalada.flatMap((item) =>
      (item.meses || [])
        .filter((mes) => Number(mes.total_kwp) > 0)
        .map((mes) => ({ ...mes, anio: Number(item.anio) }))
    );
    const obrasSet = new Set();
    meses.forEach((mes) =>
      (mes.obras || []).forEach((o) => o.obra && obrasSet.add(o.obra))
    );
    const anios = [...new Set(meses.map((m) => m.anio))]
      .filter(Boolean)
      .sort((a, b) => a - b);
    return {
      disponible: meses.length > 0,
      totalKwp: meses.reduce((t, m) => t + Number(m.total_kwp || 0), 0),
      cantMeses: meses.length,
      cantObras: obrasSet.size,
      aniosTexto:
        anios.length > 1
          ? `${anios.slice(0, -1).join(', ')} y ${anios[anios.length - 1]}`
          : anios.length === 1
          ? String(anios[0])
          : '',
    };
  }, [potenciaInstalada]);

  // Gráfico "por obra": sigue los filtros del Detalle de obras. Se ordena por
  // indicador o cronológicamente (más recientes primero, igual que la tabla).
  const barData = useMemo(
    () =>
      obrasFiltradas
        .filter((o) => o.hs_mo_kwp != null)
        .sort((a, b) => {
          if (ordenGraficoObras !== 'fecha') return a.hs_mo_kwp - b.hs_mo_kwp;
          if (a.fecha_inicio && b.fecha_inicio) {
            return b.fecha_inicio.localeCompare(a.fecha_inicio) || b.orden - a.orden;
          }
          if (a.fecha_inicio) return -1;
          if (b.fecha_inicio) return 1;
          return b.orden - a.orden;
        })
        .map((o) => ({
          name: o.nombre,
          value: o.hs_mo_kwp,
          fill: HsMoColor(o.hs_mo_kwp),
        })),
    [obrasFiltradas, ordenGraficoObras]
  );

  // Evolución del indicador en el tiempo: cada obra se ubica en el mes en que
  // empezó (fecha de inicio de la hoja de MO) o, si no tiene, en el primer mes
  // con potencia instalada (hojas PI). Las obras sin ninguna de las dos fechas
  // no entran.
  const evolucionHs = useMemo(() => {
    const clave = (n) =>
      normalizeKey(n)
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();

    const inicioPorObra = {};
    comparativaMO.forEach((r) => {
      const f = toInputDate(r.fecha_inicio);
      if (f && r.obra) inicioPorObra[clave(r.obra)] = f;
    });

    const primerMesPI = {};
    potenciaInstalada.forEach((a) =>
      (a.meses || []).forEach((m) =>
        (m.obras || []).forEach((ob) => {
          const k = clave(ob.obra);
          const ym = Number(a.anio) * 12 + (Number(m.mes_numero) - 1);
          if (k && Number.isFinite(ym) && (!(k in primerMesPI) || ym < primerMesPI[k])) {
            primerMesPI[k] = ym;
          }
        })
      )
    );

    const conHs = obras.filter((o) => o.hs_mo_kwp != null);
    const puntos = conHs
      .map((o) => {
        const k = clave(o.nombre);
        let fecha = inicioPorObra[k];
        if (!fecha && k in primerMesPI) {
          const ym = primerMesPI[k];
          fecha = `${Math.floor(ym / 12)}-${String((ym % 12) + 1).padStart(2, '0')}-01`;
        }
        if (!fecha) return null;
        const [anio, mes] = fecha.split('-').map(Number);
        return {
          nombre: o.nombre,
          implantacion: o.implantacion,
          rango: getPowerRangeLabel(getPowerRange(o.kwp)),
          hs: Number(o.hs_mo_kwp),
          fecha,
          anio,
          mes: labelMesAbs(anio * 12 + (mes - 1)),
          fill: HsMoColor(o.hs_mo_kwp),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));

    return {
      puntos,
      anios: [...new Set(puntos.map((q) => q.anio))].sort(),
      sinFecha: conHs.length - puntos.length,
    };
  }, [obras, comparativaMO, potenciaInstalada]);

  // Gráfico "por obra" (barras ordenadas por valor). `grande` = pantalla completa.
  const renderGraficoObras = (grande) => (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">Orden</span>
          {[
            ['valor', 'Por indicador'],
            ['fecha', '↓ Más recientes primero'],
          ].map(([v, texto]) => (
            <button
              key={v}
              type="button"
              aria-pressed={ordenGraficoObras === v}
              onClick={() => setOrdenGraficoObras(v)}
              className={cx(
                'rounded-full border px-3 py-0.5 text-xs font-semibold transition-colors',
                ordenGraficoObras === v
                  ? 'border-[#95de1d] bg-[#95de1d] text-gray-900'
                  : 'border-gray-700 text-gray-300 hover:border-gray-500'
              )}
            >
              {texto}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-gray-400">
          {obrasFiltradas.length === obras.length
            ? `${barData.length} obras · se filtra con la tabla de abajo`
            : `${barData.length} de ${obras.length} obras, según los filtros de la tabla`}
        </span>
      </div>
      <div style={{ height: grande ? 'calc(100vh - 265px)' : 280, minHeight: 280 }}>
        {barData.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-gray-500">
            No hay obras con indicador para estos filtros.
          </div>
        ) : (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={barData}
            margin={{ top: 18, right: 0, bottom: barData.length <= 4 ? 20 : grande ? 120 : 90, left: -10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />
            {/* Con pocas obras comparadas, los nombres van horizontales y completos. */}
            <XAxis
              dataKey="name"
              tick={{ fill: '#8fa6a9', fontSize: grande ? 11 : 9 }}
              angle={barData.length <= 4 ? 0 : -45}
              textAnchor={barData.length <= 4 ? 'middle' : 'end'}
              interval={0}
            />
            <YAxis tick={{ fill: '#8fa6a9', fontSize: grande ? 12 : 10 }} />
            <Tooltip
              content={<CustomTooltip />}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            />
            <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={64} isAnimationActive={false}>
              {barData.map((e, i) => (
                <Cell key={i} fill={e.fill} />
              ))}
              {/* Con pocas obras se escribe el valor sobre cada barra para compararlas. */}
              {barData.length <= 15 && (
                <LabelList
                  dataKey="value"
                  position="top"
                  formatter={(v) => Number(v).toFixed(2)}
                  fill="#f4f8f8"
                  fontSize={grande ? 13 : 11}
                  fontWeight={700}
                />
              )}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-3">
        {[
          ['≤5', '#95de1d', 'Óptimo'],
          ['5–8', '#c7ee8a', 'Bueno'],
          ['8–12', '#ffc933', 'Regular'],
          ['12–18', '#ff9f4a', 'Alto'],
          ['>18', '#ff5f5f', 'Crítico'],
        ].map(([r, c, l]) => (
          <div
            key={r}
            className="flex items-center gap-1.5 text-[10px] text-gray-500 dark:text-gray-500"
          >
            <div className="size-2.5 rounded-sm" style={{ background: c }} />
            {r} — {l}
          </div>
        ))}
      </div>
    </>
  );

  // Gráfico de evolución del indicador: cada obra en orden de fecha de inicio,
  // con filtros por año y por tipo de instalación.
  const renderGraficoEvolucion = (grande) => {
    const visibles = evolucionHs.puntos.filter(
      (q) =>
        (anioHs === 'todo' || String(q.anio) === anioHs) &&
        (implHs.length === 0 || implHs.includes(q.implantacion)) &&
        (rangoHs.length === 0 || rangoHs.includes(q.rango))
    );
    // Línea de tendencia sobre las obras visibles (menos horas = más eficiencia).
    const tendencia = tendenciaLineal(visibles.map((q) => q.hs));
    const datos = tendencia ? visibles.map((q, i) => ({ ...q, tendencia: tendencia.puntos[i] })) : visibles;
    // Violeta: no se usa en las barras ni en los puntos, así la tendencia se distingue.
    const COLOR_TENDENCIA = '#c4a7ff';
    const mezcla =
      new Set(visibles.map((q) => q.rango)).size > 1 || new Set(visibles.map((q) => q.implantacion)).size > 1;
    const alternar = (setter, valor) =>
      setter((sel) => (sel.includes(valor) ? sel.filter((x) => x !== valor) : [...sel, valor]));
    const implantaciones = ['En techo', 'En suelo', 'Cochera Solar'].filter((i) =>
      evolucionHs.puntos.some((q) => q.implantacion === i)
    );
    const rangos = OPCIONES_POTENCIA_LABELS.filter((r) =>
      evolucionHs.puntos.some((q) => q.rango === r)
    );
    const hayFiltros = anioHs !== 'todo' || implHs.length > 0 || rangoHs.length > 0;
    // Con "todo" se marca dónde empieza cada año.
    const inicioAnio = [];
    if (anioHs === 'todo') {
      [...new Set(visibles.map((q) => q.anio))].sort().slice(1).forEach((a) => {
        const prim = visibles.find((q) => q.anio === a);
        if (prim) inicioAnio.push({ anio: a, nombre: prim.nombre });
      });
    }
    const chip = (texto, activo, onClick) => (
      <button
        key={texto}
        type="button"
        onClick={onClick}
        className={cx(
          'rounded-full border px-3 py-0.5 text-xs font-semibold transition-colors',
          activo
            ? 'border-[#95de1d] bg-[#95de1d] text-gray-900'
            : 'border-gray-700 text-gray-300 hover:border-gray-500'
        )}
      >
        {texto}
      </button>
    );

    return (
      <>
        <div className="mb-2 overflow-hidden rounded-lg border border-gray-800">
          <table className="w-full border-collapse text-xs">
            <tbody>
              {[
                [
                  'Año',
                  ['todo', ...evolucionHs.anios.map(String)].map((a) =>
                    chip(a === 'todo' ? 'Todo lo registrado' : a, anioHs === a, () => setAnioHs(a))
                  ),
                ],
                [
                  'Instalación',
                  [
                    chip('Todas', implHs.length === 0, () => setImplHs([])),
                    ...implantaciones.map((i) => chip(i, implHs.includes(i), () => alternar(setImplHs, i))),
                  ],
                ],
                [
                  'Rango de potencia',
                  [
                    chip('Todos', rangoHs.length === 0, () => setRangoHs([])),
                    ...rangos.map((r) =>
                      chip(r.replace(' kWp)', ')'), rangoHs.includes(r), () => alternar(setRangoHs, r))
                    ),
                  ],
                ],
              ].map(([titulo, chips]) => (
                <tr key={titulo} className="border-b border-gray-800 last:border-0">
                  <th className="w-[1%] whitespace-nowrap bg-gray-950/40 px-3 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                    {titulo}
                  </th>
                  <td className="px-3 py-1.5">
                    <div className="flex flex-wrap gap-1.5">{chips}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {hayFiltros && (
            <div className="border-t border-gray-800 px-3 py-1 text-right">
              <button
                type="button"
                onClick={() => {
                  setAnioHs('todo');
                  setImplHs([]);
                  setRangoHs([]);
                }}
                className="text-[11px] font-semibold text-[#95de1d] hover:underline"
              >
                Limpiar filtros
              </button>
            </div>
          )}
        </div>

        {/* Tendencia: dato estratégico. Fila sobria, con un color propio (el mismo de la línea punteada). */}
        {tendencia ? (
          <div
            role="status"
            className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 rounded-lg px-3.5 py-2"
            style={{ background: COLOR_TENDENCIA + '17' }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: COLOR_TENDENCIA }}>
              Tendencia
            </span>
            <span className="text-[15px] font-semibold text-white">
              {tendencia.sentido === 'baja'
                ? 'La eficiencia mejora'
                : tendencia.sentido === 'sube'
                  ? 'La eficiencia empeora'
                  : 'La eficiencia se mantiene estable'}
            </span>
            {tendencia.pct !== null && (
              <span className="text-[15px] font-bold tabular-nums" style={{ color: COLOR_TENDENCIA }}>
                {tendencia.sentido === 'baja' ? '↘' : tendencia.sentido === 'sube' ? '↗' : '→'} {tendencia.pct > 0 ? '+' : ''}
                {tendencia.pct.toFixed(0)} %
              </span>
            )}
            <span className="ml-auto text-xs text-gray-300 tabular-nums">
              {tendencia.inicio.toFixed(1)} → {tendencia.fin.toFixed(1)} Hs MO/kWp
              {visibles.length < 6 && ' · pocas obras, orientativa'}
            </span>
          </div>
        ) : (
          visibles.length > 0 && (
            <div className="mb-2 text-xs text-gray-400">Se necesitan al menos 3 obras para trazar la tendencia.</div>
          )
        )}

        {visibles.length === 0 ? (
          <div
            className="flex items-center justify-center text-sm text-gray-500"
            style={{ height: grande ? 'calc(100vh - 355px)' : 250, minHeight: 250 }}
          >
            No hay obras con estos filtros.
          </div>
        ) : (
          <div style={{ height: grande ? 'calc(100vh - 355px)' : 250, minHeight: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={datos}
                margin={{ top: 14, right: 8, bottom: grande ? 120 : 90, left: -10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />
                <XAxis
                  dataKey="nombre"
                  tick={{ fill: '#8fa6a9', fontSize: grande ? 11 : 9 }}
                  angle={-45}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis tick={{ fill: '#8fa6a9', fontSize: grande ? 12 : 10 }} />
                <Tooltip
                  content={<TooltipEvolucionHs />}
                  cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
                />
                {inicioAnio.map((m) => (
                  <ReferenceLine
                    key={m.anio}
                    x={m.nombre}
                    stroke="#8fa6a9"
                    strokeDasharray="4 4"
                    label={{
                      value: String(m.anio),
                      position: 'insideTopLeft',
                      fill: '#b9c7c9',
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                ))}
                <Line
                  type="linear"
                  dataKey="hs"
                  stroke="#4fc3f7"
                  strokeWidth={2}
                  isAnimationActive={false}
                  dot={({ cx, cy, payload }) => (
                    <circle
                      key={payload.nombre}
                      cx={cx}
                      cy={cy}
                      r={grande ? 6 : 5}
                      fill={payload.fill}
                      stroke="#16323a"
                      strokeWidth={1.5}
                    />
                  )}
                  activeDot={{ r: 7 }}
                />
                {tendencia && (
                  <Line
                    type="linear"
                    dataKey="tendencia"
                    stroke={COLOR_TENDENCIA}
                    strokeWidth={2}
                    strokeDasharray="7 5"
                    dot={false}
                    activeDot={false}
                    isAnimationActive={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        <div className="mt-1 text-[10px] text-gray-500 dark:text-gray-500">
          {visibles.length} {visibles.length === 1 ? 'obra' : 'obras'}, ordenadas por
          fecha de inicio (de la más antigua a la más reciente); el color indica su
          rango de Hs MO/kWp. Podés elegir varias instalaciones y rangos a la vez.
          {mezcla && ' La selección mezcla tamaños o instalaciones distintas, y eso también mueve la tendencia.'}
          {evolucionHs.sinFecha > 0 &&
            ` ${evolucionHs.sinFecha} ${
              evolucionHs.sinFecha === 1 ? 'obra' : 'obras'
            } sin fecha no se muestran.`}
        </div>
      </>
    );
  };

  const pieData = useMemo(() => {
    const map = {};
  
    obras.forEach((o) => {
      const key =
        criterioGraficoKwp === 'tipo_cliente'
          ? cleanText(o.tipo_cliente)
          : cleanText(o.implantacion);
  
      const esValido =
        criterioGraficoKwp === 'tipo_cliente'
          ? key && key !== 'undefined'
          : isImplantacion(key);
  
      if (esValido) {
        map[key] =
          (map[key] || 0) +
          (metricaGrafico === 'obras' ? 1 : Number(o.kwp) || 0);
      }
    });
  
    const dataBase = Object.entries(map).map(([name, value]) => ({
      name,
      value: Math.round(Number(value) || 0),
    }));
  
    return calcularPorcentajesEnteros(dataBase);
  }, [obras, criterioGraficoKwp, metricaGrafico]);

  const mejores = useMemo(
    () =>
      obras
        .filter((o) => o.hs_mo_kwp != null)
        .sort((a, b) => a.hs_mo_kwp - b.hs_mo_kwp)
        .slice(0, 5),
    [obras]
  );
  const peores = useMemo(
    () =>
      obras
        .filter((o) => o.hs_mo_kwp != null)
        .sort((a, b) => b.hs_mo_kwp - a.hs_mo_kwp)
        .slice(0, 5),
    [obras]
  );

 
  const estadosProyecto = useMemo(() => {
    return [
      ...new Set(
        proyectosEstado
          .map((p) => p.estado)
          .filter(Boolean)
      ),
    ];
  }, [proyectosEstado]);
  
  const toggleEstadoProyecto = (estado) => {
    setFiltrosEstadoProyecto((seleccionados) => {
      if (seleccionados.includes(estado)) {
        return seleccionados.filter((item) => item !== estado);
      }
  
      return [...seleccionados, estado];
    });
  };
  
  const proyectosEstadoFiltrados = useMemo(() => {
    const q = busquedaProyecto.trim().toLowerCase();
  
    return proyectosEstado.filter((p) => {
      const coincideEstado =
        filtrosEstadoProyecto.length === 0 ||
        filtrosEstadoProyecto.includes(p.estado);
  
      const coincideBusqueda =
        !q ||
        p.nombre_proyecto.toLowerCase().includes(q) ||
        p.id_proyecto.toLowerCase().includes(q) ||
        p.ubicacion.toLowerCase().includes(q);

      const coincideResponsable =
        !filtroResponsable || p.responsable === filtroResponsable;

      return coincideEstado && coincideBusqueda && coincideResponsable;
    });
  }, [
    proyectosEstado,
    filtrosEstadoProyecto,
    busquedaProyecto,
    filtroResponsable,
  ]);

  const responsablesProyecto = useMemo(
    () =>
      [...new Set(proyectosEstado.map((p) => p.responsable).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, 'es')
      ),
    [proyectosEstado]
  );
  
  useEffect(() => {
    setFiltrosEstadoProyecto((seleccionados) =>
      seleccionados.filter((estado) =>
        estadosProyecto.includes(estado)
      )
    );
  }, [estadosProyecto]);

  const estadosTablaProyecto = useMemo(() => {
    return [
      ...new Set(
        proyectosEstadoFiltrados
          .map((p) => p.estado)
          .filter(Boolean)
      ),
    ];
  }, [proyectosEstadoFiltrados]);
  
  const toggleEstadoTablaProyecto = (estado) => {
    setFiltrosEstadoTablaProyecto((seleccionados) => {
      if (seleccionados.includes(estado)) {
        return seleccionados.filter((item) => item !== estado);
      }
  
      return [...seleccionados, estado];
    });
  };
  
  // Filtro inverso: los estados marcados son los que se OCULTAN, no los
  // que se muestran. Con nada marcado se ve todo.
  // Además, con "Ocultar los que solo esperan Trámite UG" activo se sacan los proyectos terminados
  // a los que únicamente les falta ese trámite.
  const proyectosEstadoTablaPorEstado = useMemo(
    () =>
      filtrosEstadoTablaProyecto.length === 0
        ? proyectosEstadoFiltrados
        : proyectosEstadoFiltrados.filter(
            (p) => !filtrosEstadoTablaProyecto.includes(p.estado)
          ),
    [proyectosEstadoFiltrados, filtrosEstadoTablaProyecto]
  );
  // Cuántos desaparecerían de la tabla al activar el botón
  const cantFaltaSoloUG = useMemo(
    () => proyectosEstadoTablaPorEstado.filter(faltaSoloTramiteUG).length,
    [proyectosEstadoTablaPorEstado]
  );
  const proyectosEstadoTablaFiltrados = useMemo(
    () =>
      ocultarFaltaUG
        ? proyectosEstadoTablaPorEstado.filter((p) => !faltaSoloTramiteUG(p))
        : proyectosEstadoTablaPorEstado,
    [proyectosEstadoTablaPorEstado, ocultarFaltaUG]
  );
  
  // Orden de la tabla: lo que pide atención va arriba. Primero los proyectos que todavía no
  // empezaron la obra, después las obras en marcha que no terminaron y al final las finalizadas.
  // En "obras en marcha" van primero las que tienen más etapas de obra sin completar. Después, y
  // dentro de los otros grupos, van arriba los proyectos más recientes (número de ID más alto:
  // SOL-025, SOL-024...). Si el ID no tuviera número, se desempata por fecha de venta y por nombre.
  const proyectosEstadoTablaOrdenada = useMemo(() => {
    const numeroId = (p) => {
      const m = String(p.id_proyecto || '').match(/(\d+)\s*$/);
      return m ? Number(m[1]) : -1;
    };
    const tiempoVenta = (p) => {
      const d = parseDateText(p.fecha_venta);
      return d ? d.getTime() : 0;
    };
    const obraEnMarcha = (p) =>
      ETAPAS_COLS.some((c) => {
        if (c.grupo !== 'obra') return false;
        const v = getEtapaAvance(p.etapas_lista, c.key);
        return typeof v === 'number' && v > 0;
      });
    // 0 = obra sin empezar · 1 = en marcha (no terminada) · 2 = finalizada
    const grupoDe = (p) =>
      normalizeKey(p.estado) === 'finalizado' ? 2 : obraEnMarcha(p) ? 1 : 0;
    // Etapas de obra que todavía no están al 100 % (las que no aplican, "N/A", no cuentan).
    const etapasObraPendientes = (p) =>
      ETAPAS_COLS.filter((c) => {
        if (c.grupo !== 'obra') return false;
        const v = getEtapaAvance(p.etapas_lista, c.key);
        if (v === 'NA') return false;
        return typeof v !== 'number' || v < 100;
      }).length;
    const lista = proyectosEstadoTablaFiltrados
      .map((p) => {
        const grupo = grupoDe(p);
        return { p, grupo, pendObra: grupo === 1 ? etapasObraPendientes(p) : 0 };
      })
      .sort(
        (a, b) =>
          a.grupo - b.grupo ||
          b.pendObra - a.pendObra ||
          numeroId(b.p) - numeroId(a.p) ||
          tiempoVenta(b.p) - tiempoVenta(a.p) ||
          String(a.p.nombre_proyecto).localeCompare(String(b.p.nombre_proyecto), 'es')
      );
    const cantPorGrupo = [0, 1, 2].map((g) => lista.filter((x) => x.grupo === g).length);
    return { lista, cantPorGrupo };
  }, [proyectosEstadoTablaFiltrados]);

  useEffect(() => {
    setFiltrosEstadoTablaProyecto((seleccionados) =>
      seleccionados.filter((estado) =>
        estadosTablaProyecto.includes(estado)
      )
    );
  }, [estadosTablaProyecto]);

  // Por defecto los proyectos finalizados quedan ocultos (tabla y gráfico).
  // Se aplica una sola vez, cuando llegan los datos; después manda el botón.
  const aplicoOcultarFinalizados = useRef(false);
  useEffect(() => {
    if (aplicoOcultarFinalizados.current || proyectosEstado.length === 0) return;
    aplicoOcultarFinalizados.current = true;
    const finalizados = [
      ...new Set(
        proyectosEstado
          .map((p) => p.estado)
          .filter((e) => normalizeKey(e) === 'finalizado')
      ),
    ];
    if (finalizados.length) setFiltrosEstadoTablaProyecto(finalizados);
  }, [proyectosEstado]);
 

  const statsProyectos = useMemo(() => {
    const total = proyectosEstado.length;
    const finalizados = proyectosEstado.filter(
      (p) => normalizeKey(p.estado) === 'finalizado'
    ).length;
    const enEjecucion = proyectosEstado.filter((p) =>
      normalizeKey(p.estado).includes('ejecucion')
    ).length;
    const pendientes = proyectosEstado.filter(
      (p) => normalizeKey(p.estado) === 'pendiente'
    ).length;
    const avancePromedio = total
      ? proyectosEstado.reduce((acc, p) => acc + (Number(p.avance) || 0), 0) /
        total
      : 0;
    return { total, finalizados, enEjecucion, pendientes, avancePromedio };
  }, [proyectosEstado]);

  // Si en la tabla se ocultan los proyectos finalizados, el gráfico de avance
  // tampoco los muestra.
  const ocultaFinalizadosGrafico = filtrosEstadoTablaProyecto.some(
    (e) => normalizeKey(e) === 'finalizado'
  );

  const avanceProyectoData = useMemo(
    () =>
      [...proyectosEstadoFiltrados]
        .filter(
          (p) =>
            !(ocultaFinalizadosGrafico && normalizeKey(p.estado) === 'finalizado')
        )
        .sort((a, b) => (Number(b.avance) || 0) - (Number(a.avance) || 0))
        .map((p) => ({
          name: p.nombre_proyecto || p.id_proyecto,
          value: p.avance,
          estado: p.estado,
          fill:
            p.avance >= 100
              ? '#95de1d'
              : p.avance >= 60
              ? '#4fc3f7'
              : p.avance > 0
              ? '#ffc933'
              : '#8fa6a9',
        })),
    [proyectosEstadoFiltrados, ocultaFinalizadosGrafico]
  );

  const estadoProyectoData = useMemo(() => {
    const map = {};
  
    proyectosEstado.forEach((p) => {
      const estado = p.estado || 'Sin estado';
      // con "Ocultar finalizados" activo, los finalizados no entran al gráfico
      if (ocultaFinalizadosGrafico && normalizeKey(estado) === 'finalizado')
        return;
      map[estado] = (map[estado] || 0) + 1;
    });
  
    const dataBase = Object.entries(map).map(([name, value]) => ({
      name,
      value,
    }));
  
    return calcularPorcentajesEnteros(dataBase);
  }, [proyectosEstado, ocultaFinalizadosGrafico]);

  const potenciaAnioActual = useMemo(() => {
    if (anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES) {
      const mesesCombinados = potenciaInstalada
        .flatMap((item) =>
          (item.meses || []).map((mes) => ({
            ...mes,
            anio: item.anio,
            mes_label_original: mes.mes_label,
            mes_label: mes.mes_label,
          }))
        )
        .filter((mes) => Number(mes.total_kwp) > 0)
        .sort((a, b) => {
          const anioA = Number(a.anio) || 0;
          const anioB = Number(b.anio) || 0;
  
          if (anioA !== anioB) return anioA - anioB;
  
          return Number(a.mes_numero) - Number(b.mes_numero);
        });
  
      const total = mesesCombinados.reduce(
        (acc, mes) => acc + Number(mes.total_kwp || 0),
        0
      );
  
      const promedio =
        mesesCombinados.length > 0 ? total / mesesCombinados.length : 0;
  
        return {
          anio: 'Todos',
          total_anual_kwp: Math.round(total * 10) / 10,
          total_anual_label: formatKwp(total),
          promedio_mensual_kwp: Math.round(promedio * 10) / 10,
          promedio_mensual_label: formatKwp(promedio),
          proyeccion_anual_kwp: null,
          proyeccion_anual_label: '—',
          cantidad_meses_con_potencia: mesesCombinados.length,
          meses: mesesCombinados,
        };
    }
  
    const anio = Number(anioPotenciaSeleccionado);

const dataAnio =
  potenciaInstalada.find((item) => Number(item.anio) === anio) || {
    anio,
    total_anual_kwp: 0,
    total_anual_label: '0 kWp',
    promedio_mensual_kwp: 0,
    promedio_mensual_label: '0 kWp',
    cantidad_meses_con_potencia: 0,
    meses: [],
  };

  const promedioMensual = Number(dataAnio.promedio_mensual_kwp) || 0;
  const totalInstalado = Number(dataAnio.total_anual_kwp) || 0;
  const mesesConPotencia = Number(dataAnio.cantidad_meses_con_potencia) || 0;
  const mesesRestantes = Math.max(12 - mesesConPotencia, 0);
  
  const proyeccionAnual =
    totalInstalado + promedioMensual * mesesRestantes;
  
  return {
    ...dataAnio,
    meses_restantes_proyeccion: mesesRestantes,
    proyeccion_anual_kwp: Math.round(proyeccionAnual * 10) / 10,
    proyeccion_anual_label:
      promedioMensual > 0 ? formatKwp(proyeccionAnual) : '0 kWp',
  };
  }, [potenciaInstalada, anioPotenciaSeleccionado]);
  const obrasPotenciaKeys = useMemo(() => {
    const set = new Set();
  
    potenciaAnioActual.meses.forEach((mes) => {
      mes.obras.forEach((obra) => {
        if (obra.obra) set.add(obra.obra);
      });
    });
  
    return Array.from(set);
  }, [potenciaAnioActual]);

  // Claves seguras para Recharts: un nombre con "." se interpretaría como ruta
  // anidada y uno llamado "mes"/"total_kwp" pisaría otras columnas.
  const obraDataKeys = useMemo(() => {
    const map = {};
    obrasPotenciaKeys.forEach((obra, i) => {
      map[obra] = `obra_${i}`;
    });
    return map;
  }, [obrasPotenciaKeys]);

  const potenciaMensualChartData = useMemo(() => {
    return potenciaAnioActual.meses.map((mes) => {
      const row = {
        mes: mes.mes_label,
        total_kwp: Number(mes.total_kwp) || 0,
        total_label: mes.total_label || formatKwp(mes.total_kwp),
      };

      mes.obras.forEach((obra) => {
        const key = obraDataKeys[obra.obra];
        if (key) row[key] = (row[key] || 0) + (Number(obra.kwp) || 0);
      });

      return row;
    });
  }, [potenciaAnioActual, obraDataKeys]);
  
  const mejoresMesesPotencia = useMemo(() => {
    return [...potenciaAnioActual.meses]
      .filter((m) => Number(m.total_kwp) > 0)
      .sort((a, b) => Number(b.total_kwp) - Number(a.total_kwp))
      .slice(0, 3);
  }, [potenciaAnioActual]);
  
  // Control de calidad: una misma obra repetida en el mismo mes suele ser una
  // carga duplicada en la hoja "PI aaaa" y infla el total. No se corrige en
  // silencio: se avisa para que se revise en la hoja de origen.
  const advertenciasPotencia = useMemo(() => {
    const avisos = [];

    potenciaAnioActual.meses.forEach((mes) => {
      const grupos = {};

      (mes.obras || []).forEach((o) => {
        const key = normalizeKey(o.obra);
        if (!key) return;
        if (!grupos[key]) grupos[key] = { obra: o.obra, kwps: [] };
        grupos[key].kwps.push(Number(o.kwp) || 0);
      });

      Object.values(grupos)
        .filter((g) => g.kwps.length > 1)
        .forEach((g) => {
          const anio = mes.anio || potenciaAnioActual.anio;
          avisos.push({
            id: `${anio}-${mes.mes_label}-${g.obra}`,
            hoja: `PI ${anio}`,
            mes: mes.mes_label,
            obra: cleanText(g.obra),
            veces: g.kwps.length,
            detalle: g.kwps.map((k) => formatKwp(k)).join(' + '),
            total: g.kwps.reduce((acc, k) => acc + k, 0),
          });
        });
    });

    return avisos;
  }, [potenciaAnioActual]);

  const obrasTotalesPotencia = useMemo(() => {
    const map = {};
  
    potenciaAnioActual.meses.forEach((mes) => {
      mes.obras.forEach((obra) => {
        map[obra.obra] = (map[obra.obra] || 0) + Number(obra.kwp || 0);
      });
    });
  
    return Object.entries(map)
      .map(([obra, kwp]) => ({
        obra,
        kwp: Math.round(kwp * 10) / 10,
      }))
      .sort((a, b) => b.kwp - a.kwp);
  }, [potenciaAnioActual]);
  const potenciaPersonalChartData = useMemo(() => {
    const personalPorMes = new Map();
  
    (personalOperaciones.dotacion_mensual || []).forEach((m) => {
      const anio = Number(m.anio);
      const mesNumero = Number(m.mes_numero);
  
      if (!anio || !mesNumero) return;
  
      const key = `${anio}-${mesNumero}`;
  
      personalPorMes.set(key, {
        dotacion_promedio:
          m.dotacion_promedio === null || m.dotacion_promedio === undefined
            ? null
            : Number(m.dotacion_promedio),
        dotacion_inicio:
          m.dotacion_inicio === null || m.dotacion_inicio === undefined
            ? null
            : Number(m.dotacion_inicio),
        dotacion_final:
          m.dotacion_final === null || m.dotacion_final === undefined
            ? null
            : Number(m.dotacion_final),
        altas_mes: Number(m.altas_mes || 0),
        bajas_mes: Number(m.bajas_mes || 0),
      });
    });
  
    return (potenciaAnioActual.meses || []).map((mes) => {
      const anioMes =
        Number(mes.anio) ||
        Number(potenciaAnioActual.anio) ||
        null;
  
      const mesNumero = Number(mes.mes_numero);
  
      const key =
        anioMes && mesNumero
          ? `${anioMes}-${mesNumero}`
          : '';
  
      const personalMes = personalPorMes.get(key) || {};
  
      const totalKwp = Number(mes.total_kwp || 0);

      const kwpTercerizado = (mes.obras || [])
        .filter((o) => esObraTercerizada(o.obra))
        .reduce((acc, o) => acc + (Number(o.kwp) || 0), 0);
      const kwpPropio = Math.max(totalKwp - kwpTercerizado, 0);

      const dotacion = Number(personalMes.dotacion_promedio);

      const tieneDotacion =
        !Number.isNaN(dotacion) && dotacion > 0;

      const kwpPorPersona = tieneDotacion
        ? Math.round((kwpPropio / dotacion) * 10) / 10
        : null;
  
      return {
        mes: mes.mes_label,
        anio: anioMes,
        mes_numero: mesNumero,
        total_kwp: totalKwp,
        total_label: mes.total_label || formatKwp(totalKwp),
        kwp_propio: Math.round(kwpPropio * 10) / 10,
        kwp_tercerizado: Math.round(kwpTercerizado * 10) / 10,

        dotacion_promedio: tieneDotacion ? dotacion : null,
        dotacion_inicio: personalMes.dotacion_inicio ?? null,
        dotacion_final: personalMes.dotacion_final ?? null,
        altas_mes: personalMes.altas_mes ?? 0,
        bajas_mes: personalMes.bajas_mes ?? 0,
  
        kwp_por_persona: kwpPorPersona,
      };
    });
  }, [potenciaAnioActual, personalOperaciones.dotacion_mensual]);

  const mesesComparadosRelacion = useMemo(() => {
    return potenciaPersonalChartData.filter((m) => {
      const potencia = Number(m.kwp_propio);
      const dotacion = Number(m.dotacion_promedio);

      return (
        !Number.isNaN(potencia) &&
        !Number.isNaN(dotacion) &&
        potencia > 0 &&
        dotacion > 0
      );
    });
  }, [potenciaPersonalChartData]);
  const promedioKwpPorPersona = useMemo(() => {
    const valores = potenciaPersonalChartData
    
      .map((m) => Number(m.kwp_por_persona))
      .filter((n) => !Number.isNaN(n) && n > 0);
  
    if (!valores.length) return null;
  
    return valores.reduce((acc, n) => acc + n, 0) / valores.length;
  }, [potenciaPersonalChartData]);
  
  const correlacionPotenciaDotacion = useMemo(() => {
    const pares = potenciaPersonalChartData
      .map((m) => ({
        x: Number(m.dotacion_promedio),
        y: Number(m.kwp_propio),
      }))
      .filter(
        (p) =>
          !Number.isNaN(p.x) &&
          !Number.isNaN(p.y) &&
          p.x > 0 &&
          p.y > 0
      );
  
    if (pares.length < 2) return null;
  
    const avgX = pares.reduce((acc, p) => acc + p.x, 0) / pares.length;
    const avgY = pares.reduce((acc, p) => acc + p.y, 0) / pares.length;
  
    const numerator = pares.reduce(
      (acc, p) => acc + (p.x - avgX) * (p.y - avgY),
      0
    );
  
    const denominatorX = Math.sqrt(
      pares.reduce((acc, p) => acc + Math.pow(p.x - avgX, 2), 0)
    );
  
    const denominatorY = Math.sqrt(
      pares.reduce((acc, p) => acc + Math.pow(p.y - avgY, 2), 0)
    );
  
    if (!denominatorX || !denominatorY) return null;
  
    return numerator / (denominatorX * denominatorY);
  }, [potenciaPersonalChartData]);

  const aniosPersonal = useMemo(() => {
    return [
      ...new Set(
        personalOperaciones.dotacion_mensual
          .map((m) => Number(m.anio))
          .filter(Boolean)
      ),
    ].sort((a, b) => a - b);
  }, [personalOperaciones.dotacion_mensual]);
  
  const dotacionMensualPersonal = useMemo(() => {
    const data = personalOperaciones.dotacion_mensual || [];
  
    if (anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES) {
      return data;
    }
  
    return data.filter(
      (m) => Number(m.anio) === Number(anioPersonalSeleccionado)
    );
  }, [personalOperaciones.dotacion_mensual, anioPersonalSeleccionado]);
  
  const promedioDotacionPersonal = useMemo(() => {
    const valores = dotacionMensualPersonal
      .map((m) => Number(m.dotacion_promedio))
      .filter((n) => !Number.isNaN(n));
  
    if (!valores.length) return null;
  
    return valores.reduce((acc, n) => acc + n, 0) / valores.length;
  }, [dotacionMensualPersonal]);

  // Dotación mensual completa, ordenada cronológicamente (sin filtro de año).
  const dotacionMensualOrdenada = useMemo(
    () =>
      [...(personalOperaciones.dotacion_mensual || [])].sort(
        (a, b) =>
          Number(a.anio) - Number(b.anio) ||
          Number(a.mes_numero) - Number(b.mes_numero)
      ),
    [personalOperaciones.dotacion_mensual]
  );

  const promedioSimple = (valores) =>
    valores.length
      ? valores.reduce((acc, n) => acc + n, 0) / valores.length
      : null;

  // Rotación por bajas de los últimos 12 meses.
  // Denominador: promedio de la dotación de cada uno de los últimos 12 meses
  // (más robusto que promediar solo inicio y fin). Si no hay 12 meses de
  // dotación, se usa el promedio inicio/fin que entrega el Apps Script.
  const rotacionCalculada = useMemo(() => {
    const resumen = personalOperaciones.resumen;

    const bajas = Number(resumen?.cantidad_bajas_operaciones);
    const bajasValidas = Number.isFinite(bajas) ? bajas : null;

    const ultimos12 = dotacionMensualOrdenada
      .slice(-12)
      .map((m) => Number(m.dotacion_promedio))
      .filter((n) => Number.isFinite(n));

    const usaPromedioMensual = ultimos12.length === 12;

    const dotacionPromedioFallback = Number(resumen?.dotacion_promedio);

    const dotacionPromedio = usaPromedioMensual
      ? promedioSimple(ultimos12)
      : Number.isFinite(dotacionPromedioFallback)
      ? dotacionPromedioFallback
      : null;

    const rotacionPct =
      bajasValidas !== null && dotacionPromedio > 0
        ? (bajasValidas / dotacionPromedio) * 100
        : null;

    return {
      bajas: bajasValidas,
      dotacionPromedio,
      usaPromedioMensual,
      rotacionPct,
      rotacionMensualPct: rotacionPct !== null ? rotacionPct / 12 : null,
      // A este ritmo, cada cuántos meses se renueva el equivalente a toda la dotación.
      recambioEnMeses:
        rotacionPct !== null && rotacionPct > 0 ? 1200 / rotacionPct : null,
    };
  }, [personalOperaciones.resumen, dotacionMensualOrdenada]);

  // Evolución: para cada mes, bajas de los 12 meses que terminan en ese mes
  // dividido por la dotación promedio de esos mismos 12 meses.
  const rotacionMovilData = useMemo(() => {
    const filas = [];

    for (let i = 11; i < dotacionMensualOrdenada.length; i++) {
      const ventana = dotacionMensualOrdenada.slice(i - 11, i + 1);

      const bajas = ventana.reduce(
        (acc, m) => acc + (Number(m.bajas_mes) || 0),
        0
      );

      const dotaciones = ventana
        .map((m) => Number(m.dotacion_promedio))
        .filter((n) => Number.isFinite(n));

      const promedio = promedioSimple(dotaciones);

      if (!promedio || promedio <= 0) continue;

      filas.push({
        mes: dotacionMensualOrdenada[i].mes_label,
        rotacion_pct: Math.round((bajas / promedio) * 1000) / 10,
        bajas,
        dotacion_promedio: Math.round(promedio * 10) / 10,
      });
    }

    return filas;
  }, [dotacionMensualOrdenada]);

  // Permanencia de las personas dadas de baja en los últimos 12 meses.
  const permanenciaBajas = useMemo(() => {
    const meses = (personalOperaciones.bajas || [])
      .map((p) => Number(p.meses_trabajados))
      .filter((n) => Number.isFinite(n));

    return {
      total: meses.length,
      menosDe6: meses.filter((n) => n < 6).length,
      entre6y12: meses.filter((n) => n >= 6 && n < 12).length,
      masDe12: meses.filter((n) => n >= 12).length,
    };
  }, [personalOperaciones.bajas]);

  const aniosTablaPersonal = useMemo(() => {
    const years = new Set();
  
    personalOperaciones.actuales.forEach((p) => {
      const y = getYearFromDateText(p.fecha_alta);
      if (y) years.add(y);
    });
  
    personalOperaciones.bajas.forEach((p) => {
      const y = getYearFromDateText(p.fecha_baja);
      if (y) years.add(y);
    });
  
    personalOperaciones.bajas_historicas.forEach((p) => {
      const yAlta = getYearFromDateText(p.fecha_alta);
      const yBaja = getYearFromDateText(p.fecha_baja);
      if (yAlta) years.add(yAlta);
      if (yBaja) years.add(yBaja);
    });

    return [...years].sort((a, b) => a - b);
  }, [
    personalOperaciones.actuales,
    personalOperaciones.bajas,
    personalOperaciones.bajas_historicas,
  ]);
  
  const personalActualFiltrado = useMemo(() => {
    if (anioTablaPersonalSeleccionado === PERSONAL_TODOS_LOS_ANIOS) {
      return personalOperaciones.actuales;
    }
  
    const anio = Number(anioTablaPersonalSeleccionado);
    const inicioAnio = new Date(anio, 0, 1);
    const finAnio = new Date(anio, 11, 31);

    const activoEnAnio = (p) => {
      const fechaAlta = parseDateText(p.fecha_alta);

      if (!fechaAlta || fechaAlta.getTime() > finAnio.getTime()) return false;

      // Personal actual: sin baja. Ex-personal: debe haberse ido en o después
      // del inicio del año.
      const fechaBaja = parseDateText(p.fecha_baja);
      return !fechaBaja || fechaBaja.getTime() >= inicioAnio.getTime();
    };

    const expersonal =
      personalOperaciones.bajas_historicas.length > 0
        ? personalOperaciones.bajas_historicas
        : personalOperaciones.bajas;

    return [...personalOperaciones.actuales, ...expersonal].filter(
      activoEnAnio
    );
  }, [
    personalOperaciones.actuales,
    personalOperaciones.bajas,
    personalOperaciones.bajas_historicas,
    anioTablaPersonalSeleccionado,
  ]);
  
  const bajasPersonalFiltradas = useMemo(() => {
    if (anioTablaPersonalSeleccionado === PERSONAL_TODOS_LOS_ANIOS) {
      return personalOperaciones.bajas;
    }
  
    const baseBajas =
      personalOperaciones.bajas_historicas.length > 0
        ? personalOperaciones.bajas_historicas
        : personalOperaciones.bajas;
  
    return baseBajas.filter((p) => {
      return (
        getYearFromDateText(p.fecha_baja) ===
        Number(anioTablaPersonalSeleccionado)
      );
    });
  }, [
    personalOperaciones.bajas,
    personalOperaciones.bajas_historicas,
    anioTablaPersonalSeleccionado,
  ]);

  
  
  const comparativaMOEnriquecida = useMemo(() => {
    return comparativaMO.map((p) => {
      const desvioVsPlan = getDeviationPct(
        p.dias_reales,
        p.dias_planificados
      );
  
      const desvioVsPresupuesto = getDeviationPct(
        p.dias_reales,
        p.dias_presupuestados
      );
  
      const fechaInput = toInputDate(p.fecha_inicio);
      const rangoPotencia = getPowerRange(p.potencia_kwp);
  
      return {
        ...p,
        fecha_input: fechaInput,
        mes_key: getMonthKey(p.fecha_inicio),
        mes_label: getMonthLabel(p.fecha_inicio),
        rango_potencia: rangoPotencia,
        rango_potencia_label: getPowerRangeLabel(rangoPotencia),
        desvio_vs_plan_pct: desvioVsPlan,
        desvio_vs_presupuesto_pct: desvioVsPresupuesto,
        desvio_abs_vs_plan_pct:
          desvioVsPlan === null ? null : Math.abs(desvioVsPlan),
        en_target:
          desvioVsPlan !== null ? Math.abs(desvioVsPlan) <= 10 : false,
      };
    });
  }, [comparativaMO]);

  const obrasComparativaMOOptions = useMemo(
    () =>
      [
        ...new Set(comparativaMOEnriquecida.map((p) => p.obra).filter(Boolean)),
      ].sort((a, b) => a.localeCompare(b)),
    [comparativaMOEnriquecida]
  );

  const comparativaMOFiltrada = useMemo(() => {
    return comparativaMOEnriquecida.filter((p) => {
      const coincideDesde =
        !fechaDesdeComparativaMO ||
        (p.fecha_input && p.fecha_input >= fechaDesdeComparativaMO);

      const coincideHasta =
        !fechaHastaComparativaMO ||
        (p.fecha_input && p.fecha_input <= fechaHastaComparativaMO);

      const coincidePotencia =
        rangoPotenciaComparativaMO.length === 0 ||
        rangoPotenciaComparativaMO.includes(p.rango_potencia_label);

      const noEstaExcluida = !obrasExcluidasComparativaMO.includes(p.obra);

      return (
        coincideDesde && coincideHasta && coincidePotencia && noEstaExcluida
      );
    });
  }, [
    comparativaMOEnriquecida,
    fechaDesdeComparativaMO,
    fechaHastaComparativaMO,
    rangoPotenciaComparativaMO,
    obrasExcluidasComparativaMO,
  ]);

  // Todo lo que muestra la solapa Comparativa MO sale de acá.
  // Desvío % = (real − referencia) / referencia. Positivo = usó más de lo
  // previsto (malo). Una obra solo entra en un cálculo si tiene AMBOS datos
  // (real y referencia) mayores a 0; nunca se completa con ceros.
  const analisisMO = useMemo(() => {
    const usarPlan = refComparativaMO === 'planificado';
    const positivo = (n) => typeof n === 'number' && Number.isFinite(n) && n > 0;
    const desvio = (real, ref) => ((real - ref) / ref) * 100;
    const suma = (lista, fn) => lista.reduce((acc, x) => acc + fn(x), 0);

    const obras = comparativaMOFiltrada.map((p, i) => {
      const diasRef = usarPlan ? p.dias_planificados : p.dias_presupuestados;
      const tieneDias = positivo(p.dias_reales) && positivo(diasRef);
      const tieneCosto =
        positivo(p.presupuesto_mo_usd) && positivo(p.gasto_mo_real_usd);

      const fecha = p.fecha_input || '';
      const anio = fecha ? Number(fecha.slice(0, 4)) : null;
      const mes = fecha ? Number(fecha.slice(5, 7)) : null;

      return {
        id: p.id || `${p.obra}-${i}`,
        obra: p.obra,
        fecha_inicio: p.fecha_inicio,
        fecha_input: fecha,
        trimestre: anio ? { anio, q: Math.ceil(mes / 3) } : null,
        kwp: positivo(p.potencia_kwp) ? p.potencia_kwp : null,
        rango: p.rango_potencia,
        diasReales: tieneDias ? p.dias_reales : null,
        diasRef: tieneDias ? diasRef : null,
        diasExtra: tieneDias ? p.dias_reales - diasRef : null,
        desvioDias: tieneDias ? desvio(p.dias_reales, diasRef) : null,
        presupuestoUsd: tieneCosto ? p.presupuesto_mo_usd : null,
        gastoUsd: tieneCosto ? p.gasto_mo_real_usd : null,
        saldoUsd: tieneCosto ? p.presupuesto_mo_usd - p.gasto_mo_real_usd : null,
        // Positivo = gastó de más que el presupuesto de MO (peor).
        desvioUsd: tieneCosto ? p.gasto_mo_real_usd - p.presupuesto_mo_usd : null,
        desvioCosto: tieneCosto
          ? desvio(p.gasto_mo_real_usd, p.presupuesto_mo_usd)
          : null,
      };
    });

    const agruparDias = (lista) => {
      const con = lista.filter((o) => o.desvioDias !== null);
      const real = suma(con, (o) => o.diasReales);
      const ref = suma(con, (o) => o.diasRef);
      return {
        n: con.length,
        real,
        ref,
        pct: ref > 0 ? desvio(real, ref) : null,
      };
    };

    const agruparCosto = (lista) => {
      const con = lista.filter((o) => o.desvioCosto !== null);
      const gasto = suma(con, (o) => o.gastoUsd);
      const presupuesto = suma(con, (o) => o.presupuestoUsd);
      const conKwp = con.filter((o) => o.kwp !== null);
      const kwp = suma(conKwp, (o) => o.kwp);

      const sobre = con.filter((o) => o.desvioUsd > 0);
      const ahorro = con.filter((o) => o.desvioUsd < 0);

      return {
        n: con.length,
        gasto,
        presupuesto,
        saldo: presupuesto - gasto,
        desvioUsd: gasto - presupuesto,
        sobrecostos: suma(sobre, (o) => o.desvioUsd),
        nSobre: sobre.length,
        ahorros: -suma(ahorro, (o) => o.desvioUsd),
        nAhorro: ahorro.length,
        pct: presupuesto > 0 ? desvio(gasto, presupuesto) : null,
        usdKwpReal: kwp > 0 ? suma(conKwp, (o) => o.gastoUsd) / kwp : null,
        usdKwpPres: kwp > 0 ? suma(conKwp, (o) => o.presupuestoUsd) / kwp : null,
      };
    };

    const conDias = obras.filter((o) => o.desvioDias !== null);
    const cumplen = conDias.filter((o) => o.desvioDias <= 10).length;
    const excedidas = conDias.filter((o) => o.desvioDias > 10).length;
    const porDebajo = conDias.filter((o) => o.desvioDias < -10).length;
    const enObjetivo = conDias.length - excedidas - porDebajo;

    const claveTrimestre = (t) => t.anio * 10 + t.q;

    const trimestres = [
      ...new Map(
        obras
          .filter((o) => o.trimestre)
          .map((o) => [claveTrimestre(o.trimestre), o.trimestre])
      ).entries(),
    ]
      .sort((a, b) => a[0] - b[0])
      .map(([clave, t]) => {
        const delTrimestre = obras.filter(
          (o) => o.trimestre && claveTrimestre(o.trimestre) === clave
        );

        const dias = agruparDias(delTrimestre);
        const costoTrimestre = agruparCosto(delTrimestre);
        const meses = [
          'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
          'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
        ];

        return {
          label: `${meses[(t.q - 1) * 3]}–${meses[t.q * 3 - 1]} ${String(
            t.anio
          ).slice(-2)}`,
          periodo: `${meses[(t.q - 1) * 3]}–${meses[t.q * 3 - 1]}`,
          anio: t.anio,
          obras: delTrimestre.length,
          dias: dias.pct,
          diasReales: dias.real,
          diasPrevistos: dias.ref,
          costo: costoTrimestre.pct,
          usd: costoTrimestre.n > 0 ? costoTrimestre.desvioUsd : null,
        };
      });

    const sumaUsd = (lista) =>
      suma(
        lista.filter((o) => o.desvioUsd !== null),
        (o) => o.desvioUsd
      );

    const grupos = [
      {
        clave: 'excedidas',
        label: 'Excedidas (más de +10%)',
        color: '#ff5f5f',
        lista: conDias.filter((o) => o.desvioDias > 10),
      },
      {
        clave: 'objetivo',
        label: 'En objetivo (±10%)',
        color: '#4fc3f7',
        lista: conDias.filter((o) => o.desvioDias >= -10 && o.desvioDias <= 10),
      },
      {
        clave: 'debajo',
        label: 'Por debajo (menos de −10%)',
        color: '#95de1d',
        lista: conDias.filter((o) => o.desvioDias < -10),
      },
    ].map((g) => ({
      clave: g.clave,
      label: g.label,
      color: g.color,
      n: g.lista.length,
      usd: sumaUsd(g.lista),
    }));

    const conUsd = obras.filter((o) => o.desvioUsd !== null);

    const porRango = ['chica', 'mediana', 'grande', 'parque']
      .map((clave) => {
        const lista = obras.filter((o) => o.rango === clave);

        return {
          clave,
          label: getPowerRangeLabel(clave),
          obras: lista.length,
          dias: agruparDias(lista),
          costo: agruparCosto(lista),
        };
      })
      .filter((r) => r.obras > 0);

    return {
      obras,
      conDias,
      sinDias: obras.length - conDias.length,
      cumplen,
      excedidas,
      porDebajo,
      enObjetivo,
      cumplimientoPct: conDias.length ? (cumplen / conDias.length) * 100 : null,
      dias: agruparDias(obras),
      costo: agruparCosto(obras),
      trimestres,
      porRango,
      grupos,
      topSobrecostos: conUsd
        .filter((o) => o.desvioUsd > 0)
        .sort((a, b) => b.desvioUsd - a.desvioUsd)
        .slice(0, 5),
      topAhorros: conUsd
        .filter((o) => o.desvioUsd < 0)
        .sort((a, b) => a.desvioUsd - b.desvioUsd)
        .slice(0, 5),
    };
  }, [comparativaMOFiltrada, refComparativaMO]);

  // Frase de lectura rápida para dirección, armada solo con datos calculados.
  const lecturaMO = useMemo(() => {
    const a = analisisMO;

    if (!a.conDias.length) return '';

    const refTxt =
      refComparativaMO === 'planificado' ? 'planificado' : 'presupuestado';
    const frases = [
      `De ${a.conDias.length} obras con datos, ${a.cumplen} (${Math.round(
        a.cumplimientoPct
      )}%) quedaron dentro de lo previsto (hasta +10% de días).`,
    ];

    if (a.dias.pct !== null) {
      frases.push(
        `En conjunto usaron ${Math.abs(a.dias.pct).toFixed(1)}% ${
          a.dias.pct >= 0 ? 'más' : 'menos'
        } días de mano de obra que lo ${refTxt}.`
      );
    }

    if (a.costo.pct !== null) {
      frases.push(
        `El costo de MO fue ${Math.abs(a.costo.pct).toFixed(1)}% ${
          a.costo.pct >= 0 ? 'mayor' : 'menor'
        } al presupuesto (${
          a.costo.saldo >= 0 ? 'saldo a favor de' : 'excedido en'
        } ${formatUsdAbs(a.costo.saldo)}).`
      );
    }

    // El total conjunto puede verse bien aunque cada obra se desvíe mucho:
    // los desvíos hacia arriba y hacia abajo se compensan.
    if (
      a.dias.pct !== null &&
      Math.abs(a.dias.pct) <= 10 &&
      a.enObjetivo / a.conDias.length < 0.5
    ) {
      frases.push(
        `Ojo: solo ${a.enObjetivo} de ${a.conDias.length} obras quedaron dentro de ±10%; el resultado conjunto compensa desvíos grandes en ambos sentidos.`
      );
    }

    return frases.join(' ');
  }, [analisisMO, refComparativaMO]);

  // Una barra por obra con días reales y referencia cargados.
  // Una barra por obra. Hacia la derecha siempre es peor (más días / más USD).
  const datosGraficoMO = useMemo(() => {
    const usd = metricaMO === 'usd';
    const base = usd
      ? analisisMO.obras.filter((o) => o.desvioUsd !== null)
      : analisisMO.conDias;

    const lista = base.map((o) => {
      const valor = usd ? o.desvioUsd : o.desvioDias;

      return {
        ...o,
        valor,
        etiqueta: `${o.obra}  ${
          usd ? formatUsdSigned(valor) : formatSignedPercent(valor)
        }`,
        fill: colorDesvioMO(usd ? o.desvioCosto : o.desvioDias),
      };
    });

    return lista.sort(
      ordenGraficoMO === 'desvio'
        ? (a, b) => b.valor - a.valor
        : (a, b) =>
            (a.fecha_input || '9999').localeCompare(b.fecha_input || '9999')
    );
  }, [analisisMO, ordenGraficoMO, metricaMO]);

  // Eje del gráfico. En %, se corta en +150% para que una obra extrema no
  // achate a las demás (el valor real queda escrito junto al nombre).
  const ejeGraficoMO = useMemo(() => {
    const valores = datosGraficoMO.map((o) => o.valor);
    const max = valores.length ? Math.max(...valores) : 0;
    const min = valores.length ? Math.min(...valores) : 0;

    if (metricaMO === 'usd') {
      // Redondeo a múltiplos "limpios" para que las marcas del eje sean legibles.
      const unidad = Math.max(Math.abs(min), Math.abs(max)) > 10000 ? 5000 : 1000;

      return {
        min: Math.min(-unidad, Math.floor(min / unidad) * unidad),
        max: Math.max(unidad, Math.ceil(max / unidad) * unidad),
        recortado: false,
      };
    }

    return {
      min: Math.min(-20, Math.floor(min / 10) * 10),
      max: Math.min(150, Math.max(20, Math.ceil(max / 10) * 10)),
      recortado: max > 150,
    };
  }, [datosGraficoMO, metricaMO]);

  // Puente: presupuesto + sobrecostos − ahorros = gasto real.
  const puenteMO = useMemo(() => {
    const c = analisisMO.costo;

    if (!c.n) return [];

    return [
      {
        nombre: 'Presupuesto',
        base: 0,
        valor: c.presupuesto,
        color: '#4fc3f7',
        texto: formatUsdAbs(c.presupuesto),
        detalle: `${c.n} obras con costo cargado`,
      },
      {
        nombre: 'Sobrecostos',
        base: c.presupuesto,
        valor: c.sobrecostos,
        color: '#ff5f5f',
        texto: `+${formatUsdAbs(c.sobrecostos)}`,
        detalle: `${c.nSobre} obras gastaron más de lo presupuestado`,
      },
      {
        nombre: 'Ahorros',
        base: c.presupuesto + c.sobrecostos - c.ahorros,
        valor: c.ahorros,
        color: '#95de1d',
        texto: `−${formatUsdAbs(c.ahorros)}`,
        detalle: `${c.nAhorro} obras gastaron menos de lo presupuestado`,
      },
      {
        nombre: 'Gasto real',
        base: 0,
        valor: c.gasto,
        color: '#9b7bff',
        texto: formatUsdAbs(c.gasto),
        detalle: '',
      },
    ];
  }, [analisisMO]);

  // Eje del puente con marcas "redondas" (0, 50k, 100k...).
  const ejePuenteMO = useMemo(() => {
    const maximo = puenteMO.length
      ? Math.max(...puenteMO.map((r) => r.base + r.valor))
      : 0;

    const potencia = Math.pow(10, Math.floor(Math.log10(Math.max(maximo, 1))));
    const paso = potencia >= 10000 ? potencia / 2 : potencia;
    const tope = Math.max(paso, Math.ceil((maximo * 1.05) / paso) * paso);
    const marcas = [];

    for (let v = 0; v <= tope; v += paso) marcas.push(v);

    return { tope, marcas };
  }, [puenteMO]);

  // Observaciones automáticas: concentración de sobrecostos y de ahorros.
  const insightsMO = useMemo(() => {
    const c = analisisMO.costo;
    const items = [];

    if (!c.n) return items;

    const conUsd = analisisMO.obras.filter((o) => o.desvioUsd !== null);
    const sobre = conUsd
      .filter((o) => o.desvioUsd > 0)
      .sort((a, b) => b.desvioUsd - a.desvioUsd);
    const ahorro = conUsd
      .filter((o) => o.desvioUsd < 0)
      .sort((a, b) => a.desvioUsd - b.desvioUsd);

    if (sobre.length && c.sobrecostos > 0) {
      const top = sobre[0];
      const parte = (top.desvioUsd / c.sobrecostos) * 100;

      if (parte >= 25) {
        items.push({
          texto: `${top.obra} explica el ${Math.round(parte)}% de todos los sobrecostos (${formatUsdAbs(top.desvioUsd)} de ${formatUsdAbs(c.sobrecostos)}).`,
        });
      }
    }

    if (ahorro.length >= 2 && c.ahorros > 0) {
      const dos = ahorro.slice(0, 2);
      const ahorroDos = -(dos[0].desvioUsd + dos[1].desvioUsd);
      const parte = (ahorroDos / c.ahorros) * 100;

      if (parte >= 50) {
        const sin = c.saldo - ahorroDos;

        items.push({
          texto: `Las 2 obras que más ahorraron (${dos[0].obra} y ${dos[1].obra}) explican el ${Math.round(parte)}% del ahorro total. Si hubieran cerrado justo en su presupuesto, el resultado sería ${
            sin >= 0 ? 'un saldo a favor de' : 'un exceso de'
          } ${formatUsdAbs(sin)}.`,
        });
      }
    }

    return items;
  }, [analisisMO]);

  const resultadoFavorMO = analisisMO.costo.n > 0 && analisisMO.costo.saldo >= 0;

  const tablaMO = useMemo(() => {
    const q = busquedaComparativaMO.trim().toLowerCase();
    const factor = ordenMO.dir === 'asc' ? 1 : -1;

    return analisisMO.obras
      .filter((o) => !q || o.obra.toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[ordenMO.campo];
        const bv = b[ordenMO.campo];
        const vacio = (v) => v === null || v === undefined || v === '';

        if (vacio(av) && vacio(bv)) return 0;
        if (vacio(av)) return 1;
        if (vacio(bv)) return -1;
        if (typeof av === 'string') return factor * av.localeCompare(bv);

        return factor * (av - bv);
      });
  }, [analisisMO, busquedaComparativaMO, ordenMO]);

  const handleOrdenMO = (campo) =>
    setOrdenMO((actual) =>
      actual.campo === campo
        ? { campo, dir: actual.dir === 'asc' ? 'desc' : 'asc' }
        : { campo, dir: campo === 'obra' ? 'asc' : 'desc' }
    );

  const resetFiltrosComparativaMO = () => {
    setBusquedaComparativaMO('');
    setFechaDesdeComparativaMO('');
    setFechaHastaComparativaMO('');
    setRangoPotenciaComparativaMO([]);
    setObrasExcluidasComparativaMO([]);
  };

  const variacionInteranualPotencia = useMemo(() => {
    const resultadoVacio = {
      disponible: false,
      anioAnterior: null,
      ultimoMes: null,
      periodoLabel: '',
      totalActual: 0,
      totalAnterior: 0,
      diferenciaKwp: 0,
      variacionPct: null,
    };
  
    if (
      anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
    ) {
      return resultadoVacio;
    }
  
    const anioActual = Number(anioPotenciaSeleccionado);
  
    if (!anioActual) {
      return resultadoVacio;
    }
  
    const anioAnterior = anioActual - 1;
  
    const datosAnioActual = potenciaInstalada.find(
      (item) => Number(item.anio) === anioActual
    );
  
    const datosAnioAnterior = potenciaInstalada.find(
      (item) => Number(item.anio) === anioAnterior
    );
  
    if (!datosAnioActual || !datosAnioAnterior) {
      return {
        ...resultadoVacio,
        anioAnterior,
      };
    }
  
    const mesesActuales = Array.isArray(
      datosAnioActual.meses
    )
      ? datosAnioActual.meses
      : [];
  
    const mesesAnteriores = Array.isArray(
      datosAnioAnterior.meses
    )
      ? datosAnioAnterior.meses
      : [];
  
    /*
     * Se busca el último mes del año seleccionado
     * que tenga potencia instalada.
     */
  
    const numerosMesesConPotencia = mesesActuales
      .filter((mes) => Number(mes.total_kwp || 0) > 0)
      .map((mes) => Number(mes.mes_numero))
      .filter(
        (mesNumero) =>
          mesNumero >= 1 && mesNumero <= 12
      );
  
    if (!numerosMesesConPotencia.length) {
      return {
        ...resultadoVacio,
        anioAnterior,
      };
    }
  
    const ultimoMes = Math.max(
      ...numerosMesesConPotencia
    );
  
    /*
     * Se suma el año actual hasta el último mes cargado.
     */
  
    const totalActual = mesesActuales
      .filter(
        (mes) =>
          Number(mes.mes_numero) >= 1 &&
          Number(mes.mes_numero) <= ultimoMes
      )
      .reduce(
        (acumulado, mes) =>
          acumulado + Number(mes.total_kwp || 0),
        0
      );
  
    /*
     * Se suma el año anterior exactamente
     * hasta el mismo mes.
     */
  
    const totalAnterior = mesesAnteriores
      .filter(
        (mes) =>
          Number(mes.mes_numero) >= 1 &&
          Number(mes.mes_numero) <= ultimoMes
      )
      .reduce(
        (acumulado, mes) =>
          acumulado + Number(mes.total_kwp || 0),
        0
      );
  
    if (totalAnterior <= 0) {
      return {
        ...resultadoVacio,
        anioAnterior,
        ultimoMes,
        totalActual,
      };
    }
  
    const diferenciaKwp =
      totalActual - totalAnterior;
  
    const variacionPct =
      (diferenciaKwp / totalAnterior) * 100;
  
    const nombresMeses = [
      '',
      'ene',
      'feb',
      'mar',
      'abr',
      'may',
      'jun',
      'jul',
      'ago',
      'sept',
      'oct',
      'nov',
      'dic',
    ];
  
    const periodoLabel =
      ultimoMes === 12
        ? 'año completo'
        : `ene–${nombresMeses[ultimoMes]}`;
  
    return {
      disponible: true,
      anioAnterior,
      ultimoMes,
      periodoLabel,
      totalActual,
      totalAnterior,
      diferenciaKwp,
      variacionPct,
    };
  }, [
    potenciaInstalada,
    anioPotenciaSeleccionado,
  ]);

  const mostrarProyeccionAnual =
  anioPotenciaSeleccionado !== POTENCIA_TODOS_LOS_MESES &&
  Number(potenciaAnioActual.cantidad_meses_con_potencia || 0) > 0 &&
  Number(potenciaAnioActual.cantidad_meses_con_potencia || 0) < 12;

  const handleSort = (field) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const updateForm = (field, value) => {
    setFormEstimacion((p) => {
      const siguiente = { ...p, [field]: value };

      if (field === 'modalidad') {
        siguiente.trasladoAlojamiento = value === '1' ? 'N/A' : '';
      }

      // Las jornadas con estadía en el lugar necesitan el tiempo
      // alojamiento → obra.
      if (field === 'jornada' && value !== 'lv' && p.modalidad === '1') {
        siguiente.modalidad = '2';
        siguiente.trasladoAlojamiento = '';
      }

      // Al desactivar "presupuestar combustible" se limpia lo que se haya
      // completado, para no dejar datos ocultos a mitad de cargar.
      if (field === 'presupuestarCombustible' && value === 'no') {
        siguiente.distanciaKm = '';
        siguiente.vehiculos = {};
      }

      return siguiente;
    });

    setErrorEstimacion('');
  };

  // Vehículos elegidos para calcular el combustible: un mapa id de vehículo
  // (modelo + combustible) → cantidad. Tildar agrega el vehículo con
  // cantidad 1; destildar lo quita.
  const toggleVehiculo = (id) => {
    setFormEstimacion((p) => {
      const vehiculos = { ...p.vehiculos };
      if (vehiculos[id]) delete vehiculos[id];
      else vehiculos[id] = 1;
      return { ...p, vehiculos };
    });
    setErrorEstimacion('');
  };

  const setCantidadVehiculo = (id, cantidad) => {
    setFormEstimacion((p) => ({
      ...p,
      vehiculos: { ...p.vehiculos, [id]: Math.max(1, Math.round(cantidad) || 1) },
    }));
  };

  const resetFormEstimacion = () => {
    setResultadoEstimacion(null);
    setErrorEstimacion('');
    setSimOperarios('');
    setFormEstimacion({
      nombre: '',
      potencia: '',
      operarios: '',
      indicador: '',
      lugar: '',
      modalidad: '1',
      trasladoEmpresa: '',
      trasladoAlojamiento: 'N/A',
      seguridad: '10',
      jornada: 'lv',
      supervisor: 'no',
      tarifaInstalador: '',
      tarifaSupervisor: '',
      viaticoPorDia: '',
      alojamientoPorNoche: '',
      presupuestarCombustible: 'no',
      distanciaKm: '',
      vehiculos: {},
      horarioModo: 'estandar',
      horaInicio: '08:00',
      horaFin: '17:00',
      almuerzo: '1',
      sabInicio: '08:00',
      sabFin: '13:00',
      fechaInicio: '',
      tipoClienteRef: 'Todos los clientes',
      implantacionRef: 'Todas las implantaciones',
      estructuraRef: 'Todas las estructuras',
      potenciaRef: 'Todas las potencias',
    });
  };

  // Último valor de "costo instalador por día" cargado en la hoja de MO.
  const tarifaInstaladorSugerida = useMemo(() => {
    const conTarifa = comparativaMO
      .filter((o) => Number.isFinite(o.costo_instalador_dia) && o.costo_instalador_dia > 0)
      .sort((a, b) =>
        (toInputDate(b.fecha_inicio) || '').localeCompare(
          toInputDate(a.fecha_inicio) || ''
        )
      );

    return conTarifa.length ? conTarifa[0].costo_instalador_dia : null;
  }, [comparativaMO]);

  // Horario de trabajo según lo que hay cargado en el formulario (si es
  // inválido se muestra el estándar y el error aparece al lado de los campos).
  const horarioVivo = horarioDesdeForm(
    formEstimacion,
    JORNADAS_OBRA[formEstimacion.jornada].trabajaSabado
  );

  const calcularEstimacion = () => {
    const A = formEstimacion.nombre.trim();
    const E = formEstimacion.lugar.trim();
    const jornadaClave = formEstimacion.jornada;
    const jornada = JORNADAS_OBRA[jornadaClave] || JORNADAS_OBRA.lv;
    const F = jornada.seQuedaEnLugar ? '2' : formEstimacion.modalidad;
    const B = parseNum(formEstimacion.potencia);
    const C = parseNum(formEstimacion.operarios);
    const D = parseNum(formEstimacion.indicador);
    const G = parseNum(formEstimacion.trasladoEmpresa);
    const H = F === '1' ? 0 : parseNum(formEstimacion.trasladoAlojamiento);
    const XS = parseNum(formEstimacion.seguridad);
    const conSupervisor = formEstimacion.supervisor === 'si';
    const { horario, error: errorHorario } = horarioDesdeForm(
      formEstimacion,
      jornada.trabajaSabado
    );

    const textoTarifaInst = String(formEstimacion.tarifaInstalador).trim();
    const textoTarifaSup = String(formEstimacion.tarifaSupervisor).trim();
    const textoViatico = String(formEstimacion.viaticoPorDia).trim();
    const textoAlojamiento = String(formEstimacion.alojamientoPorNoche).trim();
    const tarifaInstalador = textoTarifaInst ? parseNum(textoTarifaInst) : null;
    const tarifaSupervisor = textoTarifaSup ? parseNum(textoTarifaSup) : null;
    const viatico = textoViatico ? parseNum(textoViatico) : null;
    const alojamiento = textoAlojamiento ? parseNum(textoAlojamiento) : null;
    const presupuestarCombustible =
      formEstimacion.presupuestarCombustible === 'si';
    const textoDistancia = String(formEstimacion.distanciaKm).trim();
    const distanciaKm =
      presupuestarCombustible && textoDistancia
        ? parseNum(textoDistancia)
        : null;
    const vehiculosElegidos = presupuestarCombustible
      ? Object.entries(formEstimacion.vehiculos)
          .filter(([, cantidad]) => Number(cantidad) > 0)
          .map(([id, cantidad]) => {
            const v = VEHICULOS_FLOTA.find((x) => x.id === id);
            return v ? { ...v, cantidad: Number(cantidad) } : null;
          })
          .filter(Boolean)
      : [];

    if (!A || !E) {
      setErrorEstimacion('Completá el nombre y el lugar.');
      return;
    }
    if (errorHorario) {
      setErrorEstimacion(errorHorario);
      return;
    }
    if ([B, C, D, G, XS].some(Number.isNaN) || (F === '2' && Number.isNaN(H))) {
      setErrorEstimacion('Valores numéricos incompletos.');
      return;
    }
    if (B <= 0 || C <= 0 || D <= 0 || G < 0 || XS < 0 || (F === '2' && H < 0)) {
      setErrorEstimacion(
        'Potencia, operarios e indicador deben ser mayores a 0; traslados y seguridad no pueden ser negativos.'
      );
      return;
    }
    if (
      (tarifaInstalador !== null &&
        (Number.isNaN(tarifaInstalador) || tarifaInstalador < 0)) ||
      (tarifaSupervisor !== null &&
        (Number.isNaN(tarifaSupervisor) || tarifaSupervisor < 0))
    ) {
      setErrorEstimacion('Los valores de mano de obra deben ser números positivos.');
      return;
    }
    if (
      (viatico !== null && (Number.isNaN(viatico) || viatico < 0)) ||
      (alojamiento !== null && (Number.isNaN(alojamiento) || alojamiento < 0))
    ) {
      setErrorEstimacion('Los valores de viáticos y alojamiento deben ser números positivos.');
      return;
    }
    if (distanciaKm !== null && (Number.isNaN(distanciaKm) || distanciaKm < 0)) {
      setErrorEstimacion('La distancia obrador ↔ obra debe ser un número positivo.');
      return;
    }
    if (distanciaKm !== null && vehiculosElegidos.length === 0) {
      setErrorEstimacion('Elegí al menos un vehículo para calcular el combustible.');
      return;
    }
    if (distanciaKm === null && vehiculosElegidos.length > 0) {
      setErrorEstimacion(
        'Ingresá la distancia obrador ↔ obra para calcular el combustible.'
      );
      return;
    }
    if (tarifaInstalador === null && tarifaSupervisor !== null) {
      setErrorEstimacion('Ingresá también el valor de mano de obra del instalador.');
      return;
    }
    if (tarifaInstalador !== null && conSupervisor && tarifaSupervisor === null) {
      setErrorEstimacion(
        'Ingresá el valor de mano de obra del supervisor (o elegí "Sin supervisor").'
      );
      return;
    }

    const plan = calcularPlanObra({
      B,
      C,
      D,
      G,
      H,
      XS,
      jornada: jornadaClave,
      modalidad: F,
      supervisor: conSupervisor,
      tarifaInstalador,
      tarifaSupervisor,
      viatico,
      alojamiento,
      distanciaKm,
      vehiculos: vehiculosElegidos,
      horario,
      fechaInicio: formEstimacion.fechaInicio,
    });

    if (plan.error) {
      setErrorEstimacion(plan.error);
      return;
    }

    setResultadoEstimacion({
      nombre: A,
      potencia: B,
      operarios: C,
      indicador: D,
      lugar: E,
      modalidad: F,
      trasladoEmpresa: G,
      trasladoAlojamiento: F === '1' ? 'N/A' : H,
      seguridad: XS,
      horasTotales: plan.horasTotales,
      horasPorOperario: plan.horasPorOperario,
      horasDiarias: plan.horasDiarias,
      horasPlanBase: plan.horasPlanBase,
      horasUnDiaMenos: plan.horasUnDiaMenos,
      diasNecesarios: plan.diasNecesarios,
      diasConSeguridad: plan.diasConSeguridad,
      diasHombre: plan.diasHombre,
      factorSeguridad: plan.factorSeguridad,
      jornada: jornadaClave,
      calendario: plan.calendario,
      horario: plan.horario,
      conSupervisor,
      costo: plan.costo,
      vueltaSabadoDisponible: plan.vueltaSabadoDisponible,
      tipoClienteRef: formEstimacion.tipoClienteRef,
      implantacionRef: formEstimacion.implantacionRef,
      estructuraRef: formEstimacion.estructuraRef,
    });
    setSimOperarios('');
    setErrorEstimacion('');
    registrarUso('estimador', 'calculo');
  };

  const simularOperarios = () => {
    if (!resultadoEstimacion) return null;
    const C2 = parseNum(simOperarios);
    if (Number.isNaN(C2) || C2 <= 0) return null;
    return {
      operarios: C2,
      dias: Math.ceil(resultadoEstimacion.diasHombre / C2),
    };
  };

  const simulacion = simularOperarios();

  const exportarInformePDF = () => {
    if (!resultadoEstimacion) return;

    const html = construirHtmlInforme(resultadoEstimacion);
    const w = window.open('', '_blank');

    if (!w) {
      alert('Permití las ventanas emergentes para exportar el informe.');
      return;
    }

    w.document.open();
    w.document.write(html);
    w.document.close();
    registrarUso('estimador', 'pdf');
  };

  const actualizandoAlgo =
    loading ||
    loadingProyectos ||
    loadingPotencia ||
    loadingPersonal ||
    loadingComparativaMO;

  // La portada y las solicitudes no dependen de los datos del panel: no esperan.
  if (loading && obras.length === 0 && tabActiva !== 'inicio' && tabActiva !== 'solicitudes' && tabActiva !== 'cables') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-transparent">
        <div className="text-center" role="status" aria-label="Cargando datos">
          <svg
            viewBox="0 0 200 156"
            width="280"
            height="218"
            aria-hidden="true"
            className="mx-auto"
          >
            {/* recorrido de carga: una barra minimalista que da la vuelta al perímetro */}
            <rect
              x="3"
              y="3"
              width="194"
              height="150"
              rx="24"
              fill="none"
              stroke="#2c5059"
              strokeWidth="2"
            />
            <rect
              className="sol-borde"
              x="3"
              y="3"
              width="194"
              height="150"
              rx="24"
              fill="none"
              stroke="#95de1d"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="16 84"
            />
            {/* panel solar */}
            <g transform="translate(30 50) skewX(-14)">
              <rect
                x="-4"
                y="-4"
                width="121"
                height="68"
                rx="4"
                fill="#16323a"
                stroke="#55787f"
                strokeWidth="2"
              />
              {Array.from({ length: 12 }).map((_, i) => {
                const col = i % 4;
                const fila = Math.floor(i / 4);
                return (
                  <rect
                    key={i}
                    className="sol-celda"
                    style={{ '--i': fila * 4 + (fila % 2 ? 3 - col : col) }}
                    x={col * 29}
                    y={fila * 22}
                    width="26"
                    height="19"
                    rx="2"
                    fill="#24525a"
                  />
                );
              })}
            </g>
            <path
              d="M78 120 L68 140 M108 120 L118 140 M58 140 H128"
              stroke="#55787f"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            {/* sol: va al frente, después del panel, para que nunca quede tapado */}
            <g className="sol-rayos" stroke="#ffc933" strokeWidth="2.4" strokeLinecap="round">
              {Array.from({ length: 8 }).map((_, i) => (
                <line
                  key={i}
                  x1="152"
                  y1="22"
                  x2="152"
                  y2="28"
                  transform={`rotate(${i * 45} 152 44)`}
                />
              ))}
            </g>
            <circle className="sol-sol" cx="152" cy="44" r="11" fill="#ffc933" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cx(
        'min-h-screen bg-white text-gray-900 dark:bg-transparent dark:text-gray-50',
        saliendo && 'vista-saliendo'
      )}
    >
      <header
        className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 shadow-lg shadow-black/20 sm:px-6"
        style={{ background: 'linear-gradient(110deg, #123138 0%, #1d4a50 55%, #24604f 100%)' }}
      >
        <div className="flex items-center">
          {tabActiva !== 'inicio' && (
            <button
              type="button"
              onClick={() => irA('inicio')}
              title="Volver a la pantalla de inicio"
              className="mr-4 flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-[#95de1d] px-3.5 py-2 text-sm font-bold text-gray-900 shadow-md shadow-black/30 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#a8ee3a] hover:shadow-lg active:translate-y-0 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <RiHome2Line className="size-5" aria-hidden="true" />
              <span className="hidden sm:inline">Volver al inicio</span>
              <span className="sm:hidden">Inicio</span>
            </button>
          )}
          <NombreSoltrack />
        </div>
        <div className="flex items-center gap-3">
          {lastUpdate && (
            <span className="hidden text-xs text-gray-500 dark:text-gray-500 sm:inline">
              Actualizado: {lastUpdate}
            </span>
          )}
          <Button
            variant="secondary"
            onClick={fetchAllData}
            isLoading={actualizandoAlgo}
            loadingText="Actualizando..."
          >
            ↻ Actualizar
          </Button>
        </div>
      </header>

      {tabActiva !== 'inicio' && (
      <div className="mx-auto max-w-[1760px] px-6 pt-4">
        <ContenedorTabs activa={tabActiva}>
        <TabNavigation>
          <TabNavigationLink
            active={false}
            onClick={() => irA('inicio')}
            className="cursor-pointer gap-1.5"
          >
            <RiHome2Line className="size-4" aria-hidden="true" />
            Inicio
          </TabNavigationLink>
          {DASHBOARD_TABS.map(([id, label, Icon]) => (
            <React.Fragment key={id}>
              {id === 'accesos' &&
                ACCESOS_EXTERNOS.map((a) => (
                  <TabNavigationLink
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${a.label}: se abre la planilla en otra pestaña`}
                    className="cursor-pointer gap-1.5"
                  >
                    <a.icono className="size-4" aria-hidden="true" />
                    {a.label}
                    <RiExternalLinkLine className="size-3.5 opacity-70" aria-hidden="true" />
                  </TabNavigationLink>
                ))}
              <TabNavigationLink
                active={tabActiva === id}
                onClick={() => irA(id)}
                className="cursor-pointer gap-1.5"
              >
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </TabNavigationLink>
            </React.Fragment>
          ))}
        </TabNavigation>
        </ContenedorTabs>
        <FuenteDatos tab={tabActiva} />
      </div>
      )}

      {/* ── INICIO (portada) ── */}
      {tabActiva === 'inicio' && (
        <main className="mx-auto max-w-[1760px] px-6 py-10 2xl:px-10">
          {/* Portada con foto de fondo */}
          <div className="relative mb-10 flex min-h-[300px] items-end overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-black/30 md:min-h-[400px] xl:min-h-[46vh] 2xl:min-h-[50vh]">
            <img
              src="/fotos/portada.jpg"
              alt=""
              fetchPriority="high"
              className="foto-zoom absolute inset-0 size-full object-cover"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to top, rgba(14,34,40,0.94) 0%, rgba(18,49,56,0.6) 40%, rgba(18,49,56,0.08) 100%), linear-gradient(100deg, rgba(18,49,56,0.55) 0%, transparent 55%)',
              }}
            />
            <div className="relative p-6 md:p-10 2xl:p-14">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#95de1d] backdrop-blur-sm">
                <span className="size-1.5 rounded-full bg-[#95de1d]" />
                ECOVATIO · Energía solar
              </div>
              <h1 className="max-w-3xl">
                <img src="/logo/soltrack-horizontal-oscuro.svg" alt="Soltrack" className="h-14 w-auto md:h-20 2xl:h-24" />
              </h1>
              <p className="mt-3 max-w-xl text-base text-gray-200 md:text-lg 2xl:max-w-2xl 2xl:text-xl">
                Indicadores, tableros y herramientas para gestionar cada obra fotovoltaica. Elegí a qué sección querés entrar.
              </p>
            </div>
          </div>

          {GRUPOS_INICIO.map((g) => (
            <section key={g.titulo} className="mb-12">
              <div className="grupo-foto relative mb-5 flex items-center gap-4 overflow-hidden rounded-2xl border border-white/10 p-5 md:p-6">
                <div
                  aria-hidden="true"
                  className="foto-zoom absolute inset-0"
                  style={{
                    backgroundImage: `url(${g.foto})`,
                    backgroundSize: g.fotoTam,
                    backgroundPosition: g.fotoPos,
                    backgroundRepeat: 'no-repeat',
                  }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(95deg, rgba(14,34,40,0.95) 0%, rgba(18,49,56,0.8) 38%, rgba(18,49,56,0.12) 70%, rgba(18,49,56,0.05) 100%)',
                  }}
                />
                <div
                  className="relative flex size-12 shrink-0 items-center justify-center rounded-xl backdrop-blur-sm"
                  style={{ background: g.color + '33', color: g.color, border: `1px solid ${g.color}55` }}
                >
                  <g.icono className="size-6" aria-hidden="true" />
                </div>
                <div className="relative">
                  <h2 className="text-xl font-bold md:text-2xl">{g.titulo}</h2>
                  <p className="text-sm text-gray-200">{g.descripcion}</p>
                </div>
              </div>

              <div
                className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${
                  g.tabs.length >= 6
                    ? 'xl:grid-cols-6'
                    : g.tabs.length >= 5
                    ? 'xl:grid-cols-5'
                    : ''
                }`}
              >
                {g.tabs.map((id) => {
                  const ext = ACCESOS_EXTERNOS.find((x) => x.id === id);
                  if (ext) {
                    const a = ext;
                    const orden = GRUPOS_INICIO.flatMap((x) => x.tabs).indexOf(id);
                    return (
                      <a
                        key={a.id}
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tarjeta-inicio group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-gray-900/70 p-5 text-left shadow-lg shadow-black/20 transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[var(--c)] hover:shadow-2xl active:translate-y-0 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c)]"
                        style={{ '--c': a.color, '--i': orden }}
                      >
                        <div
                          className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-20 blur-2xl transition-opacity duration-200 group-hover:opacity-40"
                          style={{ background: a.color }}
                        />
                        <div
                          className="relative mb-4 flex size-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                          style={{ background: a.color + '26', color: a.color }}
                        >
                          <a.icono className="size-6" aria-hidden="true" />
                        </div>
                        <div className="relative text-base font-bold">{a.label}</div>
                        <div className="relative mt-1 text-sm text-gray-400">{a.descripcion}</div>
                        <div className="relative mt-3 flex items-center gap-1 text-xs text-gray-400">
                          <RiLockUnlockLine className="size-3.5" aria-hidden="true" />
                          Acceso sin usuario ni contraseña
                        </div>
                        <div
                          className="relative mt-auto flex items-center gap-1 pt-4 text-sm font-semibold"
                          style={{ color: a.color }}
                        >
                          Abrir
                          <RiExternalLinkLine
                            className="size-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                            aria-hidden="true"
                          />
                        </div>
                      </a>
                    );
                  }
                  const tab = DASHBOARD_TABS.find((t) => t[0] === id);
                  const info = INFO_TABS[id];
                  const Icono = tab[2];
                  const dato =
                    id === 'dashboard' && obras.length
                      ? `${obras.length} obras · ${stats.activas} ${stats.activas === 1 ? 'activa' : 'activas'}`
                      : id === 'estadoProyectos' && proyectosEstado.length
                      ? `${proyectosEstado.length} proyectos`
                      : id === 'potenciaInstalada' && potenciaTotalInstalada.disponible
                      ? `${formatKwp(Math.round(potenciaTotalInstalada.totalKwp))} instalados`
                      : id === 'comparativaMO' && comparativaMO.length
                      ? `${comparativaMO.length} obras comparadas`
                      : null;

                  const orden = GRUPOS_INICIO.flatMap((x) => x.tabs).indexOf(id);

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => irA(id)}
                      className="tarjeta-inicio group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-gray-900/70 p-5 text-left shadow-lg shadow-black/20 transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-[var(--c)] hover:shadow-2xl active:translate-y-0 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--c)]"
                      style={{ '--c': info.color, '--i': orden }}
                    >
                      <div
                        className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full opacity-20 blur-2xl transition-opacity duration-200 group-hover:opacity-40"
                        style={{ background: info.color }}
                      />
                      <div
                        className="relative mb-4 flex size-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6"
                        style={{ background: info.color + '26', color: info.color }}
                      >
                        <Icono className="size-6" aria-hidden="true" />
                      </div>
                      <div className="relative text-base font-bold">{info.nombre || tab[1]}</div>
                      <div className="relative mt-1 text-sm text-gray-400">{info.descripcion}</div>
                      {dato && (
                        <div className="relative mt-3 text-xs font-semibold" style={{ color: info.color }}>
                          {dato}
                        </div>
                      )}
                      {info.conClave && (
                        <div className="relative mt-3 flex items-center gap-1 text-xs text-gray-400">
                          <RiLockLine className="size-3.5" aria-hidden="true" />
                          Acceso con clave
                        </div>
                      )}
                      <div
                        className="relative mt-auto flex items-center gap-1 pt-4 text-sm font-semibold"
                        style={{ color: info.color }}
                      >
                        Entrar
                        <RiArrowRightSLine
                          className="size-4 transition-transform duration-300 group-hover:translate-x-2"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </main>
      )}

      {/* ── SOLICITUDES (combustible y viáticos) ── */}
      {tabActiva === 'solicitudes' && (
        <main className="mx-auto max-w-[1760px] px-4 py-6">
          <Suspense
            fallback={<div className="py-16 text-center text-sm text-gray-400">Cargando herramienta…</div>}
          >
            <Solicitudes />
          </Suspense>
        </main>
      )}

      {/* ── DIMENSIONAMIENTO DE CABLES ── */}
      {tabActiva === 'cables' && (
        <main className="mx-auto max-w-[1760px] px-4 py-6">
          <Suspense
            fallback={<div className="py-16 text-center text-sm text-gray-400">Cargando herramienta…</div>}
          >
            <Cables />
          </Suspense>
        </main>
      )}

      {/* ── PRESUPUESTADOR POSTVENTA ── */}
      {tabActiva === 'presupuestador' && (
        <main className="mx-auto max-w-[1760px] px-4 py-6">
          <Suspense
            fallback={<div className="py-16 text-center text-sm text-gray-400">Cargando herramienta…</div>}
          >
            <Presupuestador />
          </Suspense>
        </main>
      )}

      {/* ── ACCESOS DE USUARIOS ── */}
      {tabActiva === 'accesos' && (
        <main className="mx-auto max-w-[1760px] px-4 py-6">
          <Suspense
            fallback={<div className="py-16 text-center text-sm text-gray-400">Cargando herramienta…</div>}
          >
            <Accesos />
          </Suspense>
        </main>
      )}

      {/* ── ESTIMADOR ── */}
      {tabActiva === 'estimador' && (
        <Suspense fallback={<div className="py-16 text-center text-sm text-gray-400">Cargando herramienta…</div>}>
        <Protegida titulo="Estimador de obras FV" subtitulo="Duración y presupuesto · acceso con usuario" herramienta="estimador">
        <main style={S.main}>
          <div style={S.card}>
            <h2 style={{ margin: 0, fontSize: 20 }}>Estimación de Obras FV</h2>
            <p style={{ color: '#e3eaea', fontSize: 14, marginTop: 14 }}>
              Completá los datos para calcular la planificación de tu obra
              solar.
            </p>
            <div
              style={{
                background: '#16323a',
                border: '1px solid #2c5059',
                borderRadius: 10,
                padding: 12,
                marginTop: 12,
                marginBottom: 18,
              }}
            >
              <div style={{ fontSize: 12, color: '#b9c7c9', marginBottom: 8 }}>
                Indicadores históricos Ecovatio
              </div>
              <table style={S.table}>
                <thead>
                  <tr>
                    <th style={S.th}>Indicador</th>
                    <th style={S.th}>Hs MO / kWp</th>
                    <th style={S.th}>Uso recomendado</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    [
                      'Mejor',
                      indicadoresHistoricos.mejor,
                      'Obras muy eficientes',
                    ],
                    [
                      'Promedio',
                      indicadoresHistoricos.promedio,
                      'Estimación general',
                    ],
                    ['Peor', indicadoresHistoricos.peor, 'Obras complejas'],
                  ].map(([l, v, u]) => (
                    <tr key={l}>
                      <td style={S.td}>{l}</td>
                      <td style={S.td}>{v != null ? v.toFixed(2) : '—'}</td>
                      <td style={S.td}>{u}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div
              style={{
                background: '#1d3c44',
                border: '1px solid #3b5d65',
                borderRadius: 10,
                padding: 14,
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: '#b9c7c9',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 10,
                  fontWeight: 700,
                }}
              >
                Sugerencia automática según obras similares
              </div>
              <div style={{ ...S.formGrid, gridTemplateColumns: 'repeat(4, 1fr)' }}>
                {[
                  ['tipoClienteRef', 'Tipo de cliente', tiposCliente],
                  ['implantacionRef', 'Implantación', implantaciones],
                  ['estructuraRef', 'Tipo de estructura', estructurasEstimador],
                  [
                    'potenciaRef',
                    'Rango de potencia',
                    ['Todas las potencias', ...OPCIONES_POTENCIA_LABELS],
                  ],
                ].map(([f, l, opts]) => (
                  <div key={f}>
                    <label style={S.label}>{l}</label>
                    <select
                      style={S.estimatorInput}
                      value={formEstimacion[f]}
                      onChange={(e) => updateForm(f, e.target.value)}
                    >
                      {opts.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
              <div style={{ marginTop: 16 }}>
                {indicadorSugerido.sugerido !== null ? (
                  <>
                    <div
  style={{
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 14,
  }}
>
  {[
    {
      label: 'Obras similares',
      value: indicadorSugerido.cantidad,
      color: '#f4f8f8',
      indicador: null,
      boton: null,
      botonColor: null,
      botonBorde: null,
    },
    {
      label: 'Mejor',
      value: indicadorSugerido.mejor,
      color: '#95de1d',
      indicador: indicadorSugerido.mejor,
      boton: 'Usar mejor',
      botonColor: '#166534',
      botonBorde: '#95de1d',
    },
    {
      label: 'Sugerido',
      value: indicadorSugerido.sugerido,
      color: '#ffc933',
      indicador: indicadorSugerido.sugerido,
      boton: 'Usar sugerido',
      botonColor: '#e5a91c',
      botonBorde: '#ffc933',
    },
    {
      label: 'Peor valor registrado',
      value: indicadorSugerido.peor,
      color: '#ff5f5f',
      indicador: indicadorSugerido.peor,
      boton: 'Usar peor',
      botonColor: '#991b1b',
      botonBorde: '#ff5f5f',
    },
  ].map((item) => (
    <div
      key={item.label}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
      }}
    >
      <div
        style={{
          color: '#8fa6a9',
          fontSize: 11,
          marginBottom: 4,
        }}
      >
        {item.label}
      </div>

      <div
        style={{
          fontSize: 22,
          fontWeight: 700,
          color: item.color,
        }}
      >
        {item.indicador !== null ? (
          <HsLabel
            value={item.value.toFixed(2)}
            color={item.color}
          />
        ) : (
          item.value
        )}
      </div>

      {item.indicador !== null && (
        <button
          style={{
            ...S.primaryBtn,
            marginTop: 12,
            background: item.botonColor,
            borderColor: item.botonBorde,
            padding: '8px 12px',
            fontSize: 12,
          }}
          onClick={() =>
            updateForm(
              'indicador',
              item.indicador.toFixed(2)
            )
          }
        >
          {item.boton}
        </button>
      )}
    </div>
  ))}
</div>

{indicadorSugerido.curva.length > 1 && (
  <div style={{ marginTop: 18 }}>
    <div
      style={{
        fontSize: 10,
        color: '#8fa6a9',
        textTransform: 'uppercase',
        letterSpacing: '0.06em',
        marginBottom: 6,
      }}
    >
      Cómo se calculó el sugerido — {indicadorSugerido.cantidad}{' '}
      obras similares (promedio ponderado por kWp)
    </div>
    <div
      style={{
        height: 18,
        fontSize: 12,
        color: '#b9c7c9',
        marginBottom: 2,
      }}
    >
      {refHover !== null && indicadorSugerido.referencias[refHover] ? (
        <>
          <strong style={{ color: '#f4f8f8' }}>
            {indicadorSugerido.referencias[refHover].nombre}
          </strong>
          {' · '}
          {indicadorSugerido.referencias[refHover].valor.toFixed(2)} HS MO /
          kWp{' · '}
          {indicadorSugerido.referencias[refHover].kwp.toFixed(0)} kWp
        </>
      ) : (
        <span style={{ color: '#8fa6a9', fontSize: 11 }}>
          Las barras grises son las obras de referencia: pasá el mouse para
          ver cuál es.
        </span>
      )}
    </div>
    <ResponsiveContainer width="100%" height={170}>
      <AreaChart
        data={indicadorSugerido.curva}
        margin={{ top: 28, right: 28, bottom: 0, left: 8 }}
      >
        <defs>
          <linearGradient id="densidadSugerido" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffc933" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#ffc933" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="x"
          type="number"
          domain={['dataMin', 'dataMax']}
          tick={{ fill: '#8fa6a9', fontSize: 10 }}
          tickFormatter={(v) => v.toFixed(1)}
        />
        <YAxis hide domain={[0, 'dataMax']} />
        <Tooltip
          formatter={(v) => [Number(v).toFixed(3), 'densidad relativa']}
          labelFormatter={(v) => `${Number(v).toFixed(2)} HS MO / kWp`}
          contentStyle={{
            background: '#2c5059',
            border: '1px solid #3b5d65',
            borderRadius: 8,
            fontSize: 11,
          }}
        />
        <Area
          type="monotone"
          dataKey="densidad"
          stroke="#ffc933"
          strokeWidth={2}
          fill="url(#densidadSugerido)"
          isAnimationActive={false}
        />
        {(() => {
          // Una barra translúcida por obra de referencia: su posición es el
          // indicador de la obra y su altura, el peso (kWp) que tiene en el
          // promedio. Van al fondo, sin competir con la campana.
          const maxDens = Math.max(
            ...indicadorSugerido.curva.map((c) => c.densidad),
            0
          );
          const xs = indicadorSugerido.curva.map((c) => c.x);
          const ancho = (Math.max(...xs) - Math.min(...xs)) / 55;
          const maxKwp = Math.max(
            ...indicadorSugerido.referencias.map((r) => r.kwp),
            1
          );
          return indicadorSugerido.referencias.map((r, i) => {
            const alto = maxDens * (0.25 + 0.6 * (r.kwp / maxKwp));
            const activa = refHover === i;
            return (
              <ReferenceArea
                key={`ref-${r.nombre}-${i}`}
                x1={r.valor - ancho / 2}
                x2={r.valor + ancho / 2}
                y1={0}
                y2={alto}
                ifOverflow="visible"
                shape={({ x, y, width, height }) => (
                  <g
                    onMouseEnter={() => setRefHover(i)}
                    onMouseLeave={() => setRefHover(null)}
                    style={{ cursor: 'default' }}
                  >
                    {/* zona de contacto más ancha que la barra visible */}
                    <rect
                      x={x - 4}
                      y={y}
                      width={width + 8}
                      height={height}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={Math.max(width, 5)}
                      height={height}
                      rx={1.5}
                      fill="#b9c7c9"
                      fillOpacity={activa ? 0.85 : 0.35}
                      stroke={activa ? '#ffffff' : 'none'}
                    />
                  </g>
                )}
              />
            );
          });
        })()}
        <ReferenceLine
          x={indicadorSugerido.mejor}
          stroke="#95de1d"
          strokeDasharray="2 3"
          label={{ value: 'Mejor', position: 'insideTopLeft', fill: '#95de1d', fontSize: 10 }}
        />
        <ReferenceLine
          x={indicadorSugerido.sugerido}
          stroke="#ffc933"
          strokeWidth={1.5}
          label={{
            value: 'Sugerido',
            position: 'top',
            fill: '#ffc933',
            fontSize: 11,
            fontWeight: 700,
          }}
        />
        <ReferenceLine
          x={indicadorSugerido.peor}
          stroke="#ff5f5f"
          strokeDasharray="2 3"
          label={{ value: 'Peor', position: 'insideTopRight', fill: '#ff5f5f', fontSize: 10 }}
        />
      </AreaChart>
    </ResponsiveContainer>
    <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 4, lineHeight: 1.45 }}>
      Cada obra similar aporta una campanita centrada en su indicador; esta
      curva es la suma de todas y muestra cómo se distribuyen. Ya se
      excluyeron las obras "Alto" y "Crítico" (naranja y rojo en Hs MO/kWp
      por obra): no entran en esta cuenta.{' '}
      <strong style={{ color: '#e3eaea' }}>"Sugerido"</strong> es el promedio
      ponderado por kWp de las obras similares: cada obra pesa según su
      potencia (equivale a las Hs MO totales divididas por los kWp totales).
      Las barras grises de fondo son las obras históricas usadas como
      referencia: su posición es su indicador y su altura, su peso (kWp).
    </div>
    <details style={{ marginTop: 6 }}>
      <summary
        style={{
          fontSize: 11,
          color: '#8fa6a9',
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        Obras de referencia ({indicadorSugerido.referencias.length})
      </summary>
      <div
        style={{
          marginTop: 6,
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px 14px',
          fontSize: 11,
          color: '#8fa6a9',
        }}
      >
        {indicadorSugerido.referencias.map((r, i) => (
          <span key={`refl-${r.nombre}-${i}`}>
            {r.nombre}:{' '}
            <span style={{ color: '#b9c7c9' }}>{r.valor.toFixed(2)}</span> ·{' '}
            {r.kwp.toFixed(0)} kWp
          </span>
        ))}
      </div>
    </details>
  </div>
)}
                  </>
                ) : (
                  <div style={{ color: '#b9c7c9', fontSize: 13 }}>
                    No hay obras similares para los filtros seleccionados.
                  </div>
                )}
              </div>
            </div>
            <div style={S.formGrid}>
              {[
                [
                  'nombre',
                  'A. Nombre de la obra',
                  'Ej: Obra Industrial Norte',
                  'Identificación interna.',
                ],
                [
                  'potencia',
                  'B. Potencia (kWp)',
                  'Ej: 120',
                  'Potencia total del sistema.',
                ],
                ['operarios', 'C. Operarios', 'Ej: 4', 'Personas asignadas.'],
                [
                  'indicador',
                  'D. Indicador (hs MO / kWp)',
                  'Ej: 7.5',
                  'Manual o usar sugerido.',
                ],
                ['lugar', 'E. Lugar', 'Ej: Córdoba', 'Ubicación.'],
                [
                  'trasladoEmpresa',
                  'G. Traslado empresa → obra (hs)',
                  'Ej: 0.5',
                  'Tiempo de ida, dentro del horario de trabajo (se descuenta de las horas efectivas).',
                ],
                [
                  'seguridad',
                  'XS. Coeficiente seguridad (%)',
                  'Ej: 10',
                  'Margen por imprevistos.',
                ],
              ].map(([f, l, ph, h]) => (
                <div key={f}>
                  <label style={S.label}>{l}</label>
                  <input
                    style={S.estimatorInput}
                    value={formEstimacion[f]}
                    onChange={(e) => updateForm(f, e.target.value)}
                    placeholder={ph}
                  />
                  <div style={S.help}>{h}</div>
                </div>
              ))}
              <div>
                <label style={S.label}>F. Modalidad de traslado</label>
                <select
                  style={S.estimatorInput}
                  value={
                    JORNADAS_OBRA[formEstimacion.jornada].seQuedaEnLugar
                      ? '2'
                      : formEstimacion.modalidad
                  }
                  onChange={(e) => updateForm('modalidad', e.target.value)}
                  disabled={JORNADAS_OBRA[formEstimacion.jornada].seQuedaEnLugar}
                >
                  <option value="1">1 diaria</option>
                  <option value="2">2 semanal</option>
                </select>
                {JORNADAS_OBRA[formEstimacion.jornada].seQuedaEnLugar && (
                  <div style={S.help}>
                    Con esta jornada se quedan en el lugar: se usa el traslado
                    con alojamiento.
                  </div>
                )}
              </div>
              <div>
                <label style={S.label}>H. Alojamiento → obra (hs)</label>
                <input
                  style={S.estimatorInput}
                  value={formEstimacion.trasladoAlojamiento}
                  onChange={(e) =>
                    updateForm('trasladoAlojamiento', e.target.value)
                  }
                  disabled={
                    formEstimacion.modalidad === '1' &&
                    !JORNADAS_OBRA[formEstimacion.jornada].seQuedaEnLugar
                  }
                  placeholder="Ej: 0.25"
                />
              </div>
            </div>

            <div
              style={{
                marginTop: 22,
                borderTop: '1px solid #2c5059',
                paddingTop: 16,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: '#b9c7c9',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: 12,
                  fontWeight: 700,
                }}
              >
                Jornada de trabajo, mano de obra, viáticos y alojamiento
              </div>

              <div style={{ marginBottom: 18 }}>
                <label style={S.label}>Horario de trabajo</label>
                <select
                  style={{ ...S.estimatorInput, maxWidth: 460 }}
                  value={formEstimacion.horarioModo}
                  onChange={(e) => updateForm('horarioModo', e.target.value)}
                >
                  <option value="estandar">
                    Estándar: 8 a 17 hs (1 h de almuerzo) · sábado 8 a 13 hs
                  </option>
                  <option value="personalizado">
                    Personalizado: cargar el horario de esta obra
                  </option>
                </select>

                {formEstimacion.horarioModo === 'personalizado' && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 14,
                      marginTop: 10,
                      alignItems: 'flex-end',
                    }}
                  >
                    {[
                      ['Lunes a viernes: inicio', 'horaInicio', 'time'],
                      ['Lunes a viernes: fin', 'horaFin', 'time'],
                      ['Almuerzo (horas)', 'almuerzo', 'text'],
                      ...(JORNADAS_OBRA[formEstimacion.jornada].trabajaSabado
                        ? [
                            ['Sábado: inicio', 'sabInicio', 'time'],
                            ['Sábado: fin', 'sabFin', 'time'],
                          ]
                        : []),
                    ].map(([titulo, campo, tipo]) => (
                      <div key={campo}>
                        <label style={S.label}>{titulo}</label>
                        <input
                          type={tipo}
                          style={{ ...S.estimatorInput, width: 150 }}
                          value={formEstimacion[campo]}
                          onChange={(e) => updateForm(campo, e.target.value)}
                          placeholder={campo === 'almuerzo' ? 'Ej: 1' : undefined}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {horarioVivo.error ? (
                  <div style={{ ...S.help, color: '#ff7a7a' }}>
                    {horarioVivo.error}
                  </div>
                ) : (
                  <div style={S.help}>
                    Horas efectivas por día de trabajo:{' '}
                    <strong style={{ color: '#e3eaea' }}>
                      {horarioVivo.horario.horasDia
                        .toFixed(2)
                        .replace(/\.?0+$/, '')
                        .replace('.', ',')}{' '}
                      hs
                    </strong>{' '}
                    ({horarioVivo.horario.textoLV}
                    {horarioVivo.horario.almuerzo > 0
                      ? `, con ${String(horarioVivo.horario.almuerzo).replace('.', ',')} h de almuerzo`
                      : ''}
                    )
                    {JORNADAS_OBRA[formEstimacion.jornada].trabajaSabado
                      ? ` · sábado ${horarioVivo.horario.textoSab} (${String(
                          horarioVivo.horario.horasSabado
                        ).replace('.', ',')} hs)`
                      : ''}
                    . La mano de obra se paga por día trabajado, sin importar
                    cuántas horas tenga el día.
                  </div>
                )}
              </div>

              <div style={S.formGrid}>
                <div style={{ gridColumn: 'span 2' }}>
                  <label style={S.label}>J. Jornada de trabajo</label>
                  <select
                    style={S.estimatorInput}
                    value={formEstimacion.jornada}
                    onChange={(e) => updateForm('jornada', e.target.value)}
                  >
                    {Object.entries(JORNADAS_OBRA).map(([clave, j], i) => (
                      <option key={clave} value={clave}>
                        {i + 1}. {aplicarHorario(j.label, horarioVivo.horario)}
                      </option>
                    ))}
                  </select>
                  <div style={S.help}>
                    {aplicarHorario(
                      JORNADAS_OBRA[formEstimacion.jornada].detalle,
                      horarioVivo.horario
                    )}
                  </div>

                  {(() => {
                    const modalidadEfectiva = JORNADAS_OBRA[formEstimacion.jornada]
                      .seQuedaEnLugar
                      ? '2'
                      : formEstimacion.modalidad;

                    return (
                      <div
                        style={{
                          marginTop: 12,
                          background: '#16323a',
                          border: '1px solid #2c5059',
                          borderRadius: 10,
                          padding: 12,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            color: '#b9c7c9',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.06em',
                            marginBottom: 8,
                          }}
                        >
                          Cuándo se viaja y cuándo se trabaja
                        </div>

                        <CronogramaSemanas
                          semanas={cronogramaJornada(
                            formEstimacion.jornada,
                            modalidadEfectiva,
                            parseNum(formEstimacion.trasladoEmpresa),
                            horarioVivo.horario
                          ).map((celdas) => ({ celdas }))}
                        />

                        <div style={{ ...S.help, marginTop: 8 }}>
                          {descripcionViaje(
                            formEstimacion.jornada,
                            modalidadEfectiva,
                            horarioVivo.horario
                          )}{' '}
                          Los viajes se hacen dentro del horario de trabajo y se
                          descuentan de las horas efectivas.
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div>
                  <label style={S.label}>Fecha de inicio (opcional)</label>
                  <input
                    type="date"
                    style={S.estimatorInput}
                    value={formEstimacion.fechaInicio}
                    onChange={(e) => updateForm('fechaInicio', e.target.value)}
                  />
                  <div style={S.help}>
                    Para calcular la fecha estimada de fin.
                  </div>
                </div>

                <div>
                  <label style={S.label}>Supervisor</label>
                  <select
                    style={S.estimatorInput}
                    value={formEstimacion.supervisor}
                    onChange={(e) => updateForm('supervisor', e.target.value)}
                  >
                    <option value="no">Sin supervisor</option>
                    <option value="si">Con 1 supervisor</option>
                  </select>
                  <div style={S.help}>
                    No trabaja en la obra: suma costo pero no horas de trabajo.
                  </div>
                </div>

                <div>
                  <label style={S.label}>MO instalador (USD por día)</label>
                  <input
                    style={S.estimatorInput}
                    value={formEstimacion.tarifaInstalador}
                    onChange={(e) => updateForm('tarifaInstalador', e.target.value)}
                    placeholder="Ej: 80"
                  />
                  <div style={S.help}>
                    {tarifaInstaladorSugerida !== null ? (
                      <>
                        Último valor en la hoja: USD {tarifaInstaladorSugerida}.{' '}
                        <button
                          type="button"
                          onClick={() =>
                            updateForm(
                              'tarifaInstalador',
                              String(tarifaInstaladorSugerida)
                            )
                          }
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ffc933',
                            cursor: 'pointer',
                            padding: 0,
                            fontSize: 11,
                            textDecoration: 'underline',
                          }}
                        >
                          Usar
                        </button>
                      </>
                    ) : (
                      'Costo por persona y por día. Si lo dejás vacío no se calcula el costo.'
                    )}
                  </div>
                </div>

                <div>
                  <label style={S.label}>MO supervisor (USD por día)</label>
                  <input
                    style={{
                      ...S.estimatorInput,
                      opacity: formEstimacion.supervisor === 'si' ? 1 : 0.5,
                    }}
                    value={formEstimacion.tarifaSupervisor}
                    onChange={(e) => updateForm('tarifaSupervisor', e.target.value)}
                    disabled={formEstimacion.supervisor !== 'si'}
                    placeholder="Ej: 120"
                  />
                  <div style={S.help}>
                    Cobra los mismos días efectivos de trabajo que la cuadrilla
                    (no los de descanso en el lugar).
                  </div>
                </div>

                <div>
                  <label style={S.label}>Viáticos (USD por persona por día)</label>
                  <input
                    style={S.estimatorInput}
                    value={formEstimacion.viaticoPorDia}
                    onChange={(e) => updateForm('viaticoPorDia', e.target.value)}
                    placeholder="Ej: 15"
                  />
                  <div style={S.help}>
                    Opcional. Se paga por cada día fuera de casa (trabajo y
                    descanso en el lugar incluidos) y por cada persona
                    (instaladores y, si viaja, el supervisor).
                  </div>
                </div>

                <div>
                  <label style={S.label}>
                    Alojamiento (USD por persona por noche)
                  </label>
                  <input
                    style={S.estimatorInput}
                    value={formEstimacion.alojamientoPorNoche}
                    onChange={(e) =>
                      updateForm('alojamientoPorNoche', e.target.value)
                    }
                    placeholder="Ej: 20"
                  />
                  <div style={S.help}>
                    Opcional. Se paga por cada noche fuera de casa y por cada
                    persona. En la jornada diaria (ida y vuelta el mismo día)
                    no hay noches fuera, así que da 0.
                  </div>
                </div>

                <div style={{ gridColumn: 'span 3' }}>
                  <label style={S.label}>Presupuestar combustible</label>
                  <select
                    style={{ ...S.estimatorInput, maxWidth: 260 }}
                    value={formEstimacion.presupuestarCombustible}
                    onChange={(e) =>
                      updateForm('presupuestarCombustible', e.target.value)
                    }
                  >
                    <option value="no">No presupuestar combustible</option>
                    <option value="si">Sí, presupuestar combustible</option>
                  </select>
                  <div style={S.help}>
                    Si elegís "Sí" aparece la distancia y la lista de
                    vehículos de la flota para calcular el gasto.
                  </div>
                </div>

                {formEstimacion.presupuestarCombustible === 'si' && (
                  <>
                <div style={{ gridColumn: 'span 3' }}>
                  <label style={S.label}>Distancia obrador ↔ obra (km)</label>
                  <input
                    style={{ ...S.estimatorInput, maxWidth: 220 }}
                    value={formEstimacion.distanciaKm}
                    onChange={(e) => updateForm('distanciaKm', e.target.value)}
                    placeholder="Ej: 180"
                  />
                  <div style={S.help}>
                    Opcional, un solo tramo (ida). Con los vehículos que
                    elijas abajo se calcula el combustible de todos los
                    viajes de ida y vuelta entre el obrador y la obra.
                  </div>
                </div>

                <div style={{ gridColumn: 'span 3' }}>
                  <label style={S.label}>
                    Vehículos que viajan todas las semanas (combustible)
                  </label>
                  <div style={{ display: 'grid', gap: 10, marginTop: 6 }}>
                    {CATEGORIAS_VEHICULOS.map((cat) => (
                      <div key={cat}>
                        <div
                          style={{
                            fontSize: 11,
                            color: '#8fa6a9',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: 6,
                          }}
                        >
                          {cat}
                        </div>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: 6,
                          }}
                        >
                          {VEHICULOS_FLOTA.filter((v) => v.categoria === cat).map(
                            (v) => {
                              const cantidad =
                                formEstimacion.vehiculos[v.id] || 0;
                              const elegido = cantidad > 0;

                              return (
                                <div
                                  key={v.id}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 8,
                                    background: elegido ? '#1d3c44' : 'transparent',
                                    border: `1px solid ${
                                      elegido ? '#95de1d55' : '#2c5059'
                                    }`,
                                    borderRadius: 8,
                                    padding: '6px 10px',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={elegido}
                                    onChange={() => toggleVehiculo(v.id)}
                                    style={{ cursor: 'pointer' }}
                                  />
                                  <div style={{ flex: 1, fontSize: 12.5, lineHeight: 1.3 }}>
                                    <div style={{ fontWeight: 600 }}>
                                      {v.nombre}
                                      {VEHICULOS_FLOTA.filter((x) => x.nombre === v.nombre).length > 1 && (
                                        <span style={{ color: '#8fa6a9' }}> · {v.combustible}</span>
                                      )}
                                    </div>
                                    <div style={{ color: '#8fa6a9', fontSize: 11 }}>
                                      {v.kmPorLitro} km/l · {v.combustible} · USD{' '}
                                      {v.precioLitroUsd.toFixed(2)}/l
                                      {v.unidades > 1 ? ` · hasta ${v.unidades} unidades` : ''}
                                    </div>
                                  </div>
                                  {elegido && (
                                    <input
                                      type="number"
                                      min={1}
                                      value={cantidad}
                                      onChange={(e) =>
                                        setCantidadVehiculo(
                                          v.id,
                                          Number(e.target.value)
                                        )
                                      }
                                      style={{
                                        width: 48,
                                        background: '#0f2227',
                                        border: '1px solid #3b5d65',
                                        borderRadius: 6,
                                        color: '#f4f8f8',
                                        textAlign: 'center',
                                        padding: '3px 2px',
                                      }}
                                    />
                                  )}
                                </div>
                              );
                            }
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ ...S.help, marginTop: 8 }}>
                    Opcional. Si viajan varias unidades del mismo vehículo,
                    poné la cantidad (por defecto 1). Precios de combustible
                    fijos en USD (tipo de cambio 1.545), actualizados al
                    01/10/2026 — no se vuelven a traer solos.
                  </div>
                </div>
                  </>
                )}

              </div>
            </div>
            <div style={{ marginTop: 18, display: 'flex', gap: 10 }}>
              <button style={S.primaryBtn} onClick={calcularEstimacion}>
                Calcular estimación
              </button>
              <button style={S.btn} onClick={resetFormEstimacion}>
                Limpiar
              </button>
            </div>
            {errorEstimacion && (
              <div
                style={{
                  marginTop: 16,
                  background: '#ff5f5f22',
                  border: '1px solid #ff5f5f44',
                  color: '#ff7a7a',
                  borderRadius: 8,
                  padding: 12,
                  fontSize: 13,
                }}
              >
                {errorEstimacion}
              </div>
            )}
          </div>
          {resultadoEstimacion && (
            <div style={S.card}>
              <h2 style={{ marginTop: 0 }}>🔆 INFORME DE PLANIFICACIÓN</h2>
              <div style={{ marginBottom: 16 }}>
                <button style={S.secondaryBtn} onClick={exportarInformePDF}>
                  Exportar PDF
                </button>
              </div>
              <h3>📋 Datos</h3>
              <table style={S.table}>
                <tbody>
                  {[
                    ['Nombre', resultadoEstimacion.nombre],
                    ['Lugar', resultadoEstimacion.lugar],
                    [
                      'Potencia',
                      `${resultadoEstimacion.potencia.toFixed(1)} kWp`,
                    ],
                    ['Operarios', resultadoEstimacion.operarios],
                    [
                      'Indicador',
                      `${resultadoEstimacion.indicador.toFixed(1)} hs MO / kWp`,
                    ],
                    [
                      'Jornada',
                      aplicarHorario(
                        JORNADAS_OBRA[resultadoEstimacion.jornada].label,
                        resultadoEstimacion.horario
                      ),
                    ],
                    [
                      'Horario de trabajo',
                      `${resultadoEstimacion.horario.textoLV}${
                        JORNADAS_OBRA[resultadoEstimacion.jornada].trabajaSabado
                          ? ` · sábado ${resultadoEstimacion.horario.textoSab}`
                          : ''
                      } · ${resultadoEstimacion.horario.horasDia.toFixed(1)} hs efectivas por día`,
                    ],
                    [
                      'Modalidad de traslado',
                      resultadoEstimacion.modalidad === '1'
                        ? '1 diaria'
                        : JORNADAS_OBRA[resultadoEstimacion.jornada].seQuedaEnLugar
                        ? resultadoEstimacion.jornada === 'lv_sab_continua'
                          ? 'Estadía continua en el lugar'
                          : 'Estadía en el lugar (2 semanas)'
                        : '2 semanal',
                    ],
                    [
                      'Cuándo se viaja',
                      descripcionViaje(
                        resultadoEstimacion.jornada,
                        resultadoEstimacion.modalidad,
                        resultadoEstimacion.horario
                      ),
                    ],
                    [
                      'Supervisor',
                      resultadoEstimacion.conSupervisor
                        ? 'Con 1 supervisor'
                        : 'Sin supervisor',
                    ],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td style={S.td}>{k}</td>
                      <td style={S.td}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 style={{ marginTop: 22 }}>⏱️ Duración</h3>
              <table style={S.table}>
                <tbody>
                  {[
                    [
                      'Horas efectivas por día de trabajo (promedio)',
                      `${resultadoEstimacion.horasDiarias.toFixed(1)} hs`,
                    ],
                    [
                      'Horas totales',
                      `${resultadoEstimacion.horasTotales.toFixed(1)} hs`,
                    ],
                    [
                      `Horas efectivas acumuladas en ${resultadoEstimacion.diasNecesarios} días`,
                      `${resultadoEstimacion.horasPlanBase.toFixed(1)} hs (necesarias: ${resultadoEstimacion.horasPorOperario.toFixed(1)} hs por operario)`,
                    ],
                    ...(resultadoEstimacion.diasNecesarios > 1
                      ? [
                          [
                            `Horas efectivas acumuladas en ${resultadoEstimacion.diasNecesarios - 1} días`,
                            `${resultadoEstimacion.horasUnDiaMenos.toFixed(1)} hs (no alcanzan)`,
                          ],
                        ]
                      : []),
                    [
                      'Días necesarios',
                      `${resultadoEstimacion.diasNecesarios} ${
                        JORNADAS_OBRA[resultadoEstimacion.jornada].trabajaSabado
                          ? 'días de trabajo'
                          : 'días hábiles'
                      }`,
                    ],
                    [
                      'Con coef. seguridad',
                      `${resultadoEstimacion.diasConSeguridad} ${
                        JORNADAS_OBRA[resultadoEstimacion.jornada].trabajaSabado
                          ? 'días de trabajo'
                          : 'días hábiles'
                      }`,
                    ],
                    ['Días hombre', resultadoEstimacion.diasHombre],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td style={S.td}>{k}</td>
                      <td style={S.td}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 style={{ marginTop: 22 }}>🗓️ Calendario</h3>
              <table style={S.table}>
                <tbody>
                  {[
                    [
                      'Días de trabajo (con coef. de seguridad)',
                      `${resultadoEstimacion.diasConSeguridad} días`,
                    ],
                    [
                      'Duración en el calendario',
                      `${resultadoEstimacion.calendario.diasCorridos} días corridos (${resultadoEstimacion.calendario.semanas} ${
                        resultadoEstimacion.calendario.semanas === 1
                          ? 'semana'
                          : 'semanas'
                      })`,
                    ],
                    ...(resultadoEstimacion.calendario.fechaInicio
                      ? [
                          [
                            'Fecha de inicio',
                            formatFechaCorta(resultadoEstimacion.calendario.fechaInicio),
                          ],
                          [
                            'Fecha estimada de fin',
                            formatFechaCorta(resultadoEstimacion.calendario.fechaFin),
                          ],
                        ]
                      : []),
                    ...(resultadoEstimacion.vueltaSabadoDisponible !== null &&
                    resultadoEstimacion.vueltaSabadoDisponible !== undefined
                      ? [
                          [
                            'Vuelta el sábado',
                            !resultadoEstimacion.vueltaSabadoDisponible
                              ? `No disponible con este traslado (vuelta + alojamiento superan las ${resultadoEstimacion.horario.horasSabado} hs del sábado): se vuelve el lunes`
                              : resultadoEstimacion.calendario.terminaEnSabado
                              ? 'Sí: la obra termina un sábado y vuelven ese mismo día'
                              : 'Disponible, pero la obra no termina en sábado',
                          ],
                        ]
                      : []),
                    ...(resultadoEstimacion.calendario.diasSoloViaje > 0
                      ? [
                          [
                            'Días de solo viaje (ida o vuelta sin horas efectivas)',
                            `${resultadoEstimacion.calendario.diasSoloViaje} de ${resultadoEstimacion.diasConSeguridad}`,
                          ],
                        ]
                      : []),
                    [
                      'Días efectivos de trabajo (se pagan)',
                      `${resultadoEstimacion.calendario.diasTrabajados} días`,
                    ],
                    ...(resultadoEstimacion.calendario.diasDescansoEnLugar > 0
                      ? [
                          [
                            'Días de descanso en el lugar (no se pagan)',
                            `${resultadoEstimacion.calendario.diasDescansoEnLugar} días${
                              resultadoEstimacion.calendario.domingosEnLugar > 0
                                ? ` (${resultadoEstimacion.calendario.domingosEnLugar} de ellos domingos)`
                                : ''
                            }`,
                          ],
                          [
                            'Días fuera de casa (base de los viáticos)',
                            `${resultadoEstimacion.calendario.diasFueraDeCasa} días`,
                          ],
                        ]
                      : []),
                    [
                      'Noches fuera de casa (base del alojamiento)',
                      `${resultadoEstimacion.calendario.nochesFueraDeCasa} noches`,
                    ],
                    [
                      'Viajes redondos obrador ↔ obra (base del combustible)',
                      `${resultadoEstimacion.calendario.viajesRedondos} ${
                        resultadoEstimacion.calendario.viajesRedondos === 1
                          ? 'viaje'
                          : 'viajes'
                      }`,
                    ],
                  ].map(([k, v]) => (
                    <tr key={k}>
                      <td style={S.td}>{k}</td>
                      <td style={S.td}>{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h3 style={{ marginTop: 22 }}>📆 Cómo se compone la obra</h3>
              <div style={{ ...S.help, marginTop: 0, marginBottom: 10 }}>
                {resultadoEstimacion.diasConSeguridad}{' '}
                {resultadoEstimacion.diasConSeguridad === 1
                  ? 'día de trabajo'
                  : 'días de trabajo'}{' '}
                en {resultadoEstimacion.calendario.semanas}{' '}
                {resultadoEstimacion.calendario.semanas === 1 ? 'semana' : 'semanas'}:{' '}
                <strong style={{ color: '#e3eaea' }}>
                  {resultadoEstimacion.calendario.composicion}
                </strong>
                . Los viajes se hacen dentro del horario de trabajo.
                {resultadoEstimacion.calendario.diasSoloViaje > 0 &&
                  ` ${resultadoEstimacion.calendario.diasSoloViaje} de esos días son de solo viaje (ida o vuelta sin horas efectivas de trabajo).`}
              </div>
              <div
                style={{
                  background: '#16323a',
                  border: '1px solid #2c5059',
                  borderRadius: 10,
                  padding: 12,
                }}
              >
                <CronogramaSemanas semanas={resultadoEstimacion.calendario.cronograma} />
              </div>

              <h3 style={{ marginTop: 22 }}>💰 Costo estimado</h3>
              {resultadoEstimacion.costo ? (
                <>
                  <table style={S.table}>
                    <tbody>
                      <tr>
                        <td style={S.td}>
                          Instaladores: {resultadoEstimacion.operarios} × USD{' '}
                          {resultadoEstimacion.costo.tarifaInstalador} por día ×{' '}
                          {resultadoEstimacion.calendario.diasTrabajados} días de trabajo
                        </td>
                        <td style={S.td}>
                          {formatUsdAbs(resultadoEstimacion.costo.instaladores)}
                        </td>
                      </tr>
                      {resultadoEstimacion.conSupervisor && (
                        <tr>
                          <td style={S.td}>
                            Supervisor: 1 × USD{' '}
                            {resultadoEstimacion.costo.tarifaSupervisor} por día ×{' '}
                            {resultadoEstimacion.calendario.diasTrabajados} días de trabajo
                          </td>
                          <td style={S.td}>
                            {formatUsdAbs(resultadoEstimacion.costo.supervisor)}
                          </td>
                        </tr>
                      )}
                      {resultadoEstimacion.costo.viaticos !== null && (
                        <tr>
                          <td style={S.td}>
                            Viáticos: {resultadoEstimacion.costo.personas} × USD{' '}
                            {resultadoEstimacion.costo.tarifaViatico} por día ×{' '}
                            {resultadoEstimacion.calendario.diasFueraDeCasa} días fuera
                            de casa
                          </td>
                          <td style={S.td}>
                            {formatUsdAbs(resultadoEstimacion.costo.viaticos)}
                          </td>
                        </tr>
                      )}
                      {resultadoEstimacion.costo.alojamiento !== null && (
                        <tr>
                          <td style={S.td}>
                            Alojamiento: {resultadoEstimacion.costo.personas} × USD{' '}
                            {resultadoEstimacion.costo.tarifaAlojamiento} por noche ×{' '}
                            {resultadoEstimacion.calendario.nochesFueraDeCasa} noches
                          </td>
                          <td style={S.td}>
                            {formatUsdAbs(resultadoEstimacion.costo.alojamiento)}
                          </td>
                        </tr>
                      )}
                      {resultadoEstimacion.costo.combustible !== null && (
                        <tr>
                          <td style={S.td}>
                            Combustible: {resultadoEstimacion.costo.combustibleDetalle.length}{' '}
                            {resultadoEstimacion.costo.combustibleDetalle.length === 1
                              ? 'vehículo'
                              : 'vehículos'}{' '}
                            × {Math.round(resultadoEstimacion.costo.kmTotales)} km
                            totales
                          </td>
                          <td style={S.td}>
                            {formatUsdAbs(resultadoEstimacion.costo.combustible)}
                          </td>
                        </tr>
                      )}
                      <tr>
                        <td style={{ ...S.td, fontWeight: 800 }}>Total estimado</td>
                        <td style={{ ...S.td, fontWeight: 800, color: '#ffc933' }}>
                          {formatUsdAbs(resultadoEstimacion.costo.total)}
                        </td>
                      </tr>
                      <tr>
                        <td style={S.td}>Costo total por kWp</td>
                        <td style={S.td}>
                          USD {Math.round(resultadoEstimacion.costo.porKwp).toLocaleString('es-AR')}{' '}
                          por kWp
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div style={S.help}>
                    Mano de obra: solo los días efectivos de trabajo (
                    {resultadoEstimacion.calendario.diasTrabajados}); los días de
                    descanso en el lugar no se pagan.
                    {resultadoEstimacion.costo.viaticos !== null ||
                    resultadoEstimacion.costo.alojamiento !== null ||
                    resultadoEstimacion.costo.combustible !== null
                      ? ` Incluye también ${[
                          resultadoEstimacion.costo.viaticos !== null
                            ? 'viáticos'
                            : '',
                          resultadoEstimacion.costo.alojamiento !== null
                            ? 'alojamiento'
                            : '',
                          resultadoEstimacion.costo.combustible !== null
                            ? 'combustible'
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' y ')}.`
                      : ' No incluye materiales, viáticos, alojamiento ni combustible.'}
                  </div>
                  {resultadoEstimacion.costo.combustible !== null && (
                    <div style={{ ...S.help, marginTop: 6 }}>
                      Combustible por vehículo ({resultadoEstimacion.costo.distanciaKm}{' '}
                      km por tramo × {resultadoEstimacion.calendario.viajesRedondos}{' '}
                      viajes × 2 = {Math.round(resultadoEstimacion.costo.kmTotales)} km
                      totales): {resultadoEstimacion.costo.combustibleDetalle
                        .map(
                          (v) =>
                            `${v.cantidad > 1 ? v.cantidad + '× ' : ''}${v.nombre} (${v.combustible}): ${v.litros.toFixed(1)} l · ${formatUsdAbs(v.costo)}`
                        )
                        .join(' · ')}
                    </div>
                  )}
                </>
              ) : (
                <div style={{ color: '#8fa6a9', fontSize: 13 }}>
                  Ingresá el valor de MO del instalador (USD por día) para calcular
                  el costo.
                </div>
              )}

              <h3 style={{ marginTop: 22 }}>📊 Simulación</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 14,
                }}
              >
                <div>
                  <label style={S.label}>
                    Simular con otra cantidad de operarios
                  </label>
                  <input
                    style={S.estimatorInput}
                    value={simOperarios}
                    onChange={(e) => setSimOperarios(e.target.value)}
                    placeholder="Ej: 6"
                  />
                </div>
                <div
                  style={{
                    background: '#16323a',
                    border: '1px solid #2c5059',
                    borderRadius: 10,
                    padding: 14,
                    fontSize: 14,
                    color: '#e3eaea',
                  }}
                >
                  {simulacion ? (
                    <strong>
                      Con {simulacion.operarios.toFixed(0)} operarios:{' '}
                      {simulacion.dias} días hábiles.
                    </strong>
                  ) : (
                    <span style={{ color: '#8fa6a9' }}>
                      Ingresá operarios para simular.
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
        </Protegida>
        </Suspense>
      )}

      {/* ── ESTADO PROYECTOS ── */}
      {tabActiva === 'estadoProyectos' && (
        <main style={{ ...S.main, maxWidth: 1900 }}>
          {errorProyectos && (
            <div
              style={{
                background: '#ff5f5f22',
                border: '1px solid #ff5f5f44',
                borderRadius: 8,
                padding: '10px 16px',
                fontSize: 13,
                color: '#ff7a7a',
              }}
            >
              {errorProyectos}
            </div>
          )}

          <div
            style={{
              ...S.card,
              display: 'flex',
              justifyContent: 'space-between',
              gap: 16,
              alignItems: 'center',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h2 style={{ margin: 0, fontSize: 20 }}>
                Estado de Proyectos FV
              </h2>
              <p style={{ margin: '8px 0 0', color: '#b9c7c9', fontSize: 13 }}>
                Seguimiento de avance general de los proyectos del año en curso.
              </p>
            </div>
            <div style={{ textAlign: 'right', fontSize: 11, color: '#8fa6a9' }}>
              {lastUpdateProyectos
                ? `Actualizado: ${lastUpdateProyectos}`
                : 'Sin actualización'}
            </div>
          </div>

          <div style={S.kpis}>
            {[
              {
                label: 'Proyectos',
                value: statsProyectos.total,
                sub: 'con nombre y estado',
                color: '#f4f8f8',
                icon: RiListCheck,
                accent: 'bg-blue-500/10 text-blue-400',
              },
              {
                label: 'En ejecución',
                value: statsProyectos.enEjecucion,
                sub: 'obras activas',
                color: '#4fc3f7',
                icon: RiTimerLine,
                accent: 'bg-sky-500/10 text-sky-400',
              },
              {
                label: 'Finalizados',
                value: statsProyectos.finalizados,
                sub: '100% completados',
                color: '#95de1d',
                icon: RiTrophyLine,
                accent: 'bg-emerald-500/10 text-emerald-400',
              },
              {
                label: 'Avance promedio',
                value: formatPercent(statsProyectos.avancePromedio),
                sub: `${statsProyectos.pendientes} pendientes`,
                color: '#ffc933',
                icon: RiDashboardLine,
                accent: 'bg-amber-500/10 text-amber-400',
              },
            ].map((k) => (
              <div key={k.label} style={S.kpi}>
                <div className="flex items-start justify-between gap-3">
                  <div
                    style={{
                      fontSize: 11,
                      color: '#8fa6a9',
                      textTransform: 'uppercase',
                      letterSpacing: '0.07em',
                      marginBottom: 6,
                    }}
                  >
                    {k.label}
                  </div>
                  <div
                    className={cx(
                      'flex size-9 shrink-0 items-center justify-center rounded-lg',
                      k.accent,
                    )}
                  >
                    <k.icon className="size-[18px]" aria-hidden="true" />
                  </div>
                </div>
                <div style={{ fontSize: 34, fontWeight: 800, color: k.color }}>
                  {k.value}
                </div>
                <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 2 }}>
                  {k.sub}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              placeholder="Buscar proyecto..."
              value={busquedaProyecto}
              onChange={(e) => setBusquedaProyecto(e.target.value)}
              style={{ ...S.input, width: 220 }}
            />
            {responsablesProyecto.length > 0 && (
              <select
                value={filtroResponsable}
                onChange={(e) => setFiltroResponsable(e.target.value)}
                style={{ ...S.input, width: 190, height: 32, boxSizing: 'border-box' }}
                title="Filtrar por responsable"
              >
                <option value="">Todos los responsables</option>
                {responsablesProyecto.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}
            <details
  style={{
    position: 'relative',
    zIndex: 40,
  }}
>
  <summary
    style={{
      ...S.input,
      minWidth: 190,
      height: 32,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      cursor: 'pointer',
      userSelect: 'none',
      listStyle: 'none',
    }}
    title="Seleccionar uno o varios estados"
  >
    <span>
      {filtrosEstadoProyecto.length === 0
        ? 'Todos los estados'
        : filtrosEstadoProyecto.length === 1
        ? filtrosEstadoProyecto[0]
        : `${filtrosEstadoProyecto.length} estados seleccionados`}
    </span>

    <span style={{ color: '#b9c7c9' }}>▾</span>
  </summary>

  <div
    style={{
      position: 'absolute',
      top: 'calc(100% + 6px)',
      left: 0,
      zIndex: 50,
      minWidth: 220,
      background: '#2c5059',
      border: '1px solid #3b5d65',
      borderRadius: 8,
      padding: 8,
      boxShadow: '0 12px 30px rgba(0, 0, 0, 0.4)',
    }}
  >
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 8px',
        cursor: 'pointer',
        fontSize: 12,
        borderBottom: '1px solid #3b5d65',
        marginBottom: 4,
      }}
    >
      <input
        type="checkbox"
        checked={filtrosEstadoProyecto.length === 0}
        onChange={() => setFiltrosEstadoProyecto([])}
      />

      <span>Todos los estados</span>
    </label>

    {estadosProyecto.map((estado) => (
      <label
        key={estado}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 8px',
          cursor: 'pointer',
          fontSize: 12,
          borderRadius: 5,
        }}
      >
        <input
          type="checkbox"
          checked={filtrosEstadoProyecto.includes(estado)}
          onChange={() => toggleEstadoProyecto(estado)}
        />

        <EstadoProyectoBadge estado={estado} />
      </label>
    ))}
  </div>
</details>
            <button
              style={S.btn}
              onClick={fetchEstadoProyectos}
              disabled={loadingProyectos}
            >
              {loadingProyectos ? 'Cargando...' : 'Actualizar proyectos'}
            </button>
          </div>

          <div style={S.row3}>
            <div style={S.card}>
              <div style={S.cardTitle}>Avance % por proyecto</div>
              <ResponsiveContainer width="100%" height={340}>
                <BarChart
                  data={avanceProyectoData}
                  margin={{ top: 8, right: 12, bottom: 100, left: -10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#8fa6a9', fontSize: 9 }}
                    angle={-45}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#8fa6a9', fontSize: 10 }}
                  />
                  <Tooltip
  formatter={(value, name, props) => {
    const estado = props?.payload?.estado;

    return [
      `${formatPercent(value)}${estado ? ` · ${estado}` : ''}`,
      'Avance',
    ];
  }}
  contentStyle={{
    background: '#2c5059',
    border: '1px solid #3b5d65',
    borderRadius: 8,
    fontSize: 12,
  }}
  labelStyle={{
    color: '#f4f8f8',
  }}
  itemStyle={{
    color: '#f4f8f8',
  }}
/>
                  <Bar dataKey="value" radius={[3, 3, 0, 0]}>
                    {avanceProyectoData.map((e, i) => (
                      <Cell key={i} fill={e.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={S.card}>
              <div style={S.cardTitle}>Proyectos por estado</div>
              <DonutInteractivo
                data={estadoProyectoData.map((e) => ({
                  ...e,
                  fill:
                    normalizeKey(e.name) === 'finalizado'
                      ? '#95de1d'
                      : normalizeKey(e.name).includes('ejecucion')
                      ? '#4fc3f7'
                      : normalizeKey(e.name) === 'pendiente'
                      ? '#ffc933'
                      : normalizeKey(e.name) === 'demorado'
                      ? '#ff5f5f'
                      : '#8fa6a9',
                }))}
                height={250}
                centroBig={estadoProyectoData.reduce((t, e) => t + e.value, 0)}
                centroSmall="proyectos"
              />
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  marginTop: 8,
                }}
              >
                {estadoProyectoData.map((d) => (
                  <div
                    key={d.name}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      fontSize: 12,
                    }}
                  >
                    <EstadoProyectoBadge estado={d.name} />
                    <span style={{ fontWeight: 700 }}>{d.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* ── TABLA ETAPAS DETALLADA ── */}
          <div
            style={{
              background: '#1d3c44',
              border: '1px solid #2c5059',
              borderRadius: 16,
              overflow: 'hidden',
              boxShadow:
                '0 10px 15px -3px rgba(0,0,0,0.35), 0 4px 6px -4px rgba(0,0,0,0.35)',
            }}
          >
            <div
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid #2c5059',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                }}
              >
                Detalle de proyectos{' '}
                <span
                  style={{
                    color: '#8fa6a9',
                    fontWeight: 400,
                    textTransform: 'none',
                  }}
                >
                  ({proyectosEstadoTablaFiltrados.length} de{' '}
{proyectosEstadoFiltrados.length})
                </span>
              </span>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  marginLeft: 'auto',
                  flexWrap: 'wrap',
                }}
              >
              {/* Interruptor: oculta los proyectos terminados a los que únicamente les falta el Trámite UG */}
              {(cantFaltaSoloUG > 0 || ocultarFaltaUG) && (
                <button
                  type="button"
                  onClick={() => setOcultarFaltaUG((v) => !v)}
                  title={
                    ocultarFaltaUG
                      ? 'Volver a mostrar los proyectos terminados a los que solo les falta el Trámite UG'
                      : 'Ocultar los proyectos con todo terminado a los que solo les falta completar el Trámite UG'
                  }
                  style={{
                    ...S.input,
                    height: 32,
                    boxSizing: 'border-box',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    color: ocultarFaltaUG ? '#d8c4ff' : '#b9c7c9',
                    background: ocultarFaltaUG ? '#2a2140' : undefined,
                    borderColor: ocultarFaltaUG ? '#b794f6' : undefined,
                  }}
                >
                  {ocultarFaltaUG
                    ? 'Ocultando los que solo esperan Trámite UG ✕'
                    : `Ocultar los que solo esperan Trámite UG (${cantFaltaSoloUG})`}
                </button>
              )}

              {/* Interruptor: oculta / muestra los proyectos finalizados */}
              {(() => {
                const finalizados = estadosTablaProyecto.filter(
                  (e) => normalizeKey(e) === 'finalizado'
                );
                if (finalizados.length === 0) return null;
                const ocultos = finalizados.every((e) =>
                  filtrosEstadoTablaProyecto.includes(e)
                );
                const cantFinalizados = proyectosEstadoFiltrados.filter(
                  (p) => normalizeKey(p.estado) === 'finalizado'
                ).length;
                return (
                  <button
                    type="button"
                    onClick={() =>
                      setFiltrosEstadoTablaProyecto((sel) =>
                        ocultos
                          ? sel.filter((e) => !finalizados.includes(e))
                          : [
                              ...sel,
                              ...finalizados.filter((e) => !sel.includes(e)),
                            ]
                      )
                    }
                    title={
                      ocultos
                        ? 'Mostrar también los proyectos finalizados'
                        : 'Ocultar los proyectos finalizados'
                    }
                    style={{
                      ...S.input,
                      height: 32,
                      boxSizing: 'border-box',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      fontSize: 12,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      color: ocultos ? '#95de1d' : '#b9c7c9',
                      borderColor: ocultos ? '#7bc410' : undefined,
                    }}
                  >
                    {ocultos
                      ? `Mostrar finalizados (${cantFinalizados})`
                      : 'Ocultar finalizados'}
                  </button>
                );
              })()}

              <details
  style={{
    position: 'relative',
  }}
>
  <summary
    style={{
      ...S.input,
      minWidth: 190,
      height: 32,
      boxSizing: 'border-box',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      cursor: 'pointer',
      userSelect: 'none',
      listStyle: 'none',
    }}
    title="Elegí los estados que querés ocultar de la tabla"
  >
    <span>
      {filtrosEstadoTablaProyecto.length === 0
        ? 'Mostrando todos'
        : filtrosEstadoTablaProyecto.length === 1
        ? `Ocultando: ${filtrosEstadoTablaProyecto[0]}`
        : `Ocultando ${filtrosEstadoTablaProyecto.length} estados`}
    </span>

    <span style={{ color: '#b9c7c9' }}>▾</span>
  </summary>

  <div
    style={{
      position: 'absolute',
      top: 'calc(100% + 6px)',
      right: 0,
      zIndex: 30,
      minWidth: 220,
      background: '#2c5059',
      border: '1px solid #3b5d65',
      borderRadius: 8,
      padding: 8,
      boxShadow: '0 12px 30px rgba(0, 0, 0, 0.35)',
    }}
  >
    <div
      style={{
        fontSize: 10,
        color: '#8fa6a9',
        textTransform: 'uppercase',
        letterSpacing: '0.05em',
        padding: '2px 8px 6px',
      }}
    >
      Tildá para ocultar
    </div>
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 8px',
        cursor: 'pointer',
        fontSize: 12,
        borderBottom: '1px solid #3b5d65',
        marginBottom: 4,
      }}
    >
      <input
        type="checkbox"
        checked={filtrosEstadoTablaProyecto.length === 0}
        onChange={() => setFiltrosEstadoTablaProyecto([])}
      />

      <span>Mostrar todos (no ocultar ninguno)</span>
    </label>

    {estadosTablaProyecto.map((estado) => (
      <label
        key={estado}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 8px',
          cursor: 'pointer',
          fontSize: 12,
          borderRadius: 5,
        }}
      >
        <input
          type="checkbox"
          checked={filtrosEstadoTablaProyecto.includes(estado)}
          onChange={() => toggleEstadoTablaProyecto(estado)}
        />

        <EstadoProyectoBadge estado={estado} />
      </label>
    ))}
  </div>
</details>
              </div>
              {/* Leyenda colores */}
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                {[
                  ['100%', '#95de1d'],
                  ['60–99%', '#4fc3f7'],
                  ['20–59%', '#ffc933'],
                  ['1–19%', '#ff7a7a'],
                  ['0%', '#ff7a7a'],
                ].map(([l, c]) => (
                  <div
                    key={l}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 10,
                      color: '#8fa6a9',
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        background: c,
                      }}
                    />
                    {l}
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                fontSize: 11,
                color: '#8fa6a9',
                margin: '0 0 8px',
              }}
            >
              Las barritas bajo <b style={{ color: '#e3eaea' }}>Ingeniería</b>,{' '}
              <b style={{ color: '#e3eaea' }}>Mat. Primarios</b> y{' '}
              <b style={{ color: '#e3eaea' }}>Mat. Secundarios</b> son los
              planos y las partes (SOC y provisión): verde = hecho, amarillo =
              en curso, rojo = sin empezar. Pasá el cursor para ver cuál es.
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: 'max-content',
                  minWidth: '100%',
                  borderCollapse: 'collapse',
                  fontSize: 11,
                }}
              >
                <thead>
                  <tr>
                    <th
                      colSpan={2}
                      style={{
                        position: 'sticky',
                        left: 0,
                        background: '#16323a',
                        zIndex: 2,
                      }}
                    />
                    <th colSpan={5} style={{ background: '#16323a' }} />
                    {ETAPAS_GRUPOS_LISTA.map((g) => (
                      <th
                        key={g.id}
                        colSpan={g.n}
                        onClick={g.id === 'obra' ? () => setDiagramaAbierto(true) : undefined}
                        title={g.id === 'obra' ? 'Ver el diagrama del proceso de obra' : undefined}
                        style={{
                          cursor: g.id === 'obra' ? 'pointer' : undefined,
                          background: g.head,
                          color: g.color,
                          fontSize: 11,
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.12em',
                          textAlign: 'center',
                          padding: '7px 8px',
                          borderBottom: `3px solid ${g.color}`,
                          borderLeft: `2px solid ${g.color}66`,
                        }}
                      >
                        {g.label}
                        {g.id === 'obra' && (
                          <span style={{ opacity: 0.8, marginLeft: 8, fontWeight: 600, letterSpacing: '0.04em' }}>
                            · ver diagrama del proceso ⓘ
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                  <tr style={{ borderBottom: '2px solid #3b5d65' }}>
                    {/* Columnas fijas */}
                    <th
                      style={{
                        ...S.th,
                        position: 'sticky',
                        left: 0,
                        background: '#16323a',
                        zIndex: 2,
                        width: 60,
                        minWidth: 60,
                        maxWidth: 60,
                        padding: '10px 8px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      ID
                    </th>
                    <th
                      style={{
                        ...S.th,
                        position: 'sticky',
                        left: 60,
                        background: '#16323a',
                        zIndex: 2,
                        width: 180,
                        minWidth: 180,
                        maxWidth: 180,
                        padding: '10px 8px',
                      }}
                    >
                      Proyecto
                    </th>
                    <th
                      style={{
                        ...S.th,
                        width: 64,
                        minWidth: 64,
                        maxWidth: 64,
                        padding: '10px 4px',
                        textAlign: 'center',
                      }}
                    >
                      Capacidad kWp
                    </th>

                    <th
  style={{
    ...S.th,
    width: 78,
    minWidth: 78,
    maxWidth: 78,
    padding: '10px 4px',
    textAlign: 'center',
    whiteSpace: 'normal',
    lineHeight: 1.2,
  }}
>
  Fecha de venta
</th>
                    <th
                      style={{
                        ...S.th,
                        width: 96,
                        minWidth: 96,
                        maxWidth: 96,
                        padding: '10px 4px',
                        textAlign: 'center',
                        whiteSpace: 'normal',
                        lineHeight: 1.2,
                      }}
                    >
                      Responsable
                    </th>
                    <th
                      style={{
                        ...S.th,
                        width: 84,
                        minWidth: 84,
                        maxWidth: 84,
                        padding: '10px 4px',
                        textAlign: 'center',
                      }}
                    >
                      Estado
                    </th>
                    <th
                      style={{
                        ...S.th,
                        width: 56,
                        minWidth: 56,
                        maxWidth: 56,
                        padding: '10px 4px',
                        textAlign: 'center',
                      }}
                    >
                      Avance
                    </th>
                    {/* Columnas de etapas */}
                    {ETAPAS_COLS.map((col, ci) => {
                      const g = ETAPAS_GRUPOS[col.grupo];
                      const verProceso = col.grupo === 'obra';
                      return (
                        <th
                          key={col.key}
                          onClick={
                            verProceso
                              ? () => setProcesoAbierto({ key: col.key, label: col.label })
                              : undefined
                          }
                          title={verProceso ? 'Ver las actividades de esta etapa' : undefined}
                          style={{
                            ...S.th,
                            cursor: verProceso ? 'pointer' : undefined,
                            width: 84,
                            minWidth: 84,
                            maxWidth: 84,
                            padding: '10px 4px',
                            textAlign: 'center',
                            whiteSpace: 'normal',
                            wordBreak: 'normal',
                            overflowWrap: 'break-word',
                            lineHeight: 1.2,
                            color: g.color,
                            background: g.head,
                            verticalAlign: 'middle',
                            borderLeft: esPrimeraDelGrupo(ci)
                              ? `2px solid ${g.color}66`
                              : undefined,
                          }}
                        >
                          {col.label}
                          {verProceso && (
                            <span style={{ opacity: 0.7, marginLeft: 3 }}>ⓘ</span>
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                {proyectosEstadoTablaOrdenada.lista.map(({ p, grupo }, i, arr) => {
                    const rowBg = i % 2 === 0 ? '#1d3c44' : '#0d1526';
                    const infoGrupo = [
                      { color: ETAPAS_GRUPOS.proyecto.color, fondo: '#0e2530', titulo: 'Proyectos que todavía no iniciaron la obra' },
                      { color: ETAPAS_GRUPOS.obra.color, fondo: '#14270f', titulo: 'Obras en marcha' },
                      { color: '#94a3b8', fondo: '#151f27', titulo: 'Obras finalizadas' },
                    ][grupo];
                    const colorGrupo = infoGrupo.color;
                    const cantGrupo = proyectosEstadoTablaOrdenada.cantPorGrupo[grupo];
                    return (
                      <React.Fragment key={`${p.id_proyecto}-${i}`}>
                      {(i === 0 || arr[i - 1].grupo !== grupo) && (
                        <tr>
                          <td
                            colSpan={7 + ETAPAS_COLS.length}
                            style={{
                              padding: 0,
                              background: infoGrupo.fondo,
                              borderTop: `2px solid ${colorGrupo}`,
                            }}
                          >
                            <div
                              style={{
                                position: 'sticky',
                                left: 0,
                                width: 'max-content',
                                padding: '7px 14px',
                                fontSize: 11,
                                fontWeight: 800,
                                letterSpacing: '0.1em',
                                textTransform: 'uppercase',
                                color: colorGrupo,
                              }}
                            >
                              {`${infoGrupo.titulo} (${cantGrupo})`}
                            </div>
                          </td>
                        </tr>
                      )}
                      <tr
                        className="fila-proyecto"
                        onClick={() => setProyectoAbierto(p)}
                        title="Tocá para ver el detalle del proyecto"
                        style={{
                          borderBottom: '1px solid #2c5059',
                          background: rowBg,
                          cursor: 'pointer',
                        }}
                      >
                        {/* ID - sticky */}
                        <td
                          style={{
                            ...S.td,
                            position: 'sticky',
                            left: 0,
                            background: rowBg,
                            zIndex: 1,
                            color: '#8fa6a9',
                            fontSize: 11,
                            width: 60,
                            minWidth: 60,
                            maxWidth: 60,
                            padding: '9px 8px',
                            fontWeight: 600,
                            whiteSpace: 'nowrap',
                            borderBottom: '1px solid #2c5059',
                          }}
                        >
                          {p.id_proyecto || '—'}
                        </td>
                        {/* Nombre - sticky */}
                        <td
                          style={{
                            ...S.td,
                            position: 'sticky',
                            left: 60,
                            background: rowBg,
                            zIndex: 1,
                            fontWeight: 600,
                            fontSize: 12,
                            padding: '9px 4px',
                            width: 180,
                            minWidth: 180,
                            maxWidth: 180,
                            whiteSpace: 'normal',
                            lineHeight: 1.25,
                            borderBottom: '1px solid #2c5059',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <span>{p.nombre_proyecto || '—'}</span>
                            {p.observaciones && (
                              <span
                                title={`${p.observaciones}${p.responsable_observacion ? `\n\nResponsable de seguirla: ${p.responsable_observacion}` : '\n\nSin responsable asignado'}`}
                                style={{
                                  cursor: 'help',
                                  color: '#ffc933',
                                  fontSize: 13,
                                  flexShrink: 0,
                                }}
                              >
                                ⓘ
                              </span>
                            )}
                            {p.ubicacion && (
                              <a
                                href={p.ubicacion}
                                target="_blank"
                                rel="noreferrer"
                                title="Ver ubicación en el mapa"
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  width: 20,
                                  height: 20,
                                  borderRadius: 6,
                                  background: '#1d4ed822',
                                  color: '#4fc3f7',
                                  flexShrink: 0,
                                }}
                              >
                                <RiMapPinLine style={{ width: 12, height: 12 }} />
                              </a>
                            )}
                          </div>
                        </td>
                        <td
                          style={{
                            ...S.td,
                            textAlign: 'center',
                            padding: '9px 4px',
                            color: '#ffc933',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.capacidad_kwp != null
                            ? formatKwp(p.capacidad_kwp)
                            : '—'}
                        </td>

{/* Fecha de venta */}
<td
  style={{
    ...S.td,
    textAlign: 'center',
    padding: '9px 4px',
    color: '#e3eaea',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }}
>
  {p.fecha_venta || '—'}
</td>

{/* Responsable */}
<td
  style={{
    ...S.td,
    textAlign: 'center',
    padding: '9px 4px',
    color: p.responsable ? '#e3eaea' : '#3b5d65',
    fontWeight: 600,
    whiteSpace: 'nowrap',
  }}
>
  {p.responsable || '—'}
</td>

                        {/* Estado */}
                        <td
                          style={{
                            ...S.td,
                            textAlign: 'center',
                            padding: '9px 4px',
                          }}
                        >
                          <EstadoProyectoBadge estado={p.estado} />
                        </td>
                        {/* Avance general */}
                        <td
                          style={{
                            ...S.td,
                            textAlign: 'center',
                            padding: '9px 4px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <div
                              style={{
                                width: 50,
                                height: 5,
                                background: '#2c5059',
                                borderRadius: 999,
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${p.avance}%`,
                                  height: 5,
                                  background:
                                    p.avance >= 100 ? '#95de1d' : '#4fc3f7',
                                  borderRadius: 999,
                                }}
                              />
                            </div>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: p.avance >= 100 ? '#95de1d' : '#e3eaea',
                              }}
                            >
                              {formatPercent(p.avance)}
                            </span>
                          </div>
                        </td>
                        {/* Celdas por etapa — barra de datos tipo Sheets: el
                        color sólido llena la celda en proporción al avance,
                        así se lee de un vistazo sin tener que leer cada %. */}
                        {ETAPAS_COLS.map((col, ci) => {
                          const g = ETAPAS_GRUPOS[col.grupo];
                          const val = getEtapaAvance(p.etapas_lista, col.key);
                          const esNA = val === 'NA';
                          const c = etapaCellStyle(esNA ? null : val);
                          const subs = getEtapaItem(p.etapas_lista, col.key)?.subitems;
                          const detalleSubs =
                            Array.isArray(subs) && subs.length
                              ? `${col.label}\n${subs.map(subitemTexto).join('\n')}`
                              : undefined;
                          return (
                            <td
                              key={col.key}
                              onClick={
                                col.grupo === 'obra'
                                  ? (e) => {
                                      e.stopPropagation();
                                      setProcesoAbierto({
                                        key: col.key,
                                        label: col.label,
                                        proyecto: p.nombre_proyecto,
                                        avance: val,
                                      });
                                    }
                                  : undefined
                              }
                              style={{
                                cursor: col.grupo === 'obra' ? 'pointer' : undefined,
                                width: 84,
                                minWidth: 84,
                                maxWidth: 84,
                                padding: '5px 4px',
                                borderBottom: '1px solid #2c5059',
                                background: g.tint,
                                borderLeft: esPrimeraDelGrupo(ci)
                                  ? `2px solid ${g.color}66`
                                  : undefined,
                              }}
                            >
                              {esNA ? (
                                <div
                                  title="No aplica a esta obra"
                                  style={{
                                    height: 26,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderRadius: 6,
                                    background: '#16323a',
                                    border: '1px dashed #3b5d65',
                                    color: '#6f8a8f',
                                    fontSize: 10,
                                    fontWeight: 700,
                                    letterSpacing: '0.04em',
                                  }}
                                >
                                  N/A
                                </div>
                              ) : val !== null ? (
                                <div title={detalleSubs}>
                                <div
                                  style={{
                                    position: 'relative',
                                    height: 26,
                                    borderRadius: 6,
                                    overflow: 'hidden',
                                    background: '#16323a',
                                    border: `1px solid ${c.border}55`,
                                  }}
                                >
                                  <div
                                    style={{
                                      position: 'absolute',
                                      inset: 0,
                                      width: `${val === 0 ? 100 : val}%`,
                                      background: c.fill,
                                      opacity: val === 0 ? 0.55 : 1,
                                    }}
                                  />
                                  <div
                                    style={{
                                      position: 'relative',
                                      height: '100%',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: 11,
                                      fontWeight: 800,
                                      color: '#ffffff',
                                      textShadow: '0 1px 3px rgba(0,0,0,0.85)',
                                    }}
                                  >
                                    {val}%
                                  </div>
                                </div>
                                {detalleSubs && (
                                  <div
                                    style={{
                                      display: 'flex',
                                      gap: 2,
                                      marginTop: 3,
                                      height: 7,
                                    }}
                                  >
                                    {subs.map((sub, k) => (
                                      <div
                                        key={k}
                                        title={subitemTexto(sub)}
                                        style={{
                                          flex: 1,
                                          borderRadius: 2,
                                          background: subitemColor(sub),
                                          opacity: sub.na ? 0.5 : sub.avance > 0 && sub.avance < 100 ? 0.9 : 1,
                                        }}
                                      />
                                    ))}
                                  </div>
                                )}
                                </div>
                              ) : (
                                <div
                                  style={{
                                    height: 26,
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#3b5d65',
                                    fontSize: 11,
                                  }}
                                >
                                  —
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                      </React.Fragment>
                    );
                  })}
                  {!loadingProyectos &&
                    proyectosEstadoTablaFiltrados.length === 0 && (
                      <tr>
                        <td
                          colSpan={7 + ETAPAS_COLS.length}
                          style={{
                            textAlign: 'center',
                            padding: 40,
                            color: '#55787f',
                          }}
                        >
                          {proyectosEstadoFiltrados.length > 0
                            ? 'No hay proyectos en ejecución. Tocá "Mostrar finalizados" para ver los terminados.'
                            : 'Sin proyectos para mostrar'}
                        </td>
                      </tr>
                    )}
                  {loadingProyectos && (
                    <tr>
                      <td
                        colSpan={7 + ETAPAS_COLS.length}
                        style={{
                          textAlign: 'center',
                          padding: 40,
                          color: '#8fa6a9',
                        }}
                      >
                        Cargando proyectos...
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {proyectoAbierto && (
            <ProyectoDetalle
              proyecto={proyectoAbierto}
              etapasCols={ETAPAS_COLS}
              grupos={ETAPAS_GRUPOS}
              getAvance={getEtapaAvance}
              getItem={getEtapaItem}
              onClose={() => setProyectoAbierto(null)}
              onVerEtapa={(col, avance) =>
                setProcesoAbierto({
                  key: col.key,
                  label: col.label,
                  proyecto: proyectoAbierto.nombre_proyecto,
                  avance,
                })
              }
            />
          )}

          {diagramaAbierto && createPortal(
            <div
              onClick={() => setDiagramaAbierto(false)}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 999,
                background: 'rgba(5, 15, 18, 0.78)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Diagrama del proceso de obra"
                onClick={(e) => e.stopPropagation()}
                className="proceso-ventana"
                style={{
                  width: '100%',
                  maxWidth: 1240,
                  maxHeight: '90vh',
                  overflow: 'auto',
                  background: '#16323a',
                  border: `1px solid ${ETAPAS_GRUPOS.obra.color}88`,
                  borderTop: `4px solid ${ETAPAS_GRUPOS.obra.color}`,
                  borderRadius: 12,
                  boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
                  padding: '18px 22px 22px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 18,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: ETAPAS_GRUPOS.obra.color,
                      }}
                    >
                      Diagrama del proceso
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#f4f8f8' }}>
                      Etapas de obra, de punta a punta
                    </div>
                    <div style={{ fontSize: 12, color: '#8fa6a9', marginTop: 3 }}>
                      Tocá una etapa para ver cada actividad con su descripción.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDiagramaAbierto(false)}
                    aria-label="Cerrar"
                    style={{
                      ...S.input,
                      cursor: 'pointer',
                      fontSize: 16,
                      lineHeight: 1,
                      padding: '6px 10px',
                    }}
                  >
                    ✕
                  </button>
                </div>

                <div style={{ overflowX: 'auto', paddingBottom: 6 }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${ETAPAS_COLS.filter((c) => c.grupo === 'obra').length}, minmax(138px, 1fr))`,
                      minWidth: 7 * 138,
                    }}
                  >
                    {ETAPAS_COLS.filter((c) => c.grupo === 'obra').map((col, i, lista) => {
                      const acts = procesoPorEtapa[col.key] || [];
                      const ultima = i === lista.length - 1;
                      return (
                        <div
                          key={col.key}
                          className="proceso-col"
                          onClick={() => setProcesoAbierto({ key: col.key, label: col.label })}
                          title="Ver el detalle de esta etapa"
                          style={{
                            position: 'relative',
                            cursor: 'pointer',
                            padding: '0 8px',
                            textAlign: 'center',
                            animationDelay: `${i * 130}ms`,
                          }}
                        >
                          {/* línea que une con la etapa siguiente */}
                          {!ultima && (
                            <div
                              className="proceso-linea"
                              style={{
                                position: 'absolute',
                                top: 21,
                                left: '50%',
                                width: '100%',
                                height: 3,
                                borderRadius: 2,
                                zIndex: 0,
                              }}
                            />
                          )}
                          <div
                            className="proceso-nodo"
                            style={{
                              position: 'relative',
                              zIndex: 1,
                              width: 44,
                              height: 44,
                              margin: '0 auto',
                              borderRadius: 999,
                              background: '#10281a',
                              border: `3px solid ${ETAPAS_GRUPOS.obra.color}`,
                              color: ETAPAS_GRUPOS.obra.color,
                              fontSize: 18,
                              fontWeight: 800,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              animationDelay: `${i * 130 + 400}ms`,
                            }}
                          >
                            {i + 1}
                          </div>
                          <div
                            style={{
                              margin: '10px 0 8px',
                              fontSize: 13,
                              fontWeight: 800,
                              color: '#f4f8f8',
                              lineHeight: 1.2,
                              minHeight: 32,
                            }}
                          >
                            {col.label}
                          </div>
                          <ul
                            style={{
                              listStyle: 'none',
                              margin: 0,
                              padding: '8px 8px',
                              textAlign: 'left',
                              background: ETAPAS_GRUPOS.obra.tint,
                              border: '1px solid #2c5059',
                              borderRadius: 8,
                              display: 'grid',
                              gap: 5,
                            }}
                          >
                            {acts.length === 0 && (
                              <li style={{ fontSize: 11, color: '#6f8a8f' }}>Sin actividades cargadas</li>
                            )}
                            {acts.map((a, k) => (
                              <li
                                key={k}
                                style={{
                                  fontSize: 11,
                                  color: '#d3dfe0',
                                  lineHeight: 1.25,
                                  display: 'flex',
                                  gap: 6,
                                }}
                              >
                                <span style={{ color: ETAPAS_GRUPOS.obra.color, flexShrink: 0 }}>▸</span>
                                <span>{a.actividad}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}

          {procesoAbierto && createPortal(
            <div
              onClick={() => setProcesoAbierto(null)}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 1000,
                background: 'rgba(5, 15, 18, 0.72)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 16,
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Proceso: ${procesoAbierto.label}`}
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  maxWidth: 760,
                  maxHeight: '86vh',
                  overflowY: 'auto',
                  background: '#16323a',
                  border: `1px solid ${ETAPAS_GRUPOS.obra.color}88`,
                  borderTop: `4px solid ${ETAPAS_GRUPOS.obra.color}`,
                  borderRadius: 12,
                  boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
                  padding: '18px 22px 20px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        color: ETAPAS_GRUPOS.obra.color,
                      }}
                    >
                      Proceso de la etapa
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 800, color: '#f4f8f8' }}>
                      {procesoAbierto.label}
                    </div>
                    {procesoAbierto.proyecto && (
                      <div style={{ fontSize: 12, color: '#b9c7c9', marginTop: 4 }}>
                        {procesoAbierto.proyecto}
                        {' · '}
                        {procesoAbierto.avance === 'NA'
                          ? 'Esta etapa no aplica a la obra'
                          : procesoAbierto.avance === null ||
                            procesoAbierto.avance === undefined
                          ? 'Etapa sin cargar'
                          : `Avance de la etapa: ${procesoAbierto.avance}%`}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setProcesoAbierto(null)}
                    aria-label="Cerrar"
                    style={{
                      ...S.input,
                      cursor: 'pointer',
                      fontSize: 16,
                      lineHeight: 1,
                      padding: '6px 10px',
                    }}
                  >
                    ✕
                  </button>
                </div>

                {(procesoPorEtapa[procesoAbierto.key] || []).length === 0 ? (
                  <div style={{ color: '#8fa6a9', fontSize: 13 }}>
                    Todavía no hay actividades cargadas para esta etapa en la hoja Proceso.
                  </div>
                ) : (
                  <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
                    {procesoPorEtapa[procesoAbierto.key].map((a, k) => (
                      <li
                        key={k}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '28px 1fr',
                          gap: 10,
                          alignItems: 'start',
                          background: ETAPAS_GRUPOS.obra.tint,
                          border: '1px solid #2c5059',
                          borderRadius: 8,
                          padding: '9px 12px',
                        }}
                      >
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 999,
                            background: `${ETAPAS_GRUPOS.obra.color}22`,
                            color: ETAPAS_GRUPOS.obra.color,
                            fontSize: 12,
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {k + 1}
                        </span>
                        <span>
                          <span style={{ display: 'block', fontWeight: 700, fontSize: 13, color: '#f4f8f8' }}>
                            {a.actividad}
                          </span>
                          {a.descripcion && (
                            <span style={{ display: 'block', fontSize: 12, color: '#b9c7c9', marginTop: 2, lineHeight: 1.4 }}>
                              {a.descripcion}
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>,
            document.body
          )}
        </main>
      )}
{/* ── POTENCIA INSTALADA POR AÑO ── */}
{tabActiva === 'potenciaInstalada' && (
  <main style={S.main}>
    {errorPotencia && (
      <div
        style={{
          background: '#ff5f5f22',
          border: '1px solid #ff5f5f44',
          borderRadius: 8,
          padding: '10px 16px',
          fontSize: 13,
          color: '#ff7a7a',
        }}
      >
        {errorPotencia}
      </div>
    )}

    {advertenciasPotencia.length > 0 && (
      <div
        style={{
          background: '#ffc9331a',
          border: '1px solid #ffc93355',
          borderRadius: 8,
          padding: '10px 16px',
          fontSize: 13,
          color: '#ffc933',
          lineHeight: 1.5,
        }}
      >
        <strong>Dato a verificar en la hoja de origen.</strong> Estas obras
        figuran más de una vez en el mismo mes y pueden estar sumando de más:
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {advertenciasPotencia.map((a) => (
            <li key={a.id}>
              <strong>{a.obra}</strong> — {a.mes} (hoja «{a.hoja}»): aparece{' '}
              {a.veces} veces ({a.detalle}). Si es una carga duplicada, el total
              del mes está inflado en {formatKwp(a.total - a.total / a.veces)}.
            </li>
          ))}
        </ul>
      </div>
    )}

    <div
      style={{
        ...S.card,
        display: 'flex',
        justifyContent: 'space-between',
        gap: 16,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: 20 }}>
          Potencia Instalada por año
        </h2>
        <p style={{ margin: '8px 0 0', color: '#b9c7c9', fontSize: 13 }}>
          Seguimiento mensual de potencia solar instalada, separado por obra y
          filtrado por año.
        </p>
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        <select
  value={anioPotenciaSeleccionado}
  onChange={(e) => setAnioPotenciaSeleccionado(e.target.value)}
  style={S.input}
>
  <option value={POTENCIA_TODOS_LOS_MESES}>
    Todos los meses registrados
  </option>

  {aniosPotencia.map((anio) => (
    <option key={anio} value={anio}>
      {anio}
    </option>
  ))}
</select>

        <button
          style={S.btn}
          onClick={fetchPotenciaInstalada}
          disabled={loadingPotencia}
        >
          {loadingPotencia ? 'Cargando...' : 'Actualizar potencia'}
        </button>
      </div>
    </div>

    <div
  style={{
    ...S.kpis,
    gridTemplateColumns: mostrarProyeccionAnual
  ? 'repeat(6, 1fr)'
  : 'repeat(5, 1fr)',
  }}
>
{[
  {
    label:
      anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
        ? 'Vista seleccionada'
        : 'Año seleccionado',
    value:
      anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
        ? 'Todos'
        : potenciaAnioActual.anio || '—',
    sub:
      anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
        ? 'meses con datos registrados'
        : 'período de análisis',
    color: '#f4f8f8',
  },
  {
    label: 'Potencia total',
  
    value:
      Number(potenciaAnioActual.total_anual_kwp || 0) >= 1000
        ? `${(
            Number(potenciaAnioActual.total_anual_kwp || 0) / 1000
          ).toLocaleString('es-AR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} MWp`
        : `${Number(
            potenciaAnioActual.total_anual_kwp || 0
          ).toLocaleString('es-AR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} kWp`,
  
    sub: 'suma instalada',
    color: '#ffc933',
  },
  {
    label: 'Promedio mensual',
    value: potenciaAnioActual.promedio_mensual_label || '0 kWp',
    sub: `${potenciaAnioActual.cantidad_meses_con_potencia || 0} meses con potencia`,
    color: '#4fc3f7',
  },
  ...(mostrarProyeccionAnual
    ? [
      {
        label: 'Proyección anual',
        value: potenciaAnioActual.proyeccion_anual_label || '0 kWp',
        sub: `${potenciaAnioActual.total_anual_label || '0 kWp'} + ${
          potenciaAnioActual.promedio_mensual_label || '0 kWp'
        } × ${potenciaAnioActual.meses_restantes_proyeccion || 0} meses`,
        color: '#9b7bff',
      },
      ]
    : []),
    {
      label: 'Variación interanual',
    
      value: variacionInteranualPotencia.disponible
        ? formatSignedPercent(
            variacionInteranualPotencia.variacionPct
          )
        : '—',
    
      sub: variacionInteranualPotencia.disponible
        ? `${variacionInteranualPotencia.periodoLabel} vs ${
            variacionInteranualPotencia.anioAnterior
          } · ${
            variacionInteranualPotencia.diferenciaKwp > 0
              ? '+'
              : variacionInteranualPotencia.diferenciaKwp < 0
              ? '-'
              : ''
          }${formatKwp(
            Math.abs(
              variacionInteranualPotencia.diferenciaKwp
            )
          )}`
        : variacionInteranualPotencia.anioAnterior
        ? `sin datos comparables de ${variacionInteranualPotencia.anioAnterior}`
        : 'seleccioná un año',
    
      color: !variacionInteranualPotencia.disponible
        ? '#b9c7c9'
        : variacionInteranualPotencia.variacionPct > 0
        ? '#95de1d'
        : variacionInteranualPotencia.variacionPct < 0
        ? '#ff5f5f'
        : '#b9c7c9',
    },
  {
    label: 'Obras registradas',
    value: obrasTotalesPotencia.length,
    sub: 'con potencia cargada',
    color: '#95de1d',
  },
].map((k) => (
        <div key={k.label} style={S.kpi}>
          <div
            style={{
              fontSize: 11,
              color: '#8fa6a9',
              textTransform: 'uppercase',
              letterSpacing: '0.07em',
              marginBottom: 6,
            }}
          >
            {k.label}
          </div>
          <div style={{ fontSize: 34, fontWeight: 800, color: k.color }}>
            {k.value}
          </div>
          <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 2 }}>
            {k.sub}
          </div>
        </div>
      ))}
    </div>

    <div style={S.card}>
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-between',
      gap: 12,
      alignItems: 'center',
      flexWrap: 'wrap',
      marginBottom: 14,
    }}
  >
    <div>
      <div style={{ ...S.cardTitle, marginBottom: 4 }}>
        {vistaPotencia === VISTA_POTENCIA_POR_OBRA
          ? 'Potencia instalada mensual por obra'
          : 'Relación potencia instalada / dotación operaciones'}
      </div>
      <div style={{ color: '#8fa6a9', fontSize: 12 }}>
        {vistaPotencia === VISTA_POTENCIA_POR_OBRA
          ? 'Barras apiladas por mes. Cada color representa una obra.'
          : 'Arriba: potencia instalada y dotación promedio. Abajo: kWp instalados por persona. La correlación es descriptiva, no implica causalidad.'}
      </div>
    </div>

    <div
      style={{
        display: 'flex',
        gap: 10,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <select
        value={vistaPotencia}
        onChange={(e) => setVistaPotencia(e.target.value)}
        style={S.input}
      >
        <option value={VISTA_POTENCIA_POR_OBRA}>
          Vista por obra
        </option>
        <option value={VISTA_POTENCIA_RELACION_PERSONAL}>
          Relación con personal
        </option>
      </select>

      {lastUpdatePotencia && (
        <div style={{ color: '#8fa6a9', fontSize: 11 }}>
          Actualizado: {lastUpdatePotencia}
        </div>
      )}
    </div>
  </div>

  {vistaPotencia === VISTA_POTENCIA_RELACION_PERSONAL && (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(3, 1fr)',
      gap: 12,
      marginBottom: 14,
    }}
  >
    {[
      [
        'Correlación',
        correlacionPotenciaDotacion !== null
          ? correlacionPotenciaDotacion.toFixed(2)
          : '—',
        correlacionPotenciaDotacion === null
          ? 'faltan meses con potencia y dotación'
          : `${
              Math.abs(correlacionPotenciaDotacion) < 0.3
                ? 'relación débil'
                : Math.abs(correlacionPotenciaDotacion) < 0.6
                ? 'relación moderada'
                : 'relación fuerte'
            } ${
              correlacionPotenciaDotacion >= 0 ? 'positiva' : 'negativa'
            } (escala −1 a 1)`,
        '#ffc933',
      ],
      [
        'Prom. kWp/persona',
        promedioKwpPorPersona !== null
          ? formatKwp(promedioKwpPorPersona)
          : '—',
        'productividad mensual promedio',
        '#95de1d',
      ],
      [
        'Meses comparados',
        mesesComparadosRelacion.length,
        'con potencia y dotación',
        '#4fc3f7',
      ],
    ].map(([label, value, sub, color]) => (
      <div
        key={label}
        style={{
          background: '#16323a',
          border: '1px solid #2c5059',
          borderRadius: 10,
          padding: 12,
        }}
      >
        <div
          style={{
            color: '#8fa6a9',
            fontSize: 10,
            textTransform: 'uppercase',
            letterSpacing: '0.07em',
            marginBottom: 6,
          }}
        >
          {label}
        </div>
        <div style={{ fontSize: 22, fontWeight: 700, color }}>
          {value}
        </div>
        <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 2 }}>
          {sub}
        </div>
      </div>
    ))}
  </div>
)}

{vistaPotencia === VISTA_POTENCIA_POR_OBRA ? (
  <ResponsiveContainer width="100%" height={400}>
    <BarChart
      data={potenciaMensualChartData}
      margin={{
        top: 30,
        right: 24,
        bottom:
          anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? 70 : 20,
        left: 10,
      }}
    >
      <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

      <XAxis
        dataKey="mes"
        tick={{ fill: '#b9c7c9', fontSize: 11 }}
        angle={anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? -35 : 0}
        textAnchor={
          anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
            ? 'end'
            : 'middle'
        }
        interval={0}
      />

      <YAxis
        tick={{ fill: '#b9c7c9', fontSize: 11 }}
        tickFormatter={(v) => formatKwp(v)}
      />

      <Tooltip content={<PotenciaInstaladaTooltip />} />

      <ReferenceLine
        y={potenciaAnioActual.promedio_mensual_kwp}
        stroke="#ffc933"
        strokeDasharray="6 3"
        strokeWidth={1.5}
        label={{
          value: `Promedio: ${potenciaAnioActual.promedio_mensual_label}`,
          position: 'insideTopRight',
          fill: '#ffc933',
          fontSize: 11,
        }}
      />

      {obrasPotenciaKeys.map((obra, index) => (
        <Bar
          key={obra}
          dataKey={obraDataKeys[obra]}
          name={obra}
          stackId="potencia"
          fill={getObraColor(obra, index)}
          radius={
            index === obrasPotenciaKeys.length - 1
              ? [4, 4, 0, 0]
              : [0, 0, 0, 0]
          }
        >
          {index === obrasPotenciaKeys.length - 1 && (
            <LabelList
              dataKey="total_kwp"
              position="top"
              formatter={(v) => formatKwp(v)}
              style={{ fill: '#b9c7c9', fontSize: 10, fontWeight: 600 }}
            />
          )}
        </Bar>
      ))}
    </BarChart>
    </ResponsiveContainer>
  ) : (
    <>
      <div
        style={{
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          fontSize: 12,
          color: '#b9c7c9',
          margin: '0 0 8px 4px',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 2, background: '#4fc3f7' }} />
          Potencia instalada por Ecovatio (kWp, eje izquierdo)
        </span>
        {potenciaPersonalChartData.some((m) => m.kwp_tercerizado > 0) && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 12, height: 12, borderRadius: 2, background: '#9b7bff' }} />
            Obra tercerizada ({OBRAS_TERCERIZADAS_LABEL}): no entra en kWp/persona
          </span>
        )}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 16, height: 3, borderRadius: 2, background: '#ffc933' }} />
          Dotación promedio (personas, eje derecho)
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 2, background: '#95de1d' }} />
          kWp instalados por persona (gráfico inferior)
        </span>
      </div>

      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart
          data={potenciaPersonalChartData}
          margin={{ top: 24, right: 34, bottom: 8, left: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

          <XAxis
            dataKey="mes"
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
            angle={anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? -35 : 0}
            textAnchor={
              anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
                ? 'end'
                : 'middle'
            }
            height={anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? 60 : 30}
            interval={0}
          />

          <YAxis
            yAxisId="kwp"
            width={64}
            tick={{ fill: '#4fc3f7', fontSize: 11 }}
            tickFormatter={(v) => formatKwp(v)}
          />

          <YAxis
            yAxisId="personas"
            orientation="right"
            width={44}
            domain={[0, (max) => Math.max(4, Math.ceil(max * 1.25))]}
            tick={{ fill: '#ffc933', fontSize: 11 }}
            allowDecimals={false}
          />

          <Tooltip content={<PotenciaPersonalTooltip />} />

          <Bar
            yAxisId="kwp"
            stackId="potencia"
            dataKey="kwp_propio"
            name="Ecovatio"
            fill="#4fc3f7"
          />

          <Bar
            yAxisId="kwp"
            stackId="potencia"
            dataKey="kwp_tercerizado"
            name="Tercerizado"
            fill="#9b7bff"
            radius={[4, 4, 0, 0]}
          >
            <LabelList
              dataKey="total_kwp"
              position="top"
              formatter={(v) => (Number(v) > 0 ? formatKwp(v) : '')}
              style={{ fill: '#b9c7c9', fontSize: 10, fontWeight: 600 }}
            />
          </Bar>

          <Line
            yAxisId="personas"
            type="monotone"
            dataKey="dotacion_promedio"
            stroke="#ffc933"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#ffc933', stroke: '#1d3c44', strokeWidth: 1 }}
            activeDot={{ r: 6 }}
            connectNulls
          >
            <LabelList
              dataKey="dotacion_promedio"
              position="top"
              offset={10}
              formatter={(v) =>
                v === null || v === undefined
                  ? ''
                  : Number(v).toFixed(1).replace('.0', '')
              }
              style={{
                fill: '#ffc933',
                fontSize: 11,
                fontWeight: 700,
                stroke: '#1d3c44',
                strokeWidth: 3,
                paintOrder: 'stroke',
              }}
            />
          </Line>
        </ComposedChart>
      </ResponsiveContainer>

      <div
        style={{
          ...S.cardTitle,
          color: '#95de1d',
          margin: '10px 0 2px 4px',
        }}
      >
        kWp instalados por persona
      </div>
      <div style={{ color: '#8fa6a9', fontSize: 12, margin: '0 0 6px 4px' }}>
        Potencia instalada por personal propio ÷ dotación promedio del mes
        (excluye obras tercerizadas: {OBRAS_TERCERIZADAS_LABEL}). Más alto =
        más potencia instalada por cada persona del equipo.
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <BarChart
          data={potenciaPersonalChartData}
          margin={{
            top: 24,
            right: 34 + 44,
            bottom: anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? 60 : 20,
            left: 10,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

          <XAxis
            dataKey="mes"
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
            angle={anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES ? -35 : 0}
            textAnchor={
              anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
                ? 'end'
                : 'middle'
            }
            interval={0}
          />

          <YAxis
            width={64}
            tick={{ fill: '#95de1d', fontSize: 11 }}
            tickFormatter={(v) => formatKwp(v)}
          />

          <Tooltip
            content={<PotenciaPersonalTooltip />}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />

          {promedioKwpPorPersona !== null && (
            <ReferenceLine
              y={promedioKwpPorPersona}
              stroke="#95de1d"
              strokeDasharray="6 3"
              strokeWidth={1.2}
              label={{
                value: `Promedio: ${formatKwp(promedioKwpPorPersona)}`,
                position: 'insideTopRight',
                fill: '#95de1d',
                fontSize: 11,
              }}
            />
          )}

          <Bar dataKey="kwp_por_persona" fill="#95de1d" radius={[4, 4, 0, 0]}>
            <LabelList
              dataKey="kwp_por_persona"
              position="top"
              formatter={(v) =>
                v === null || v === undefined ? '' : formatKwp(v)
              }
              style={{ fill: '#b9c7c9', fontSize: 10, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </>
  )}

{vistaPotencia === VISTA_POTENCIA_POR_OBRA &&
  potenciaMensualChartData.length === 0 &&
  !loadingPotencia && (
    <div style={{ textAlign: 'center', color: '#55787f', padding: 30 }}>
      Sin datos para mostrar.
    </div>
  )}

{vistaPotencia === VISTA_POTENCIA_RELACION_PERSONAL &&
  potenciaPersonalChartData.length === 0 &&
  !loadingPotencia && (
    <div style={{ textAlign: 'center', color: '#55787f', padding: 30 }}>
      Sin datos de potencia y dotación para comparar.
    </div>
  )}
    </div>

    <div style={S.row2}>
      <div style={S.card}>
        <div style={{ ...S.cardTitle, color: '#ffc933' }}>
  {anioPotenciaSeleccionado === POTENCIA_TODOS_LOS_MESES
    ? 'Mejores meses registrados'
    : 'Mejores meses del año'}
</div>

        {mejoresMesesPotencia.map((mes, i) => (
          <div
            key={mes.mes_label}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 10,
            }}
          >
            <span style={{ color: '#55787f', fontSize: 11, width: 16 }}>
              {i + 1}
            </span>
            <span style={{ flex: 1, fontSize: 13, fontWeight: 600 }}>
              {mes.mes_label}
            </span>
            <span style={{ color: '#ffc933', fontWeight: 700 }}>
              {formatKwp(mes.total_kwp)}
            </span>
          </div>
        ))}

        {mejoresMesesPotencia.length === 0 && (
          <div style={{ color: '#8fa6a9', fontSize: 13 }}>
            Todavía no hay meses con potencia registrada.
          </div>
        )}
      </div>

      <div style={S.card}>
        <div style={{ ...S.cardTitle, color: '#95de1d' }}>
          Obras con mayor potencia instalada
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {obrasTotalesPotencia.slice(0, 8).map((obra, i) => (
            <div
              key={obra.obra}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontSize: 12,
              }}
            >
              <span style={{ color: '#55787f', width: 16 }}>{i + 1}</span>

              <div
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: 2,
                  background: getObraColor(obra.obra, i),
                }}
              />

              <span
                style={{
                  flex: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {obra.obra}
              </span>

              <strong style={{ color: '#95de1d' }}>
                {formatKwp(obra.kwp)}
              </strong>
            </div>
          ))}

          {obrasTotalesPotencia.length === 0 && (
            <div style={{ color: '#8fa6a9', fontSize: 13 }}>
              Sin obras para mostrar.
            </div>
          )}
        </div>
      </div>
    </div>

  
  </main>
)}

{/* ── PERSONAL OPERACIONES ── */}
{tabActiva === 'personalOperaciones' && (
  <main style={S.main}>
    {errorPersonal && (
      <div
        style={{
          background: '#ff5f5f22',
          border: '1px solid #ff5f5f44',
          borderRadius: 8,
          padding: '10px 16px',
          fontSize: 13,
          color: '#ff7a7a',
        }}
      >
        {errorPersonal}
      </div>
    )}

    <div
      style={{
        ...S.card,
        display: 'flex',
        justifyContent: 'space-between',
        gap: 16,
        alignItems: 'center',
        flexWrap: 'wrap',
      }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: 20 }}>
          Personal de Operaciones
        </h2>

        <p style={{ margin: '8px 0 0', color: '#b9c7c9', fontSize: 13 }}>
          Dotación actual, bajas de los últimos 12 meses y rotación del
          personal operativo.
        </p>

        {personalOperaciones.resumen?.periodo_inicio &&
          personalOperaciones.resumen?.periodo_fin && (
            <p style={{ margin: '8px 0 0', color: '#8fa6a9', fontSize: 12 }}>
              Período analizado:{' '}
              <strong style={{ color: '#e3eaea' }}>
                {personalOperaciones.resumen.periodo_inicio} al{' '}
                {personalOperaciones.resumen.periodo_fin}
              </strong>
            </p>
          )}
      </div>

      <div
        style={{
          display: 'flex',
          gap: 10,
          alignItems: 'center',
          flexWrap: 'wrap',
        }}
      >
        {lastUpdatePersonal && (
          <div style={{ color: '#8fa6a9', fontSize: 11 }}>
            Actualizado: {lastUpdatePersonal}
          </div>
        )}

        <button
          style={S.btn}
          onClick={fetchPersonalOperaciones}
          disabled={loadingPersonal}
        >
          {loadingPersonal ? 'Cargando...' : 'Actualizar personal'}
        </button>
      </div>
    </div>

    <div style={S.kpis}>
      {[
        {
          label: 'Personal actual',
          value:
            personalOperaciones.resumen?.cantidad_actual_operaciones ?? 0,
          sub: 'operaciones empresa',
          color: '#95de1d',
          icon: RiTeamLine,
          accent: 'bg-emerald-500/10 text-emerald-400',
        },
        {
          label: 'Bajas últimos 12 meses',
          value:
            personalOperaciones.resumen?.cantidad_bajas_operaciones ?? 0,
          sub: 'bajas del período',
          color: '#ff5f5f',
          icon: RiAlarmWarningLine,
          accent: 'bg-red-500/10 text-red-400',
        },
        {
          label: 'Rotación por bajas (12 meses)',
          value: formatRotacion(rotacionCalculada.rotacionPct),
          sub:
            rotacionCalculada.rotacionPct === null
              ? 'sin datos suficientes'
              : `${rotacionCalculada.bajas} bajas ÷ ${rotacionCalculada.dotacionPromedio
                  .toFixed(1)
                  .replace('.0', '')} personas de dotación promedio`,
          color: '#ffc933',
          icon: RiTimerFlashLine,
          accent: 'bg-amber-500/10 text-amber-400',
        },
        {
          label: 'Recambio completo cada',
          value: formatMeses(rotacionCalculada.recambioEnMeses),
          sub: 'a este ritmo, se renueva un equipo del tamaño actual',
          color: '#4fc3f7',
          icon: RiCalendarLine,
          accent: 'bg-sky-500/10 text-sky-400',
        },
      ].map((k) => (
        <div key={k.label} style={S.kpi}>
          <div className="flex items-start justify-between gap-3">
            <div
              style={{
                fontSize: 11,
                color: '#8fa6a9',
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                marginBottom: 6,
              }}
            >
              {k.label}
            </div>
            <div
              className={cx(
                'flex size-9 shrink-0 items-center justify-center rounded-lg',
                k.accent,
              )}
            >
              <k.icon className="size-[18px]" aria-hidden="true" />
            </div>
          </div>

          <div style={{ fontSize: 34, fontWeight: 800, color: k.color }}>
            {k.value}
          </div>

          <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 2 }}>
            {k.sub}
          </div>
        </div>
      ))}
    </div>
    <div style={S.card}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          alignItems: 'center',
          flexWrap: 'wrap',
          marginBottom: 14,
        }}
      >
        <div>
          <div style={{ ...S.cardTitle, marginBottom: 4 }}>
            Dotación promedio mensual — Operaciones
          </div>
          <div style={{ color: '#8fa6a9', fontSize: 12 }}>
            Cantidad promedio de personal del área Operaciones mes a mes.
          </div>
        </div>

        <select
          value={anioPersonalSeleccionado}
          onChange={(e) => setAnioPersonalSeleccionado(e.target.value)}
          style={S.input}
        >
          <option value={PERSONAL_TODOS_LOS_MESES}>
            Todos los meses registrados
          </option>

          {aniosPersonal.map((anio) => (
            <option key={anio} value={anio}>
              {anio}
            </option>
          ))}
        </select>
      </div>

      <ResponsiveContainer width="100%" height={400}>
        <BarChart
          data={dotacionMensualPersonal}
          margin={{
            top: 30,
            right: 24,
            bottom:
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES ? 70 : 20,
            left: 10,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

          <XAxis
            dataKey="mes_label"
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
            angle={
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES ? -35 : 0
            }
            textAnchor={
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES
                ? 'end'
                : 'middle'
            }
            interval={0}
          />

          <YAxis
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
            allowDecimals={false}
          />

          <Tooltip
            formatter={(value, name) => {
              const labels = {
                dotacion_promedio: 'Dotación promedio',
                dotacion_inicio: 'Dotación inicio de mes',
                dotacion_final: 'Dotación fin de mes',
                altas_mes: 'Altas del mes',
                bajas_mes: 'Bajas del mes',
              };

              const formatted =
                name === 'dotacion_promedio'
                  ? Number(value).toFixed(1).replace('.0', '')
                  : value;

              return [formatted, labels[name] || name];
            }}
            labelFormatter={(label) => `Mes: ${label}`}
            contentStyle={{
              background: '#2c5059',
              border: '1px solid #3b5d65',
              borderRadius: 8,
              fontSize: 12,
              color: '#e3eaea',
            }}
          />

          {promedioDotacionPersonal !== null && (
            <ReferenceLine
              y={promedioDotacionPersonal}
              stroke="#ffc933"
              strokeDasharray="6 3"
              strokeWidth={1.5}
              label={{
                value: `Promedio: ${promedioDotacionPersonal
                  .toFixed(1)
                  .replace('.0', '')}`,
                position: 'insideTopRight',
                fill: '#ffc933',
                fontSize: 11,
              }}
            />
          )}

          <Bar
            dataKey="dotacion_promedio"
            fill="#4fc3f7"
            radius={[4, 4, 0, 0]}
          >
            <LabelList
              dataKey="dotacion_promedio"
              position="top"
              formatter={(v) => Number(v).toFixed(1).replace('.0', '')}
              style={{ fill: '#b9c7c9', fontSize: 10, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {dotacionMensualPersonal.length === 0 && !loadingPersonal && (
        <div style={{ textAlign: 'center', color: '#55787f', padding: 30 }}>
          Sin datos de dotación mensual de operaciones para mostrar.
        </div>
      )}
    </div>

    <div style={S.card}>
      <div style={{ ...S.cardTitle, marginBottom: 4 }}>
        Altas y bajas por mes
      </div>
      <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 10 }}>
        Ingresos y egresos de cada mes junto con la dotación a fin de mes. Sirve
        para ver en qué meses se concentran las bajas.
      </div>

      <div
        style={{
          display: 'flex',
          gap: 18,
          flexWrap: 'wrap',
          fontSize: 12,
          color: '#b9c7c9',
          margin: '0 0 8px 4px',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 2, background: '#95de1d' }} />
          Altas del mes
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 12, height: 12, borderRadius: 2, background: '#ff5f5f' }} />
          Bajas del mes
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ width: 16, height: 3, borderRadius: 2, background: '#ffc933' }} />
          Dotación a fin de mes (personas)
        </span>
      </div>

      <ResponsiveContainer width="100%" height={320}>
        <ComposedChart
          data={dotacionMensualPersonal}
          margin={{
            top: 24,
            right: 24,
            bottom:
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES ? 60 : 10,
            left: 0,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

          <XAxis
            dataKey="mes_label"
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
            angle={
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES ? -35 : 0
            }
            textAnchor={
              anioPersonalSeleccionado === PERSONAL_TODOS_LOS_MESES
                ? 'end'
                : 'middle'
            }
            interval={0}
          />

          <YAxis
            yAxisId="movimientos"
            allowDecimals={false}
            tick={{ fill: '#b9c7c9', fontSize: 11 }}
          />

          <YAxis
            yAxisId="dotacion"
            orientation="right"
            allowDecimals={false}
            domain={[0, (max) => Math.max(4, Math.ceil(max * 1.25))]}
            tick={{ fill: '#ffc933', fontSize: 11 }}
          />

          <Tooltip
            formatter={(value, name) => [value, name]}
            labelFormatter={(label) => `Mes: ${label}`}
            contentStyle={{
              background: '#2c5059',
              border: '1px solid #3b5d65',
              borderRadius: 8,
              fontSize: 12,
              color: '#e3eaea',
            }}
          />

          <Bar
            yAxisId="movimientos"
            dataKey="altas_mes"
            name="Altas"
            fill="#95de1d"
            radius={[4, 4, 0, 0]}
          >
            <LabelList
              dataKey="altas_mes"
              position="top"
              formatter={(v) => (Number(v) > 0 ? v : '')}
              style={{ fill: '#95de1d', fontSize: 11, fontWeight: 700 }}
            />
          </Bar>

          <Bar
            yAxisId="movimientos"
            dataKey="bajas_mes"
            name="Bajas"
            fill="#ff5f5f"
            radius={[4, 4, 0, 0]}
          >
            <LabelList
              dataKey="bajas_mes"
              position="top"
              formatter={(v) => (Number(v) > 0 ? v : '')}
              style={{ fill: '#ff5f5f', fontSize: 11, fontWeight: 700 }}
            />
          </Bar>

          <Line
            yAxisId="dotacion"
            type="monotone"
            dataKey="dotacion_final"
            name="Dotación a fin de mes"
            stroke="#ffc933"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#ffc933', stroke: '#1d3c44', strokeWidth: 1 }}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>

    <div style={S.card}>
      <div style={{ ...S.cardTitle, marginBottom: 4 }}>
        Evolución de la rotación (12 meses móviles)
      </div>
      <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 10 }}>
        Cada punto es la rotación de los 12 meses que terminan en ese mes:
        bajas ÷ dotación promedio de esos 12 meses. Muestra si la rotación está
        mejorando o empeorando. Solo aparece cuando hay 12 meses de datos.
      </div>

      {rotacionMovilData.length > 0 ? (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart
            data={rotacionMovilData}
            margin={{ top: 24, right: 24, bottom: 10, left: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#2c5059" />

            <XAxis
              dataKey="mes"
              tick={{ fill: '#b9c7c9', fontSize: 11 }}
              interval={0}
            />

            <YAxis
              tick={{ fill: '#b9c7c9', fontSize: 11 }}
              tickFormatter={(v) => `${v}%`}
              domain={[0, (max) => Math.max(20, Math.ceil(max * 1.15))]}
            />

            <Tooltip
              formatter={(value, name, props) => [
                `${formatRotacion(value)} (${props?.payload?.bajas} bajas ÷ ${props?.payload?.dotacion_promedio} personas)`,
                'Rotación 12 meses',
              ]}
              labelFormatter={(label) => `Hasta ${label}`}
              contentStyle={{
                background: '#2c5059',
                border: '1px solid #3b5d65',
                borderRadius: 8,
                fontSize: 12,
                color: '#e3eaea',
              }}
            />

            <Line
              type="monotone"
              dataKey="rotacion_pct"
              stroke="#ffc933"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#ffc933', stroke: '#1d3c44', strokeWidth: 1 }}
              activeDot={{ r: 6 }}
            >
              <LabelList
                dataKey="rotacion_pct"
                position="top"
                formatter={(v) => formatRotacion(v)}
                style={{ fill: '#ffc933', fontSize: 11, fontWeight: 700 }}
              />
            </Line>
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <div style={{ textAlign: 'center', color: '#55787f', padding: 30 }}>
          Todavía no hay 12 meses de dotación para calcular la evolución.
        </div>
      )}
    </div>

    <div style={S.card}>
      <div style={{ ...S.cardTitle, marginBottom: 4 }}>
        Permanencia de las personas dadas de baja
      </div>
      <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 12 }}>
        Cuánto tiempo trabajaron antes de irse (bajas de los últimos 12 meses).
        Muchas bajas tempranas apuntan a la incorporación; las tardías, a la
        retención.
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 12,
        }}
      >
        {[
          [
            'Permanencia promedio de quienes se fueron',
            formatMeses(
              personalOperaciones.resumen?.permanencia_promedio_bajas_meses
            ),
            '#ff5f5f',
          ],
          [
            'Permanencia promedio de quienes siguen',
            formatMeses(
              personalOperaciones.resumen?.permanencia_promedio_actual_meses
            ),
            '#95de1d',
          ],
          [
            'Bajas con menos de 6 meses',
            permanenciaBajas.total
              ? `${permanenciaBajas.menosDe6} de ${permanenciaBajas.total}`
              : '—',
            '#ff9f4a',
          ],
          [
            'Bajas entre 6 y 12 meses',
            permanenciaBajas.total
              ? `${permanenciaBajas.entre6y12} de ${permanenciaBajas.total}`
              : '—',
            '#ffc933',
          ],
          [
            'Bajas con 12 meses o más',
            permanenciaBajas.total
              ? `${permanenciaBajas.masDe12} de ${permanenciaBajas.total}`
              : '—',
            '#4fc3f7',
          ],
        ].map(([label, value, color]) => (
          <div
            key={label}
            style={{
              background: '#16323a',
              border: '1px solid #2c5059',
              borderRadius: 10,
              padding: 14,
            }}
          >
            <div
              style={{
                color: '#8fa6a9',
                fontSize: 10,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                marginBottom: 6,
              }}
            >
              {label}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, color }}>{value}</div>
          </div>
        ))}
      </div>
    </div>
    <div
  style={{
    ...S.card,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
  }}
>
  <div>
    <div style={{ ...S.cardTitle, marginBottom: 4 }}>
      Filtro de tablas de personal
    </div>
    <div style={{ color: '#8fa6a9', fontSize: 12 }}>
  Filtra personal activo durante el año seleccionado y bajas por año de baja.
</div>
  </div>

  <select
    value={anioTablaPersonalSeleccionado}
    onChange={(e) => setAnioTablaPersonalSeleccionado(e.target.value)}
    style={S.input}
  >
    <option value={PERSONAL_TODOS_LOS_ANIOS}>
      Todos los años
    </option>

    {aniosTablaPersonal.map((anio) => (
      <option key={anio} value={anio}>
        {anio}
      </option>
    ))}
  </select>
</div>
    <div style={S.row2}>
      <div style={S.card}>
        <div style={{ ...S.cardTitle, color: '#95de1d' }}>
        {anioTablaPersonalSeleccionado === PERSONAL_TODOS_LOS_ANIOS
  ? 'Personal actual de operaciones'
  : `Personal activo en operaciones ${anioTablaPersonalSeleccionado}`}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Nombre</th>
                <th style={S.th}>Profesión</th>
                <th style={S.th}>Fecha alta</th>
                <th style={S.th}>Meses</th>
              </tr>
            </thead>

            <tbody>
            {personalActualFiltrado.map((p, i) => (
                <tr key={`${p.nombre}-${i}`}>
                  <td style={S.td}>{p.nombre}</td>
                  <td style={S.td}>{p.profesion || '—'}</td>
                  <td style={S.td}>{p.fecha_alta || '—'}</td>
                  <td style={S.td}>
                    <strong style={{ color: '#95de1d' }}>
                      {formatMeses(p.meses_trabajados)}
                    </strong>
                  </td>
                </tr>
              ))}

              {!loadingPersonal &&
                personalActualFiltrado.length === 0 && (
                  <tr>
                    <td
                      colSpan={4}
                      style={{
                        ...S.td,
                        textAlign: 'center',
                        color: '#8fa6a9',
                        padding: 28,
                      }}
                    >
                      No hay personal actual de operaciones para mostrar.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={S.card}>
        <div style={{ ...S.cardTitle, color: '#ff5f5f' }}>
        {anioTablaPersonalSeleccionado === PERSONAL_TODOS_LOS_ANIOS
  ? 'Bajas de operaciones últimos 12 meses'
  : `Bajas de operaciones ${anioTablaPersonalSeleccionado}`}
        </div>

        <div style={{ overflowX: 'auto' }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Nombre</th>
                <th style={S.th}>Profesión</th>
                <th style={S.th}>Alta</th>
                <th style={S.th}>Baja</th>
                <th style={S.th}>Meses</th>
              </tr>
            </thead>

            <tbody>
            {bajasPersonalFiltradas.map((p, i) => (
                <tr key={`${p.nombre}-${i}`}>
                  <td style={S.td}>{p.nombre}</td>
                  <td style={S.td}>{p.profesion || '—'}</td>
                  <td style={S.td}>{p.fecha_alta || '—'}</td>
                  <td style={S.td}>{p.fecha_baja || '—'}</td>
                  <td style={S.td}>
                    <strong style={{ color: '#ff5f5f' }}>
                      {formatMeses(p.meses_trabajados)}
                    </strong>
                  </td>
                </tr>
              ))}

              {!loadingPersonal &&
                bajasPersonalFiltradas.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{
                        ...S.td,
                        textAlign: 'center',
                        color: '#8fa6a9',
                        padding: 28,
                      }}
                    >
                      No hay bajas de operaciones en los últimos 12 meses.
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div style={S.card}>
      <div style={{ ...S.cardTitle, color: '#ffc933' }}>
        Criterio de cálculo de rotación
      </div>

      <div style={{ color: '#d5dfe0', fontSize: 13, lineHeight: 1.6 }}>
        Es la rotación por bajas: solo cuenta egresos, no ingresos. Se calcula
        con personal del área Operaciones Ecovatio (sin tercerizados), tomando
        los últimos 12 meses. La fórmula usada es:{' '}
        <strong>bajas del período ÷ dotación promedio del período × 100</strong>
        . La dotación promedio es{' '}
        <strong>
          {rotacionCalculada.usaPromedioMensual
            ? 'el promedio de la dotación de cada uno de los últimos 12 meses'
            : '(dotación inicial + dotación final) / 2'}
        </strong>
        . Con equipos chicos, una sola baja mueve varios puntos porcentuales.
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: 12,
          marginTop: 16,
        }}
      >
        {[
          [
            'Inicio período',
            personalOperaciones.resumen?.periodo_inicio ?? '—',
          ],
          [
            'Fin período',
            personalOperaciones.resumen?.periodo_fin ?? '—',
          ],
          [
            'Dotación inicial',
            personalOperaciones.resumen?.dotacion_inicial ?? '—',
          ],
          [
            'Dotación final',
            personalOperaciones.resumen?.dotacion_final ?? '—',
          ],
          [
            'Dotación promedio',
            rotacionCalculada.dotacionPromedio !== null
              ? rotacionCalculada.dotacionPromedio.toFixed(1).replace('.0', '')
              : '—',
          ],
          ['Bajas del período', rotacionCalculada.bajas ?? '—'],
          [
            'Rotación 12 meses',
            formatRotacion(rotacionCalculada.rotacionPct),
          ],
          [
            'Rotación mensual promedio',
            formatRotacion(rotacionCalculada.rotacionMensualPct),
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            style={{
              background: '#16323a',
              border: '1px solid #2c5059',
              borderRadius: 10,
              padding: 14,
            }}
          >
            <div
              style={{
                color: '#8fa6a9',
                fontSize: 10,
                textTransform: 'uppercase',
                letterSpacing: '0.07em',
                marginBottom: 6,
              }}
            >
              {label}
            </div>

            <div style={{ fontSize: 22, fontWeight: 700 }}>
              {value}
            </div>
          </div>
        ))}
      </div>
    </div>
  </main>
)}


{/* ── COMPARATIVA MO ── */}
{tabActiva === 'comparativaMO' && (
  <main style={S.main}>
    {errorComparativaMO && (
      <div
        style={{
          background: '#ff5f5f22',
          border: '1px solid #ff5f5f44',
          borderRadius: 8,
          padding: '10px 16px',
          fontSize: 13,
          color: '#ff7a7a',
        }}
      >
        {errorComparativaMO}
      </div>
    )}

    {/* Encabezado */}
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 16,
        alignItems: 'flex-end',
        flexWrap: 'wrap',
      }}
    >
      <div>
        <h2 style={{ margin: 0, fontSize: 24, letterSpacing: '-0.01em' }}>
          Mano de obra: previsto vs real
        </h2>
        <p style={{ margin: '6px 0 0', color: '#b9c7c9', fontSize: 13 }}>
          ¿Las obras se ejecutan en los días y al costo previstos? Los días son
          días-hombre; los importes, USD.
        </p>
      </div>

      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        {lastUpdateComparativaMO && (
          <span style={{ color: '#8fa6a9', fontSize: 11 }}>
            Actualizado: {lastUpdateComparativaMO}
          </span>
        )}
        <button
          style={S.btn}
          onClick={fetchComparativaMO}
          disabled={loadingComparativaMO}
        >
          {loadingComparativaMO ? 'Cargando...' : '↻ Actualizar'}
        </button>
      </div>
    </div>

    {/* Filtros */}
    <div
      style={{
        ...S.card,
        display: 'flex',
        gap: 14,
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        padding: '12px 16px',
      }}
    >
      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>
          Mostrar desvíos en
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            ['usd', 'USD'],
            ['pct', '% de días'],
          ].map(([clave, label]) => (
            <button
              key={clave}
              type="button"
              onClick={() => setMetricaMO(clave)}
              style={{
                ...S.btn,
                height: 32,
                ...(metricaMO === clave
                  ? { background: '#e5a91c', borderColor: '#ffc933', color: '#fff' }
                  : {}),
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>
          Días reales contra lo
        </label>
        <div style={{ display: 'flex', gap: 6 }}>
          {[
            ['presupuesto', 'Presupuestado'],
            ['planificado', 'Planificado'],
          ].map(([clave, label]) => (
            <button
              key={clave}
              type="button"
              onClick={() => setRefComparativaMO(clave)}
              style={{
                ...S.btn,
                height: 32,
                ...(refComparativaMO === clave
                  ? { background: '#e5a91c', borderColor: '#ffc933', color: '#fff' }
                  : {}),
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>Desde</label>
        <input
          type="date"
          value={fechaDesdeComparativaMO}
          onChange={(e) => setFechaDesdeComparativaMO(e.target.value)}
          style={{ ...S.input, height: 32, boxSizing: 'border-box' }}
        />
      </div>

      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>Hasta</label>
        <input
          type="date"
          value={fechaHastaComparativaMO}
          onChange={(e) => setFechaHastaComparativaMO(e.target.value)}
          style={{ ...S.input, height: 32, boxSizing: 'border-box' }}
        />
      </div>

      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>Potencia</label>
        <MultiSelectFilter
          allLabel="Todas las potencias"
          options={OPCIONES_POTENCIA_LABELS}
          selected={rangoPotenciaComparativaMO}
          onChange={setRangoPotenciaComparativaMO}
          minWidth={180}
        />
      </div>

      <div>
        <label style={{ ...S.label, color: '#b9c7c9', fontWeight: 500 }}>
          Excluir obras
        </label>
        <MultiSelectFilter
          allLabel="Ninguna excluida"
          options={obrasComparativaMOOptions}
          selected={obrasExcluidasComparativaMO}
          onChange={setObrasExcluidasComparativaMO}
          searchable
          minWidth={180}
        />
      </div>

      {(fechaDesdeComparativaMO ||
        fechaHastaComparativaMO ||
        rangoPotenciaComparativaMO.length > 0 ||
        obrasExcluidasComparativaMO.length > 0) && (
        <button
          type="button"
          style={{ ...S.btn, height: 32 }}
          onClick={resetFiltrosComparativaMO}
        >
          Limpiar filtros
        </button>
      )}
    </div>

    {analisisMO.obras.length === 0 ? (
      <div style={{ ...S.card, textAlign: 'center', color: '#8fa6a9', padding: 40 }}>
        {loadingComparativaMO
          ? 'Cargando comparativa de mano de obra...'
          : comparativaMO.length === 0
          ? 'Todavía no hay datos cargados. Tocá "Actualizar" para reintentar.'
          : 'No hay obras para los filtros seleccionados.'}
      </div>
    ) : (
      <>
        {/* Resultado principal */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
            gap: 16,
          }}
        >
          <div
            style={{
              borderRadius: 16,
              padding: '22px 26px',
              border: `1px solid ${resultadoFavorMO ? '#95de1d55' : '#ff5f5f55'}`,
              background: `linear-gradient(135deg, #16323a 0%, #1d3c44 55%, ${
                resultadoFavorMO ? '#052e1a' : '#3b0d0d'
              } 100%)`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div
                style={{
                  fontSize: 11,
                  color: '#b9c7c9',
                  textTransform: 'uppercase',
                  letterSpacing: '0.1em',
                  fontWeight: 700,
                }}
              >
                Resultado de la mano de obra vs presupuesto
              </div>

              <div
                style={{
                  fontSize: 46,
                  fontWeight: 800,
                  lineHeight: 1.1,
                  marginTop: 8,
                  color: resultadoFavorMO ? '#95de1d' : '#ff5f5f',
                  letterSpacing: '-0.02em',
                }}
              >
                {analisisMO.costo.n === 0
                  ? '—'
                  : formatUsdAbs(Math.abs(analisisMO.costo.saldo))}
              </div>

              <div style={{ fontSize: 15, color: '#e3eaea', marginTop: 4 }}>
                {analisisMO.costo.n === 0
                  ? 'sin datos de costo'
                  : `${resultadoFavorMO ? 'por debajo' : 'por encima'} del presupuesto (${Math.abs(
                      analisisMO.costo.pct
                    ).toFixed(1)}%)`}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 22, flexWrap: 'wrap' }}>
              {[
                ['Presupuestado', formatUsdAbs(analisisMO.costo.presupuesto)],
                ['Gastado', formatUsdAbs(analisisMO.costo.gasto)],
                ['Obras analizadas', analisisMO.costo.n],
              ].map(([label, value]) => (
                <div key={label}>
                  <div style={{ fontSize: 10, color: '#8fa6a9', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{value}</div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...S.card, display: 'flex', flexDirection: 'column', gap: 10, justifyContent: 'center' }}>
            <div style={{ ...S.cardTitle, marginBottom: 2 }}>Lo que hay que saber</div>

            {[lecturaMO, ...insightsMO.map((i) => i.texto)]
              .filter(Boolean)
              .map((texto, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex',
                    gap: 10,
                    fontSize: 13,
                    lineHeight: 1.55,
                    color: '#e3eaea',
                  }}
                >
                  <span
                    style={{
                      flex: '0 0 6px',
                      borderRadius: 3,
                      background: i === 0 ? '#e5a91c' : '#3b5d65',
                    }}
                  />
                  <span>{texto}</span>
                </div>
              ))}
          </div>
        </div>

        {/* Indicadores */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: 12,
          }}
        >
          {[
            {
              label: 'Obras dentro de lo previsto',
              value:
                analisisMO.cumplimientoPct === null
                  ? '—'
                  : `${Math.round(analisisMO.cumplimientoPct)}%`,
              sub: `${analisisMO.cumplen} de ${analisisMO.conDias.length} usaron hasta +10% de días`,
              color: '#f4f8f8',
              accent: '#4fc3f7',
            },
            {
              label: 'Días de mano de obra',
              value: formatSignedPercent(analisisMO.dias.pct),
              sub:
                analisisMO.dias.pct === null
                  ? 'sin datos'
                  : `${Math.round(analisisMO.dias.real).toLocaleString('es-AR')} reales vs ${Math.round(analisisMO.dias.ref).toLocaleString('es-AR')} ${refComparativaMO === 'planificado' ? 'planificados' : 'presupuestados'}`,
              color: colorDesvioMO(analisisMO.dias.pct),
              accent: colorDesvioMO(analisisMO.dias.pct),
            },
            {
              label: 'Sobrecostos acumulados',
              value: formatUsdAbs(analisisMO.costo.sobrecostos),
              sub: `${analisisMO.costo.nSobre} obras gastaron más de lo presupuestado`,
              color: '#ff5f5f',
              accent: '#ff5f5f',
            },
            {
              label: 'Ahorros acumulados',
              value: formatUsdAbs(analisisMO.costo.ahorros),
              sub: `${analisisMO.costo.nAhorro} obras gastaron menos de lo presupuestado`,
              color: '#95de1d',
              accent: '#95de1d',
            },
            {
              label: 'Costo de MO por kWp',
              value:
                analisisMO.costo.usdKwpReal === null
                  ? '—'
                  : `USD ${Math.round(analisisMO.costo.usdKwpReal).toLocaleString('es-AR')}`,
              sub:
                analisisMO.costo.usdKwpPres === null
                  ? 'sin datos'
                  : `real · presupuestado USD ${Math.round(analisisMO.costo.usdKwpPres).toLocaleString('es-AR')} por kWp`,
              color: '#f4f8f8',
              accent: '#9b7bff',
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                ...S.kpi,
                borderTop: `3px solid ${k.accent}`,
                background: 'linear-gradient(180deg, #131c2e 0%, #1d3c44 100%)',
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  color: '#8fa6a9',
                  textTransform: 'uppercase',
                  letterSpacing: '0.07em',
                  marginBottom: 6,
                }}
              >
                {k.label}
              </div>
              <div style={{ fontSize: 32, fontWeight: 800, color: k.color }}>
                {k.value}
              </div>
              <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: 4, lineHeight: 1.4 }}>
                {k.sub}
              </div>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 11, color: '#8fa6a9', marginTop: -6 }}>
          Desvío = (real − previsto) ÷ previsto. En los gráficos, hacia la
          derecha es peor (más días o más costo de lo previsto).{' '}
          <span style={{ color: '#ff5f5f' }}>Rojo</span>: más de +10%.{' '}
          <span style={{ color: '#4fc3f7' }}>Azul</span>: dentro de ±10%.{' '}
          <span style={{ color: '#95de1d' }}>Verde</span>: más de 10% por debajo.
        </div>

        {/* Puente + distribución */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 16,
          }}
        >
          <div style={{ ...S.card, gridColumn: 'span 2' }}>
            <div style={{ ...S.cardTitle, marginBottom: 4 }}>
              ¿De dónde sale el resultado?
            </div>
            <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 10 }}>
              Del presupuesto total se suman los sobrecostos de las obras que
              se pasaron y se restan los ahorros de las que gastaron menos, hasta
              llegar al gasto real.
            </div>

            {analisisMO.costo.n > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={puenteMO}
                  margin={{ top: 28, right: 20, bottom: 10, left: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#2c5059" />
                  <XAxis
                    dataKey="nombre"
                    interval={0}
                    tick={{ fill: '#d5dfe0', fontSize: 12 }}
                  />
                  <YAxis
                    tick={{ fill: '#b9c7c9', fontSize: 11 }}
                    tickFormatter={formatUsdK}
                    domain={[0, ejePuenteMO.tope]}
                    ticks={ejePuenteMO.marcas}
                  />
                  <Tooltip
                    cursor={false}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;

                      const r = payload[0].payload;

                      return (
                        <div
                          style={{
                            background: '#2c5059',
                            border: '1px solid #3b5d65',
                            borderRadius: 8,
                            padding: '8px 12px',
                            fontSize: 12,
                          }}
                        >
                          <div style={{ fontWeight: 800, color: '#f4f8f8' }}>{r.nombre}</div>
                          <div style={{ color: r.color }}>{r.texto}</div>
                          {r.detalle && (
                            <div style={{ color: '#b9c7c9', marginTop: 2 }}>{r.detalle}</div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="base" stackId="puente" fill="transparent" isAnimationActive={false} />
                  <Bar dataKey="valor" stackId="puente" radius={[6, 6, 0, 0]} barSize={72}>
                    {puenteMO.map((r) => (
                      <Cell key={r.nombre} fill={r.color} />
                    ))}
                    <LabelList
                      dataKey="valor"
                      content={({ x, y, width, index }) => (
                        <text
                          x={x + width / 2}
                          y={y - 8}
                          textAnchor="middle"
                          fill="#f4f8f8"
                          fontSize={13}
                          fontWeight={700}
                        >
                          {puenteMO[index]?.texto}
                        </text>
                      )}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div style={{ color: '#8fa6a9', padding: 30, textAlign: 'center' }}>
                Sin obras con presupuesto y gasto de MO cargados.
              </div>
            )}
          </div>

          <div style={S.card}>
            <div style={{ ...S.cardTitle, marginBottom: 4 }}>
              Cómo se reparten las obras
            </div>
            <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 6 }}>
              Según los días de mano de obra usados y su efecto en USD.
            </div>

            <DonutInteractivo
              data={analisisMO.grupos
                .filter((g) => g.n > 0)
                .map((g) => ({ name: g.label, value: g.n, fill: g.color }))}
              height={250}
              centroBig={analisisMO.conDias.length}
              centroSmall="obras"
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
              {analisisMO.grupos.map((g) => (
                <div
                  key={g.clave}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'auto 1fr auto',
                    gap: 8,
                    alignItems: 'center',
                    fontSize: 12,
                  }}
                >
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: g.color }} />
                  <span style={{ color: '#d5dfe0' }}>
                    {g.label} · <strong>{g.n}</strong>
                  </span>
                  <span style={{ color: g.usd > 0 ? '#ff5f5f' : g.usd < 0 ? '#95de1d' : '#b9c7c9', fontWeight: 700 }}>
                    {formatUsdSigned(g.usd)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Rankings en USD */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
            gap: 16,
          }}
        >
          {[
            {
              titulo: 'Mayores sobrecostos',
              lista: analisisMO.topSobrecostos,
              color: '#ff5f5f',
              vacio: 'Ninguna obra gastó más de lo presupuestado.',
            },
            {
              titulo: 'Mayores ahorros',
              lista: analisisMO.topAhorros,
              color: '#95de1d',
              vacio: 'Ninguna obra gastó menos de lo presupuestado.',
            },
          ].map(({ titulo, lista, color, vacio }) => {
            const maximo = lista.length
              ? Math.max(...lista.map((o) => Math.abs(o.desvioUsd)))
              : 1;

            return (
              <div key={titulo} style={S.card}>
                <div style={{ ...S.cardTitle, color, marginBottom: 10 }}>{titulo}</div>

                {lista.length === 0 && (
                  <div style={{ color: '#8fa6a9', fontSize: 12 }}>{vacio}</div>
                )}

                {lista.map((o) => (
                  <div key={o.id} style={{ marginBottom: 12 }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        fontSize: 12,
                        marginBottom: 4,
                      }}
                    >
                      <span
                        title={o.obra}
                        style={{
                          fontWeight: 600,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {o.obra}
                      </span>
                      <span style={{ color, fontWeight: 800, whiteSpace: 'nowrap' }}>
                        {formatUsdSigned(o.desvioUsd)}
                      </span>
                    </div>

                    <div style={{ height: 6, background: '#2c5059', borderRadius: 3 }}>
                      <div
                        style={{
                          width: `${(Math.abs(o.desvioUsd) / maximo) * 100}%`,
                          height: 6,
                          background: color,
                          borderRadius: 3,
                        }}
                      />
                    </div>

                    <div style={{ fontSize: 10, color: '#8fa6a9', marginTop: 3 }}>
                      {o.diasReales !== null
                        ? `${formatDias(o.diasReales)} reales vs ${formatDias(o.diasRef)} · ${formatSignedDias(o.diasExtra)}`
                        : 'sin días cargados'}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {/* Desvío de cada obra */}
        <div style={S.card}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              marginBottom: 10,
            }}
          >
            <div>
              <div style={{ ...S.cardTitle, marginBottom: 4 }}>
                Desvío de cada obra
              </div>
              <div style={{ color: '#8fa6a9', fontSize: 12 }}>
                {metricaMO === 'usd'
                  ? 'Cuánto gastó de más (derecha) o de menos (izquierda) cada obra respecto de su presupuesto de MO, en USD.'
                  : `Cuánto se pasó (derecha) o cuánto ahorró (izquierda) cada obra en días de mano de obra respecto de lo ${
                      refComparativaMO === 'planificado' ? 'planificado' : 'presupuestado'
                    }.`}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 12, color: '#b9c7c9' }}>
              <span>Ordenar por</span>
              {[
                ['desvio', 'Mayor desvío'],
                ['fecha', 'Fecha de inicio'],
              ].map(([clave, label]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => setOrdenGraficoMO(clave)}
                  style={{
                    ...S.btn,
                    ...(ordenGraficoMO === clave
                      ? { background: '#e5a91c', borderColor: '#ffc933', color: '#fff' }
                      : {}),
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {datosGraficoMO.length > 0 ? (
            <ResponsiveContainer
              width="100%"
              height={Math.max(280, datosGraficoMO.length * 26 + 60)}
            >
              <BarChart
                layout="vertical"
                data={datosGraficoMO}
                margin={{ top: 18, right: 30, bottom: 8, left: 0 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#2c5059" />

                <XAxis
                  type="number"
                  domain={[ejeGraficoMO.min, ejeGraficoMO.max]}
                  allowDataOverflow
                  tick={{ fill: '#b9c7c9', fontSize: 11 }}
                  tickFormatter={(v) => (metricaMO === 'usd' ? formatUsdK(v) : `${v}%`)}
                />

                <YAxis
                  type="category"
                  dataKey="etiqueta"
                  width={350}
                  interval={0}
                  tick={{ fill: '#d5dfe0', fontSize: 11 }}
                />

                <ReferenceLine x={0} stroke="#cbd5e1" strokeWidth={1.4} />
                {metricaMO === 'pct' && (
                  <ReferenceLine
                    x={10}
                    stroke="#8fa6a9"
                    strokeDasharray="4 4"
                    label={{ value: '+10%', position: 'top', fill: '#8fa6a9', fontSize: 10 }}
                  />
                )}
                {metricaMO === 'pct' && (
                  <ReferenceLine
                    x={-10}
                    stroke="#8fa6a9"
                    strokeDasharray="4 4"
                    label={{ value: '−10%', position: 'top', fill: '#8fa6a9', fontSize: 10 }}
                  />
                )}

                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;

                    const r = payload[0].payload;

                    return (
                      <div
                        style={{
                          background: '#2c5059',
                          border: '1px solid #3b5d65',
                          borderRadius: 8,
                          padding: '10px 12px',
                          fontSize: 12,
                          minWidth: 250,
                        }}
                      >
                        <div style={{ fontWeight: 800, color: '#f4f8f8' }}>{r.obra}</div>
                        <div style={{ color: '#8fa6a9', marginBottom: 6 }}>
                          Inicio: {r.fecha_inicio || 'sin fecha'}
                          {r.kwp !== null ? ` · ${formatKwp(r.kwp)}` : ''}
                        </div>
                        {r.desvioUsd !== null && (
                          <>
                            <div style={{ color: '#b9c7c9' }}>
                              Presupuestado: {formatUsdAbs(r.presupuestoUsd)} · Gastado:{' '}
                              {formatUsdAbs(r.gastoUsd)}
                            </div>
                            <div
                              style={{
                                color: r.desvioUsd > 0 ? '#ff5f5f' : '#95de1d',
                                fontWeight: 800,
                                marginTop: 2,
                              }}
                            >
                              {r.desvioUsd > 0 ? 'Sobrecosto' : 'Ahorro'}{' '}
                              {formatUsdAbs(r.desvioUsd)} ({formatSignedPercent(r.desvioCosto)})
                            </div>
                          </>
                        )}
                        {r.desvioDias !== null && (
                          <div style={{ color: '#b9c7c9', marginTop: 4 }}>
                            Días: {formatDias(r.diasReales)} reales vs {formatDias(r.diasRef)}{' '}
                            {refComparativaMO === 'planificado' ? 'planificados' : 'presupuestados'}{' '}
                            ({formatSignedDias(r.diasExtra)})
                          </div>
                        )}
                      </div>
                    );
                  }}
                />

                <Bar dataKey="valor" barSize={14}>
                  {datosGraficoMO.map((r) => (
                    <Cell key={r.id} fill={r.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ textAlign: 'center', color: '#8fa6a9', padding: 40 }}>
              No hay obras con datos para comparar.
            </div>
          )}

          {ejeGraficoMO.recortado && (
            <div style={{ color: '#8fa6a9', fontSize: 11, marginTop: 6 }}>
              Las barras más largas se cortan en +150% para que se puedan
              comparar las demás; el valor real está escrito junto al nombre.
            </div>
          )}
        </div>

        {/* Evolución */}
        <div style={S.card}>
          <div style={{ ...S.cardTitle, marginBottom: 4 }}>Evolución en el tiempo</div>
          <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 10 }}>
            Las obras se agrupan según el trimestre en que empezaron. Cada barra
            muestra el desvío de ese grupo{' '}
            {metricaMO === 'usd' ? 'en USD' : 'en días de mano de obra'}:{' '}
            <strong style={{ color: '#ff5f5f' }}>sobre el 0</strong>{' '}
            {metricaMO === 'usd' ? 'gastó más de lo presupuestado' : 'usó más días de lo previsto'},{' '}
            <strong style={{ color: '#95de1d' }}>bajo el 0</strong>{' '}
            {metricaMO === 'usd' ? 'gastó menos' : 'usó menos'}.
          </div>

          {analisisMO.trimestres.length > 0 ? (
            <ResponsiveContainer width="100%" height={290}>
              <BarChart
                data={analisisMO.trimestres}
                margin={{ top: 26, right: 12, bottom: 20, left: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#2c5059" />
                <XAxis
                  dataKey="label"
                  interval={0}
                  height={60}
                  tick={({ x, y, payload }) => {
                    const t = analisisMO.trimestres.find(
                      (item) => item.label === payload.value
                    );

                    return (
                      <g transform={`translate(${x},${y})`}>
                        <text x={0} y={0} dy={14} textAnchor="middle" fill="#d5dfe0" fontSize={11}>
                          {t ? t.periodo : payload.value}
                        </text>
                        <text x={0} y={0} dy={28} textAnchor="middle" fill="#b9c7c9" fontSize={10}>
                          {t ? t.anio : ''}
                        </text>
                        <text x={0} y={0} dy={42} textAnchor="middle" fill="#8fa6a9" fontSize={10}>
                          {t ? `${t.obras} ${t.obras === 1 ? 'obra' : 'obras'}` : ''}
                        </text>
                      </g>
                    );
                  }}
                />
                <YAxis
                  tick={{ fill: '#b9c7c9', fontSize: 11 }}
                  tickFormatter={(v) => (metricaMO === 'usd' ? formatUsdK(v) : `${v}%`)}
                />
                <ReferenceLine y={0} stroke="#cbd5e1" strokeWidth={1.4} />
                {metricaMO === 'pct' && (
                  <ReferenceLine y={10} stroke="#8fa6a9" strokeDasharray="4 4" />
                )}
                {metricaMO === 'pct' && (
                  <ReferenceLine y={-10} stroke="#8fa6a9" strokeDasharray="4 4" />
                )}
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;

                    const t = payload[0].payload;

                    return (
                      <div
                        style={{
                          background: '#2c5059',
                          border: '1px solid #3b5d65',
                          borderRadius: 8,
                          padding: '10px 12px',
                          fontSize: 12,
                          minWidth: 230,
                        }}
                      >
                        <div style={{ fontWeight: 800, color: '#f4f8f8' }}>
                          Obras iniciadas en {t.label}
                        </div>
                        <div style={{ color: '#8fa6a9', marginBottom: 6 }}>
                          {t.obras} {t.obras === 1 ? 'obra' : 'obras'}
                        </div>
                        <div style={{ color: colorDesvioMO(t.costo), fontWeight: 800 }}>
                          Costo MO: {t.usd === null ? '—' : formatUsdSigned(t.usd)} (
                          {formatSignedPercent(t.costo)})
                        </div>
                        <div style={{ color: '#b9c7c9', marginTop: 2 }}>
                          Días: {Math.round(t.diasReales).toLocaleString('es-AR')} reales vs{' '}
                          {Math.round(t.diasPrevistos).toLocaleString('es-AR')}{' '}
                          {refComparativaMO === 'planificado' ? 'planificados' : 'presupuestados'} (
                          {formatSignedPercent(t.dias)})
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey={metricaMO === 'usd' ? 'usd' : 'dias'}
                  radius={[3, 3, 0, 0]}
                  barSize={46}
                >
                  {analisisMO.trimestres.map((t) => (
                    <Cell
                      key={t.label}
                      fill={colorDesvioMO(metricaMO === 'usd' ? t.costo : t.dias)}
                    />
                  ))}
                  <LabelList
                    dataKey={metricaMO === 'usd' ? 'usd' : 'dias'}
                    position="top"
                    formatter={(v) =>
                      v === null || v === undefined
                        ? ''
                        : metricaMO === 'usd'
                        ? formatUsdSigned(v)
                        : formatSignedPercent(v)
                    }
                    style={{ fill: '#e3eaea', fontSize: 12, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ color: '#8fa6a9', padding: 30, textAlign: 'center' }}>
              Sin fechas de inicio para armar la evolución.
            </div>
          )}
        </div>

        {/* Por tamaño */}
        <div style={S.card}>
          <div style={{ ...S.cardTitle, marginBottom: 4 }}>Por tamaño de obra</div>
          <div style={{ color: '#8fa6a9', fontSize: 12, marginBottom: 10 }}>
            ¿Se desvían más las obras chicas o las grandes?
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  <th style={S.th}>Rango</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Obras</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Desvío de días</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>Desvío en USD</th>
                  <th style={{ ...S.th, textAlign: 'right' }}>MO por kWp (real)</th>
                </tr>
              </thead>
              <tbody>
                {analisisMO.porRango.map((r) => (
                  <tr key={r.clave}>
                    <td style={S.td}>{r.label}</td>
                    <td style={{ ...S.td, textAlign: 'right' }}>{r.obras}</td>
                    <td
                      style={{
                        ...S.td,
                        textAlign: 'right',
                        fontWeight: 700,
                        color: colorDesvioMO(r.dias.pct),
                      }}
                    >
                      {formatSignedPercent(r.dias.pct)}
                    </td>
                    <td
                      style={{
                        ...S.td,
                        textAlign: 'right',
                        fontWeight: 700,
                        color: colorDesvioMO(r.costo.pct),
                      }}
                    >
                      {r.costo.n === 0 ? '—' : formatUsdSigned(r.costo.desvioUsd)}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {r.costo.usdKwpReal === null
                        ? '—'
                        : `USD ${Math.round(r.costo.usdKwpReal).toLocaleString('es-AR')}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detalle */}
        <div style={{ ...S.card, padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '12px 16px',
              borderBottom: '1px solid #2c5059',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ ...S.cardTitle, marginBottom: 0 }}>
              Detalle por obra{' '}
              <span style={{ color: '#8fa6a9', fontWeight: 400, textTransform: 'none' }}>
                ({tablaMO.length} de {analisisMO.obras.length})
              </span>
            </span>

            <input
              placeholder="Buscar obra..."
              value={busquedaComparativaMO}
              onChange={(e) => setBusquedaComparativaMO(e.target.value)}
              style={{ ...S.input, width: 200 }}
            />
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={S.table}>
              <thead>
                <tr>
                  {[
                    ['obra', 'Obra', 'left'],
                    ['fecha_input', 'Inicio', 'left'],
                    ['kwp', 'kWp', 'right'],
                    ['diasRef', refComparativaMO === 'planificado' ? 'Días plan.' : 'Días presup.', 'right'],
                    ['diasReales', 'Días reales', 'right'],
                    ['desvioDias', 'Desvío días', 'right'],
                    ['presupuestoUsd', 'MO presup.', 'right'],
                    ['gastoUsd', 'MO real', 'right'],
                    ['desvioUsd', 'Desvío USD', 'right'],
                  ].map(([campo, label, align]) => (
                    <th
                      key={campo}
                      onClick={() => handleOrdenMO(campo)}
                      style={{
                        ...S.th,
                        textAlign: align,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        userSelect: 'none',
                      }}
                    >
                      {label}
                      {ordenMO.campo === campo
                        ? ordenMO.dir === 'asc'
                          ? ' ↑'
                          : ' ↓'
                        : ''}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {tablaMO.map((o) => (
                  <tr key={o.id}>
                    <td style={{ ...S.td, fontWeight: 700 }}>{o.obra}</td>
                    <td style={S.td}>{o.fecha_inicio || '—'}</td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {o.kwp === null ? '—' : formatKwp(o.kwp)}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {o.diasRef === null ? '—' : formatDias(o.diasRef)}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {o.diasReales === null ? '—' : formatDias(o.diasReales)}
                    </td>
                    <td
                      style={{
                        ...S.td,
                        textAlign: 'right',
                        fontWeight: 700,
                        color: colorDesvioMO(o.desvioDias),
                      }}
                    >
                      {formatSignedPercent(o.desvioDias)}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {o.presupuestoUsd === null ? '—' : formatUsdAbs(o.presupuestoUsd)}
                    </td>
                    <td style={{ ...S.td, textAlign: 'right' }}>
                      {o.gastoUsd === null ? '—' : formatUsdAbs(o.gastoUsd)}
                    </td>
                    <td
                      style={{
                        ...S.td,
                        textAlign: 'right',
                        fontWeight: 700,
                        color: colorDesvioMO(o.desvioCosto),
                      }}
                    >
                      {o.desvioUsd === null ? '—' : formatUsdSigned(o.desvioUsd)}
                    </td>
                  </tr>
                ))}

                {tablaMO.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      style={{ ...S.td, textAlign: 'center', color: '#8fa6a9', padding: 28 }}
                    >
                      Sin obras para mostrar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div style={{ fontSize: 11, color: '#8fa6a9', lineHeight: 1.6 }}>
          Notas: los importes son USD de mano de obra. "Sobrecosto" = gastado −
          presupuestado (positivo, peor); "ahorro" = lo contrario. Una obra solo
          entra en un cálculo si tiene días reales y de referencia (o
          presupuesto y gasto de MO) cargados; no se completan datos faltantes.
          {analisisMO.sinDias > 0 &&
            ` ${analisisMO.sinDias} obra(s) sin días reales o sin referencia quedan fuera de los indicadores de días.`}{' '}
          Los totales y porcentajes conjuntos suman todas las obras (no son
          promedios de porcentajes), por lo que las obras grandes pesan más.
          Solo se muestran las obras marcadas con "Sí" en la columna "Mostrar
          en el dashboard" de la hoja.
        </div>
      </>
    )}
  </main>
)}


      {/* ── DASHBOARD ── */}
      {tabActiva === 'dashboard' && (
        <main className="mx-auto flex max-w-[1760px] flex-col gap-5 p-6">
          {error && (
            <Callout variant="error" title="Error">
              {error}
            </Callout>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                label: 'Obras totales',
                value: obras.length,
                sub: 'proyectos registrados',
                color: '#f4f8f8',
                icon: RiBuilding2Line,
                accent: 'bg-blue-500/10 text-blue-400',
                onClick: () => {
                  const el = document.getElementById('detalle-obras');
                  if (!el) return;
                  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  el.classList.remove('destello-seccion');
                  // reinicia la animación aunque se toque varias veces
                  void el.offsetWidth;
                  el.classList.add('destello-seccion');
                  setTimeout(() => el.classList.remove('destello-seccion'), 2400);
                },
                hint: 'Ir al detalle de obras',
              },
              {
                label: 'Obras activas',
                value: stats.activas,
                sub: 'en obra o parte solar finalizada',
                color: '#95de1d',
                icon: RiFlashlightLine,
                accent: 'bg-emerald-500/10 text-emerald-400',
                onClick: () => setModalKpi('activas'),
                hint: 'Ver cuáles son',
              },
              {
                label: 'Capacidad total',
                value: potenciaTotalInstalada.disponible
                  ? formatKwp(Math.round(potenciaTotalInstalada.totalKwp))
                  : '—',
                sub: potenciaTotalInstalada.disponible
                  ? `instalados en ${potenciaTotalInstalada.aniosTexto} · ${potenciaTotalInstalada.cantObras} obras`
                  : 'cargando potencia instalada…',
                color: '#ffc933',
                icon: RiSunLine,
                accent: 'bg-amber-500/10 text-amber-400',
                onClick: () => setModalKpi('capacidad'),
                hint: 'Ver cómo se calcula',
              },
              {
                label: 'Prom. HS MO/kWp',
                value: stats.avgHs !== '-' ? stats.avgHs : '—',
                sub: 'promedio general ponderado por kWp',
                color: '#f4f8f8',
                isHs: true,
                icon: RiDashboardLine,
                accent: 'bg-violet-500/10 text-violet-400',
                onClick: () => setModalKpi('hs'),
                hint: 'Ver cómo se calcula',
              },
            ].map((k) => (
              <Card
                key={k.label}
                className={cx(
                  'p-5',
                  k.onClick &&
                    'cursor-pointer transition-all hover:-translate-y-0.5 hover:border-[#95de1d]/50 hover:shadow-xl',
                )}
                {...(k.onClick
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      onClick: k.onClick,
                      onKeyDown: (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          k.onClick();
                        }
                      },
                    }
                  : {})}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500">
                    {k.label}
                  </div>
                  <div
                    className={cx(
                      'flex size-9 shrink-0 items-center justify-center rounded-lg',
                      k.accent,
                    )}
                  >
                    <k.icon className="size-[18px]" aria-hidden="true" />
                  </div>
                </div>
                <div
                  className="mt-3 text-4xl font-extrabold tracking-tight"
                  style={{ color: k.color }}
                >
                  {k.isHs && stats.avgHs !== '-' ? (
                    <HsLabel value={stats.avgHs} color={k.color} />
                  ) : (
                    k.value
                  )}
                </div>
                <div className="mt-1.5 text-xs text-gray-500 dark:text-gray-500">
                  {k.sub}
                </div>
                {k.hint && (
                  <div className="mt-2 text-[11px] font-semibold text-[#95de1d]">
                    {k.hint} →
                  </div>
                )}
              </Card>
            ))}
          </div>

          {modalKpi === 'activas' && (
            <VentanaKpi
              titulo="Obras activas"
              subtitulo={`${stats.activas} en obra o con la parte solar finalizada · ${formatKwp(
                Math.round(
                  stats.listaActivas.reduce((t, o) => t + (Number(o.kwp) || 0), 0)
                )
              )}`}
              onClose={() => setModalKpi(null)}
            >
              {stats.listaActivas.length === 0 && (
                <div className="py-6 text-center text-sm text-gray-400">
                  No hay obras activas en este momento.
                </div>
              )}
              {stats.listaActivas.map((o, i) => {
                const enObra = o.estado === 'En obra';
                const color = enObra ? '#ffc933' : '#4fc3f7';
                return (
                  <div
                    key={`${o.nombre}-${i}`}
                    className="rounded-xl border border-white/5 bg-gray-800/60 p-3"
                    style={{
                      animation: `slideUpAndFade 260ms ${i * 45}ms both cubic-bezier(0.16, 1, 0.3, 1)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 truncate text-sm font-semibold">
                        {o.nombre}
                      </div>
                      <span
                        className="shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{ background: color + '26', color }}
                      >
                        {o.estado}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-950">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${Math.max(0, Math.min(100, Number(o.avance) || 0))}%`,
                            background: color,
                          }}
                        />
                      </div>
                      <div className="w-10 text-right text-xs font-semibold">
                        {Math.round(Number(o.avance) || 0)}%
                      </div>
                    </div>
                    <div className="mt-1.5 text-xs text-gray-400">
                      {formatKwp(Math.round(Number(o.kwp) || 0))}
                      {o.tipo_cliente ? ` · ${o.tipo_cliente}` : ''}
                      {o.implantacion ? ` · ${o.implantacion}` : ''}
                    </div>
                  </div>
                );
              })}
            </VentanaKpi>
          )}

          {modalKpi === 'hs' && (
            <VentanaKpi
              titulo="Promedio HS MO / kWp"
              subtitulo="Cómo se llega al promedio general"
              onClose={() => setModalKpi(null)}
            >
              <div className="rounded-xl border border-white/5 bg-gray-800/60 p-4">
                <div className="text-3xl font-extrabold text-white">
                  {stats.avgHs}{' '}
                  <span className="text-lg font-normal text-gray-400">
                    HS MO / kWp
                  </span>
                </div>
                <div className="mt-2 text-sm text-gray-300">
                  Es el <strong>promedio ponderado por kWp</strong> de las obras
                  que tienen el dato cargado: las horas de mano de obra de todas
                  ellas divididas por todos sus kWp instalados. Cada obra pesa
                  según su tamaño.
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  ['Obras registradas', obras.length, '#f4f8f8'],
                  ['Con indicador', stats.listaHs.length, '#95de1d'],
                  [
                    'Sin indicador',
                    obras.length - stats.listaHs.length,
                    '#ffc933',
                  ],
                ].map(([t, v, c]) => (
                  <div
                    key={t}
                    className="rounded-xl border border-white/5 bg-gray-800/60 p-3"
                  >
                    <div className="text-2xl font-extrabold" style={{ color: c }}>
                      {v}
                    </div>
                    <div className="text-[11px] text-gray-400">{t}</div>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-white/5 bg-gray-800/60 p-3 text-sm text-gray-300">
                <div>
                  <strong className="text-white">Promedio simple:</strong>{' '}
                  {stats.promedioSimpleHs != null
                    ? stats.promedioSimpleHs.toFixed(2)
                    : '—'}{' '}
                  HS MO / kWp (para comparar: todas las obras pesan igual, sin
                  importar su tamaño).
                </div>
                <div className="mt-1.5 text-xs text-gray-400">
                  Los dos promedios incluyen todas las obras con indicador, también
                  las "Alto" y "Crítico" (naranja y rojo). El estimador de
                  duración de obras las excluye para sugerir un valor.
                </div>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Obras incluidas ({stats.listaHs.length}) — de menor a mayor
                indicador
              </div>
              <div className="space-y-1">
                {stats.listaHs.map((o, i) => (
                  <div
                    key={`${o.nombre}-${i}`}
                    className="flex items-center justify-between gap-3 rounded-lg bg-gray-800/40 px-3 py-1.5 text-sm"
                  >
                    <span className="min-w-0 truncate">{o.nombre}</span>
                    <span className="w-20 shrink-0 text-right text-xs text-gray-400">
                      {formatKwp(Math.round(Number(o.kwp) || 0))}
                    </span>
                    <span
                      className="w-14 shrink-0 text-right font-semibold"
                      style={{ color: HsMoColor(Number(o.hs_mo_kwp)) }}
                    >
                      {Number(o.hs_mo_kwp).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </VentanaKpi>
          )}

          {modalKpi === 'capacidad' && (
            <VentanaKpi
              titulo="Capacidad total"
              subtitulo="Cómo se llega a la potencia instalada hasta la fecha"
              onClose={() => setModalKpi(null)}
            >
              <div className="rounded-xl border border-white/5 bg-gray-800/60 p-4">
                <div className="text-3xl font-extrabold text-[#ffc933]">
                  {potenciaTotalInstalada.disponible
                    ? formatKwp(Math.round(potenciaTotalInstalada.totalKwp))
                    : '—'}
                </div>
                <div className="mt-2 text-sm text-gray-300">
                  <strong>
                    Todo lo instalado hasta la fecha ({potenciaTotalInstalada.aniosTexto || '—'}):
                  </strong>{' '}
                  suma de la potencia instalada mes a mes en las hojas PI (
                  {potenciaTotalInstalada.cantMeses} meses con datos,{' '}
                  {potenciaTotalInstalada.cantObras} obras). Es el mismo dato
                  que la solapa "Potencia Instalada por año" en la vista
                  "Todos".
                </div>
              </div>
              <div className="rounded-xl border border-white/5 bg-gray-800/60 p-4">
                <div className="text-2xl font-extrabold text-[#95de1d]">
                  {formatKwp(Math.round(stats.totalKwp))}
                </div>
                <div className="mt-1 text-sm text-gray-300">
                  <strong>Capacidad de las obras del panel:</strong> suma de los
                  kWp de las {obras.length} obras registradas en la hoja de
                  obras, sin importar en qué estado estén (detalle abajo).
                </div>
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                Obras del panel por estado
              </div>
              <div className="space-y-2">
                {stats.porEstado.map((e, i) => (
                  <div
                    key={e.estado}
                    className="rounded-xl border border-white/5 bg-gray-800/60 p-3"
                    style={{
                      animation: `slideUpAndFade 260ms ${i * 45}ms both cubic-bezier(0.16, 1, 0.3, 1)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-semibold">{e.estado}</span>
                      <span className="text-gray-300">
                        {e.obras} {e.obras === 1 ? 'obra' : 'obras'} ·{' '}
                        <strong className="text-white">
                          {formatKwp(Math.round(e.kwp))}
                        </strong>
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-950">
                        <div
                          className="h-2 rounded-full bg-[#ffc933]"
                          style={{
                            width: `${stats.totalKwp ? (e.kwp / stats.totalKwp) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <div className="w-12 text-right text-xs font-semibold">
                        {pctFmt(e.kwp, stats.totalKwp)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </VentanaKpi>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              {
                title: 'Mejores indicadores — Obra completa',
                color: '#95de1d',
                barClass: 'bg-emerald-500',
                accent: 'bg-emerald-500/10 text-emerald-400',
                icon: RiTrophyLine,
                data: mejores,
              },
              {
                title: 'Peores indicadores — Obra completa',
                color: '#ff5f5f',
                barClass: 'bg-red-500',
                accent: 'bg-red-500/10 text-red-400',
                icon: RiAlarmWarningLine,
                data: peores,
              },
            ].map(({ title, color, barClass, accent, icon: Icon, data }) => (
              <Card key={title} className="p-5">
                <div className="mb-4 flex items-center gap-2.5">
                  <div
                    className={cx(
                      'flex size-8 shrink-0 items-center justify-center rounded-lg',
                      accent,
                    )}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500">
                    {title}
                  </div>
                </div>
                {data.map((o, i) => (
                  <div
                    key={`${o.nombre}-${i}`}
                    className="mb-2.5 flex items-center gap-2.5"
                  >
                    <span className="w-3.5 text-[10px] text-gray-500 dark:text-gray-600">
                      {i + 1}
                    </span>
                    <span className="flex-1 truncate text-sm text-gray-900 dark:text-gray-50">
                      {o.nombre}
                    </span>
                    <div className="h-2 w-16 rounded-full bg-gray-200 dark:bg-gray-800">
                      <div
                        className={cx('h-2 rounded-full', barClass)}
                        style={{
                          width: `${Math.min((o.hs_mo_kwp / 25) * 100, 100)}%`,
                        }}
                      />
                    </div>
                    <span
                      className="min-w-[130px] rounded px-1.5 py-0.5 text-right text-xs"
                      style={{ background: color + '1a' }}
                    >
                      <HsLabel
                        value={Number(o.hs_mo_kwp).toFixed(2)}
                        color={color}
                      />
                    </span>
                  </div>
                ))}
              </Card>
            ))}
          </div>

          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-400">
                <RiHammerLine className="size-4" aria-hidden="true" />
              </div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500">
                Indicador específico — Armado de estructura
              </div>
            </div>
            <div className="grid grid-cols-[2fr_1fr] items-center gap-3">
              <div>
                <div className="mb-1 text-base font-bold">
                  Armado de Estructura Hincada Biposte
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-500">
                  Indicador específico para montaje de estructura únicamente.
                </div>
              </div>
              <div className="text-right">
                <div className="text-4xl font-extrabold tracking-tight">
                  <HsLabel
                    value={INDICADOR_ESTRUCTURA_BIPOSTE.toFixed(2)}
                    color="#4fc3f7"
                  />
                </div>
                <div className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">
                  Indicador específico de estructura
                </div>
              </div>
            </div>
          </Card>

          {hsPantalla && (
            <div
              className="fixed inset-0 z-50 flex animate-dialog-overlay-show items-center justify-center bg-black/70 p-3 backdrop-blur-sm"
              onClick={() => setHsPantalla(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Hs MO / kWp, pantalla completa"
                onClick={(e) => e.stopPropagation()}
                className="modal-pop flex max-h-full w-full max-w-[1700px] flex-col overflow-auto rounded-2xl border border-white/10 bg-gray-900 p-5 shadow-2xl shadow-black/60"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-sm font-bold">
                      {vistaHs === 'tiempo'
                        ? 'Evolución del Hs MO / kWp en el tiempo'
                        : 'Hs MO / kWp por obra'}
                    </div>
                    <div className="flex gap-1.5">
                      {[
                        ['obras', 'Por obra'],
                        ['tiempo', 'Evolución en el tiempo'],
                      ].map(([v, t]) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setVistaHs(v)}
                          className={cx(
                            'rounded-full border px-3 py-0.5 text-xs font-semibold transition-colors',
                            vistaHs === v
                              ? 'border-[#95de1d] bg-[#95de1d] text-gray-900'
                              : 'border-gray-700 text-gray-300 hover:border-gray-500'
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setHsPantalla(false)}
                    aria-label="Cerrar pantalla completa"
                    title="Cerrar (Esc)"
                    className="flex size-9 items-center justify-center rounded-lg text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <RiFullscreenExitLine className="size-5" aria-hidden="true" />
                  </button>
                </div>
                {vistaHs === 'tiempo' ? renderGraficoEvolucion(true) : renderGraficoObras(true)}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
            <Card className="relative p-5">
              <div className="mb-4 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-500/10 text-gray-400">
                    {vistaHs === 'tiempo' ? (
                      <RiLineChartLine className="size-4" aria-hidden="true" />
                    ) : (
                      <RiBarChartBoxLine className="size-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500">
                    {vistaHs === 'tiempo'
                      ? 'Evolución del Hs MO / kWp en el tiempo'
                      : 'Hs MO / kWp por obra'}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Vista del gráfico">
                    {[
                      ['obras', 'Por obra'],
                      ['tiempo', 'Evolución en el tiempo'],
                    ].map(([v, t]) => (
                      <button
                        key={v}
                        type="button"
                        role="tab"
                        aria-selected={vistaHs === v}
                        aria-label={t}
                        title={t}
                        onClick={() => setVistaHs(v)}
                        className="h-2 rounded-full transition-all duration-300"
                        style={{
                          width: vistaHs === v ? 22 : 8,
                          background: vistaHs === v ? '#95de1d' : '#3b5d65',
                        }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setHsPantalla(true)}
                    aria-label="Ampliar el gráfico a pantalla completa"
                    title="Ampliar a pantalla completa"
                    className="flex size-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <RiFullscreenLine className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="relative">
                {vistaHs === 'obras' && (
                  <button
                    type="button"
                    onClick={() => setVistaHs('tiempo')}
                    aria-label="Ver la evolución en el tiempo"
                    title="Ver la evolución en el tiempo"
                    className="flecha-invita absolute right-0 top-[120px] z-10 flex size-8 items-center justify-center rounded-full border border-white/15 bg-gray-800/90 text-[#95de1d] shadow-lg transition-colors hover:bg-[#95de1d] hover:text-gray-900"
                  >
                    <RiArrowRightSLine className="size-5" aria-hidden="true" />
                  </button>
                )}
                {vistaHs === 'tiempo' && (
                  <button
                    type="button"
                    onClick={() => setVistaHs('obras')}
                    aria-label="Volver al gráfico por obra"
                    title="Volver al gráfico por obra"
                    className="absolute left-0 top-[120px] z-10 flex size-8 items-center justify-center rounded-full border border-white/15 bg-gray-800/90 text-[#95de1d] shadow-lg transition-colors hover:bg-[#95de1d] hover:text-gray-900"
                  >
                    <RiArrowLeftSLine className="size-5" aria-hidden="true" />
                  </button>
                )}

                <div className="overflow-hidden">
                  <div
                    className="flex w-[200%] transition-transform duration-500 ease-out"
                    style={{
                      transform:
                        vistaHs === 'tiempo' ? 'translateX(-50%)' : 'translateX(0)',
                    }}
                  >
                    <div className="w-1/2 shrink-0 pr-9" aria-hidden={vistaHs !== 'obras'}>
                      {renderGraficoObras(false)}
                    </div>

                    <div className="w-1/2 shrink-0 pl-9" aria-hidden={vistaHs !== 'tiempo'}>
                      {renderGraficoEvolucion(false)}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
            <Card className="p-5">
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
    <div className="flex items-center gap-2.5">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gray-500/10 text-gray-400">
        <RiPieChartLine className="size-4" aria-hidden="true" />
      </div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-500">
        {metricaGrafico === 'obras' ? 'Obras' : 'kWp'} por{' '}
        {criterioGraficoKwp === 'tipo_cliente'
          ? 'tipo de cliente'
          : 'implantación'}
      </div>
    </div>

    <SelectNative
      value={criterioGraficoKwp}
      onChange={(e) => setCriterioGraficoKwp(e.target.value)}
      className="w-auto"
    >
      <option value="implantacion">
        {metricaGrafico === 'obras' ? 'Obras' : 'kWp'} por implantación
      </option>
      <option value="tipo_cliente">
        {metricaGrafico === 'obras' ? 'Obras' : 'kWp'} por tipo de cliente
      </option>
    </SelectNative>
  </div>

  {/* Interruptor: cambia la fórmula del gráfico (por kWp o por cantidad de obras) */}
  <div className="mb-3 flex items-center justify-center gap-3 text-xs">
    <span
      className={
        metricaGrafico === 'kwp'
          ? 'font-semibold text-white'
          : 'text-gray-500'
      }
    >
      Por kWp instalados
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={metricaGrafico === 'obras'}
      aria-label="Calcular los porcentajes por cantidad de obras"
      onClick={() =>
        setMetricaGrafico((m) => (m === 'kwp' ? 'obras' : 'kwp'))
      }
      className="relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#95de1d]"
      style={{
        background: metricaGrafico === 'obras' ? '#95de1d' : '#3b5d65',
        borderColor: metricaGrafico === 'obras' ? '#7bc410' : '#55787f',
      }}
    >
      <span
        className="absolute top-0.5 size-[22px] rounded-full bg-white shadow-md shadow-black/40 transition-all duration-200"
        style={{ left: metricaGrafico === 'obras' ? 22 : 2 }}
      />
    </button>
    <span
      className={
        metricaGrafico === 'obras'
          ? 'font-semibold text-white'
          : 'text-gray-500'
      }
    >
      Por cantidad de obras
    </span>
  </div>

  <DonutInteractivo
    data={pieData.map((d) => ({ ...d, fill: TIPO_COLORS[d.name] || '#8fa6a9' }))}
    height={250}
    centroBig={
      metricaGrafico === 'obras'
        ? pieData.reduce((t, d) => t + d.value, 0)
        : formatKwp(pieData.reduce((t, d) => t + d.value, 0))
    }
    centroSmall={metricaGrafico === 'obras' ? 'obras' : undefined}
  />
              <div className="mt-2 flex flex-col gap-1.5">
                {pieData.map((d) => (
  <div
    key={d.name}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      fontSize: 12,
    }}
  >
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 7 }}
    >
      <div
        style={{
          width: 10,
          height: 10,
          borderRadius: 2,
          background: TIPO_COLORS[d.name] || '#8fa6a9',
        }}
      />

      <span style={{ color: '#b9c7c9' }}>
        {d.name}
      </span>
    </div>

    <span style={{ fontWeight: 600 }}>
  {metricaGrafico === 'obras'
    ? `${d.value} ${d.value === 1 ? 'obra' : 'obras'}`
    : formatKwp(d.value)}{' '}
  · {d.porcentajeEntero}%
</span>
  </div>
))}
              </div>
            </Card>
          </div>

          <BenchmarkObras obras={obras} desvios={desviosObras} onSeleccionar={seleccionarCategoria} />

          <div
            id="detalle-obras"
            className="scroll-mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-950"
          >
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-gray-200 p-3 dark:border-gray-800">
              <span className="text-[11px] font-semibold uppercase tracking-wider">
                Detalle de obras{' '}
                <span className="font-normal normal-case text-gray-500 dark:text-gray-500">
                  ({obrasFiltradas.length} de {obras.length})
                </span>
              </span>
              <div className="flex flex-wrap gap-2">
                <Input
                  type="search"
                  placeholder="Buscar obra..."
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  className="w-40"
                />
                <MultiSelectFilter
                  allLabel="Todas las obras"
                  options={opcionesObrasDashboard}
                  selected={filtroObras}
                  onChange={setFiltroObras}
                  searchable
                  minWidth={170}
                />
                <MultiSelectFilter
                  allLabel="Todas las potencias"
                  options={OPCIONES_POTENCIA_LABELS}
                  selected={filtroPotencia}
                  onChange={setFiltroPotencia}
                  minWidth={170}
                />
                <MultiSelectFilter
                  allLabel="Todos los estados"
                  options={estados.slice(1)}
                  selected={filtroEstado}
                  onChange={setFiltroEstado}
                />
                <MultiSelectFilter
                  allLabel="Todos los clientes"
                  options={tiposCliente.slice(1)}
                  selected={filtroTipoCliente}
                  onChange={setFiltroTipoCliente}
                />
                <MultiSelectFilter
                  allLabel="Todas las implantaciones"
                  options={implantaciones.slice(1)}
                  selected={filtroImplantacion}
                  onChange={setFiltroImplantacion}
                  minWidth={190}
                />
                <MultiSelectFilter
                  allLabel="Todas las estructuras"
                  options={estructurasDashboard}
                  selected={filtroEstructura}
                  onChange={setFiltroEstructura}
                  align="right"
                  minWidth={190}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSortField('fecha_inicio');
                    setSortDir('desc');
                  }}
                  title="Ordenar las obras de la más reciente a la más antigua"
                  className={cx(
                    'flex h-[34px] items-center gap-1.5 whitespace-nowrap rounded-md border px-3 text-xs font-semibold transition-colors',
                    sortField === 'fecha_inicio' && sortDir === 'desc'
                      ? 'border-[#95de1d] bg-[#95de1d]/15 text-[#95de1d]'
                      : 'border-gray-700 text-gray-300 hover:border-gray-500'
                  )}
                >
                  ↓ Más recientes primero
                </button>
                {(filtroEstado.length > 0 ||
                  filtroTipoCliente.length > 0 ||
                  filtroImplantacion.length > 0 ||
                  filtroEstructura.length > 0 ||
                  filtroObras.length > 0 ||
                  filtroPotencia.length > 0) && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setFiltroEstado([]);
                      setFiltroTipoCliente([]);
                      setFiltroImplantacion([]);
                      setFiltroEstructura([]);
                      setFiltroObras([]);
                      setFiltroPotencia([]);
                    }}
                  >
                    Limpiar filtros
                  </Button>
                )}
              </div>
            </div>
            <div style={S.thead}>
              {[
                ['nombre', 'Obra'],
                ['kwp', 'kWp'],
                ['estado', 'Estado'],
                ['avance', 'Avance'],
                ['hs_mo_kwp', 'Hs MO/kWp'],
                ['desvio', 'Desvío vs. su categoría'],
                ['tipo_cliente', 'Tipo de cliente'],
                ['implantacion', 'Implantación'],
                ['estructura', 'Tipo de estructura'],
              ].map(([f, l]) => (
                <span
                  key={f}
                  onClick={() => handleSort(f)}
                  title={
                    f === 'desvio'
                      ? 'Cuánto se aparta el Hs MO/kWp de la obra del promedio de su categoría (mismo rango de potencia e implantación). Menos es mejor. Tocá para ordenar.'
                      : 'Tocá para ordenar de menor a mayor y, de nuevo, de mayor a menor'
                  }
                  aria-sort={sortField === f ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  style={{
                    cursor: 'pointer',
                    userSelect: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    color: sortField === f ? '#95de1d' : undefined,
                  }}
                >
                  {l}
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 18,
                      height: 18,
                      borderRadius: 4,
                      fontSize: 11,
                      lineHeight: 1,
                      flexShrink: 0,
                      background: sortField === f ? '#95de1d22' : '#ffffff0f',
                      color: sortField === f ? '#95de1d' : '#8fa6a9',
                    }}
                  >
                    {sortField === f ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
                  </span>
                </span>
              ))}
            </div>
            {obrasFiltradas.map((o, i) => (
              <div
                key={`${o.nombre}-${i}`}
                style={{
                  ...S.trow,
                  background: i % 2 === 0 ? 'transparent' : '#ffffff05',
                  borderBottom: '1px solid #2c5059',
                }}
              >
                <span
                  style={{
                    fontWeight: 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {o.nombre}
                </span>
                <span style={{ color: '#b9c7c9' }}>{o.kwp} kWp</span>
                <span>
                  <EstadoBadge estado={o.estado} />
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div
                    style={{
                      width: 32,
                      height: 5,
                      background: '#2c5059',
                      borderRadius: 3,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${o.avance}%`,
                        height: 5,
                        background: '#4fc3f7',
                        borderRadius: 3,
                      }}
                    />
                  </div>
                  <span style={{ fontSize: 11, color: '#8fa6a9' }}>
                    {o.avance}%
                  </span>
                </div>
                <span>
                  {o.hs_mo_kwp != null ? (
                    <span
                      style={{
                        background: HsMoColor(o.hs_mo_kwp) + '22',
                        padding: '1px 7px',
                        borderRadius: 4,
                      }}
                    >
                      <HsLabel
                        value={Number(o.hs_mo_kwp).toFixed(2)}
                        color={HsMoColor(o.hs_mo_kwp)}
                      />
                    </span>
                  ) : (
                    <span style={{ color: '#55787f' }}>—</span>
                  )}
                </span>
                <span>
                  {(() => {
                    const d = desviosObras.get(o.nombre);
                    if (!d || d.pct === null) return <span style={{ color: '#55787f' }}>—</span>;
                    // Color apagado a propósito: no debe confundirse con el del indicador de la izquierda.
                    // Solo la flecha conserva un tinte suave (mejor o peor que su categoría).
                    const tinte = mezclarColores(colorEscala(tDesvio(d.pct)), '#b9c7c9', 0.55);
                    const cat = d.nivel === 'rango' ? `rango ${d.etiqueta}` : d.etiqueta;
                    return (
                      <span
                        title={`Promedio de ${cat}: ${d.ref.toFixed(2)} Hs MO/kWp (${d.n} obras)${d.nivel === 'categoria' ? ' · es el valor de su celda en el tablero de arriba' : ''}`}
                        style={{ display: 'flex', alignItems: 'center', gap: 7, cursor: 'help', minWidth: 0 }}
                      >
                        <span
                          style={{
                            color: '#9fb3b6',
                            fontWeight: 500,
                            fontSize: 13,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          <span style={{ color: tinte, fontSize: 10 }}>
                            {Math.abs(d.pct) < 5 ? '≈' : d.pct < 0 ? '▼' : '▲'}
                          </span>{' '}
                          {Math.abs(d.pct).toFixed(0)} %
                        </span>
                      </span>
                    );
                  })()}
                </span>
                <span style={{ color: '#b9c7c9' }}>
                  {o.tipo_cliente || '—'}
                </span>
                <span>
                  <span
                    style={{
                      color: TIPO_COLORS[o.implantacion] || '#b9c7c9',
                      background:
                        (TIPO_COLORS[o.implantacion] || '#b9c7c9') + '22',
                      fontSize: 12,
                      padding: '1px 7px',
                      borderRadius: 4,
                    }}
                  >
                    {o.implantacion || '—'}
                  </span>
                </span>
                <span style={{ color: '#b9c7c9' }}>{o.estructura || '—'}</span>
              </div>
            ))}
            {obrasFiltradas.length > 0 && (
              <div
                style={{
                  ...S.trow,
                  background: '#16323a',
                  borderTop: '1px solid #3b5d65',
                  fontWeight: 700,
                }}
              >
                <span style={{ color: '#f4f8f8' }}>
                  TOTAL / PROMEDIO
                  <span
                    title="Horas de mano de obra totales divididas por los kWp totales de las obras filtradas"
                    style={{ display: 'block', fontSize: 10, fontWeight: 400, color: '#8fa6a9' }}
                  >
                    promedio ponderado por kWp
                  </span>
                </span>
                <span style={{ color: '#ffc933' }}>
                  {formatKwp(resumenTabla.totalKwpTabla)}
                </span>
                <span style={{ color: '#8fa6a9' }}>—</span>
                <span style={{ color: '#8fa6a9' }}>—</span>
                <span>
                  {resumenTabla.promedioHsTabla !== null ? (
                    <span
                      style={{
                        background:
                          HsMoColor(resumenTabla.promedioHsTabla) + '22',
                        padding: '1px 7px',
                        borderRadius: 4,
                      }}
                    >
                      <HsLabel
                        value={Number(resumenTabla.promedioHsTabla).toFixed(2)}
                        color={HsMoColor(resumenTabla.promedioHsTabla)}
                      />
                    </span>
                  ) : (
                    <span style={{ color: '#55787f' }}>—</span>
                  )}
                </span>
                <span style={{ color: '#8fa6a9' }}>—</span>
                <span style={{ color: '#8fa6a9' }}>—</span>
                <span style={{ color: '#8fa6a9' }}>—</span>
                <span style={{ color: '#8fa6a9' }}>—</span>
              </div>
            )}
            {obrasFiltradas.length === 0 && (
              <div
                style={{ textAlign: 'center', padding: 40, color: '#55787f' }}
              >
                Sin resultados
              </div>
            )}
          </div>

          <div
            style={{
              textAlign: 'center',
              fontSize: 11,
              color: '#3b5d65',
              paddingBottom: 16,
            }}
          >
            Panel de obras solares · Datos actualizados automáticamente cada 5
            minutos
          </div>
        </main>
      )}
    </div>
  );
}
