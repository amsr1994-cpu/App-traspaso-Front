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

// --- 2. LÓGICA DE CARGA ---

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
          <li 
            v-for="t in listaTablas" 
            :key="t" 
            :class="{ active: tablaSeleccionada === t }" 
            @click="seleccionarTabla(t)"
          >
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
          <button @click="limpiarTodosLosFiltros" class="btn-reset">
            Limpiar Filtros
          </button>
          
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
            <tr>
              <th v-for="col in columnas" :key="col">{{ col }}</th>
            </tr>
            <tr class="filter-row">
              <th v-for="col in columnas" :key="'f-'+col">
                <input 
                  v-model="filtrosColumnas[col]" 
                  @keyup.enter="cargarDatos(1)"
                  placeholder="Filtro..."
                  class="column-filter-input"
                />
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(fila, idx) in datos" :key="idx">
              <td v-for="col in columnas" :key="col">{{ fila[col] }}</td>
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
/* 1. Contenedor principal: altura fija de pantalla */
.data-manager { 
  display: flex; 
  height: 100vh; 
  background: #0b3d4f; 
  color: white; 
  overflow: hidden; 
  font-size: 0.75rem; 
}

/* 2. Sidebar: Forzamos comportamiento de columna */
.sidebar { 
  width: 240px; 
  background: #072a36; 
  border-right: 1px solid #1a4d5e; 
  display: flex; 
  flex-direction: column; 
  height: 100%; 
}

.sidebar-header { padding: 12px; border-bottom: 1px solid #1a4d5e; flex-shrink: 0; }

.db-select { 
  width: 100%; 
  background: #051419; 
  color: white; 
  border: 1px solid #1a4d5e; 
  padding: 4px; 
  font-size: 0.75rem; 
  border-radius: 4px; 
}

/* 3. CLAVE: El contenedor de tablas debe tener scroll propio */
.table-list-container { 
  flex: 1;            /* Ocupa el resto del espacio */
  overflow-y: auto;   /* ACTIVA EL SCROLL */
  min-height: 0;      /* Permite que el flex se encoja para mostrar scroll */
  padding-bottom: 20px;
}

.table-list-container h3 { font-size: 0.65rem; padding: 10px 15px; color: #ffd700; margin: 0; }
.table-list { list-style: none; padding: 0; margin: 0; }
.table-list li { padding: 6px 15px; cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.03); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.table-list li:hover { background: rgba(255,255,255,0.05); }
.table-list li.active { background: #1a4d5e; color: #ffd700; border-left: 3px solid #ffd700; }

/* Área de Datos */
.data-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; }
.data-header { padding: 8px 20px; background: #0e313c; display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #1a4d5e; flex-shrink: 0; }
.highlight { color: #2ecc71; font-weight: bold; }

.controls { display: flex; gap: 12px; align-items: center; }
.btn-reset { background: #1a4d5e; border: 1px solid #e74c3c; color: #e74c3c; padding: 3px 8px; border-radius: 4px; cursor: pointer; font-size: 0.65rem; }

.pagination-btns button { background: #1a4d5e; border: 1px solid #ffd700; color: #ffd700; padding: 2px 8px; border-radius: 4px; cursor: pointer; }
.pagination-btns button:disabled { opacity: 0.3; }

.limit-select { background: #051419; color: #ffd700; border: 1px solid #1a4d5e; font-size: 0.7rem; padding: 2px; border-radius: 4px; }

/* Rejilla y Filtros */
.grid-container { flex: 1; overflow: auto; position: relative; background: #051419; }
.loader-overlay { position: absolute; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.7); display: flex; justify-content: center; align-items: center; z-index: 100; color: #ffd700; }

.data-table { width: 100%; border-collapse: collapse; }
.data-table th { position: sticky; top: 0; background: #0d2b33; color: #ffd700; padding: 8px 12px; text-align: left; font-size: 0.65rem; border-bottom: 2px solid #1a4d5e; z-index: 10; }
.data-table td { padding: 5px 12px; border-bottom: 1px solid rgba(255,255,255,0.05); white-space: nowrap; font-size: 0.7rem; color: #ccc; }

.filter-row th {
  top: 31px; /* Debajo de la cabecera real */
  background: #051419 !important;
}

.column-filter-input {
  width: 100%;
  background: #0b3d4f;
  border: 1px solid #1a4d5e;
  color: #2ecc71;
  font-size: 0.65rem;
  padding: 2px 4px;
  border-radius: 3px;
  outline: none;
}
.empty-msg { padding: 50px; text-align: center; color: #1a4d5e; font-style: italic; }
</style>