<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- 1. CONFIGURACIÓN Y ESTADO INICIAL ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';

// Listas de datos reactivas (Scripts y Bases de Datos)
const listaArchivos = ref([]);
const listaBBDD = ref([]);

// Variables de selección de usuario
const baseDeDatosSeleccionada = ref('');
const scriptCargadoActualmente = ref('');
const sqlActual = ref('');

// Control de la interfaz (UI)
const resultados = ref([]);
const procesando = ref(false);
const mensajeError = ref('');

// Variables temporales para el Modal (Crear/Editar)
const mostrarModal = ref(false);
const esNuevo = ref(false);
const nombreTemp = ref('');
const contenidoTemp = ref('');

// --- 2. FUNCIONES DE CARGA (COMUNICACIÓN CON LA API) ---

/**
 * Carga la lista de nombres de archivos .sql desde el servidor.
 * Se añade ?t=timestamp para forzar al navegador a pedir la lista fresca (Cache Buster).
 */
const cargarListas = async () => {
  try {
    const resFiles = await axios.get(`${apiBase}?t=${Date.now()}`);
    listaArchivos.value = resFiles.data;
    console.log("Scripts actualizados:", listaArchivos.value);
  } catch (error) {
    console.error("Error al cargar archivos:", error);
    mensajeError.value = "Error: No se pudo conectar con el servidor de archivos.";
  }
};

/**
 * Al iniciar, cargamos la lista de archivos y las bases de datos disponibles.
 */
onMounted(async () => {
  try {
    await cargarListas();
    const resDBs = await axios.get(`${apiBase}/databases`);
    listaBBDD.value = resDBs.data;
  } catch (error) {
    mensajeError.value = "Sin conexión con el servidor (Puerto 5179).";
  }
});

/**
 * Se activa al cambiar el script en el selector. Lee el contenido del archivo físico.
 */
const onScriptSelected = async (event) => {
  const nombre = event.target.value;
  if (!nombre) { 
    scriptCargadoActualmente.value = ''; 
    sqlActual.value = '';
    return; 
  }
  try {
    const res = await axios.get(`${apiBase}/contenido/${nombre}?t=${Date.now()}`);
    sqlActual.value = res.data.contenido;
    scriptCargadoActualmente.value = nombre;
    mensajeError.value = ''; 
  } catch (error) { 
    mensajeError.value = "Error al leer el archivo SQL seleccionado."; 
  }
};

// --- 3. LÓGICA DE NEGOCIO (EJECUTAR, GUARDAR, ELIMINAR) ---

/**
 * Envía el SQL a la base de datos seleccionada para obtener resultados en tabla.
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
    mensajeError.value = error.response?.data || "Error al ejecutar el script."; 
  } finally { 
    procesando.value = false; 
  }
};

/**
 * Guarda o actualiza el archivo en el servidor.
 */
const guardarCambios = async () => {
  if (!nombreTemp.value || !contenidoTemp.value) {
    alert("Faltan campos obligatorios.");
    return;
  }

  let nombreArchivo = nombreTemp.value;
  if (!nombreArchivo.toLowerCase().endsWith('.sql')) nombreArchivo += '.sql';

  // Importante: Usamos Nombre/Contenido en mayúsculas para C#
  const payload = { Nombre: nombreArchivo, Contenido: contenidoTemp.value };

  procesando.value = true;
  try {
    await axios.post(apiBase, payload);

    // Espera de seguridad para el sistema de archivos
    await new Promise(resolve => setTimeout(resolve, 500));
    await cargarListas(); 
    
    // Cerramos modal y sincronizamos vista
    mostrarModal.value = false;
    scriptCargadoActualmente.value = nombreArchivo;
    sqlActual.value = contenidoTemp.value;
    
    alert("¡Archivo guardado con éxito!");
  } catch (error) {
    alert("Error al guardar: " + (error.response?.data || "Servidor offline"));
  } finally {
    procesando.value = false;
  }
};

/**
 * Elimina el archivo del disco tras confirmar.
 */
const eliminarScript = async () => {
  if (!scriptCargadoActualmente.value) return;
  if (!confirm(`¿Borrar permanentemente ${scriptCargadoActualmente.value}?`)) return;

  try {
    await axios.delete(`${apiBase}/${scriptCargadoActualmente.value}`);
    await new Promise(resolve => setTimeout(resolve, 300));
    await cargarListas();
    
    scriptCargadoActualmente.value = '';
    sqlActual.value = '';
    alert("Archivo eliminado.");
  } catch (error) {
    alert("Error al eliminar el archivo.");
  }
};

// --- 4. GESTIÓN DEL MODAL ---
const abrirModalNuevo = () => { 
  esNuevo.value = true; nombreTemp.value = ''; contenidoTemp.value = ''; mostrarModal.value = true; 
};

const abrirModalEditar = () => { 
  esNuevo.value = false; nombreTemp.value = scriptCargadoActualmente.value; contenidoTemp.value = sqlActual.value; mostrarModal.value = true; 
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
        <div class="modal-header">
          <h3>{{ esNuevo ? 'NUEVO SCRIPT SQL' : 'EDITAR SCRIPT' }}</h3>
        </div>
        
        <div class="modal-body">
          <div v-if="esNuevo" class="field-group-mini">
            <label>NOMBRE DEL ARCHIVO:</label>
            <input v-model="nombreTemp" class="ams-input" placeholder="ejemplo.sql" />
          </div>

          <div class="editor-container">
            <label>CONTENIDO SQL:</label>
            <textarea v-model="contenidoTemp" class="ams-textarea-xl" placeholder="Escribe tu consulta SQL aquí..."></textarea>
          </div>
        </div>

        <div class="modal-footer">
          <button class="btn-pilla btn-red" @click="mostrarModal = false">CANCELAR</button>
          <button class="btn-pilla btn-green" @click="guardarCambios" :disabled="procesando">
            {{ procesando ? 'GUARDANDO...' : 'GUARDAR CAMBIOS' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Estructura Base */
.sql-container { padding: 40px; background-color: #0b3d4f; min-height: 100vh; display: flex; flex-direction: column; }
.view-title { text-align: center; color: #fff; letter-spacing: 4px; margin-bottom: 40px; font-weight: 300; }

.selectors-row { display: flex; gap: 30px; margin-bottom: 25px; }
.field-group { flex: 1; display: flex; flex-direction: column; }
.field-group label { color: #a8a8a7; font-size: 0.75rem; font-weight: bold; margin-bottom: 8px; }

/* Inputs Estilo AMS */
.ams-select, .ams-input { 
  background: #072a36; border: 1px solid #1a4d5e; color: white; padding: 10px; border-radius: 6px; outline: none; width: 100%; box-sizing: border-box;
}
.gold-border { border-color: #ffd700; }

.actions-row { display: flex; justify-content: space-between; margin-bottom: 30px; }
.crud-buttons { display: flex; gap: 12px; }
.btn-pilla { border: none; padding: 8px 24px; border-radius: 30px; color: white; font-weight: bold; cursor: pointer; transition: 0.2s; }
.btn-green { background: #2ecc71; }
.btn-orange { background: #f39c12; }
.btn-red { background: #e74c3c; }
.btn-blue { background: #007bff; }
.btn-pilla:disabled { opacity: 0.3; cursor: not-allowed; }

/* --- MODAL ULTRA-GIGANTE --- */
.modal-overlay { 
  position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
  background: rgba(0, 0, 0, 0.9); display: flex; justify-content: center; align-items: center; z-index: 2000; 
}

.modal-content { 
  background: #0b3d4f; border: 1px solid #ffd700; border-radius: 12px;
  width: 98vw; height: 96vh; /* Casi pantalla completa */
  display: flex; flex-direction: column; padding: 25px; overflow: hidden;
}

.modal-header h3 { color: #a1a1a1; margin: 0; letter-spacing: 2px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 10px; }

.modal-body { 
  flex: 1; display: flex; flex-direction: column; gap: 10px; margin-top: 15px; overflow: hidden;
}

.field-group-mini { display: flex; flex-direction: column; gap: 5px; }

/* Estiramiento del editor */
.editor-container { flex: 1; display: flex; flex-direction: column; }
.editor-container label { color: #a8a8a7; font-size: 0.7rem; font-weight: bold; }

.ams-textarea-xl { 
  flex: 1; background: #051419; border: 1px solid #1a4d5e; color: #2ecc71; 
  padding: 20px; border-radius: 8px; outline: none; resize: none;
  font-family: 'Consolas', 'Monaco', monospace; font-size: 1.25rem; line-height: 1.6;
}

.modal-footer { display: flex; justify-content: flex-end; gap: 15px; margin-top: 20px; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 15px; }

/* Resultados */
.results-area { flex: 1; background: #051419; border: 1px solid #1a4d5e; border-radius: 10px; padding: 20px; overflow: auto; }
.ams-table { width: 100%; border-collapse: collapse; color: #ccc; font-size: 0.85rem; }
.ams-table th { color: #ffd700; background: #0e313c; padding: 12px; text-align: left; position: sticky; top: 0; }
.ams-table td { padding: 10px; border-bottom: 1px solid rgba(255,255,255,0.05); }
.error-msg { color: #e74c3c; background: rgba(231, 76, 60, 0.1); padding: 10px; border-radius: 5px; border: 1px solid #e74c3c; margin-bottom: 10px;}
.placeholder-text { color: #557a84; text-align: center; margin-top: 100px; }
</style>