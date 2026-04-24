<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

const listaBBDD = ref([]);           // Listado de bases de datos para los selects
const filasTraspaso = ref([]);       // Mapeo de scripts .sql encontrados
const cargando = ref(false);         // Estado de carga inicial
const procesandoTodo = ref(false);   // Estado durante ejecución masiva de scripts

// --- 2. LÓGICA DE CARGA E INICIALIZACIÓN ---

/**
 * Carga las bases de datos disponibles y sincroniza los scripts .sql
 * con sus asociaciones previas (Origen | Destino).
 */
const inicializarVista = async () => {
  cargando.value = true;
  console.log("🔍 Iniciando carga de datos...");
  
  try {
    // 1. Cargamos las DBs (si falla esto, que no pare lo demás)
    try {
      const resDBs = await axios.get(`${apiBase}/databases?ruta=${servidorActual.value}`);
      listaBBDD.value = resDBs.data;
      console.log("✅ DBs cargadas:", listaBBDD.value.length);
    } catch (e) { console.error("❌ Fallaron las DBs:", e.message); }

    // 2. Cargamos los archivos SQL (INDIVIDUALMENTE para que no falle el equipo)
    const resFiles = await axios.get(`${apiBase}?t=${Date.now()}`);
    console.log("✅ Archivos recibidos:", resFiles.data);

    // 3. Cargamos las asociaciones (Si este falla, el .map de abajo usará valores vacíos)
    let asociaciones = [];
    try {
      const resAsoc = await axios.get(`${apiBase}/asociaciones?t=${Date.now()}`);
      asociaciones = resAsoc.data;
      console.log("✅ Asociaciones cargadas");
    } catch (e) { console.warn("⚠️ No hay asociaciones previas o el endpoint falló."); }

    // 4. Llenamos la tabla
    filasTraspaso.value = resFiles.data.map(archivo => {
      const lineaAsoc = asociaciones.find(linea => linea.startsWith(archivo + '|'));
      let origen = '', destino = '';
      
      if (lineaAsoc) {
        const partes = lineaAsoc.split('|');
        origen = partes[1] || '';
        destino = partes[2] || '';
      }
      
      return {
        consulta: archivo,
        origen: origen,
        destino: destino,
        ejecutada: '',
        filasAfectadas: '-',
        resultado: 'Pendiente', 
        exito: null,
        cargandoFila: false  
      };
    });

  } catch (error) {
    console.error("❌ ERROR CRÍTICO EN VUE:", error);
  } finally {
    cargando.value = false;
  }
};

// --- 3. MOTORES DE EJECUCIÓN ---

/**
 * Guarda las asociaciones Origen/Destino automáticamente al cambiar un select.
 */
const guardarConfiguracionAutomatica = async () => {
  try {
    const payload = filasTraspaso.value.map(f => `${f.consulta}|${f.origen}|${f.destino}`);
    await axios.post(`${apiBase}/asociaciones`, payload);
  } catch (error) {
    console.error("Error al autoguardar configuración:", error);
  }
};

/**
 * Ejecuta un script individual reemplazando {Origen} y {Destino} en el SQL.
 */
const lanzarTraspasoIndividual = async (fila) => {
  if (!fila.origen || !fila.destino) return;

  const timeoutSQL = localStorage.getItem('config_timeout_sql') || 30;
  fila.cargandoFila = true;
  fila.resultado = "Ejecutando...";
  fila.exito = null;

  try {
    const payload = {
      Nombre: fila.consulta,
      Ruta: servidorActual.value,
      Timeout: Number(timeoutSQL),
      Origen: fila.origen,
      Destino: fila.destino,
      // Campos extra para el motor
      DbOrigen: fila.origen,
      DbPrincipalOrigen: fila.origen,
      DbVipPrincipal: fila.destino,
      DbVipDocumentos: fila.destino + "DOC",
      TablaOrigen: "Residentes", 
      ColumnaId: "Id",
      ColumnaArchivo: "Ninguno"
    };

    const res = await axios.post(`${apiBase}/ejecutar-traspaso`, payload);

    fila.ejecutada = new Date().toLocaleTimeString();
    fila.filasAfectadas = res.data.filasAfectadas || 0;
    fila.resultado = "Éxito";
    fila.exito = true;
  } catch (error) {
    console.error("❌ Fallo en el motor:", error.response?.data);
    fila.resultado = "Error";
    fila.exito = false;
  } finally {
    fila.cargandoFila = false;
  }
};

/**
 * Recorre todos los scripts configurados y los ejecuta uno tras otro.
 */
const ejecutarTodo = async () => {
  if (!confirm("¿Deseas iniciar el proceso masivo de scripts SQL?")) return;
  
  procesandoTodo.value = true;
  for (const fila of filasTraspaso.value) {
    if (fila.origen && fila.destino && fila.exito !== true) {
      await lanzarTraspasoIndividual(fila);
    }
  }
  procesandoTodo.value = false;
  alert("✅ Plan de ejecución de scripts finalizado.");
};

onMounted(inicializarVista);
</script>

<template>
  <div class="scroll-activo">
    <div class="view-header">
      <div>
        <h1 class="title">GESTIÓN DE TRASPASOS</h1>
        <p class="servidor-tag">Servidor SQL: {{ servidorActual }}</p>
      </div>
      <div class="header-actions">
        <button 
          class="btn-pilla btn-orange" 
          @click="ejecutarTodo" 
          :disabled="cargando || procesandoTodo || filasTraspaso.length === 0"
        >
          <span v-if="!procesandoTodo">🚀 EJECUTAR PLAN MASIVO (SCRIPTS)</span>
          <span v-else>⏳ PROCESANDO SCRIPTS...</span>
        </button>
      </div>
    </div>

    <div class="table-card">
      <table class="ams-table-traspaso">
        <thead>
          <tr>
            <th>SCRIPT (.sql)</th>
            <th>BBDD ORIGEN</th>
            <th>BBDD DESTINO</th>
            <th class="text-center">ÚLTIMA EJECUCIÓN</th>
            <th class="text-center">FILAS AFECTADAS</th>
            <th>ESTADO</th>
            <th class="text-center">ACCIÓN</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="cargando">
             <td colspan="7" class="text-center" style="padding: 50px;">Cargando archivos del servidor...</td>
          </tr>

          <tr v-for="fila in filasTraspaso" :key="fila.consulta">
            <td class="col-filename">{{ fila.consulta }}</td>
            
            <td>
              <select v-model="fila.origen" class="table-select" @change="guardarConfiguracionAutomatica" :disabled="procesandoTodo">
                <option value="">-- Seleccionar --</option>
                <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
              </select>
            </td>

            <td>
              <select v-model="fila.destino" class="table-select" @change="guardarConfiguracionAutomatica" :disabled="procesandoTodo">
                <option value="">-- Seleccionar --</option>
                <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
              </select>
            </td>

            <td class="text-center time-cell">{{ fila.ejecutada || '---' }}</td>
            <td class="text-center bold">{{ fila.filasAfectadas }}</td>
            
            <td :class="['status-cell', { 'text-success': fila.exito === true, 'text-error': fila.exito === false }]">
              {{ fila.resultado }}
            </td>

            <td class="text-center">
              <button 
                class="btn-play" 
                @click="lanzarTraspasoIndividual(fila)"
                :disabled="fila.cargandoFila || procesandoTodo || !fila.origen || !fila.destino"
              >
                {{ fila.cargandoFila ? '⏳' : '▶️' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="filasTraspaso.length === 0 && !cargando" class="empty-state">
        No se han detectado scripts SQL en la carpeta del servidor.
      </div>
    </div>
  </div>
</template>

<style scoped>
/* --- ACTUALIZACIÓN PARA MODO CLARO ---
   Sustituimos colores HEX por las variables globales de App.vue
*/

.traspaso-page { 
  padding: 40px; 
  background-color: var(--bg-body); /* Adaptable: #0b3d4f / #f0f2f5 */
  min-height: 100vh; 
  transition: background-color 0.3s ease;
}

.scroll-activo {
  flex: 1;
  height: 100%;
  overflow-y: auto !important; /* Permite el movimiento vertical */
  overflow-x: hidden;
  padding: 20px; /* Un poco de aire para que no pegue al borde */
}

.view-header { 
  display: flex; 
  justify-content: space-between; 
  align-items: flex-end; 
  margin-bottom: 30px; 
}

.servidor-tag { 
  color: #2ecc71; /* El verde esmeralda se lee bien en ambos */
  font-size: 0.8rem; 
  margin: 5px 0 0; 
}

.title { 
  color: var(--text-main); /* Adaptable: Blanco / Gris oscuro */
  margin: 0; 
  font-weight: 300; 
  letter-spacing: 2px; 
}

.header-actions { display: flex; gap: 15px; }

.btn-pilla { 
  border: none; 
  padding: 12px 28px; 
  border-radius: 8px; 
  color: white; 
  font-weight: bold; 
  cursor: pointer; 
  transition: 0.3s; 
  font-size: 0.75rem; 
}

/* El naranja lo mantenemos como color de acción principal */
.btn-orange { 
  background: #2ecc71; 
  box-shadow: 0 4px 15px rgba(243, 156, 18, 0.2); 
}

.btn-pilla:disabled { opacity: 0.3; cursor: not-allowed; }

/* Tarjeta contenedora de la tabla */
.table-card { 
  background: var(--bg-card); /* Adaptable: Azul petróleo / Blanco puro */
  border-radius: 12px; 
  border: 1px solid var(--border-ui); 
  overflow: hidden; 
  box-shadow: 0 10px 30px rgba(0,0,0,0.2); /* Sombra suavizada */
  transition: background-color 0.3s;
}

.ams-table-traspaso { 
  width: 100%; 
  border-collapse: collapse; 
  color: var(--text-main); 
}

/* Cabecera de la tabla */
.ams-table-traspaso th { 
  background: var(--hover-ui); /* Usamos el color de hover para resaltar el header */
  color: #807f7f; /* El dorado corporativo queda genial en ambos modos */
  padding: 15px; 
  text-align: left; 
  font-size: 0.7rem; 
  border-bottom: 2px solid var(--border-ui); 
}

.ams-table-traspaso td { 
  padding: 12px 15px; 
  border-bottom: 1px solid var(--border-ui); 
}

.col-filename { 
  color: #2ecc71; 
  font-family: 'Consolas', monospace; 
  font-weight: bold; 
}

/* Los selectores dentro de la tabla */
.table-select { 
  background: var(--input-bg); /* Adaptable: Casi negro / Blanco grisáceo */
  color: var(--text-main); 
  border: 1px solid var(--border-ui); 
  padding: 8px; 
  border-radius: 5px; 
  width: 100%; 
  font-size: 0.75rem; 
  outline: none; 
  transition: background 0.3s, border-color 0.3s;
}

.table-select:focus { border-color: #f39c12; }

/* El botón circular de play */
.btn-play { 
  background: var(--input-bg); 
  border: 1px solid #3498db; 
  border-radius: 50%; 
  width: 35px; 
  height: 35px; 
  cursor: pointer; 
  color: var(--text-main); 
  transition: 0.2s; 
}

.btn-play:hover:not(:disabled) { 
  background: #3498db; 
  color: white;
}

/* Estados */
.text-success { color: #2ecc71; font-weight: bold; }
.text-error { color: #e74c3c; font-weight: bold; }

.empty-state { 
  padding: 40px; 
  text-align: center; 
  color: var(--text-muted); 
  font-style: italic; 
}
/* --- 1. ESTRUCTURA GLOBAL (Adiós al hueco en PC) --- */
.traspaso-page {
  width: 100% !important;
  max-width: 100% !important;
  margin: 0 !important;
  padding: 20px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* --- 2. CABECERA (Título + Botón Masivo) --- */
.view-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: var(--bg-card);
  padding: 20px;
  border-radius: 12px;
  border: 1px solid var(--border-ui);
}

.title {
  margin: 0;
  font-size: 1.8rem;
  letter-spacing: 1px;
  color: var(--text-main);
}

.servidor-tag {
  color: #2ecc71; /* Verde esmeralda para el servidor */
  font-family: monospace;
  margin: 5px 0 0 0;
}

/* --- 3. LA TARJETA DE LA TABLA (Rellena todo el espacio) --- */
.table-card {
  flex: 1; /* Esto obliga a la tabla a usar todo el ancho disponible */
  background-color: var(--bg-card);
  border-radius: 12px;
  border: 1px solid var(--border-ui);
  padding: 10px;
  overflow: hidden; /* Evita que la sombra se corte */
}

.ams-table-traspaso {
  width: 100%;
  border-collapse: collapse;
  color: var(--text-main);
}

/* Estilo de los Selectores dentro de la tabla */
.table-select {
  width: 100%;
  padding: 8px;
  background: #1a202c;
  color: white;
  border: 1px solid #4a5568;
  border-radius: 6px;
  font-size: 0.85rem;
  cursor: pointer;
}

/* --- 4. DISEÑO RESPONSIVE (Móvil 768px) --- */
@media (max-width: 768px) {
  .traspaso-page {
    padding: 10px !important;
    padding-top: 10px !important; /* Espacio para el botón de menú azul */
  }

  .view-header {
    flex-direction: column;
    text-align: center;
    gap: 15px;
  }

  .btn-orange {
    width: 100%; /* Botón masivo grande en móvil */
    padding: 15px !important;
  }

  /* LA TABLA MÁGICA: Permitimos scroll lateral para no aplastar los datos */
  .table-card {
    overflow-x: auto; /* Habilita el desplazamiento horizontal */
    display: block;
    -webkit-overflow-scrolling: touch;
  }

  .ams-table-traspaso {
    min-width: 900px; /* Forzamos un ancho mínimo para que las 7 columnas respiren */
  }

  .col-filename {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .time-cell {
    font-size: 0.75rem;
  }
}
/* --- CORRECCIÓN PARA SELECTORES EN MODO CLARO --- */

/* 1. Detectamos si el body tiene la clase 'light-mode' */
.light-mode select, 
.light-mode .db-select, 
.light-mode .table-select, 
.light-mode .m-select,
.light-mode .theme-select {
  background-color: #ffffff !important; /* Fondo blanco */
  color: #1a202c !important;           /* Texto oscuro */
  border: 1px solid #cbd5e0 !important; /* Borde gris clarito */
}

/* 2. Ajuste para las opciones dentro del desplegable */
.light-mode select option {
  background-color: #ffffff;
  color: #1a202c;
}

/* 3. Si usas inputs de texto que también se ven negros */
.light-mode input.filename-input,
.light-mode .column-filter-input {
  background-color: #ffffff !important;
  color: #1a202c !important;
  border: 1px solid #cbd5e0 !important;
}
</style>