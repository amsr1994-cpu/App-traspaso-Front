<script setup>
import { ref, onMounted, computed } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

const listaBBDD = ref([]);
const listaTablas = ref([]);
const datos = ref([]);
const columnas = ref([]);
const tablasConfiguradas = ref([]);

// --- ESTADO PAGINACIÓN Y FILTROS ---
const dbSeleccionada = ref('');
const tablaSeleccionada = ref('');
const paginaActual = ref(1);
const registrosPorPagina = ref(25);
const totalRegistros = ref(0);
const filtrosColumnas = ref({}); 
const cargando = ref(false);

// --- ESTADO MODAL Y PROGRESO (AÑADIDO PARA LA BARRA) ---
const mostrarModalTraspaso = ref(false);
const dbVipPrincipal = ref('');
const dbVipDocumentos = ref('');
const procesandoTraspaso = ref(false);

// Variables de control de la barra
const totalInicial = ref(0);
const pendientesActuales = ref(0);
const porcentaje = ref(0);

// --- 2. MOTOR DE DETECCIÓN Y DESCARGAS ---

const detectarTipoContenido = (valor) => {
  if (typeof valor !== 'string' || valor.length < 20) return 'texto';
  const texto = valor.trim();
  if (texto.startsWith('/9j/') || texto.startsWith('iVBORw0KGgo')) return 'imagen';
  if (texto.includes('JVBERi0')) return 'pdf';
  if (texto.startsWith('e1xydGYx')) return 'rtf';
  if (texto.startsWith('0M8R4KGx')) return 'word_doc';
  return 'texto';
};

const descargarArchivo = (base64, mime, ext) => {
  try {
    const link = document.createElement("a");
    const cleanBase64 = base64.trim();
    link.href = `data:${mime};base64,${cleanBase64}`;
    link.download = `Documento_${Date.now()}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    alert("No se pudo procesar el archivo.");
  }
};

// --- 3. LÓGICA DE CARGA DE DATOS ---

const cargarConfiguracionBinaria = async () => {
  try {
    const res = await axios.get(`${apiBase}/config-tablas-binarias`);
    tablasConfiguradas.value = res.data.map(linea => {
      const partes = linea.split('|');
      return { dbBinaria: partes[0].toLowerCase(), tabla: partes[1].toLowerCase() };
    });
  } catch (e) { console.error("Error al cargar configuración."); }
};

const cargarBases = async () => {
  try {
    const res = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
    listaBBDD.value = res.data;
  } catch (e) { console.error("Error", e); }
};

const cargarTablas = async () => {
  if (!dbSeleccionada.value) return;
  cargando.value = true;
  tablaSeleccionada.value = '';
  listaTablas.value = [];
  try {
    const res = await axios.get(`${apiBase}/tables?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
    listaTablas.value = res.data.filter(nombreTabla => {
      return tablasConfiguradas.value.some(conf => 
        conf.dbBinaria === dbSeleccionada.value.toLowerCase() &&
        conf.tabla === nombreTabla.toLowerCase()
      );
    });
  } finally { cargando.value = false; }
};

const cargarDatos = async (nuevaPagina = 1) => {
  if (!tablaSeleccionada.value) return;
  paginaActual.value = nuevaPagina;
  cargando.value = true;
  try {
    const filtersParam = JSON.stringify(filtrosColumnas.value);
    const url = `${apiBase}/table-data-paged?dbName=${dbSeleccionada.value}&tableName=${tablaSeleccionada.value}&ruta=${servidorActual.value}&page=${paginaActual.value}&pageSize=${registrosPorPagina.value}&filtersJson=${encodeURIComponent(filtersParam)}`;
    const res = await axios.get(url);
    datos.value = res.data.items || [];
    totalRegistros.value = res.data.totalItems || 0;
    if (columnas.value.length === 0 && datos.value.length > 0) {
      columnas.value = Object.keys(datos.value[0]);
    }
  } catch (e) { datos.value = []; } finally { cargando.value = false; }
};

const seleccionarTabla = (tablaNombre) => {
  tablaSeleccionada.value = tablaNombre;
  filtrosColumnas.value = {}; 
  columnas.value = [];       
  cargarDatos(1);
};

// --- 4. ACCIÓN DE TRASPASO POR LOTES ---

const abrirTraspaso = () => {
  if (!dbSeleccionada.value || !tablaSeleccionada.value) {
    alert("Selecciona primero una base de datos y una tabla.");
    return;
  }
  mostrarModalTraspaso.value = true;
};

const ejecutarTraspaso = async () => {
  if (!dbVipPrincipal.value || !dbVipDocumentos.value) {
    alert("Completa las bases de datos de destino.");
    return;
  }

  procesandoTraspaso.value = true;
  porcentaje.value = 0;

  try {
    // 1. Preguntamos al nuevo endpoint de C# cuántos documentos quedan por procesar
    const resPendientes = await axios.get(`${apiBase}/pendientes-pdf`);
    totalInicial.value = resPendientes.data;
    pendientesActuales.value = totalInicial.value;

    if (totalInicial.value === 0) {
      alert("No hay archivos pendientes de procesar.");
      procesandoTraspaso.value = false;
      return;
    }

    // 2. Bucle: Mientras queden archivos, lanza lotes
    while (pendientesActuales.value > 0) {
      const res = await axios.post(`${apiBase}/ejecutar-traspaso-binario`, {
        Ruta: servidorActual.value,
        DbVipPrincipal: dbVipPrincipal.value,
        DbVipDocumentos: dbVipDocumentos.value,
        DbOrigen: dbSeleccionada.value,
        TablaOrigen: tablaSeleccionada.value,
        DbPrincipalOrigen: "DatosResidencia_001_01"
      });

      // Tu C# debe devolver el número de registros procesados en este lote
      const procesados = res.data;
      if (procesados === 0) break; // Seguridad para evitar bucle infinito

      pendientesActuales.value -= procesados;
      porcentaje.value = Math.round(((totalInicial.value - pendientesActuales.value) / totalInicial.value) * 100);
      
      console.log(`Lote completado. Quedan: ${pendientesActuales.value}`);
    }

    alert("✅ Traspaso finalizado con éxito.");
    mostrarModalTraspaso.value = false;
  } catch (e) {
    const mensajeError = e.response?.data?.error || e.message;
    alert(`❌ Error: ${mensajeError}`);
  } finally {
    procesandoTraspaso.value = false;
  }
};

onMounted(async () => {
  await cargarConfiguracionBinaria(); 
  cargarBases();
});
</script>

<template>
  <div class="data-manager">
    <aside class="sidebar">
      <div class="sidebar-header">
        <label>BASE DE DATOS</label>
        <select v-model="dbSeleccionada" @change="cargarTablas" class="db-select">
          <option value="">-- Seleccionar DB --</option>
          <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
        </select>
      </div>
      
      <div class="table-list-container">
        <h3>TABLAS CONFIGURADAS</h3>
        <ul class="table-list">
          <li 
            v-for="t in listaTablas" 
            :key="t" 
            :class="{ active: tablaSeleccionada === t }" 
            @click="seleccionarTabla(t)"
            :title="t"
          >
            <span class="is-priority">📊</span> {{ t }}
          </li>
          
          <li v-if="dbSeleccionada && listaTablas.length === 0" class="empty-msg">
            No hay tablas serializadas para esta base de datos.
          </li>
        </ul>
      </div>
    </aside>

    <main class="data-area">
      <header class="data-header">
        <div class="header-left">
          <h2>Tabla: <span class="highlight">{{ tablaSeleccionada || '---' }}</span></h2>
        </div>

        <div class="header-center" v-if="tablaSeleccionada">
          <button class="btn-traspasar" @click="abrirTraspaso">
            <span class="btn-icon">📂</span> TRASPASAR INFORMACIÓN
          </button>
        </div>

        <div class="header-right" v-if="tablaSeleccionada">
          <div class="pagination-btns">
            <button @click="cargarDatos(paginaActual - 1)" :disabled="paginaActual <= 1 || cargando">◀</button>
            <span class="page-info">Pág. {{ paginaActual }}</span>
            <button @click="cargarDatos(paginaActual + 1)" :disabled="(paginaActual * registrosPorPagina) >= totalRegistros || cargando">▶</button>
          </div>
        </div>
      </header>

      <div class="grid-container">
        <div v-if="cargando" class="loader-overlay">⌛ Consultando...</div>
        <table v-if="datos.length > 0" class="data-table">
          <thead>
            <tr><th v-for="col in columnas" :key="col">{{ col }}</th></tr>
            <tr class="filter-row">
              <th v-for="col in columnas" :key="'f-'+col">
                <input v-model="filtrosColumnas[col]" @keyup.enter="cargarDatos(1)" placeholder="Filtrar..." class="column-filter-input" />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, idx) in datos" :key="idx">
              <td v-for="col in columnas" :key="col">
                <template v-if="detectarTipoContenido(fila[col]) === 'imagen'">
                  <div class="smart-cell">
                    <img :src="`data:image/jpeg;base64,${fila[col]}`" class="mini-img" />
                    <span class="badge b-foto">FOTO</span>
                  </div>
                </template>
                <template v-else-if="detectarTipoContenido(fila[col]) === 'pdf'">
                  <div class="smart-cell">
                    <span class="icon-doc">📕</span>
                    <button class="btn-micro" @click="descargarArchivo(fila[col], 'application/pdf', 'pdf')">PDF</button>
                  </div>
                </template>
                <template v-else-if="detectarTipoContenido(fila[col]) === 'word_doc'">
                  <div class="smart-cell">
                    <span class="icon-doc">📝</span>
                    <button class="btn-micro" @click="descargarArchivo(fila[col], 'application/msword', 'doc')">DOC</button>
                  </div>
                </template>
                <template v-else>
                  <span class="normal-text">{{ fila[col] }}</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </main>

    <div v-if="mostrarModalTraspaso" class="modal-overlay">
      <div class="modal-content">
        <h3>CONFIGURAR DESTINO RESITEVIP</h3>
        
        <div v-if="!procesandoTraspaso" class="m-body">
          <label>B.D. PRINCIPAL</label>
          <select v-model="dbVipPrincipal" class="m-select">
            <option value="">-- Seleccionar --</option>
            <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
          </select>
          <label>B.D. DOCUMENTOS</label>
          <select v-model="dbVipDocumentos" class="m-select">
            <option value="">-- Seleccionar --</option>
            <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
          </select>
        </div>

        <div v-else class="progress-section">
          <div class="progress-info">
            <span>{{ totalInicial - pendientesActuales }} / {{ totalInicial }}</span>
            <span class="perc">{{ porcentaje }}%</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: porcentaje + '%' }"></div>
          </div>
          <p class="progress-label">Traspasando archivos por lotes...</p>
        </div>

        <div class="m-footer">
          <button @click="mostrarModalTraspaso = false" class="btn-m-cancel" :disabled="procesandoTraspaso">CERRAR</button>
          <button @click="ejecutarTraspaso" class="btn-m-confirm" :disabled="procesandoTraspaso">
            {{ procesandoTraspaso ? 'TRASPASANDO...' : 'INICIAR TRASPASO' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ESTILOS ORIGINALES MANTENIDOS */
.data-manager { display: flex; height: 100vh; background: #0b3d4f; color: white; overflow: hidden; font-size: 0.75rem; position: relative; }
.sidebar { width: 240px; background: #072a36; border-right: 1px solid #1a4d5e; display: flex; flex-direction: column; height: 100%; }
.sidebar-header { padding: 12px; border-bottom: 1px solid #1a4d5e; flex-shrink: 0; }
.db-select { width: 100%; background: #051419; color: white; border: 1px solid #1a4d5e; padding: 4px; font-size: 0.75rem; border-radius: 4px; }
.table-list-container { flex: 1; overflow-y: auto; min-height: 0; padding-bottom: 20px; }
.table-list li { padding: 8px 15px; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.03); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block; }
.table-list li.active { background: #1a4d5e; color: #ffd700; border-left: 3px solid #ffd700; }
.is-priority { color: #ffd700; margin-right: 5px; }
.empty-msg { color: #888; font-style: italic; padding: 20px !important; white-space: normal !important; text-align: center; }
.data-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.data-header { padding: 15px 25px; background: #0e313c; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; border-bottom: 2px solid #1a4d5e; }
.header-left h2 { margin: 0; font-size: 1.1rem; }
.highlight { color: #2ecc71; font-weight: bold; }
.btn-traspasar { background: #3498db; border: none; color: white; padding: 12px 35px; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 0.95rem; text-transform: uppercase; display: flex; align-items: center; gap: 12px; box-shadow: 0 4px 15px rgba(52, 152, 219, 0.4); transition: all 0.3s ease; }
.btn-traspasar:hover { background: #2980b9; transform: translateY(-2px); box-shadow: 0 6px 20px rgba(52, 152, 219, 0.6); }
.grid-container { flex: 1; overflow: auto; background: #051419; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th { position: sticky; top: 0; background: #0d2b33; color: #ffd700; padding: 10px; z-index: 10; }
.data-table td { padding: 8px 10px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.mini-img { max-height: 40px; border-radius: 4px; transition: 0.2s; cursor: pointer; }
.mini-img:hover { transform: scale(5); position: relative; z-index: 100; box-shadow: 0 0 20px black; }
.btn-micro { background: #1a4d5e; border: 1px solid #ffd700; color: #ffd700; padding: 2px 6px; border-radius: 4px; cursor: pointer; }
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 500; }
.modal-content { background: #072a36; border: 1px solid #ffd700; padding: 25px; border-radius: 12px; width: 400px; }
.m-select { background: #051419; color: #2ecc71; border: 1px solid #1a4d5e; padding: 8px; border-radius: 4px; outline: none; width: 100%; margin-bottom: 10px; }

/* NUEVOS ESTILOS PARA LA BARRA (INTEGRADOS CON TU DISEÑO) */
.progress-section { margin: 15px 0; }
.progress-info { display: flex; justify-content: space-between; margin-bottom: 5px; color: #ffd700; font-family: monospace; }
.progress-bar-bg { width: 100%; height: 15px; background: #051419; border-radius: 10px; border: 1px solid #1a4d5e; overflow: hidden; }
.progress-bar-fill { height: 100%; background: #2ecc71; transition: width 0.3s ease; }
.progress-label { text-align: center; color: #888; font-size: 0.7rem; margin-top: 5px; }
.btn-m-confirm:disabled { background: #555; cursor: not-allowed; box-shadow: none; }
</style>