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
/**
 * Función principal para renderizar los gráficos (Líneas y Barras)
 */
const renderCharts = async () => {
  const data = statsAcceso.value;
  // Validación de datos inicial
  if (!data || !data.porFecha) return;

  await nextTick();
  // Pequeño delay para asegurar que el DOM y las clases de modo oscuro estén aplicadas
  await new Promise(resolve => setTimeout(resolve, 200));

  // --- DETECCIÓN DE MODO OSCURO ---
  // Si el body NO tiene la clase 'light-mode', asumimos que es modo oscuro
  const isDarkMode = !document.body.classList.contains('light-mode');
  const textColor = isDarkMode ? '#FFFFFF' : '#111111'; 
  const gridColor = isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';

  // Configuración global de Chart.js para que los textos hereden el color del tema
  Chart.defaults.color = textColor;
  Chart.defaults.scale.ticks.color = textColor;

  // Limpieza: Destruir instancias previas para evitar que los gráficos se solapen
  chartInstances.forEach(c => { if(c) c.destroy(); });
  chartInstances = [];

  try {
    // --- 1. GRÁFICO DE LÍNEAS (Accesos por Fecha) ---
    if (chartLineRef.value) {
      const ctxLine = chartLineRef.value.getContext('2d');
      chartInstances.push(new Chart(ctxLine, {
        type: 'line',
        data: {
          labels: data.porFecha.map(d => {
            const f = new Date(d.fecha || d.Fecha);
            // Si es vista anual (mes 0), mostramos día y mes corto, si no, solo día
            return mesSeleccionado.value === 0 
              ? f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
              : f.toLocaleDateString('es-ES', { day: 'numeric' });
          }),
          datasets: [{
            label: 'Accesos por Día',
            data: data.porFecha.map(d => d.total || d.Total),
            borderColor: '#2ecc71',
            backgroundColor: 'rgba(46, 204, 113, 0.1)',
            fill: true, 
            tension: 0.3, 
            borderWidth: 3, 
            pointRadius: mesSeleccionado.value === 0 ? 1 : 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { bottom: 20 } },
          plugins: { 
            legend: { labels: { color: textColor } } 
          },
          scales: {
            y: { 
              beginAtZero: true, 
              grid: { color: gridColor },
              ticks: { color: textColor } 
            },
            x: { 
              grid: { display: false },
              ticks: { 
                color: textColor,
                maxRotation: 45,
                minRotation: 45, 
                autoSkip: true,
                maxTicksLimit: mesSeleccionado.value === 0 ? 12 : 31 
              }
            }
          }
        }
      }));
    }

    // --- 2. GRÁFICO DE BARRAS (Top Usuarios) ---
    if (chartBarRef.value) {
      const esMovil = window.innerWidth < 768;
      const limite = esMovil ? 5 : 10; // Menos usuarios en móvil para no saturar
      const datosFiltrados = data.porUsuario.slice(0, limite);
      const ctxBar = chartBarRef.value.getContext('2d');

      chartInstances.push(new Chart(ctxBar, {
        type: 'bar',
        data: {
          labels: datosFiltrados.map(u => {
            // Limpiamos el email y nos quedamos solo con el nombre
            let nombre = (u.usuario || u.Usuario || '').split('@')[0];
            // Truncamos el nombre según el dispositivo para que no se corten
            if (esMovil && nombre.length > 8) return nombre.substring(0, 7) + '...';
            if (!esMovil && nombre.length > 15) return nombre.substring(0, 12) + '...';
            return nombre;
          }),
          datasets: [{ 
            label: 'Accesos', 
            data: datosFiltrados.map(u => u.total || u.Total), 
            backgroundColor: '#3498db', 
            borderRadius: 8,
            maxBarThickness: 40
          }]
        },
        options: {
          responsive: true, 
          maintainAspectRatio: false,
          layout: { padding: { bottom: 30 } },
          plugins: { legend: { display: false } },
          scales: {
            y: { 
              grid: { color: gridColor },
              ticks: { color: textColor } 
            },
            x: { 
              grid: { display: false },
              ticks: { 
                color: textColor,
                font: { size: esMovil ? 9 : 11 },
                maxRotation: 45,
                minRotation: 45,
                autoSkip: false
              }
            }
          }
        }
      }));
    }
  } catch (err) {
    console.error("Error al renderizar los gráficos:", err);
  }
};

/**
 * Lógica de ordenación para la tabla de logs
 */
const sortColumn = ref('Id');
const isDescending = ref(true);

const cambiarOrden = (columna) => {
  if (sortColumn.value === columna) {
    // Si es la misma columna, invertimos el sentido
    isDescending.value = !isDescending.value;
  } else {
    // Si es nueva columna, ponemos descendente por defecto
    sortColumn.value = columna;
    isDescending.value = true;
  }
  // Recargamos los datos de la tabla con el nuevo orden
  cargarContenidoTabla(1);
};

/**
 * Hook de montaje del componente
 */
onMounted(() => {
  // Carga inicial de bases de datos
  cargarBases();

  // Escuchamos el evento personalizado del cambio de tema
  window.addEventListener('theme-changed', () => {
    // Esperamos a que los estilos se apliquen antes de redibujar
    setTimeout(() => {
      renderCharts();
    }, 200);
  });
});

</script>

<template>
  <div class="stats-container">
   <header class="header-centrado">
  <div class="brand-group">
    <span class="main-icon"></span> 
    <h3 class="title-stats">📈ESTADÍSTICAS</h3>
  </div>

  <div class="selector-group">
    <select 
      v-model="dbSeleccionada" 
      @change="cargarTablas" 
      class="theme-select db-main-select"
    >
      <option value="">-- Selecciona Base de Datos --</option>
      <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
    </select>
  </div>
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

      <div class="charts-secondary-row">
  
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
/* ============================================================
   1. ESTRUCTURA (Elimina la doble barra de scroll)
   ============================================================ */

/* Bloqueamos el scroll del navegador para que no haya conflicto */
:deep(html), :deep(body) {
  margin: 0 !important;
  padding: 0 !important;
  height: 100% !important;
  overflow: hidden !important;
}

/* Solo este contenedor tendrá el scroll de la página */
.stats-container {
  height: 100vh;           /* Altura total de la pantalla */
  overflow-y: auto;        /* Solo UNA barra de scroll aquí */
  overflow-x: hidden;
  background: var(--bg-content);
  color: var(--text-main);
  padding: 30px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 40px;               /* Espacio entre secciones */
}

/* ============================================================
   2. CABECERAS (Selector y Badge a la derecha)
   ============================================================ */

.header-centrado {
  display: flex !important;
  justify-content: space-between !important;
  align-items: center;
  width: 100%;
  border-bottom: 1px solid var(--border-ui);
  padding-bottom: 15px;
}

.audit-header {
  display: flex !important;
  justify-content: space-between !important;
  align-items: center;
  width: 100%;
  margin-bottom: 15px;
}

.table-badge {
  background: rgba(243, 164, 18, 0.1);
  color: #f3a412;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.75rem;
  font-weight: bold;
  border: 1px solid rgba(243, 164, 18, 0.3);
}

/* ============================================================
   3. KPIs (Fix letras Documentos)
   ============================================================ */

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 20px;
}

.kpi-card {
  background: var(--bg-sidebar);
  border: 1px solid var(--border-ui);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 15px;
  min-width: 0;
}

.kpi-info { min-width: 0; flex: 1; }

.kpi-label {
  font-size: 0.85rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--text-muted);
}

/* ============================================================
   4. GRÁFICOS (Gráfico GRANDE y alineación simétrica)
   ============================================================ */

/* EL GRÁFICO PRINCIPAL */
.chart-container.full-width {
  height: 500px !important; /* Ahora sí crecerá */
  width: 100% !important;
  display: flex !important;
  flex-direction: column !important;
}

/* LA FILA DE ABAJO (Alineación perfecta) */
.charts-secondary-row {
  display: flex !important;
  flex-direction: row !important;
  gap: 30px !important;
  width: 100% !important;
  align-items: stretch !important; /* Fuerza altura igual */
}

.charts-secondary-row .chart-container,
.charts-secondary-row .audit-section {
  flex: 1 !important;
  height: 420px !important; /* Altura simétrica */
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.canvas-wrapper, .table-scroll {
  flex: 1 !important;
  min-height: 0;
  overflow-y: auto;
}

/* ============================================================
   5. OTROS (Selects y Animaciones)
   ============================================================ */

.theme-select { 
  background: var(--input-bg); 
  color: var(--text-main); 
  border: 1px solid var(--border-ui); 
  padding: 8px 12px; 
  border-radius: 8px; 
}

.db-main-select { border-color: #f3a412; min-width: 250px; }

.access-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.access-table th { 
  text-align: left; 
  padding: 12px; 
  background: var(--bg-sidebar); 
  position: sticky; 
  top: 0; 
  color: #48b348; 
}
.access-table td { padding: 12px; border-bottom: 1px solid var(--border-ui); }

.spinner { 
  width: 50px; height: 50px; border: 5px solid rgba(128,128,128,0.2); 
  border-top-color: #f3a412; border-radius: 50%; 
  animation: spin 1s linear infinite; margin: 20px auto; 
}

@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 1024px) {
  .charts-secondary-row { flex-direction: column; }
  .chart-container.full-width { height: 400px !important; }
}
/* --- MEJORA VISTA MÓVIL (Título y Selector) --- */
@media (max-width: 768px) {
  /* Apilamos el título y el selector verticalmente */
  .header-centrado {
    flex-direction: column !important;
    align-items: center !important;
    gap: 15px;
    text-align: center;
    padding: 15px 10px !important;
  }

  /* Ajustamos el grupo del título */
  .brand-group {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
  }

  .title-stats {
    font-size: 1.4rem !important;
    margin: 0;
    white-space: nowrap;
  }

  /* Hacemos que el selector de BBDD ocupe buen espacio y sea fácil de tocar */
  .db-main-select {
    width: 100% !important;
    min-width: unset !important;
    max-width: 300px;
    margin: 0 auto;
  }

  /* Aprovechamos para ajustar las tarjetas de métricas en móvil */
  .kpi-grid {
    grid-template-columns: 1fr !important; /* Una sola columna para que no se corten */
    gap: 12px;
  }

  /* Reducimos el tamaño de los gráficos en móvil para que no ocupen toda la pantalla */
  .chart-container.full-width {
    height: 350px !important;
  }

  .charts-secondary-row .chart-container,
  .charts-secondary-row .audit-section {
    height: 400px !important;
  }
}
/* Añade este bloque al final de tu CSS para mover la fecha a la derecha */
.chart-header-actions {
  display: flex !important;
  justify-content: space-between !important; /* <--- Esta es la orden mágica */
  align-items: center !important;
  margin-bottom: 5px;
}

/* Para que el mes y el año estén juntos a la derecha */
.filter-group {
  display: flex !important;
  gap: 5px !important;
}

</style>