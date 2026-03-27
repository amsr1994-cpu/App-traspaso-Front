<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO INICIAL ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';

// Listas de datos que vienen de la API
const listaArchivos = ref([]);
const listaBBDD = ref([]);

// Variables de selección de usuario
const baseDeDatosSeleccionada = ref('');
const scriptCargadoActualmente = ref('');
const sqlActual = ref('');

// Control de interfaz (UI)
const resultados = ref([]);
const procesando = ref(false);
const mensajeError = ref('');

// Variables temporales para el Modal (Crear/Editar)
const mostrarModal = ref(false);
const esNuevo = ref(false);
const nombreTemp = ref('');
const contenidoTemp = ref('');

// --- 2. FUNCIONES DE CARGA (COMUNICACIÓN CON EL SERVIDOR) ---

/**
 * Carga la lista de nombres de archivos .sql desde el servidor.
 * Se añade ?t=timestamp para evitar que el navegador use datos cacheados (Cache Buster).
 */
const cargarListas = async () => {
  try {
    const resFiles = await axios.get(`${apiBase}?t=${Date.now()}`);
    listaArchivos.value = resFiles.data;
    console.log("Archivos detectados en servidor:", listaArchivos.value);
  } catch (error) {
    console.error("Error al cargar archivos:", error);
    mensajeError.value = "No se pudo conectar con el servicio de archivos.";
  }
};

/**
 * Al cargar el componente por primera vez, pedimos los archivos y las bases de datos.
 */
onMounted(async () => {
  try {
    await cargarListas();
    const resDBs = await axios.get(`${apiBase}/databases`);
    listaBBDD.value = resDBs.data;
  } catch (error) {
    mensajeError.value = "Sin conexión con el servidor (Revisa si el puerto 5179 está activo).";
  }
});

/**
 * Se ejecuta cuando el usuario selecciona un archivo .sql en el dropdown.
 */
const onScriptSelected = async (event) => {
  const nombre = event.target.value;
  if (!nombre) { 
    scriptCargadoActualmente.value = ''; 
    sqlActual.value = '';
    return; 
  }
  try {
    // Pedimos el contenido de ese archivo específico
    const res = await axios.get(`${apiBase}/contenido/${nombre}?t=${Date.now()}`);
    sqlActual.value = res.data.contenido;
    scriptCargadoActualmente.value = nombre;
  } catch (error) { 
    mensajeError.value = "Error al leer el archivo SQL seleccionado."; 
  }
};

// --- 3. LÓGICA DE NEGOCIO (EJECUTAR, GUARDAR, ELIMINAR) ---

/**
 * Envía el código SQL actual a la base de datos seleccionada para obtener resultados.
 */
const ejecutarConsulta = async () => {
  if (!baseDeDatosSeleccionada.value || !sqlActual.value) return;
  procesando.value = true;
  mensajeError.value = '';
  try {
    const res = await axios.post(`${apiBase}/ejecutar`, {
      sql: sqlActual.value,
      baseDatos: baseDeDatosSeleccionada.value
    });
    resultados.value = res.data;
  } catch (error) { 
    mensajeError.value = error.response?.data || "Error al ejecutar el script en SQL Server."; 
  } finally { 
    procesando.value = false; 
  }
};

/**
 * Envía los datos del Modal al servidor para crear o actualizar un archivo .sql.
 */
const guardarCambios = async () => {
  if (!nombreTemp.value || !contenidoTemp.value) {
    alert("Por favor, rellena el nombre y el contenido.");
    return;
  }

  // Normalizamos el nombre para que siempre sea .sql
  let nombreArchivo = nombreTemp.value;
  if (!nombreArchivo.toLowerCase().endsWith('.sql')) {
    nombreArchivo += '.sql';
  }

  // El payload usa Mayúsculas (Nombre/Contenido) para coincidir con el DTO de C#
  const payload = {
    Nombre: nombreArchivo,
    Contenido: contenidoTemp.value
  };

  procesando.value = true;
  try {
    // Enviamos al servidor (POST)
    await axios.post(apiBase, payload);

    // PAUSA DE SEGURIDAD: 500ms para asegurar que Windows haya terminado de escribir el archivo
    await new Promise(resolve => setTimeout(resolve, 500));

    // Refrescamos la lista de archivos para que aparezca el nuevo/editado
    await cargarListas(); 
    
    // Sincronizamos la UI para mostrar lo que acabamos de guardar
    mostrarModal.value = false;
    scriptCargadoActualmente.value = nombreArchivo;
    sqlActual.value = contenidoTemp.value;
    
    alert("¡Archivo guardado con éxito!");
  } catch (error) {
    console.error(error);
    alert("Error al guardar: " + (error.response?.data || "Servidor no disponible"));
  } finally {
    procesando.value = false;
  }
};

/**
 * Solicita al servidor borrar el archivo seleccionado físicamente.
 */
const eliminarScript = async () => {
  if (!scriptCargadoActualmente.value) return;
  if (!confirm(`¿Estás seguro de que quieres eliminar permanentemente ${scriptCargadoActualmente.value}?`)) return;

  try {
    await axios.delete(`${apiBase}/${scriptCargadoActualmente.value}`);
    
    // Espera breve y recarga de lista
    await new Promise(resolve => setTimeout(resolve, 300));
    await cargarListas();
    
    // Limpiamos la pantalla
    scriptCargadoActualmente.value = '';
    sqlActual.value = '';
    alert("Archivo eliminado correctamente.");
  } catch (error) {
    alert("Error al eliminar el archivo.");
  }
};

// --- 4. GESTIÓN DEL MODAL ---
const abrirModalNuevo = () => { 
  esNuevo.value = true; 
  nombreTemp.value = ''; 
  contenidoTemp.value = ''; 
  mostrarModal.value = true; 
};

const abrirModalEditar = () => { 
  esNuevo.value = false; 
  nombreTemp.value = scriptCargadoActualmente.value; 
  contenidoTemp.value = sqlActual.value; 
  mostrarModal.value = true; 
};
</script>

<template>
  <div class="sql-container">
    <h1 class="view-title">VISTA ITERACIÓN SQL</h1>

    <div class="selectors-row">
      <div class="field-group">
        <label>SCRIPT SQL:</label>
        <select @change="onScriptSelected" class="ams-select" :value="scriptCargadoActualmente">
          <option value="">-- Seleccionar Script --</option>
          <option v-for="archivo in listaArchivos" :key="archivo" :value="archivo">{{ archivo }}</option>
        </select>
      </div>

      <div class="field-group">
        <label>BASE DE DATOS:</label>
        <select v-model="baseDeDatosSeleccionada" class="ams-select gold-border">
          <option value="">-- Seleccionar BBDD --</option>
          <option v-for="db in listaBBDD" :key="db" :value="db">{{ db }}</option>
        </select>
      </div>
    </div>

    <div class="actions-row">
      <div class="crud-buttons">
        <button class="btn-pilla btn-green" @click="abrirModalNuevo">PUBLICAR</button>
        <button class="btn-pilla btn-orange" :disabled="!scriptCargadoActualmente" @click="abrirModalEditar">EDITAR</button>
        <button class="btn-pilla btn-red" :disabled="!scriptCargadoActualmente" @click="eliminarScript">ELIMINAR</button>
      </div>

      <button class="btn-pilla btn-blue big-execute" @click="ejecutarConsulta" :disabled="procesando || !scriptCargadoActualmente || !baseDeDatosSeleccionada">
        {{ procesando ? 'PROCESANDO...' : 'EJECUTAR TRABAJO' }}
      </button>
    </div>

    <div class="results-area">
      <div v-if="mensajeError" class="error-msg">{{ mensajeError }}</div>
      
      <div v-if="resultados.length > 0" class="table-scroll">
        <table class="ams-table">
          <thead>
            <tr><th v-for="(v, k) in resultados[0]" :key="k">{{ k }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="(fila, i) in resultados" :key="i">
              <td v-for="(v, k) in fila" :key="k">{{ v }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-else-if="!procesando" class="placeholder-text">Selecciona un script y una base de datos para visualizar los resultados.</p>
    </div>

    <div v-if="mostrarModal" class="modal-overlay">
      <div class="modal-content">
        <h3>{{ esNuevo ? 'NUEVO SCRIPT SQL' : 'EDITAR SCRIPT' }}</h3>
        
        <div class="field-group">
          <label>NOMBRE DEL ARCHIVO:</label>
          <input v-model="nombreTemp" class="ams-input" placeholder="nombre_archivo.sql" :disabled="!esNuevo" />
        </div>

        <div class="field-group">
          <label>CONTENIDO SQL:</label>
          <textarea v-model="contenidoTemp" class="ams-textarea" rows="10" placeholder="Escribe aquí tu consulta SQL..."></textarea>
        </div>

        <div class="modal-actions">
          <button class="btn-pilla btn-red" @click="mostrarModal = false">CANCELAR</button>
          <button class="btn-pilla btn-green" @click="guardarCambios" :disabled="procesando">
            {{ procesando ? 'GUARDANDO...' : 'GUARDAR' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Estilos generales del contenedor */
.sql-container { padding: 40px; background-color: #0b3d4f; min-height: 100vh; display: flex; flex-direction: column; }
.view-title { text-align: center; color: #fff; letter-spacing: 4px; margin-bottom: 40px; font-weight: 300; }

/* Distribución de elementos */
.selectors-row { display: flex; gap: 30px; margin-bottom: 25px; }
.field-group { flex: 1; display: flex; flex-direction: column; margin-bottom: 10px; }
.field-group label { color: #ffd700; font-size: 0.75rem; font-weight: bold; margin-bottom: 8px; }

/* Estilo AMS (Oscuro/Dorado) */
.ams-select, .ams-input, .ams-textarea { 
  background: #072a36; border: 1px solid #1a4d5e; color: white; padding: 10px; border-radius: 6px; outline: none; width: 100%; box-sizing: border-box;
}
.ams-textarea { font-family: 'Courier New', monospace; resize: vertical; }
.gold-border { border-color: #ffd700; }

/* Botones estilo píldora */
.actions-row { display: flex; justify-content: space-between; margin-bottom: 30px; }
.crud-buttons { display: flex; gap: 12px; }
.btn-pilla { border: none; padding: 8px 24px; border-radius: 30px; color: white; font-weight: bold; cursor: pointer; transition: 0.2s; }
.btn-green { background: #2ecc71; }
.btn-orange { background: #f39c12; }
.btn-red { background: #e74c3c; }
.btn-blue { background: #007bff; }
.btn-pilla:hover:not(:disabled) { filter: brightness(1.1); }
.btn-pilla:disabled { opacity: 0.3; cursor: not-allowed; }

/* Diseño del Modal */
.modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(10, 10, 10, 0.85); display: flex; justify-content: center; align-items: center; z-index: 1000; }
.modal-content { background: #0b3d4f; padding: 30px; border-radius: 15px; border: 1px solid #ffd700; width: 600px; max-width: 90%; }
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }

/* Área de tabla de datos */
.results-area { flex: 1; background: #051419; border: 1px solid #1a4d5e; border-radius: 10px; padding: 20px; overflow: auto; }
.ams-table { width: 100%; border-collapse: collapse; color: #ccc; font-size: 0.85rem; }
.ams-table th { color: #ffd700; background: #0e313c; padding: 12px; text-align: left; position: sticky; top: 0; }
.ams-table td { padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.error-msg { color: #e74c3c; background: rgba(231, 76, 60, 0.1); padding: 10px; border-radius: 5px; border: 1px solid #e74c3c; margin-bottom: 10px;}
.placeholder-text { color: #557a84; text-align: center; margin-top: 100px; }
</style>