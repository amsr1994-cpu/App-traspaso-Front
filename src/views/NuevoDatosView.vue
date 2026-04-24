<script setup>
import { ref, onMounted, watch, computed } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO REACTIVO ---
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

// --- ESTADO MODAL Y MOTOR DE TRASPASO ---
const mostrarModalTraspaso = ref(false);
const dbVipPrincipal = ref('');       
const dbVipDocumentos = ref('');      
const procesandoTraspaso = ref(false);

const totalInicial = ref(0);          
const pendientesActuales = ref(0);    
const porcentaje = ref(0);            

// --- 2. MOTOR DE DETECCIÓN DE CONTENIDO ---
const detectarTipoContenido = (valor) => {
  if (!valor || typeof valor !== 'string' || valor.length < 20) return 'texto';
  const texto = valor.trim();
  if (texto.startsWith('/9j/') || texto.startsWith('iVBORw0KGgo')) return 'imagen';
  if (texto.includes('JVBERi0')) return 'pdf';
  if (texto.startsWith('e1xydGYx')) return 'rtf';
  if (texto.startsWith('0M8R4KGx') || texto.startsWith('UEsDBB')) return 'word_doc';
  return 'texto';
};

const descargarArchivo = (base64, mime, ext) => {
  try {
    const link = document.createElement("a");
    link.href = `data:${mime};base64,${base64.trim()}`;
    link.download = `Doc_${Date.now()}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    alert("Error al descargar el archivo.");
  }
};

const bbddFiltradas = computed(() => {
  const dbsPermitidas = new Set(tablasConfiguradas.value.map(c => c.dbBinaria));
  return listaBBDD.value.filter(db => {
    const nombreAComparar = typeof db === 'string' ? db.toLowerCase() : db.name?.toLowerCase();
    return dbsPermitidas.has(nombreAComparar);
  });
});

// --- 3. LÓGICA DE CARGA DE DATOS ---
const cargarConfiguracionBinaria = async () => {
  try {
    const res = await axios.get(`${apiBase}/config-tablas-binarias?t=${Date.now()}`);
    tablasConfiguradas.value = res.data.map(linea => {
      const partes = linea.split('|');
      return { dbBinaria: partes[0].toLowerCase(), tabla: partes[1].toLowerCase() };
    });
  } catch (e) { console.error("Error al cargar config binaria."); }
};

const cargarBases = async () => {
  try {
    const res = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
    listaBBDD.value = res.data;
  } catch (e) { console.error("Error cargando bases:", e); }
};

const cargarTablas = async () => {
  if (!dbSeleccionada.value) return;
  cargando.value = true;
  tablaSeleccionada.value = '';
  listaTablas.value = [];
  try {
    const res = await axios.get(`${apiBase}/tables?dbName=${dbSeleccionada.value}&ruta=${servidorActual.value}`);
    listaTablas.value = res.data; 
  } catch (e) { console.error("Error cargando tablas:", e); } finally { cargando.value = false; }
};

const cargarDatos = async (nuevaPagina = 1) => {
  if (!tablaSeleccionada.value) return;
  paginaActual.value = nuevaPagina;
  cargando.value = true;
  try {
    const filtrosString = Object.entries(filtrosColumnas.value)
      .filter(([_, val]) => val) 
      .map(([col, val]) => `${col}:${val}`)
      .join(',');

    const url = `${apiBase}/table-data-paged?dbName=${dbSeleccionada.value}&tableName=${tablaSeleccionada.value}&ruta=${servidorActual.value}&page=${paginaActual.value}&pageSize=${registrosPorPagina.value}&filtros=${encodeURIComponent(filtrosString)}`;
    const res = await axios.get(url);
    const itemsRaw = res.data.items || []; 
    datos.value = itemsRaw.map(obj => {
       const nuevoObj = {};
       Object.keys(obj).forEach(key => { nuevoObj[key.toLowerCase()] = obj[key]; });
       return nuevoObj;
    });
    totalRegistros.value = res.data.totalItems || 0;
    if (datos.value.length > 0) columnas.value = Object.keys(datos.value[0]);
  } catch (e) { datos.value = []; console.error("Error al cargar datos:", e); } finally { cargando.value = false; }
};

const seleccionarTabla = (tablaNombre) => {
  tablaSeleccionada.value = tablaNombre;
  filtrosColumnas.value = {}; 
  cargarDatos(1);
};

// --- 4. MOTOR DE TRASPASO POR LOTES ---
const abrirTraspaso = () => {
  if (!dbSeleccionada.value || !tablaSeleccionada.value) return;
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
    const resPendientes = await axios.get(`${apiBase}/pendientes-pdf?db=${dbSeleccionada.value}&tabla=${tablaSeleccionada.value}`);
    totalInicial.value = resPendientes.data;
    pendientesActuales.value = totalInicial.value;
    if (totalInicial.value === 0) {
      alert("No hay archivos pendientes.");
      procesandoTraspaso.value = false;
      return;
    }
    while (pendientesActuales.value > 0) {
      const payload = {
        Ruta: servidorActual.value,
        DbVipPrincipal: dbVipPrincipal.value,
        DbVipDocumentos: dbVipDocumentos.value,
        DbOrigen: dbSeleccionada.value,
        TablaOrigen: tablaSeleccionada.value,
        DbPrincipalOrigen: dbSeleccionada.value 
      };
      const res = await axios.post(`${apiBase}/ejecutar-traspaso-binario`, payload, { timeout: 0 });
      const procesadosEnEsteLote = res.data;
      if (procesadosEnEsteLote === 0) break;
      pendientesActuales.value -= procesadosEnEsteLote;
      porcentaje.value = Math.round(((totalInicial.value - pendientesActuales.value) / totalInicial.value) * 100);
    }
    alert("✅ Traspaso finalizado con éxito.");
    mostrarModalTraspaso.value = false;
    cargarDatos(1);
  } catch (e) {
    alert(`❌ Error: ${e.response?.data?.error || e.message}`);
  } finally { procesandoTraspaso.value = false; }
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
        <select v-model="dbSeleccionada" @change="cargarTablas" class="db-select">
          <option value="">-- Seleccionar DB --</option>
          <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
        </select>
      </div>
      
      <div class="table-list-container">
        <h3>TABLAS CONFIGURADAS</h3>
        <ul class="table-list scroll-invisible">
          <li 
            v-for="t in listaTablas" 
            :key="t" 
            :class="{ active: tablaSeleccionada === t }" 
            @click="seleccionarTabla(t)"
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

      <div class="grid-container scroll-invisible">
        <div v-if="cargando" class="loader-overlay">⌛ Consultando SQL...</div>
        
        <table v-if="datos.length > 0" class="data-table">
          <thead>
            <tr><th v-for="col in columnas" :key="col">{{ col.toUpperCase() }}</th></tr>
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
                    <img :src="`data:image/jpeg;base64,${fila[col]}`" class="mini-img" @click="descargarArchivo(fila[col], 'image/jpeg', 'jpg')" title="PASE EL RATÓN PARA AMPLIAR" />
                    <span class="badge">FOTO</span>
                  </div>
                </template>
                <template v-else-if="detectarTipoContenido(fila[col]) === 'pdf'">
                  <div class="smart-cell">
                    <span class="icon-doc">📕</span>
                    <button class="btn-micro" @click="descargarArchivo(fila[col], 'application/pdf', 'pdf')">VER PDF</button>
                  </div>
                </template>
                <template v-else>
                  <span class="normal-text">{{ fila[col] }}</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
        
        <div v-if="datos.length === 0 && !cargando && tablaSeleccionada" class="empty-state">
            No hay registros pendientes o los filtros no coinciden.
        </div>
      </div>
    </main>

    <div v-if="mostrarModalTraspaso" class="modal-overlay">
      <div class="modal-content">
        <h3>CONFIGURAR DESTINO RESITEVIP</h3>
        <div v-if="!procesandoTraspaso" class="m-body">
          <label>B.D. PRINCIPAL (Destino)</label>
          <select v-model="dbVipPrincipal" class="m-select">
            <option value="">-- Seleccionar --</option>
            <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
          </select>
          <label style="display:block; margin-top:15px">B.D. DOCUMENTOS (Destino)</label>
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
          <p class="progress-label">Migrando archivos binarios en curso...</p>
        </div>

        <div class="m-footer">
          <button @click="mostrarModalTraspaso = false" class="btn-m-cancel" :disabled="procesandoTraspaso">CANCELAR</button>
          <button @click="ejecutarTraspaso" class="btn-m-confirm" :disabled="procesandoTraspaso">
            {{ procesandoTraspaso ? 'PROCESANDO...' : 'INICIAR TRASPASO' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* --- 1. ESTRUCTURA BASE --- */
.data-manager { 
  display: flex; 
  height: 100vh; 
  width: 100%;
  background: var(--bg-content); 
  color: var(--text-main); 
  overflow: hidden; 
  font-size: 0.75rem; 
  padding: 20px;
  box-sizing: border-box;
  gap: 20px;
}

/* --- 2. SIDEBAR (Izquierda) --- */
.sidebar { 
  width: 280px; 
  flex-shrink: 0;
  background: var(--bg-card); 
  border: 1px solid var(--border-ui); 
  border-radius: 12px;
  display: flex; 
  flex-direction: column; 
  overflow: hidden; /* Importante para que el scroll sea interno */
}

.sidebar-header { 
  padding: 15px; 
  border-bottom: 1px solid var(--border-ui); 
}

.table-list-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.table-list-container h3 {
  padding: 15px 15px 5px 15px;
  font-size: 0.8rem;
  color: var(--text-muted);
}

.table-list { 
  flex: 1;
  overflow-y: auto !important; /* ACTIVA EL SCROLL AQUÍ */
  list-style: none;
  padding: 0;
  margin: 0;
}

.table-list li { 
  padding: 10px 15px; 
  cursor: pointer; 
  border-bottom: 1px solid var(--border-ui); 
  color: var(--text-muted);
  transition: 0.2s;
}

.table-list li:hover { background: var(--hover-ui); }
.table-list li.active { 
  background: var(--hover-ui); 
  color: #ffd700; 
  border-left: 4px solid #ffd700; 
}

/* --- 3. ÁREA DE DATOS (Derecha) --- */
.data-area { 
  flex: 1; 
  display: flex; 
  flex-direction: column; 
  gap: 15px;
  min-width: 0;
}

.data-header { 
  padding: 15px 25px; 
  background: var(--bg-card); 
  display: grid; 
  grid-template-columns: 1fr auto 1fr; 
  align-items: center; 
  border: 1px solid var(--border-ui); 
  border-radius: 12px;
}

.grid-container { 
  flex: 1; 
  overflow: auto !important; 
  background: var(--bg-card); 
  border: 1px solid var(--border-ui);
  border-radius: 12px;
  position: relative; 
}

/* --- 4. TABLA --- */
.data-table { width: 100%; border-collapse: collapse; }
.data-table th { 
  position: sticky; top: 0; 
  background: var(--bg-sidebar); 
  padding: 12px; z-index: 10; 
  border-bottom: 1px solid var(--border-ui);
}
.data-table td { padding: 10px; border-bottom: 1px solid var(--border-ui); text-align: center; }

/* --- 5. BARRAS INVISIBLES --- */
.scroll-invisible {
  scrollbar-width: none; 
  -ms-overflow-style: none;
}
.scroll-invisible::-webkit-scrollbar {
  display: none !important;
}

/* --- ESTILOS COMPLEMENTARIOS --- */
.db-select, .m-select { 
  width: 100%; background: var(--input-bg); color: var(--text-main); 
  border: 1px solid var(--border-ui); padding: 8px; border-radius: 4px; outline: none; 
}

.btn-traspasar { background: #2ecc71; border: none; color: white; padding: 12px 30px; border-radius: 8px; cursor: pointer; font-weight: bold; }
.pagination-btns { display: flex; align-items: center; gap: 10px; }
.pagination-btns button { background: #1a4d5e; border: 1px solid #3498db; color: white; padding: 5px 10px; border-radius: 4px; cursor: pointer; }

.mini-img { 
  height: 50px; width: 50px; object-fit: cover; border-radius: 4px; cursor: zoom-in; transition: 0.2s; 
}
.mini-img:hover { transform: scale(3); z-index: 999; position: relative; box-shadow: 0 0 20px rgba(0,0,0,0.5); }

/* --- MODAL --- */
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 9999; }
.modal-content { background: var(--bg-card); border: 1px solid #ffd700; padding: 30px; border-radius: 15px; width: 500px; }
.progress-bar-bg { width: 100%; height: 16px; background: var(--input-bg); border-radius: 8px; overflow: hidden; margin-top: 10px; }
.progress-bar-fill { height: 100%; background: #2ecc71; transition: width 0.4s; }

/* --- VISTA MÓVIL --- */
@media (max-width: 768px) {
  .data-manager { flex-direction: column; overflow-y: auto; height: auto; }
  .sidebar { width: 100%; height: 250px; }
  .data-header { grid-template-columns: 1fr; gap: 10px; text-align: center; }
  .header-right { justify-content: center; }
  .data-table { min-width: 600px; }
}
</style>