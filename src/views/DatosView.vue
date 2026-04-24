<script setup>
import { ref, onMounted, watch, computed } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO REACTIVO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

const listaBBDD = ref([]);           // Listado de bases de datos disponibles
const listaTablas = ref([]);         // Tablas filtradas (solo las permitidas en el .txt)
const datos = ref([]);                // Registros actuales de la tabla seleccionada
const columnas = ref([]);             // Cabeceras de la tabla (en minúsculas para evitar errores)
const tablasConfiguradas = ref([]);   // Listado técnico de tablas que contienen binarios

// --- ESTADO PAGINACIÓN Y FILTROS ---
const dbSeleccionada = ref('');
const tablaSeleccionada = ref('');
const paginaActual = ref(1);
const registrosPorPagina = ref(25);
const totalRegistros = ref(0);
const filtrosColumnas = ref({});      // Diccionario que guarda lo que escribes en los filtros
const cargando = ref(false);

// --- ESTADO MODAL Y MOTOR DE TRASPASO ---
const mostrarModalTraspaso = ref(false);
const dbVipPrincipal = ref('');       // Base de datos de destino (Estructura)
const dbVipDocumentos = ref('');      // Base de datos de destino (Archivos)
const procesandoTraspaso = ref(false);

const totalInicial = ref(0);          // Total de archivos a migrar al inicio
const pendientesActuales = ref(0);    // Archivos que faltan por procesar
const porcentaje = ref(0);            // Cálculo para la barra de progreso (0-100)

// --- 2. MOTOR DE DETECCIÓN DE CONTENIDO ---

/** * Analiza el prefijo Base64 (Magic Numbers) para identificar el tipo de archivo.
 * Esto permite mostrar iconos o imágenes en la tabla automáticamente.
 */
const detectarTipoContenido = (valor) => {
  if (!valor || typeof valor !== 'string' || valor.length < 20) return 'texto';
  const texto = valor.trim();
  if (texto.startsWith('/9j/') || texto.startsWith('iVBORw0KGgo')) return 'imagen';
  if (texto.includes('JVBERi0')) return 'pdf';
  if (texto.startsWith('e1xydGYx')) return 'rtf';
  if (texto.startsWith('0M8R4KGx') || texto.startsWith('UEsDBB')) return 'word_doc';
  return 'texto';
};

/** Descarga el archivo Base64 al disco local del usuario */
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

// --- PROPIEDAD COMPUTADA PARA FILTRAR EL SELECTOR ---
const bbddFiltradas = computed(() => {
  // 1. Obtenemos los nombres de las bases de datos que SÍ tienen tablas en el .txt
  // Como ya guardaste dbBinaria en minúsculas en cargarConfiguracionBinaria, usamos un Set para velocidad.
  const dbsPermitidas = new Set(tablasConfiguradas.value.map(c => c.dbBinaria));

  // 2. Filtramos la lista total de bases de datos
  return listaBBDD.value.filter(db => {
    // Si res.data de las bases de datos son strings (ej: 'BASE1'), lo pasamos a minúsculas
    const nombreAComparar = typeof db === 'string' ? db.toLowerCase() : db.name?.toLowerCase();
    return dbsPermitidas.has(nombreAComparar);
  });
});

// --- 3. LÓGICA DE CARGA DE DATOS ---

/** Lee la configuración para saber qué tablas tienen binarios (según el .txt del backend) */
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
    // Filtramos las tablas: solo mostramos las que están configuradas para migración
    listaTablas.value = res.data.filter(nombreTabla => {
      return tablasConfiguradas.value.some(conf => 
        conf.dbBinaria === dbSeleccionada.value.toLowerCase() &&
        conf.tabla === nombreTabla.toLowerCase()
      );
    });
  } finally { cargando.value = false; }
};

/** * Carga los registros de la tabla aplicando los filtros de columna.
 * Convierte el objeto de filtros en un string "Columna:Valor" compatible con el C#.
 */
const cargarDatos = async (nuevaPagina = 1) => {
  if (!tablaSeleccionada.value) return;
  paginaActual.value = nuevaPagina;
  cargando.value = true;
  try {
    // Convertimos { id: '22' } en "id:22" para que el Backend lo entienda
    const filtrosString = Object.entries(filtrosColumnas.value)
      .filter(([_, val]) => val) 
      .map(([col, val]) => `${col}:${val}`)
      .join(',');

    const url = `${apiBase}/table-data-paged?dbName=${dbSeleccionada.value}&tableName=${tablaSeleccionada.value}&ruta=${servidorActual.value}&page=${paginaActual.value}&pageSize=${registrosPorPagina.value}&filtros=${encodeURIComponent(filtrosString)}`;
    
    const res = await axios.get(url);
    
    // Mapeamos los datos forzando minúsculas en las propiedades para evitar errores visuales
    const itemsRaw = res.data.items || []; 
    datos.value = itemsRaw.map(obj => {
       const nuevoObj = {};
       Object.keys(obj).forEach(key => { nuevoObj[key.toLowerCase()] = obj[key]; });
       return nuevoObj;
    });

    totalRegistros.value = res.data.totalItems || 0;
    if (datos.value.length > 0) columnas.value = Object.keys(datos.value[0]);

  } catch (e) { 
    datos.value = []; 
    console.error("Error al cargar datos:", e);
  } finally { cargando.value = false; }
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

/** Ejecuta la migración en bucles de 100 registros para evitar bloqueos del servidor */
const ejecutarTraspaso = async () => {
  if (!dbVipPrincipal.value || !dbVipDocumentos.value) {
    alert("Completa las bases de datos de destino.");
    return;
  }

  procesandoTraspaso.value = true;
  porcentaje.value = 0;

  try {
    // 1. Consultamos cuántos archivos quedan pendientes por migrar (Status = 0)
    const resPendientes = await axios.get(`${apiBase}/pendientes-pdf?db=${dbSeleccionada.value}&tabla=${tablaSeleccionada.value}`);
    totalInicial.value = resPendientes.data;
    pendientesActuales.value = totalInicial.value;

    if (totalInicial.value === 0) {
      alert("No hay archivos pendientes.");
      procesandoTraspaso.value = false;
      return;
    }

    // 2. Bucle de procesamiento masivo
    while (pendientesActuales.value > 0) {
      const payload = {
        Ruta: servidorActual.value,
        DbVipPrincipal: dbVipPrincipal.value,
        DbVipDocumentos: dbVipDocumentos.value,
        DbOrigen: dbSeleccionada.value,
        TablaOrigen: tablaSeleccionada.value,
        DbPrincipalOrigen: dbSeleccionada.value 
      };

      // Enviamos la orden de traspaso (timeout: 0 permite que el servidor trabaje sin límite de tiempo)
      const res = await axios.post(`${apiBase}/ejecutar-traspaso-binario`, payload, { timeout: 0 });
      const procesadosEnEsteLote = res.data;

      if (procesadosEnEsteLote === 0) break;

      pendientesActuales.value -= procesadosEnEsteLote;
      porcentaje.value = Math.round(((totalInicial.value - pendientesActuales.value) / totalInicial.value) * 100);
    }

    alert("✅ Traspaso finalizado con éxito.");
    mostrarModalTraspaso.value = false;
    cargarDatos(1); // Refrescamos la tabla para ver que ya no hay pendientes
  } catch (e) {
    alert(`❌ Error: ${e.response?.data?.error || e.message}`);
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
        
        <select v-model="dbSeleccionada" @change="cargarTablas" class="db-select">
          <option value="">-- Seleccionar DB --</option>
          <option v-for="db in bbddFiltradas" :key="db" :value="db">{{ db }}</option>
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
                    <img :src="`data:image/jpeg;base64,${fila[col]}`" class="mini-img" @click="descargarArchivo(fila[col], 'image/jpeg', 'jpg')"title="PASE EL RATÓN PARA AMPLIAR" />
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
          <label>B.D. DOCUMENTOS (Destino)</label>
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
/* --- ESTRUCTURA PRINCIPAL (LAYOUT) --- */
.data-manager { 
  display: flex; 
  height: 100vh; 
  background: var(--bg-content); /* Variable para el fondo principal */
  color: var(--text-main);       /* Variable para el texto principal */
  overflow: hidden; 
  font-size: 0.75rem; 
  transition: background 0.3s, color 0.3s; /* Transición suave entre temas */
}

.sidebar { 
  width: 240px; 
  background: var(--bg-sidebar); /* Variable para la sidebar */
  border-right: 1px solid var(--border-ui); /* Variable para bordes */
  display: flex; 
  flex-direction: column; 
}

.sidebar-header { 
  padding: 12px; 
  border-bottom: 1px solid var(--border-ui); 
}

.db-select { 
  width: 100%; 
  background: var(--input-bg); /* Variable para fondos de input */
  color: var(--text-main); 
  border: 1px solid var(--border-ui); 
  padding: 4px; 
  border-radius: 4px; 
  outline: none; 
}

/* Ajuste para que las opciones del select se vean bien en ambos modos */
.db-select option {
  background: var(--bg-sidebar);
  color: var(--text-main);
}

.table-list li { 
  padding: 8px 15px; 
  cursor: pointer; 
  border-bottom: 1px solid var(--border-ui); 
  color: var(--text-muted); /* Texto más suave para items no activos */
}

.table-list li.active { 
  background: var(--hover-ui); /* Resaltado al estar activo */
  color: #ffd700; 
  border-left: 3px solid #ffd700; 
}

.data-area { 
  flex: 1; 
  display: flex; 
  flex-direction: column; 
  overflow: hidden; 
}

.data-header { 
  padding: 15px 25px; 
  background: var(--bg-card); /* Fondo para la cabecera de datos */
  display: grid; 
  grid-template-columns: 1fr auto 1fr; 
  align-items: center; 
  border-bottom: 2px solid var(--border-ui); 
}

.highlight { color: #2ecc71; font-weight: bold; }

.btn-traspasar { 
  background: #2ecc71; 
  border: none; 
  color: white; 
  padding: 12px 35px; 
  border-radius: 8px; 
  cursor: pointer; 
  font-weight: bold; 
}
/* Aseguramos que la columna derecha empuje el contenido al final */
.header-right {
  display: flex;
  justify-content: flex-end; /* Esto lo mueve a la derecha del todo */
  align-items: center;
}

/* Opcional: Dale un poco de espacio a los botones para que no se peguen al borde */
.pagination-btns {
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgba(255, 255, 255, 0.05); /* Un fondo sutil para que parezca un control */
  padding: 5px 10px;
  border-radius: 6px;
}

/* Estilo para los botones de flecha para que se vean más limpios */
.pagination-btns button {
  background: #1a4d5e;
  border: 1px solid #3498db;
  color: white;
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: 0.2s;
}

.pagination-btns button:hover:not(:disabled) {
  background: #3498db;
}

.pagination-btns button:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.grid-container { 
  flex: 1; 
  overflow: auto; 
  background: var(--bg-body); /* Fondo de la zona de la tabla */
  position: relative; 
}

/* --- TABLA Y CELDAS INTELIGENTES --- */
.data-table { width: 100%; border-collapse: collapse; }

.data-table th { 
  position: sticky; 
  top: 0; 
  background: var(--bg-sidebar); /* Fondo de cabeceras de tabla */
  color: #888887; 
  padding: 10px; 
  z-index: 10; 
  border-bottom: 1px solid var(--border-ui);
  text-align: center; 
}

.data-table td { 
  padding: 8px 10px; 
  border-bottom: 1px solid var(--border-ui); 
  text-align: center; 
  vertical-align: middle; 
  color: var(--text-main);
}

.smart-cell { 
  display: flex; 
  flex-direction: column; 
  align-items: center; 
  justify-content: center; 
  gap: 5px; 
  min-height: 70px; 
}

.mini-img { 
  height: 55px; 
  width: auto; 
  object-fit: cover; 
  border-radius: 4px; 
  cursor: pointer; 
  border: 1px solid var(--border-ui);
  transition: transform 0.3s ease-in-out, box-shadow 0.3s ease;
  position: relative;
  z-index: 1;
}

.mini-img:hover { 
  transform: scale(4); 
  z-index: 999; 
  box-shadow: 0 0 25px rgba(0,0,0,0.5); /* Sombra ajustada para que no sea tan negra en claro */
  border: 1px solid #e7e703; 
}

.data-table td {
  overflow: visible !important;
}

.badge { 
  font-size: 0.6rem; 
  padding: 2px 5px; 
  border-radius: 3px; 
  background: #afafae; 
  color: black; 
  font-weight: bold; 
  text-transform: uppercase; 
}

/* --- FILTROS E INPUTS --- */
.column-filter-input { 
  width: 90%; 
  background: var(--input-bg); 
  border: 1px solid var(--border-ui); 
  color: var(--text-main); 
  padding: 4px; 
  font-size: 0.7rem; 
  border-radius: 3px; 
  outline: none; 
}

.column-filter-input:focus { border-color: #ffd700; }

/* --- MODAL Y BARRA DE PROGRESO --- */
.modal-overlay { 
  position: fixed; 
  top: 0; left: 0; 
  width: 100%; height: 100%; 
  background: rgba(0,0,0,0.7); /* Oscurece el fondo siempre */
  display: flex; 
  justify-content: center; 
  align-items: center; 
  z-index: 999; 
}

.modal-content { 
  background: var(--bg-sidebar); /* Fondo del modal dinámico */
  border: 1px solid #ffd700; 
  padding: 30px; 
  border-radius: 12px; 
  width: 500px; 
  box-shadow: 0 0 30px rgba(0,0,0,0.5); 
  color: var(--text-main);
}

.modal-content h3 { 
  color: var(--text-main); 
  margin-bottom: 25px; 
  font-size: 1.1rem; 
  text-transform: uppercase; 
  letter-spacing: 1px; 
}

.m-field { display: flex; flex-direction: column; margin-bottom: 20px; }

.m-field label { 
  color: var(--text-muted); 
  font-size: 0.75rem; 
  margin-bottom: 8px; 
  font-weight: bold; 
}

.m-select { 
  background: var(--input-bg); 
  color: #2ecc71; 
  border: 1px solid var(--border-ui); 
  padding: 10px; 
  border-radius: 4px; 
  width: 100%; 
  font-size: 0.85rem; 
  outline: none; 
}

.m-select option {
  background: var(--bg-sidebar);
  color: var(--text-main);
}

.progress-section { margin: 25px 0; }

.progress-info { display: flex; justify-content: space-between; margin-bottom: 10px; }

.progress-info .count { color: #ffd700; font-family: monospace; font-size: 1.1rem; }

.progress-info .perc { color: #ffd700; font-weight: bold; font-size: 1.1rem; }

.progress-bar-bg { 
  width: 100%; 
  height: 16px; 
  background: var(--input-bg); 
  border-radius: 8px; 
  border: 1px solid var(--border-ui); 
  overflow: hidden; 
}

.progress-bar-fill { 
  height: 100%; 
  background: linear-gradient(90deg, #2ecc71, #27ae60); 
  transition: width 0.4s ease; 
  box-shadow: 0 0 10px rgba(46, 204, 113, 0.5); 
}

.progress-label { 
  text-align: center; 
  color: var(--text-muted); 
  font-size: 0.75rem; 
  margin-top: 15px; 
  font-style: italic; 
}

.m-footer { 
  display: flex; 
  justify-content: flex-end; 
  gap: 15px; 
  margin-top: 30px; 
  border-top: 1px solid var(--border-ui); 
  padding-top: 20px; 
}

.btn-m-cancel { 
  background: transparent; 
  border: 1px solid #e74c3c; 
  color: #e74c3c; 
  padding: 10px 20px; 
  border-radius: 6px; 
  cursor: pointer; 
  font-weight: bold; 
  transition: 0.3s; 
}

.btn-m-cancel:hover { background: #e74c3c; color: white; }

.btn-m-confirm { 
  background: #34495e; 
  border: 1px solid #ffd700; 
  color: white; 
  padding: 10px 25px; 
  border-radius: 6px; 
  cursor: pointer; 
  font-weight: bold; 
  transition: 0.3s; 
}

.btn-m-confirm:hover:not(:disabled) { background: #ffd700; color: black; }

.btn-m-confirm:disabled { opacity: 0.5; cursor: not-allowed; }

/* --- 1. ESTRUCTURA BASE (Elimina el hueco en PC) --- */
.data-manager {
  display: flex !important;
  flex-direction: row !important;
  width: 100% !important;
  height: 100vh !important; /* Forzamos a que use toda la altura de la pantalla */
  gap: 20px;
  padding: 20px;
  box-sizing: border-box;
  align-items: stretch !important; /* ESTA LÍNEA es la que hace que ambos midan lo mismo de alto */
  background: var(--bg-content);
  overflow: hidden; /* Evita scroll doble en toda la web */
}

/* 2. EL PANEL IZQUIERDO (Sidebar) */
.data-manager .sidebar {
  width: 280px;
  flex-shrink: 0;
  background-color: var(--bg-card);
  border-radius: 12px;
  border: 1px solid var(--border-ui);
  padding: 15px;
  display: flex;
  flex-direction: column;
  /* IMPORTANTE: Borra el max-height: 85vh que tenías aquí */
  height: auto !important; 
}

/* 3. EL PANEL DERECHO (Data Area) */
.data-area {
  flex: 1; 
  display: flex;
  flex-direction: column;
  gap: 15px;
  height: auto !important; /* Se estira junto al sidebar */
  min-width: 0;
}

/* Cabecera de la tabla (Paginación y Título) */
.data-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap; /* Para que en móvil los elementos bajen de línea */
  gap: 15px;
  background: var(--bg-card);
  padding: 15px;
  border-radius: 12px;
  border: 1px solid var(--border-ui);
}

/* CONTENEDOR DE LA TABLA (Con Scroll Horizontal) --- */
.grid-container {
  flex: 1;
  background: var(--bg-card);
  border-radius: 12px;
  border: 1px solid var(--border-ui);
  overflow-x: auto; /* Permite scroll lateral si hay muchas columnas */
  position: relative;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9rem;
}

/* Ajuste para las imágenes miniatura */
.mini-img {
  width: 50px;
  height: 50px;
  object-fit: cover;
  border-radius: 4px;
  cursor: zoom-in;
  transition: transform 0.2s;
}
.mini-img:hover { 
  transform: scale(3); 
  z-index: 10; 
  position: relative;
}

/* --- 4. MODAL DE TRASPASO --- */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0,0,0,0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.modal-content {
  background: var(--bg-card);
  width: 90%;
  max-width: 500px;
  padding: 25px;
  border-radius: 15px;
  border: 1px solid var(--border-ui);
}

/* --- 5. DISEÑO MÓVIL (768px) --- */
/* --- VISTA MÓVIL (Data Manager) --- */
@media (max-width: 768px) {
  /* 1. Forzamos que el contenedor sea una columna limpia */
  .data-manager {
    display: flex !important;
    flex-direction: column !important;
    padding-top: 10px !important; /* Espacio para el botón azul de menú */
    gap: 0 !important;
  }

  /* 2. El Sidebar (Lista de Tablas) */
  .data-manager .sidebar {
    width: 100% !important;
    position: relative !important; /* Evita que flote sobre lo de abajo */
    max-height: 200px !important;  /* Altura fija para que no tape todo */
    overflow-y: auto;
    margin-bottom: 20px !important; /* Espacio de seguridad con el editor */
    z-index: 10;
    box-shadow: 0 4px 10px rgba(0,0,0,0.2);
  }

  /* 3. El Área de Datos (Donde está el botón verde y la tabla) */
  .data-area {
    width: 100% !important;
    margin-top: 10px !important;
    position: relative;
    z-index: 5; /* Por debajo del sidebar */
  }

  /* 4. Cabecera (Título y Botón TRASPASAR) */
  .data-header {
    flex-direction: column !important; /* Título arriba, botón abajo */
    align-items: center !important;
    gap: 15px !important;
    padding: 15px !important;
    text-align: center;
  }

  /* Evitamos que el título "Tabla: FotosEnseres" se mezcle */
  .header-left h2 {
    font-size: 1.2rem !important;
    margin-bottom: 5px;
    word-break: break-all; /* Por si el nombre de la tabla es muy largo */
  }

  /* El botón verde de traspaso en móvil */
  .btn-traspasar {
    width: 100% !important;
    padding: 12px !important;
    font-size: 0.9rem !important;
  }

  /* 5. Ajuste de la Tabla de Fotos */
  .grid-container {
    margin-top: 15px;
    overflow-x: auto; /* Scroll lateral para las columnas */
  }

  .data-table {
    min-width: 600px; /* Para que las columnas de datos respiren */
  }
}
</style>