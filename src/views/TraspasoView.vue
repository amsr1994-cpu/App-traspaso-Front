<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';

const listaBBDD = ref([]);           // Listado de bases de datos para los selectores
const filasTraspaso = ref([]);       // Datos de la tabla (Consulta, Origen, Destino, Estado...)
const cargando = ref(false);         // Estado de carga inicial de la vista
const procesandoTodo = ref(false);   // Estado durante la ejecución masiva (Ejecutar Todo)
const mensajeError = ref('');        // Errores de conexión con la API

// --- 2. LÓGICA DE CARGA E INICIALIZACIÓN ---

/**
 * Carga los datos necesarios al montar el componente:
 * 1. Lista de DBs | 2. Lista de archivos .sql | 3. Asociaciones guardadas (.txt)
 */
const inicializarVista = async () => {
  cargando.value = true;
  mensajeError.value = '';
  
  try {
    // A. Obtener bases de datos del servidor SQL
    const resDBs = await axios.get(`${apiBase}/databases`);
    listaBBDD.value = resDBs.data;

    // B. Obtener nombres de archivos .sql en la carpeta del servidor
    const resFiles = await axios.get(`${apiBase}?t=${Date.now()}`);
    const nombresArchivos = resFiles.data;

    // C. Obtener el mapa de asociaciones persistidas en AsociacionConsultas.txt
    const resAsoc = await axios.get(`${apiBase}/asociaciones?t=${Date.now()}`);
    const asociacionesRaw = resAsoc.data;

    // D. Construir el modelo de datos de la tabla
    filasTraspaso.value = nombresArchivos.map(archivo => {
      // Buscamos si el archivo ya tiene una asociación (formato "archivo|origen|destino")
      const lineaAsoc = asociacionesRaw.find(linea => linea.startsWith(archivo + '|'));
      let origen = '';
      let destino = '';

      if (lineaAsoc) {
        const partes = lineaAsoc.split('|');
        origen = partes[1] || '';
        destino = partes[2] || '';
      }

      // Estructura de cada fila con estados de ejecución en memoria
      return {
        consulta: archivo,
        origen: origen,
        destino: destino,
        ejecutada: '',       // Hora de finalización
        filasAfectadas: '-', // Registros procesados
        resultado: 'Pendiente', // Texto informativo
        exito: null,         // Estado: null=nada, true=ok, false=error
        cargandoFila: false  // Spinner individual para esta fila
      };
    });

  } catch (error) {
    console.error("Error inicializando:", error);
    mensajeError.value = "Error al conectar con la API.";
  } finally {
    cargando.value = false;
  }
};

// --- 3. MOTORES DE EJECUCIÓN ---

/**
 * Lanza un único script SQL. 
 * El servidor reemplazará {Origen} y {Destino} por los valores de la fila.
 */
const lanzarTraspasoIndividual = async (fila) => {
  if (!fila.origen || !fila.destino) {
    fila.resultado = "Faltan BBDD";
    return;
  }

  fila.cargandoFila = true;
  fila.resultado = "Ejecutando...";
  fila.exito = null;

  try {
    // Enviamos el DTO TraspasoRequest al controlador
    const res = await axios.post(`${apiBase}/ejecutar-traspaso`, {
      nombre: fila.consulta,
      origen: fila.origen,
      destino: fila.destino
    });

    // Actualizamos la información visual con la respuesta del servidor
    fila.ejecutada = new Date().toLocaleTimeString();
    fila.filasAfectadas = res.data.filasAfectadas;
    fila.resultado = "Éxito";
    fila.exito = true;
  } catch (error) {
    fila.ejecutada = new Date().toLocaleTimeString();
    fila.filasAfectadas = 0;
    // Capturamos el error enviado por SQL Server o la API
    fila.resultado = error.response?.data || "Error SQL";
    fila.exito = false;
  } finally {
    fila.cargandoFila = false;
  }
};

/**
 * Ejecución masiva secuencial: Recorre la tabla y lanza los scripts uno a uno.
 */
const ejecutarTodo = async () => {
  if (!confirm("¿Deseas iniciar el proceso masivo para todos los scripts configurados?")) return;

  procesandoTodo.value = true;
  
  // Usamos un bucle for-of con await para que la ejecución sea SECUENCIAL (uno tras otro)
  for (const fila of filasTraspaso.value) {
    // Solo ejecutamos filas que tengan la configuración mínima
    if (fila.origen && fila.destino) {
      await lanzarTraspasoIndividual(fila);
      // Pequeña pausa técnica para evitar picos de carga en el servidor
      await new Promise(r => setTimeout(r, 200));
    }
  }

  procesandoTodo.value = false;
  alert("✅ Plan de traspaso masivo finalizado.");
};

/**
 * Guarda las asociaciones (Origen/Destino) actuales en el archivo TXT del servidor
 */
const guardarConfiguracion = async () => {
  try {
    const payload = filasTraspaso.value.map(f => `${f.consulta}|${f.origen}|${f.destino}`);
    await axios.post(`${apiBase}/asociaciones`, payload);
    alert("✅ Asociaciones guardadas correctamente.");
  } catch (error) {
    alert("❌ Error al guardar el archivo de asociaciones.");
  }
};

onMounted(inicializarVista);
</script>

<template>
  <div class="traspaso-page">
    <div class="view-header">
      <div>
        <h1 class="title">GESTIÓN DE TRASPASOS</h1>
        <p class="subtitle">Parametriza tus scripts con {Origen} y {Destino} para ejecución dinámica.</p>
      </div>
      <div class="header-actions">
        <button 
          class="btn-pilla btn-orange" 
          @click="ejecutarTodo" 
          :disabled="cargando || procesandoTodo || filasTraspaso.length === 0"
        >
          <span v-if="!procesandoTodo">🚀 EJECUTAR TODO EL PLAN</span>
          <span v-else>⏳ PROCESANDO COLA...</span>
        </button>

        <button 
          class="btn-pilla btn-save" 
          @click="guardarConfiguracion" 
          :disabled="cargando || procesandoTodo"
        >
          💾 GUARDAR ASOCIACIONES
        </button>
      </div>
    </div>

    <div class="table-card">
      <div v-if="mensajeError" class="error-banner">{{ mensajeError }}</div>
      
      <table class="ams-table-traspaso">
        <thead>
          <tr>
            <th>CONSULTA (Script)</th>
            <th>BBDD ORIGEN ({Origen})</th>
            <th>BBDD DESTINO ({Destino})</th>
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
              <select v-model="fila.origen" class="table-select orange-focus" :disabled="fila.cargandoFila || procesandoTodo">
                <option value="">-- Seleccionar --</option>
                <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
              </select>
            </td>

            <td>
              <select v-model="fila.destino" class="table-select green-focus" :disabled="fila.cargandoFila || procesandoTodo">
                <option value="">-- Seleccionar --</option>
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
        No hay scripts SQL disponibles en la carpeta del servidor.
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Contenedor Principal Estilo "Deep Sea" */
.traspaso-page { padding: 40px; background-color: #0b3d4f; min-height: 100vh; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }

/* Cabecera y Acciones */
.view-header { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 30px; }
.header-actions { display: flex; gap: 15px; }
.title { color: white; margin: 0; letter-spacing: 2px; font-weight: 300; }
.subtitle { color: #557a84; font-size: 0.9rem; margin-top: 5px; }

/* Botones con Estilo "Pilla" */
.btn-pilla { border: none; padding: 12px 28px; border-radius: 30px; color: white; font-weight: bold; cursor: pointer; transition: 0.3s; }
.btn-save { background: #007bff; box-shadow: 0 4px 15px rgba(0, 123, 255, 0.2); }
.btn-save:hover:not(:disabled) { background: #0056b3; transform: translateY(-2px); }

.btn-orange { background: #f39c12; box-shadow: 0 4px 15px rgba(243, 156, 18, 0.2); }
.btn-orange:hover:not(:disabled) { background: #d68910; transform: translateY(-2px); }
.btn-pilla:disabled { opacity: 0.3; cursor: not-allowed; transform: none !important; }

/* Tabla y Card */
.table-card { background: #072a36; border-radius: 12px; border: 1px solid #1a4d5e; box-shadow: 0 10px 30px rgba(0,0,0,0.4); overflow: hidden; }
.ams-table-traspaso { width: 100%; border-collapse: collapse; color: #e0e0e0; }
.ams-table-traspaso th { 
  background: #0e313c; color: #ffd700; padding: 15px; text-align: left; 
  font-size: 0.7rem; text-transform: uppercase; letter-spacing: 1px; border-bottom: 2px solid #1a4d5e;
}
.ams-table-traspaso td { padding: 12px 15px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.ams-table-traspaso tr:hover { background: rgba(255,255,255,0.02); }

/* Tipografía de Tabla */
.col-filename { font-family: 'Consolas', monospace; color: #2ecc71; font-weight: bold; font-size: 0.9rem; }
.time-cell { color: #888; font-size: 0.8rem; }
.bold { font-weight: bold; }
.text-center { text-align: center; }

/* Estados Colores */
.text-success { color: #2ecc71; font-weight: bold; }
.text-error { color: #e74c3c; font-weight: bold; }
.text-process { color: #f39c12; font-style: italic; }

/* Selectores */
.table-select { 
  background: #051419; color: white; border: 1px solid #1a4d5e; 
  padding: 8px; border-radius: 5px; width: 100%; outline: none; transition: 0.2s;
}
.orange-focus:focus { border-color: #f39c12; }
.green-focus:focus { border-color: #2ecc71; }

/* Botón Play Circular */
.btn-play { 
  background: #1a4d5e; border: 1px solid #007bff; border-radius: 50%; 
  width: 35px; height: 35px; cursor: pointer; transition: 0.2s; 
  display: flex; align-items: center; justify-content: center; margin: 0 auto;
}
.btn-play:hover:not(:disabled) { background: #007bff; transform: scale(1.1); }
.btn-play:disabled { opacity: 0.1; cursor: not-allowed; }

/* Animación Spinner */
.spinner { animation: rotate 1s linear infinite; display: inline-block; font-size: 1.1rem; }
@keyframes rotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

.error-banner { background: #e74c3c; color: white; padding: 10px; text-align: center; font-weight: bold; }
.empty-state { padding: 50px; text-align: center; color: #557a84; font-style: italic; }
</style>