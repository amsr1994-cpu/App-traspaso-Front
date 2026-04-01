<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

const listaBBDD = ref([]);
const listaTablas = ref([]);
const datos = ref([]);
const columnas = ref([]);

// --- ESTADO PAGINACIÓN Y FILTROS ---
const dbSeleccionada = ref('');
const tablaSeleccionada = ref('');
const paginaActual = ref(1);
const registrosPorPagina = ref(25);
const totalRegistros = ref(0);

// Objeto para almacenar filtros por cada columna { "Nombre": "Juan" }
const filtrosColumnas = ref({}); 
const cargando = ref(false);

// --- 2. MOTOR DE DETECCIÓN Y ACCIONES ---

/**
 * Detecta si un valor Base64 corresponde a una Imagen (JPEG/PNG).
 */
const esImagenBase64 = (valor) => {
  if (typeof valor !== 'string') return false;
  // Cabezales: /9j/ es JPEG, iVBORw0KGgo es PNG
  return valor.startsWith('/9j/') || valor.startsWith('iVBORw0KGgo');
};

/**
 * Detecta si un valor Base64 corresponde a un PDF (Empieza por JVBERi0).
 */
const esPdfBase64 = (valor) => {
  if (typeof valor !== 'string') return false;
  return valor.startsWith('JVBERi0');
};

/**
 * MEJORA: Función para descargar el archivo PDF desde el navegador.
 * Crea un enlace temporal con el contenido binario para forzar la descarga.
 */
const descargarPDF = (base64) => {
  try {
    const link = document.createElement('a');
    // Creamos una URL de datos indicando que es application/pdf
    link.href = `data:application/pdf;base64,${base64}`;
    // Sugerimos un nombre para el archivo descargado
    link.download = `Documento_${Date.now()}.pdf`;
    // Simulamos un clic para lanzar la descarga
    link.click();
  } catch (e) {
    console.error("Error al descargar PDF:", e);
    alert("Error al intentar descargar el documento PDF.");
  }
};

// --- 3. LÓGICA DE CARGA (API) ---

const cargarBases = async () => {
  try {
    const res = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
    listaBBDD.value = res.data;
  } catch (e) { console.error("Error cargando DBs", e); }
};

const cargarTablas = async () => {
  if (!dbSeleccionada.value) return;
  cargando.value = true;
  tablaSeleccionada.value = '';
  listaTablas.value = [];
  try {
    const res = await axios.get(`${apiBase}/tables?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
    listaTablas.value = res.data;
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
  } catch (e) {
    console.error("Error al cargar datos", e);
    datos.value = [];
  } finally { cargando.value = false; }
};

const seleccionarTabla = (tabla) => {
  tablaSeleccionada.value = tabla;
  filtrosColumnas.value = {}; 
  columnas.value = [];       
  cargarDatos(1);
};

const limpiarTodosLosFiltros = () => {
  filtrosColumnas.value = {};
  cargarDatos(1);
};

onMounted(cargarBases);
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
        <h3>TABLAS</h3>
        <ul class="table-list">
          <li v-for="t in listaTablas" :key="t" :class="{ active: tablaSeleccionada === t }" @click="seleccionarTabla(t)">
            📊 {{ t }}
          </li>
        </ul>
      </div>
    </aside>

    <main class="data-area">
      <header class="data-header">
        <div class="header-info">
          <h2>Tabla: <span class="highlight">{{ tablaSeleccionada || '---' }}</span></h2>
          <span class="total-count" v-if="totalRegistros">({{ totalRegistros }} registros)</span>
        </div>

        <div class="controls" v-if="tablaSeleccionada">
          <button @click="limpiarTodosLosFiltros" class="btn-reset">Limpiar Filtros</button>
          <div class="pagination-btns">
            <button @click="cargarDatos(paginaActual - 1)" :disabled="paginaActual <= 1 || cargando">◀</button>
            <span class="page-info">Pág. {{ paginaActual }}</span>
            <button @click="cargarDatos(paginaActual + 1)" :disabled="(paginaActual * registrosPorPagina) >= totalRegistros || cargando">▶</button>
          </div>
          <select v-model="registrosPorPagina" @change="cargarDatos(1)" class="limit-select">
            <option :value="25">25 filas</option>
            <option :value="50">50 filas</option>
            <option :value="100">100 filas</option>
          </select>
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
                
                <template v-if="esImagenBase64(fila[col])">
                  <div class="smart-cell">
                    <img :src="`data:image/jpeg;base64,${fila[col]}`" class="mini-img" title="Pasa el ratón para ampliar" />
                    <span class="badge b-foto">FOTO</span>
                  </div>
                </template>
                
                <template v-else-if="esPdfBase64(fila[col])">
                  <div class="smart-cell pdf-bg">
                    <span class="icon-doc">📕</span>
                    <button class="btn-action btn-download-pdf" @click="descargarPDF(fila[col])">
                      DESCARGAR PDF
                    </button>
                    <span class="badge b-pdf">PDF</span>
                  </div>
                </template>
                
                <template v-else>
                  <span class="normal-text">{{ fila[col] }}</span>
                </template>

              </td>
            </tr>
          </tbody>
        </table>

        <div v-else-if="!cargando" class="empty-msg">
          {{ tablaSeleccionada ? 'No hay registros.' : 'Selecciona una tabla.' }}
        </div>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Estilos Base heredados */
.data-manager { display: flex; height: 100vh; background: #0b3d4f; color: white; overflow: hidden; font-size: 0.75rem; }
.sidebar { width: 240px; background: #072a36; border-right: 1px solid #1a4d5e; display: flex; flex-direction: column; height: 100%; }
.sidebar-header { padding: 12px; border-bottom: 1px solid #1a4d5e; flex-shrink: 0; }
.db-select { width: 100%; background: #051419; color: white; border: 1px solid #1a4d5e; padding: 4px; font-size: 0.75rem; border-radius: 4px; }
.table-list-container { flex: 1; overflow-y: auto; min-height: 0; padding-bottom: 20px; }
.table-list li { padding: 6px 15px; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.03); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: 0.2s; }
.table-list li:hover { background: rgba(255,255,255,0.05); color: #ffd700; }
.table-list li.active { background: #1a4d5e; color: #ffd700; border-left: 3px solid #ffd700; }

.data-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.data-header { padding: 8px 20px; background: #0e313c; display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1a4d5e; flex-shrink: 0; }
.highlight { color: #2ecc71; font-weight: bold; }

.controls { display: flex; gap: 12px; align-items: center; }
.btn-reset { background: #1a4d5e; border: 1px solid #e74c3c; color: #e74c3c; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-size: 0.65rem; }
.pagination-btns button { background: #1a4d5e; border: 1px solid #ffd700; color: #ffd700; padding: 2px 8px; border-radius: 4px; cursor: pointer; }
.pagination-btns button:disabled { opacity: 0.3; cursor: not-allowed; }
.limit-select { background: #051419; color: #ffd700; border: 1px solid #1a4d5e; font-size: 0.7rem; padding: 2px; border-radius: 4px; }

/* Tabla y Filtros sticky */
.grid-container { flex: 1; overflow: auto; position: relative; background: #051419; }
.loader-overlay { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.7); display: flex; justify-content: center; align-items: center; z-index: 100; color: #ffd700; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th { position: sticky; top: 0; background: #0d2b33; color: #ffd700; padding: 8px 12px; text-align: left; font-size: 0.65rem; border-bottom: 2px solid #1a4d5e; z-index: 10; }
.data-table td { padding: 5px 12px; border-bottom: 1px solid rgba(255,255,255,0.05); white-space: nowrap; font-size: 0.7rem; color: #ccc; }

.filter-row th { top: 31px; background: #051419 !important; }
.column-filter-input { width: 100%; background: #0b3d4f; border: 1px solid #1a4d5e; color: #2ecc71; font-size: 0.65rem; padding: 2px 4px; border-radius: 3px; outline: none; }

/* --- NUEVOS ESTILOS PARA EL VISOR INTELIGENTE Y BINARIOS --- */
.smart-cell { display: flex; align-items: center; gap: 8px; min-width: 150px; }

/* MEJORA VISUAL: EFECTO ZOOM EN HOVER DE IMAGENES */
.mini-img { 
  max-height: 40px; /* Altura compacta en la tabla */
  width: auto; 
  border-radius: 4px; 
  border: 1px solid #1a4d5e;
  cursor: pointer;
  /* Transición suave para el efecto zoom */
  transition: transform 0.2s ease-in-out; 
}

/* Efecto al pasar el ratón por encima */
.mini-img:hover { 
  transform: scale(4); /* Ampliamos 4 veces su tamaño original */
  z-index: 50;         /* Nos aseguramos de que aparezca por encima de otras celdas */
  position: relative;  /* Necesario para que funcione z-index */
}

/* Estilos para PDF y Botones */
.pdf-bg { 
  background: rgba(231, 76, 60, 0.05); /* Tono rojizo suave de PDF */
  border-radius: 4px; 
  padding: 2px 6px; 
}

.btn-action {
  border: none;
  border-radius: 3px;
  font-size: 0.6rem;
  font-weight: bold;
  cursor: pointer;
  padding: 2px 8px;
  text-transform: uppercase;
  transition: 0.2s;
}

.btn-download-pdf {
  background: #e74c3c; /* Rojo PDF corporativo */
  color: white;
}
.btn-download-pdf:hover {
  background: white;
  color: #e74c3c;
}

/* Badges e Iconos */
.badge { font-size: 0.5rem; padding: 1px 4px; border-radius: 3px; font-weight: bold; margin-left: auto; }
.b-foto { background: #ffd700; color: #0b3d4f; }
.b-pdf { background: #e74c3c; color: white; }

.icon-doc { font-size: 1.1rem; }
.normal-text { display: block; max-width: 400px; overflow: hidden; text-overflow: ellipsis; }

.empty-msg { padding: 50px; text-align: center; color: #1a4d5e; font-style: italic; }
</style>