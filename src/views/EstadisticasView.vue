<script setup>
import { ref, onMounted, nextTick } from 'vue';
import axios from 'axios';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

// --- 1. CONFIGURACIÓN Y ESTADOS ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

const listaBBDD = ref([]);
const dbSeleccionada = ref('');
const cargando = ref(false);

// --- ESTADO VISTA ESTÁNDAR ---
const stats = ref({ residentes: 0, personal: 0, usuarios: 0, documentos: 0, imagenes: 0 });
const listaTablas = ref([]);
const tablaParaConsultar = ref('');
const conteoEspecifico = ref(null);

// --- ESTADO VISTA ACCESO GENERAL (GRÁFICOS) ---
const statsAcceso = ref(null);
const chartLineRef = ref(null);
const chartBarRef = ref(null);
const anioSeleccionado = ref(new Date().getFullYear()); 
const mesSeleccionado = ref(0); // 0 significa "Todo el año"
const listaMeses = [
  { id: 0, nombre: 'Todo el año' },
  { id: 1, nombre: 'Enero' }, { id: 2, nombre: 'Febrero' }, { id: 3, nombre: 'Marzo' },
  { id: 4, nombre: 'Abril' }, { id: 5, nombre: 'Mayo' }, { id: 6, nombre: 'Junio' },
  { id: 7, nombre: 'Julio' }, { id: 8, nombre: 'Agosto' }, { id: 9, nombre: 'Septiembre' },
  { id: 10, nombre: 'Octubre' }, { id: 11, nombre: 'Noviembre' }, { id: 12, nombre: 'Diciembre' }
];
const listaAnios = [2022, 2023, 2024, 2025, 2026];
let chartInstances = []; // Única declaración permitida para evitar error de Vite

// --- 2. LÓGICA DE CARGA DE DATOS ---

const cargarBases = async () => {
  try {
    const res = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
    listaBBDD.value = res.data;
  } catch (e) {
    console.error("Error al cargar bases de datos:", e);
  }
};

const cargarTablas = async () => {
  if (!dbSeleccionada.value) {
    listaTablas.value = [];
    return;
  }
  
  cargando.value = true;
  conteoEspecifico.value = null;

  // Limpiamos gráficos previos para liberar memoria
  chartInstances.forEach(chart => chart.destroy());
  chartInstances = [];

  try {
    if (dbSeleccionada.value === 'AyFaResidenciaAccesoGeneral') {
      await cargarDatosAcceso(); 
    } else {
      // Lógica Estándar (KPIs)
      const resTablas = await axios.get(`${apiBase}/tables?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
      listaTablas.value = resTablas.data;

      const resStats = await axios.get(`${apiBase}/dashboard-stats?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
      const d = resStats.data;
      stats.value = {
        residentes: d.residentes ?? 0,
        personal: d.personal ?? 0,
        usuarios: d.usuarios ?? 0,
        documentos: d.documentos ?? 0,
        imagenes: d.imagenes ?? 0
      };
    }
  } catch (e) {
    console.error("Error al cargar datos:", e);
  } finally {
    cargando.value = false;
  }
};

const cargarDatosAcceso = async () => {
  if (dbSeleccionada.value !== 'AyFaResidenciaAccesoGeneral') return;
  cargando.value = true;
  try {
    // Ahora enviamos &mes=...
    const res = await axios.get(`${apiBase}/access-general-stats?ruta=${servidorActual.value}&anio=${anioSeleccionado.value}&mes=${mesSeleccionado.value}`);
    statsAcceso.value = res.data;
    await nextTick();
    renderCharts();
  } catch (e) {
    console.error("Error en acceso general:", e);
  } finally {
    cargando.value = false;
  }
};

// --- 3. LÓGICA DE GRÁFICOS (CHART.JS) ---

const renderCharts = async () => {
  const data = statsAcceso.value;
  
  // 1. DEPUREMOS: Abre la consola (F12) y mira si esto tiene datos
  console.log("Datos para el gráfico:", data?.porFecha);

  if (!data || !data.porFecha || data.porFecha.length === 0) {
    console.warn("No hay datos históricos para este año.");
    return;
  }

  // 2. ESPERAR AL DOM: Un tick no siempre es suficiente con v-if
  await nextTick();
  await new Promise(resolve => setTimeout(resolve, 150)); // Pequeño respiro para el navegador

  // Limpiar instancias previas
  if (chartInstances.length > 0) {
    chartInstances.forEach(c => c.destroy());
    chartInstances = [];
  }

  try {
    // GRÁFICO DE LÍNEAS
    if (chartLineRef.value) {
      const ctxLine = chartLineRef.value.getContext('2d');
      chartInstances.push(new Chart(ctxLine, {
        type: 'line',
        data: {
          labels: data.porFecha.map(d => {
            const f = new Date(d.fecha || d.Fecha);
            return f.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
          }),
          datasets: [{
            label: 'Accesos por Día',
            data: data.porFecha.map(d => d.total || d.Total),
            borderColor: '#f3a412',
            backgroundColor: 'rgba(243, 164, 18, 0.1)',
            fill: true,
            tension: 0.4,
            borderWidth: 3,
            pointRadius: 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { 
            legend: { labels: { color: '#999999' } } 
          },
          scales: {
            y: { 
              beginAtZero: true,
              ticks: { color: '#999999' }, 
              grid: { color: 'rgba(255,255,255,0.05)' } 
            },
            x: { 
              ticks: { color: '#999999', autoSkip: true, maxTicksLimit: 12 }, 
              grid: { display: false } 
            }
          }
        }
      }));
    }

    // GRÁFICO DE BARRAS
    if (chartBarRef.value) {
      const ctxBar = chartBarRef.value.getContext('2d');
      chartInstances.push(new Chart(ctxBar, {
        type: 'bar',
        data: {
          labels: data.porUsuario.map(u => {
            const n = u.usuario || u.Usuario || '';
            return n.includes('@') ? n.split('@')[0] : n;
          }),
          datasets: [{
            label: 'Accesos por Usuario',
            data: data.porUsuario.map(u => u.total || u.Total),
            backgroundColor: '#3498db',
            borderRadius: 5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { ticks: { color: '#999999' }, grid: { color: 'rgba(255,255,255,0.05)' } },
            x: { ticks: { color: '#999999', font: { size: 10 } } }
          }
        }
      }));
    }
  } catch (err) {
    console.error("Error crítico al dibujar:", err);
  }
};

const consultarConteoTabla = async () => {
  if (!tablaParaConsultar.value) return;
  try {
    const res = await axios.get(`${apiBase}/count-table-records?dbName=${dbSeleccionada.value}&tableName=${tablaParaConsultar.value}&ruta=${servidorActual.value}`);
    conteoEspecifico.value = res.data;
  } catch (e) {
    console.error("Error al consultar tabla:", e);
  }
};

onMounted(cargarBases);
</script>

<template>
  <div class="stats-container">
    <header class="stats-header">
      <div class="title-section">
        <span class="main-icon">📈</span>
        <h1>PANEL DE CONTROL DE DATOS</h1>
      </div>
      <select v-model="dbSeleccionada" @change="cargarTablas" class="db-select">
        <option value="">-- Selecciona Base de Datos --</option>
        <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
      </select>
    </header>

    <div v-if="cargando" class="loading-state">
      <div class="spinner"></div>
      <p>Calculando indicadores...</p>
    </div>

    <div v-if="!dbSeleccionada && !cargando" class="welcome-card">
      <h2>Auditoría de Sistemas</h2>
      <p>Selecciona una base de datos para auditar los volúmenes de información.</p>
    </div>

    <div v-if="dbSeleccionada === 'AyFaResidenciaAccesoGeneral' && !cargando" class="dashboard-acceso">
      <div class="chart-container full-width">
        <div class="chart-header-actions">
          <h3>📈 Histórico de Accesos al Centro</h3>
           <div style="display: flex; gap: 10px;"> <select v-model="mesSeleccionado" @change="cargarDatosAcceso" class="year-select">
      <option v-for="m in listaMeses" :key="m.id" :value="m.id">{{ m.nombre }}</option> </select>
          <select v-model="anioSeleccionado" @change="cargarDatosAcceso" class="year-select">
            <option v-for="a in listaAnios" :key="a" :value="a">{{ a }}</option>
          </select>
          </div>
        </div>
        <canvas ref="chartLineRef"></canvas>
      </div>

      <div class="chart-container">
        <h3>👥 Top Usuarios</h3>
        <canvas ref="chartBarRef"></canvas>
      </div>

      <div class="audit-section">
        <h3>📅 Desglose por Tiempo</h3>
        <div class="table-scroll">
          <table class="access-table">
            <thead>
              <tr><th>Año</th><th>Mes</th><th>Total</th></tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in statsAcceso?.porMes" :key="idx">
                <td>{{ item.anio }}</td><td>{{ item.mes }}</td><td class="count-cell">{{ item.total }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div v-else-if="dbSeleccionada && !cargando">
      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-icon-bg">👥</div>
          <div class="kpi-info">
            <span class="kpi-value">{{ stats.residentes }}</span>
            <span class="kpi-label">Residentes</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-bg">👔</div>
          <div class="kpi-info">
            <span class="kpi-value">{{ stats.personal }}</span>
            <span class="kpi-label">Personal</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-bg">🔐</div>
          <div class="kpi-info">
            <span class="kpi-value">{{ stats.usuarios }}</span>
            <span class="kpi-label">Usuarios</span>
          </div>
        </div>
        <div class="kpi-card">
          <div class="kpi-icon-bg">📄</div>
          <div class="kpi-info">
            <span class="kpi-value">{{ stats.documentos }}</span>
            <span class="kpi-label">Documentos</span>
          </div>
        </div>
        <div class="kpi-card highlight-kpi">
          <div class="kpi-icon-bg">🖼️</div>
          <div class="kpi-info">
            <span class="kpi-value">{{ stats.imagenes }}</span>
            <span class="kpi-label">Imágenes</span>
          </div>
        </div>
      </div>

      <section class="audit-section">
        <div class="audit-header">
          <h3>🔍 Auditoría Específica por Tabla</h3>
        </div>
        <div class="audit-controls">
          <select v-model="tablaParaConsultar" class="m-select">
            <option value="">-- Selecciona Tabla --</option>
            <option v-for="t in listaTablas" :key="t" :value="t">{{ t }}</option>
          </select>
          <button @click="consultarConteoTabla" class="btn-primary">CONSULTAR REGISTROS</button>
        </div>
        <div v-if="conteoEspecifico !== null" class="audit-result">
          Registros en <strong>{{ tablaParaConsultar }}</strong>: <span>{{ conteoEspecifico }}</span>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.stats-container { padding: 25px; background: var(--bg-content); min-height: 100vh; }
.stats-header { display: flex; justify-content: space-between; align-items: center; padding-bottom: 20px; border-bottom: 1px solid var(--border-ui); margin-bottom: 30px; }
.title-section { display: flex; align-items: center; gap: 15px; }
.title-section h1 { font-size: 1.2rem; color: var(--text-main); margin: 0; }
.db-select { background: var(--input-bg); color: var(--text-main); border: 1px solid var(--border-ui); padding: 8px 15px; border-radius: 8px; outline: none; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 20px; margin-bottom: 40px; }
.kpi-card { background: var(--bg-sidebar); border: 1px solid var(--border-ui); border-radius: 10px; padding: 20px; display: flex; align-items: center; gap: 15px; transition: transform 0.2s; }
.kpi-card:hover { transform: translateY(-5px); border-color: #999999; }
.kpi-icon-bg { font-size: 2rem; background: rgba(255,255,255,0.05); padding: 10px; border-radius: 8px; }
.kpi-value { font-size: 1.8rem; font-weight: bold; color: #999999; line-height: 1; }
.kpi-label { font-size: 0.7rem; color: var(--text-muted); text-transform: uppercase; margin-top: 5px; }
.highlight-kpi { border: 1px solid #f3a412; }

.dashboard-acceso { display: grid; grid-template-columns: 1fr 1fr; gap: 25px; margin-top: 20px; width: 100%; }
.full-width { grid-column: span 2; }

.chart-container { 
  background: var(--bg-sidebar); 
  border: 1px solid var(--border-ui); 
  padding: 20px; 
  border-radius: 12px; 
  height: 400px; 
  position: relative; 
  display: flex;
  flex-direction: column;
}

.chart-header-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.chart-container h3 { font-size: 0.9rem; color: #999999; margin: 0; text-transform: uppercase; letter-spacing: 1px; }

.chart-container canvas {
  flex-grow: 1;
  width: 100% !important;
  height: 100% !important;
  display: block;
}

.audit-section {
  background: var(--bg-sidebar); 
  border: 1px solid var(--border-ui); 
  padding: 20px; 
  border-radius: 12px;
  height: 400px;
  display: flex;
  flex-direction: column;
}

.table-scroll { flex-grow: 1; overflow-y: auto; margin-top: 10px; }
.access-table { width: 100%; border-collapse: collapse; font-size: 0.85rem; }
.access-table th { text-align: left; color: #999999; padding: 12px; border-bottom: 2px solid var(--border-ui); background: var(--bg-sidebar); position: sticky; top: 0; }
.access-table td { padding: 12px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.count-cell { color: #2ecc71; font-weight: bold; }

.year-select {
  background: #34495e;
  color: #ffffff;
  border: 1px solid #f3a412;
  border-radius: 4px;
  padding: 4px 8px;
  outline: none;
  cursor: pointer;
  font-weight: bold;
}

.btn-primary { background: #3498db; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; font-weight: bold; }
.m-select { background: var(--input-bg); color: var(--text-main); border: 1px solid var(--border-ui); padding: 10px; border-radius: 5px; flex: 1; outline: none; }

.spinner { width: 40px; height: 40px; border: 4px solid rgba(255,255,255,0.1); border-top: 4px solid #2ecc71; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 15px; }
@keyframes spin { to { transform: rotate(360deg); } }
</style>