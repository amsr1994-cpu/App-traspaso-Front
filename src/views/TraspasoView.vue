<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';

const listaBBDD = ref([]);           // Listado de bases de datos dinámico
const filasTraspaso = ref([]);       // Datos de la tabla de scripts
const cargando = ref(false);         // Estado de carga inicial
const procesandoTodo = ref(false);   // Estado durante ejecución masiva
const mensajeError = ref('');        // Errores de API
const servidorActual = ref(localStorage.getItem('config_ruta_sql') || 'localhost');

// --- 2. LÓGICA DE CARGA E INICIALIZACIÓN ---

const inicializarVista = async () => {
  cargando.value = true;
  mensajeError.value = '';
  
  const servidorConfigurado = localStorage.getItem('config_ruta_sql') || "localhost";

  try {
    // A. Obtener bases de datos del servidor SQL
    const resDBs = await axios.get(`${apiBase}/databases?ruta=${servidorConfigurado}`);
    listaBBDD.value = resDBs.data;

    // B. Obtener nombres de archivos .sql
    const resFiles = await axios.get(`${apiBase}?t=${Date.now()}`);
    const nombresArchivos = resFiles.data;

    // C. Obtener el mapa de asociaciones persistidas
    const resAsoc = await axios.get(`${apiBase}/asociaciones?t=${Date.now()}`);
    const asociacionesRaw = resAsoc.data;

    // D. Construir el modelo de filas
    filasTraspaso.value = nombresArchivos.map(archivo => {
      const lineaAsoc = asociacionesRaw.find(linea => linea.startsWith(archivo + '|'));
      let origen = '';
      let destino = '';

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
    console.error("Error inicializando:", error);
    mensajeError.value = "Error al conectar con la API.";
  } finally {
    cargando.value = false;
  }
};

// --- 3. MOTORES DE EJECUCIÓN Y GUARDADO ---

/**
 * ¡NUEVA LÓGICA!: Guarda las asociaciones automáticamente.
 * Se dispara cada vez que cambias un selector en la tabla.
 */
const guardarConfiguracionAutomatica = async () => {
  try {
    const payload = filasTraspaso.value.map(f => `${f.consulta}|${f.origen}|${f.destino}`);
    await axios.post(`${apiBase}/asociaciones`, payload);
    console.log("✅ Asociación autoguardada en el servidor.");
  } catch (error) {
    console.error("❌ Error al autoguardar:", error);
    // No usamos alert para no molestar, pero lo logueamos o mostramos en banner si es crítico
  }
};

const lanzarTraspasoIndividual = async (fila) => {
  if (!fila.origen || !fila.destino) {
    fila.resultado = "Faltan BBDD";
    return;
  }

  const servidorSQL = localStorage.getItem('config_ruta_sql') || "localhost";
  const timeoutSQL = localStorage.getItem('config_timeout_sql') || 30;

  fila.cargandoFila = true;
  fila.resultado = "Ejecutando...";
  fila.exito = null;

  try {
    const payload = {
      nombre: fila.consulta,
      origen: fila.origen,
      destino: fila.destino,
      ruta: servidorSQL,
      timeout: Number(timeoutSQL)
    };

    const res = await axios.post(`${apiBase}/ejecutar-traspaso`, payload);

    fila.ejecutada = new Date().toLocaleTimeString();
    fila.filasAfectadas = res.data.filasAfectadas;
    fila.resultado = "Éxito";
    fila.exito = true;

  } catch (error) {
    fila.ejecutada = new Date().toLocaleTimeString();
    fila.filasAfectadas = 0;
    fila.resultado = error.response?.data || "Error de Conexión";
    fila.exito = false;
  } finally {
    fila.cargandoFila = false;
  }
};

const ejecutarTodo = async () => {
  if (!confirm("¿Deseas iniciar el proceso masivo?")) return;

  procesandoTodo.value = true;
  for (const fila of filasTraspaso.value) {
    if (fila.origen && fila.destino) {
      await lanzarTraspasoIndividual(fila);
      await new Promise(r => setTimeout(r, 200));
    }
  }
  procesandoTodo.value = false;
  alert("✅ Plan de traspaso masivo finalizado.");
};

onMounted(inicializarVista);
</script>

<template>
  <div class="traspaso-page">
    <div class="view-header">
      <div>
        <h1 class="title">GESTIÓN DE TRASPASOS</h1>
        <p style="color: #2ecc71; font-size: 0.8rem;">Servidor SQL: {{ servidorActual }}</p>
      </div>
      <div class="header-actions">
        <button 
          class="btn-pilla btn-orange" 
          @click="ejecutarTodo" 
          :disabled="cargando || procesandoTodo || filasTraspaso.length === 0"
        >
          <span v-if="!procesandoTodo">🚀 EJECUTAR PLAN MASIVO</span>
          <span v-else>⏳ PROCESANDO...</span>
        </button>
      </div>
    </div>

    <div class="table-card">
      <div v-if="mensajeError" class="error-banner">{{ mensajeError }}</div>
      
      <table class="ams-table-traspaso">
        <thead>
          <tr>
            <th>CONSULTA (Script)</th>
            <th>BBDD ORIGEN</th>
            <th>BBDD DESTINO</th>
            <th class="text-center">EJECUTADA</th>
            <th class="text-center">FILAS</th>
            <th>RESULTADO</th>
            <th class="text-center">ACCIONES</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="fila in filasTraspaso" :key="fila.consulta">
            <td class="col-filename">{{ fila.consulta }}</td>

            <td>
              <select 
                v-model="fila.origen" 
                class="table-select orange-focus" 
                :disabled="fila.cargandoFila || procesandoTodo"
                @change="guardarConfiguracionAutomatica"
              >
                <option value="">-- Origen --</option>
                <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
              </select>
            </td>

            <td>
              <select 
                v-model="fila.destino" 
                class="table-select green-focus" 
                :disabled="fila.cargandoFila || procesandoTodo"
                @change="guardarConfiguracionAutomatica"
              >
                <option value="">-- Destino --</option>
                <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
              </select>
            </td>

            <td class="text-center time-cell">{{ fila.ejecutada || '---' }}</td>
            <td class="text-center bold">{{ fila.filasAfectadas }}</td>
            
            <td :class="['status-cell', { 'text-success': fila.exito === true, 'text-error': fila.exito === false, 'text-process': fila.cargandoFila }]">
              {{ fila.resultado }}
            </td>

            <td class="text-center">
              <button 
                class="btn-play" 
                @click="lanzarTraspasoIndividual(fila)"
                :disabled="fila.cargandoFila || procesandoTodo || !fila.origen || !fila.destino"
              >
                <span v-if="!fila.cargandoFila">▶️</span>
                <span v-else class="spinner">⏳</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <div v-if="filasTraspaso.length === 0 && !cargando" class="empty-state">
        No se encontraron archivos .sql en el servidor.
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Estilos originales mantenidos */
.traspaso-page { padding: 40px; background-color: #0b3d4f; min-height: 100vh; font-family: 'Segoe UI', sans-serif; }
.view-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 30px; }
.header-actions { display: flex; gap: 15px; }
.title { color: white; margin: 0; letter-spacing: 2px; font-weight: 300; }
.btn-pilla { border: none; padding: 12px 28px; border-radius: 30px; color: white; font-weight: bold; cursor: pointer; transition: 0.3s; }
.btn-orange { background: #f39c12; box-shadow: 0 4px 15px rgba(243, 156, 18, 0.2); }
.btn-pilla:disabled { opacity: 0.3; cursor: not-allowed; }
.table-card { background: #072a36; border-radius: 12px; border: 1px solid #1a4d5e; box-shadow: 0 10px 30px rgba(0,0,0,0.4); overflow: hidden; }
.ams-table-traspaso { width: 100%; border-collapse: collapse; color: #e0e0e0; }
.ams-table-traspaso th { background: #0e313c; color: #ffd700; padding: 15px; text-align: left; font-size: 0.7rem; text-transform: uppercase; border-bottom: 2px solid #1a4d5e; }
.ams-table-traspaso td { padding: 12px 15px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.col-filename { font-family: 'Consolas', monospace; color: #2ecc71; font-weight: bold; font-size: 0.9rem; }
.text-success { color: #2ecc71; font-weight: bold; }
.text-error { color: #e74c3c; font-weight: bold; }
.table-select { background: #051419; color: white; border: 1px solid #1a4d5e; padding: 8px; border-radius: 5px; width: 100%; }
.btn-play { background: #1a4d5e; border: 1px solid #007bff; border-radius: 50%; width: 35px; height: 35px; cursor: pointer; }
.spinner { animation: rotate 1s linear infinite; display: inline-block; font-size: 1.1rem; }
@keyframes rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
.error-banner { background: #e74c3c; color: white; padding: 15px; text-align: center; font-weight: bold; }
.empty-state { padding: 40px; text-align: center; color: #1a4d5e; font-style: italic; }
</style>