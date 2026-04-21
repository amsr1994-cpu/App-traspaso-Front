<script setup>
// 1. IMPORTACIONES: Añadimos 'computed'
import { ref, onMounted, nextTick, computed } from 'vue'; 
import axios from 'axios';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

// --- CONFIGURACIÓN ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');
const listaBBDD = ref([]);
const dbSeleccionada = ref('');
const cargando = ref(false);

const stats = ref({ residentes: 0, personal: 0, usuarios: 0, documentos: 0, imagenes: 0, informes: 0 });
const listaTablas = ref([]);
const tablaParaConsultar = ref('');
const conteoEspecifico = ref(null);

// --- ESTADOS GRÁFICOS ---
const statsAcceso = ref(null);
const chartLineRef = ref(null);
const chartBarRef = ref(null);
const anioSeleccionado = ref(2026); 
const mesSeleccionado = ref(0); 
// 1. Crea la lista de nombres
const nombresMeses = [
  'Todo el año', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

// 2. Crea esta función para usarla en la tabla
const getNombreMes = (id) => {
  return nombresMeses[id] || id;
};
const listaAnios = [2022, 2023, 2024, 2025, 2026];

// --- NUEVO: Lógica para bloquear meses futuros ---
const anioActual = 2026; // Según tu tarea
const mesActual = 4;    // Abril

const mesesFiltrados = computed(() => {
  const todosLosMeses = [
    { id: 0, nombre: 'Todo el año' }, 
    { id: 1, nombre: 'Enero' }, { id: 2, nombre: 'Febrero' }, { id: 3, nombre: 'Marzo' },
    { id: 4, nombre: 'Abril' }, { id: 5, nombre: 'Mayo' }, { id: 6, nombre: 'Junio' },
    { id: 7, nombre: 'Julio' }, { id: 8, nombre: 'Agosto' }, { id: 9, nombre: 'Septiembre' },
    { id: 10, nombre: 'Octubre' }, { id: 11, nombre: 'Noviembre' }, { id: 12, nombre: 'Diciembre' }
  ];

  // Si el año es 2026, filtramos para que no pasen del mes actual (4)
  if (anioSeleccionado.value === anioActual) {
    return todosLosMeses.filter(m => m.id <= mesActual);
  }
  return todosLosMeses; // Para otros años, mostrar todos
});
// Función para poner las fechas en formato español (DD/MM/YYYY HH:mm:ss)
const formatearFechaEspana = (fechaString) => {
  if (!fechaString) return '';
  
  const fecha = new Date(fechaString);
  
  // Si no es una fecha válida, devolvemos el valor original
  if (isNaN(fecha.getTime())) return fechaString;

  return fecha.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};
// --- ESTADOS LOGS ---
const datosLog = ref([]);
const paginaLog = ref(1);
const totalPaginasLog = ref(1);
const registrosPorPagina = 20;

let chartInstances = [];

/** * CARGA DE DATOS 
 */
const cargarBases = async () => {
  try {
    const res = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
    listaBBDD.value = res.data;
  } catch (e) { console.error(e); }
};

// Añade esta variable de estado arriba con las demás
const tablaRegistros = ref([]); 

const orden = ref({
  campo: null, // Guardará 'nombre' o 'totalRegistros'
  estado: 0    // 0: original, 1: asc, 2: desc
});
// --- NUEVO: Lista procesada por el filtro de ordenación ---
const tablaRegistrosOrdenada = computed(() => {
  let lista = [...tablaRegistros.value];
  const { campo, estado } = orden.value;

  if (estado === 0 || !campo) return lista;

  return lista.sort((a, b) => {
    const valA = a[campo];
    const valB = b[campo];

    // Si es número (filas/registros)
    if (typeof valA === 'number') {
      return estado === 1 ? valA - valB : valB - valA;
    }
    
    // Si es texto (nombre de tabla)
    return estado === 1 
      ? valA.localeCompare(valB) 
      : valB.localeCompare(valA);
  });
});
// --- NUEVO: Función para gestionar el ciclo de 3 clics ---
const gestionarOrden = (columna) => {
  if (orden.value.campo !== columna) {
    orden.value.campo = columna;
    orden.value.estado = 1; // Primer clic: Ascendente
  } else {
    // Ciclo: 0 -> 1 -> 2 -> 0
    orden.value.estado = (orden.value.estado + 1) % 3;
    if (orden.value.estado === 0) orden.value.campo = null;
  }
};

const cargarTablas = async () => {
  if (!dbSeleccionada.value) return;
  cargando.value = true;
  
  // Limpieza inicial de estados
  tablaParaConsultar.value = '';
  datosLog.value = [];
  statsAcceso.value = null;
  tablaRegistros.value = []; // Limpiamos la nueva lista
  chartInstances.forEach(c => c.destroy());
  chartInstances = [];

  try {
    if (dbSeleccionada.value === 'AyFaResidenciaAccesoGeneral') {
      mesSeleccionado.value = mesActual;
      await cargarDatosAcceso(); 
    } else if (dbSeleccionada.value === 'AyFaResidenciaLOG') {
      const resTablas = await axios.get(`${apiBase}/tables?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
      listaTablas.value = resTablas.data;
    } else {
      // --- LÓGICA DE FUSIÓN (Jontoya + DOC) ---
      const esDoc = dbSeleccionada.value.endsWith('DOC');
      const baseName = esDoc ? dbSeleccionada.value.replace('DOC', '') : dbSeleccionada.value;
      const docName = baseName + 'DOC';

      // 1. Consultar estadísticas de la base principal
      const resMain = await axios.get(`${apiBase}/dashboard-stats?dbName=${baseName}&ruta=${servidorActual.value}`);
      const dataMain = resMain.data;

      // 2. Consultar base DOC si existe
      let dataDoc = { documentos: 0, imagenes: 0, informes: 0 };
      if (listaBBDD.value.includes(docName)) {
        const resDoc = await axios.get(`${apiBase}/dashboard-stats?dbName=${docName}&ruta=${servidorActual.value}`);
        dataDoc = resDoc.data;
      }

      // 3. Actualizar KPIs fusionados
      stats.value = {
        residentes: dataMain.residentes ?? 0,
        personal: dataMain.personal ?? 0,
        usuarios: dataMain.usuarios ?? 0,
        documentos: (dataMain.documentos ?? 0) + (dataDoc.documentos ?? 0),
        imagenes: (dataMain.imagenes ?? 0) + (dataDoc.imagenes ?? 0),
        informes: (dataMain.informes ?? 0) + (dataDoc.informes ?? 0)
      };

      // --- NUEVA TAREA: CARGA AUTOMÁTICA DE TODAS LAS TABLAS ---
      // Llamamos a un endpoint que nos devuelva [{ nombre: 'Tabla1', filas: 100 }, ...]
      const resListado = await axios.get(`${apiBase}/all-table-counts?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
      tablaRegistros.value = resListado.data;
    }
  } catch (e) { 
    console.error("Error al cargar y agrupar datos:", e); 
  } finally { 
    cargando.value = false; 
  }
};

const cargarDatosAcceso = async () => {
  cargando.value = true;
  try {
    const res = await axios.get(`${apiBase}/access-general-stats?ruta=${servidorActual.value}&anio=${anioSeleccionado.value}&mes=${mesSeleccionado.value}`);
    statsAcceso.value = res.data;
    await nextTick();
    renderCharts();
  } catch (e) { console.error(e); }
  finally { cargando.value = false; }
};

const cargarContenidoTabla = async (nuevaPagina = 1) => {
  if (!tablaParaConsultar.value) return;
  paginaLog.value = nuevaPagina;
  cargando.value = true;
  try {
    const res = await axios.get(`${apiBase}/table-logs-paginated`, {
      params: { 
        dbName: dbSeleccionada.value, 
        tableName: tablaParaConsultar.value, 
        ruta: servidorActual.value, 
        pagina: paginaLog.value, 
        registrosPorPagina: registrosPorPagina,
        sortColumn: sortColumn.value, // <-- ENVIAR COLUMNA
        isDesc: isDescending.value    // <-- ENVIAR DIRECCIÓN
      }
    });
    datosLog.value = res.data.filas;
    totalPaginasLog.value = res.data.totalPaginas;
  } catch (e) { console.error(e); }
  finally { cargando.value = false; }
};

/** RENDERIZADO DE GRÁFICOS (CORRECCIÓN MODO CLARO Y SATURACIÓN) */
const renderCharts = async () => {
  const data = statsAcceso.value;
  if (!data || !data.porFecha) return;

  await nextTick();
  // Damos un margen para que el navegador aplique los colores
  await new Promise(resolve => setTimeout(resolve, 200));

  // --- DETECCIÓN BASADA EN TU CLASE DEL SIDEBAR ---
  // Si el body tiene 'light-mode', NO es modo oscuro.
  const isDarkMode = !document.body.classList.contains('light-mode');

  const textColor = isDarkMode ? '#FFFFFF' : '#111111'; 
  const gridColor = isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';

  // Consola para estar 100% seguros
  console.log("¿Es modo oscuro?:", isDarkMode, "| Color texto:", textColor);

  // --- CONFIGURACIÓN GLOBAL ---
  Chart.defaults.color = textColor;
  Chart.defaults.scale.ticks.color = textColor;

  // Limpieza total
  chartInstances.forEach(c => { if(c) c.destroy(); });
  chartInstances = [];

  try {
    if (chartLineRef.value) {
      chartInstances.push(new Chart(chartLineRef.value.getContext('2d'), {
        type: 'line',
        data: {
          labels: data.porFecha.map(d => {
            const f = new Date(d.fecha || d.Fecha);
            return mesSeleccionado.value === 0 
              ? f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
              : f.toLocaleDateString('es-ES', { day: 'numeric' });
          }),
          datasets: [{
            label: 'Accesos por Día',
            data: data.porFecha.map(d => d.total || d.Total),
            borderColor: '#2ecc71',
            backgroundColor: 'rgba(46, 204, 113, 0.1)',
            fill: true, tension: 0.3, borderWidth: 3, pointRadius: mesSeleccionado.value === 0 ? 1 : 3
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { 
            legend: { labels: { color: textColor } } 
          },
          scales: {
            y: { 
              beginAtZero: true, 
              grid: { color: gridColor },
              ticks: { color: textColor, display: true } // Forzado
            },
            x: { 
              grid: { display: false },
              ticks: { 
                color: textColor, // Forzado
                maxRotation: 45, 
                autoSkip: true,
                maxTicksLimit: mesSeleccionado.value === 0 ? 12 : 31 
              }
            }
          }
        }
      }));
    }

    if (chartBarRef.value) {
      chartInstances.push(new Chart(chartBarRef.value.getContext('2d'), {
        type: 'bar',
        data: {
          labels: data.porUsuario.map(u => (u.usuario || u.Usuario || '').split('@')[0]),
          datasets: [{ 
            label: 'Accesos', 
            data: data.porUsuario.map(u => u.total || u.Total), 
            backgroundColor: '#3498db', 
            borderRadius: 4 
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { 
            legend: { display: false } 
          },
          scales: {
            y: { 
              grid: { color: gridColor },
              ticks: { color: textColor } // Forzado
            },
            x: { 
              ticks: { 
                color: textColor, // Forzado
                font: { size: 10 },
                maxRotation: 45
              } 
            }
          }
        }
      }));
    }
  } catch (err) { console.error(err); }
};

const sortColumn = ref('Id'); // Columna por la que ordenamos
const isDescending = ref(true); // Dirección del orden

const cambiarOrden = (columna) => {
  if (sortColumn.value === columna) {
    // Si clicamos en la misma, invertimos el orden
    isDescending.value = !isDescending.value;
  } else {
    // Si es una nueva, empezamos de forma descendente
    sortColumn.value = columna;
    isDescending.value = true;
  }
  // Volvemos a la página 1 con el nuevo orden
  cargarContenidoTabla(1);
};


// Borra los dos onMounted que tienes y deja solo este:
onMounted(() => {
  cargarBases();

  // Escuchamos el grito del Sidebar
  window.addEventListener('theme-changed', () => {
    setTimeout(() => {
      renderCharts();
    }, 200);
  });
});
</script>

<template>
  <div class="stats-container">
    <header class="stats-header">
      <div class="title-section">
        <h3>📈ESTADÍSTICAS</h3><span class="main-icon"></span> 
      </div>
      <select v-model="dbSeleccionada" @change="cargarTablas" class="theme-select db-main-select">
        <option value="">-- Selecciona Base de Datos --</option>
        <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
      </select>
    </header>

    <div v-if="cargando" class="loading-state">
      <div class="spinner"></div>
      <p>Calculando información...</p>
    </div>

    <div v-if="dbSeleccionada === 'AyFaResidenciaAccesoGeneral' && !cargando" class="dashboard-acceso">
      <div class="chart-container full-width">
        <div class="chart-header-actions">
          <h3>📊 Histórico de Accesos al Centro</h3>
          <div class="filter-group">
            <select v-model="mesSeleccionado" @change="cargarDatosAcceso" class="theme-select">
              <option v-for="m in mesesFiltrados" :key="m.id" :value="m.id">{{ m.nombre }}</option>
            </select>
            <select v-model="anioSeleccionado" @change="cargarDatosAcceso" class="theme-select">
              <option v-for="a in listaAnios" :key="a" :value="a">{{ a }}</option>
            </select>
          </div>
        </div>
        <div class="canvas-wrapper">
          <canvas ref="chartLineRef"></canvas>
        </div>
      </div>

      <div class="chart-container">
        <h3>👥 Top Usuarios</h3>
        <canvas ref="chartBarRef"></canvas>
      </div>

      <div class="audit-section scroll-fix">
        <h3>📅 Desglose por Tiempo</h3>
        <div class="table-scroll">
          <table class="access-table">
            <thead><tr><th>Año</th><th>Mes</th><th>Total</th></tr></thead>
            <tbody>
              <tr v-for="(item, idx) in statsAcceso?.porMes" :key="idx">
                <td>{{ item.anio }}</td><td style="color: #3498db; font-weight: bold;">{{ getNombreMes(item.mes) }}</td><td class="count-cell">{{ item.total }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div v-else-if="dbSeleccionada === 'AyFaResidenciaLOG' && !cargando" class="log-viewer-wrapper">
      <div class="audit-section log-main-box">
        <div class="audit-header">
          <h3>🛠️ Explorador de Logs</h3>
          <select v-model="tablaParaConsultar" @change="cargarContenidoTabla(1)" class="theme-select log-db-select">
            <option value="">-- Selecciona tabla de logs --</option>
            <option v-for="t in listaTablas" :key="t" :value="t">{{ t }}</option>
          </select>
        </div>
        
        <div v-if="datosLog.length > 0" class="log-table-container">
          <div class="table-scroll log-inner-scroll">
            <table class="access-table log-table">
              <thead><tr><th v-for="(val, key) in datosLog[0]" :key="key" @click="cambiarOrden(key)" 
                class="sortable-header">{{ key }}<span v-if="sortColumn === key">{{ isDescending ? '▼' : '▲' }}
                 </span></th></tr></thead>
              <tbody>
                <tr v-for="(fila, i) in datosLog" :key="i">
                  <td v-for="(valor, col) in fila" :key="col">{{ (col.toLowerCase().includes('fecha') || col.toLowerCase().includes('hora') || col.toLowerCase().includes('timestamp')) ? formatearFechaEspana(valor) : valor }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pagination-bar">
            <button @click="cargarContenidoTabla(paginaLog - 1)" :disabled="paginaLog === 1" class="btn-nav">Anterior</button>
            <span class="page-info">Pág. {{ paginaLog }} / {{ totalPaginasLog }}</span>
            <button @click="cargarContenidoTabla(paginaLog + 1)" :disabled="paginaLog === totalPaginasLog" class="btn-nav">Siguiente</button>
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="dbSeleccionada && !cargando">
  <div class="kpi-grid">
    <div class="kpi-card"><div class="kpi-icon-bg">👥</div><div class="kpi-info"><span class="kpi-value">{{ stats.residentes }}</span><span class="kpi-label"> Residentes</span></div></div>
    <div class="kpi-card"><div class="kpi-icon-bg">👔</div><div class="kpi-info"><span class="kpi-value">{{ stats.personal }}</span><span class="kpi-label"> Personal</span></div></div>
    <div class="kpi-card"><div class="kpi-icon-bg">🔐</div><div class="kpi-info"><span class="kpi-value">{{ stats.usuarios }}</span><span class="kpi-label"> Usuarios</span></div></div>
    <div class="kpi-card"><div class="kpi-icon-bg">📄</div><div class="kpi-info"><span class="kpi-value">{{ stats.documentos }}</span><span class="kpi-label"> Documentos</span></div></div>
    <div class="kpi-card"><div class="kpi-icon-bg">🖼️</div><div class="kpi-info"><span class="kpi-value">{{ stats.imagenes }}</span><span class="kpi-label"> Imágenes</span></div></div>
    
    <div class="kpi-card highlight-blue">
      <div class="kpi-icon-bg">📊</div>
      <div class="kpi-info">
        <span class="kpi-value">{{ stats.informes }}</span>
        <span class="kpi-label"> Informes</span>
      </div>
    </div>
  </div> <section class="audit-section summary-box">
    <div class="audit-header">
      <h3>🔍 Resumen de Tablas y Registros</h3>
      <span class="table-badge">{{ tablaRegistros.length }} tablas</span>
    </div>
  
  <div class="table-scroll">
    <table class="access-table">
      <thead>
  <tr class="bg-gray-800 text-orange-400">
    <th @click="gestionarOrden('nombre')" class="p-3 text-left cursor-pointer select-none hover:bg-gray-700">
      Nombre de la Tabla 
      <span v-if="orden.campo === 'nombre'">
        {{ orden.estado === 1 ? '🔼' : (orden.estado === 2 ? '🔽' : '') }}
      </span>
    </th>

    <th @click="gestionarOrden('filas')" class="p-3 text-left cursor-pointer select-none hover:bg-gray-700">
      Total Registros
      <span v-if="orden.campo === 'filas'">
        {{ orden.estado === 1 ? '🔼' : (orden.estado === 2 ? '🔽' : '') }}
      </span>
    </th>
  </tr>
</thead>
  <tbody>
  <tr v-for="item in tablaRegistrosOrdenada" :key="item.nombre" class="border-b border-gray-700 hover:bg-gray-800/50">
    <td class="p-3 text-gray-300">{{ item.nombre }}</td>
    <td class="p-3 text-gray-300">{{ item.filas?.toLocaleString() || 0 }}</td>
  </tr>
</tbody>
</table>
  </div>
</section>
    </div>
  </div>
</template>

<style scoped>
.stats-container { padding: 25px; background: var(--bg-content); min-height: 100vh; color: var(--text-main); transition: background 0.3s; }
.stats-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-ui); margin-bottom: 30px; padding-bottom: 15px; }

.theme-select { background: var(--input-bg); color: var(--text-main); border: 1px solid var(--border-ui); padding: 8px 12px; border-radius: 8px; outline: none; }
.db-main-select { border-color: #f3a412; min-width: 250px; }

/* KPIs */
.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 20px; margin-bottom: 30px; }
.kpi-card { background: var(--bg-sidebar); border: 1px solid var(--border-ui); border-radius: 12px; padding: 20px; display: flex; align-items: center; gap: 15px; }
.kpi-icon-bg { font-size: 2rem; background: rgba(128,128,128,0.1); padding: 10px; border-radius: 8px; }
.highlight { border: 2px solid #f3a412; }

/* GRÁFICOS */
.dashboard-acceso { display: grid; grid-template-columns: 1fr 1fr; gap: 25px; }
.full-width { grid-column: span 2; }
.chart-container { background: var(--bg-sidebar); border: 1px solid var(--border-ui); padding: 20px; border-radius: 12px; height: 420px; display: flex; flex-direction: column; }
.chart-header-actions { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
.canvas-wrapper { flex-grow: 1; min-height: 0; position: relative; }

/* TABLAS Y SCROLL */
.audit-section { background: var(--bg-sidebar); border: 1px solid var(--border-ui); padding: 20px; border-radius: 12px; height: 420px; display: flex; flex-direction: column; overflow: hidden; }
.scroll-fix { height: 420px; }
.table-scroll { flex-grow: 1; overflow-y: auto; margin-top: 10px; border: 1px solid var(--border-ui); border-radius: 8px; }

.access-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.access-table th { text-align: left; padding: 12px; border-bottom: 2px solid var(--border-ui); background: var(--bg-sidebar); position: sticky; top: 0; z-index: 10; color: #48b348; }
.access-table td { padding: 12px; border-bottom: 1px solid var(--border-ui); color: var(--text-main); }

/* VISTA DE LOGS */
.log-viewer-wrapper { width: 100%; display: flex; justify-content: center; }
.log-main-box { width: 100%; max-width: 1500px; height: 750px; }
.log-db-select { width: 100%; margin-top: 10px; }
.log-table-container { flex-grow: 1; display: flex; flex-direction: column; overflow: hidden; margin-top: 15px; }
.log-inner-scroll { border: 1px solid var(--border-ui); }
.log-table { font-family: monospace; font-size: 0.75rem; }

/* PAGINACIÓN */
.pagination-bar { display: flex; justify-content: center; align-items: center; gap: 15px; padding: 15px; background: var(--bg-sidebar); }
.btn-nav { background: var(--input-bg); color: var(--text-main); border: 1px solid var(--border-ui); padding: 6px 12px; border-radius: 6px; cursor: pointer; }
.btn-nav:disabled { opacity: 0.3; cursor: not-allowed; }

.btn-primary { background: #3498db; color: white; border: none; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: bold; }
.spinner { width: 50px; height: 50px; border: 5px solid rgba(128,128,128,0.2); border-top-color: #f3a412; border-radius: 50%; animation: spin 1s linear infinite; margin: 20px auto; }

/* Badge de conteo */
.table-badge {
  background: rgba(243, 164, 18, 0.1);
  color: #f3a412;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: bold;
  border: 1px solid rgba(243, 164, 18, 0.3);
}

/* Ajustes de la tabla de resumen automático */
.summary-box { height: 450px; margin-top: 20px; }
.text-right { text-align: right !important; }
.table-name-cell { font-family: 'Courier New', Courier, monospace; font-weight: 500; color: var(--text-main); }
.summary-table th { background: var(--bg-sidebar); color: #f3a412 !important; text-transform: uppercase; font-size: 0.75rem; letter-spacing: 1px; }
.summary-table tbody tr:nth-child(even) { background: rgba(128, 128, 128, 0.03); }
.cabecera-ordenable {
  cursor: pointer;
  user-select: none; /* Evita que el texto se ponga azul al hacer muchos clicks */
  transition: background-color 0.2s;
}

.cabecera-ordenable:hover {
  background-color: rgba(255, 255, 255, 0.1); /* Un ligero brillo al pasar el ratón */
}

.sortable-header {
  cursor: pointer;
  user-select: none;
  transition: background 0.2s;
}

.sortable-header:hover {
  background: rgba(243, 164, 18, 0.1) !important;
  color: #f3a412;
}

.sortable-header span {
  font-size: 0.7rem;
  margin-left: 5px;
  color: #f3a412;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>