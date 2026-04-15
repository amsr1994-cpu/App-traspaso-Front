<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

const apiBase = 'http://localhost:5179/api/ConsultasSql';

// --- ESTADO ---
const listaArchivos = ref([]);
const archivoSeleccionado = ref({ nombre: '', contenido: '', esNuevo: false });
const cargando = ref(false);
const mensaje = ref({ texto: '', tipo: '' });

// --- LÓGICA ---

const cargarLista = async () => {
  const res = await axios.get(apiBase);
  listaArchivos.value = res.data;
};

const seleccionarArchivo = async (nombre) => {
  mensaje.value = { texto: '', tipo: '' };
  const res = await axios.get(`${apiBase}/contenido/${nombre}`);
  archivoSeleccionado.value = {
    nombre: nombre,
    contenido: res.data.contenido,
    esNuevo: false
  };
};

const prepararNuevo = () => {
  archivoSeleccionado.value = { nombre: 'nuevo_script.sql', contenido: '', esNuevo: true };
  mensaje.value = { texto: 'Creando nuevo script...', tipo: 'info' };
};

const guardar = async () => {
  if (!archivoSeleccionado.value.nombre.trim()) {
    alert("El nombre es obligatorio");
    return;
  }

  try {
    cargando.value = true;
    await axios.post(apiBase, {
      nombre: archivoSeleccionado.value.nombre,
      contenido: archivoSeleccionado.value.contenido
    });
    
    mensaje.value = { texto: '✅ Guardado correctamente', tipo: 'success' };
    await cargarLista();
    archivoSeleccionado.value.esNuevo = false;
  } catch (error) {
    mensaje.value = { texto: '❌ Error al guardar', tipo: 'error' };
  } finally {
    cargando.value = false;
  }
};

const eliminarScript = async () => {
  if (!archivoSeleccionado.value.nombre) return;
  
  if (!confirm(`¿Seguro que quieres borrar ${archivoSeleccionado.value.nombre}?`)) return;

  try {
    cargando.value = true;
    // Enviamos el nombre al servidor
    await axios.delete(`${apiBase}/${archivoSeleccionado.value.nombre}`);
    
    // 1. Limpiamos el formulario
    archivoSeleccionado.value = { nombre: '', contenido: '', esNuevo: false };
    
    // 2. Refrescamos la lista de la izquierda
    await cargarLista();
    
    mensaje.value = { texto: '✅ Eliminado correctamente', tipo: 'success' };
  } catch (error) {
    mensaje.value = { texto: '❌ Error al eliminar', tipo: 'error' };
  } finally {
    cargando.value = false;
  }
};

onMounted(cargarLista);
</script>

<template>
  <div class="sql-manager">
    <aside class="sidebar">
      <div class="sidebar-header">
        <h2>SCRIPTS SQL</h2>
        <button class="btn-new" @click="prepararNuevo">+ Nuevo</button>
      </div>
      <ul class="file-list">
        <li 
          v-for="file in listaArchivos" 
          :key="file" 
          :class="{ active: archivoSeleccionado.nombre === file }"
          @click="seleccionarArchivo(file)"
        >
          📄 {{ file }}
        </li>
      </ul>
    </aside>

    <main class="editor-area">
      <div v-if="archivoSeleccionado.nombre || archivoSeleccionado.esNuevo" class="editor-container">
        <header class="editor-header">
          <div class="input-group">
            <label>Nombre del archivo:</label>
            <input 
              v-model="archivoSeleccionado.nombre" 
              placeholder="nombre_del_script.sql"
              class="filename-input"
            />
          </div>
          <div class="actions">
            <button class="btn-save" @click="guardar" :disabled="cargando">
              {{ cargando ? 'Guardando...' : '💾 Guardar' }}
            </button>
            <button v-if="!archivoSeleccionado.esNuevo" class="btn-delete" @click="eliminarScript">
              🗑️ Eliminar
            </button>
          </div>
        </header>

        <div v-if="mensaje.texto" :class="['status-msg', mensaje.tipo]">
          {{ mensaje.texto }}
        </div>

        <textarea 
          v-model="archivoSeleccionado.contenido" 
          spellcheck="false"
          class="sql-editor"
          placeholder="Escribe tu código SQL aquí... usa {Origen} y {Destino} para variables."
        ></textarea>
      </div>

      <div v-else class="no-selection">
        <div class="empty-icon">📂</div>
        <p>Selecciona un archivo de la lista o crea uno nuevo para empezar a editar.</p>
      </div>
    </main>
  </div>
</template>

<style scoped>
/* Estilos generales reducidos ligeramente */
.sql-manager { display: flex; height: 100vh; background: #0b3d4f; color: white; overflow: hidden; font-size: 0.9rem; }

/* Estilos de la Sidebar */
.sidebar { width: 260px; /* Reducido ancho ligeramente */ background: #072a36; border-right: 1px solid #1a4d5e; display: flex; flex-direction: column; }
.sidebar-header { padding: 15px; /* Reducido padding */ display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1a4d5e; }
.sidebar-header h2 { font-size: 0.85rem; /* Letra más pequeña en título */ color: #ffd700; margin: 0; letter-spacing: 0.5px; }
.btn-new { background: #2ecc71; border: none; padding: 4px 10px; /* Reducido padding */ border-radius: 4px; color: white; cursor: pointer; font-weight: bold; font-size: 0.75rem; /* Letra más pequeña */ }

.file-list { list-style: none; padding: 0; margin: 0; overflow-y: auto; flex-grow: 1; }
.file-list li { padding: 8px 15px; /* Reducido padding */ cursor: pointer; border-bottom: 1px solid rgba(255,255,255,0.05); transition: 0.2s; font-size: 0.8rem; /* Letra más pequeña en lista */ white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.file-list li:hover { background: rgba(255,255,255,0.05); }
.file-list li.active { background: #1a4d5e; color: #ffd700; border-left: 3px solid #ffd700; /* Borde un poco más fino */ padding-left: 12px; }

/* Estilos del Editor */
.editor-area { flex-grow: 1; display: flex; flex-direction: column; background: #0b3d4f; }
.editor-container { display: flex; flex-direction: column; height: 100%; padding: 15px; /* Reducido padding */ }
.editor-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; /* Reducido margen */ }
.filename-input { background: #051419; border: 1px solid #1a4d5e; color: #2ecc71; padding: 6px 10px; /* Reducido padding */ border-radius: 4px; width: 280px; font-family: monospace; font-size: 0.8rem; /* Letra más pequeña */ }
.input-group label { display: block; font-size: 0.65rem; /* Letra más pequeña en label */ color: #888; margin-bottom: 2px; }

.actions { display: flex; gap: 8px; }
.btn-save { background: #007bff; border: none; padding: 6px 15px; /* Reducido padding */ border-radius: 4px; color: white; cursor: pointer; font-size: 0.8rem; /* Letra más pequeña */ font-weight: bold; }
.btn-save:disabled { opacity: 0.6; cursor: not-allowed; }
.btn-delete { background: transparent; border: 1px solid #e74c3c; color: #e74c3c; padding: 5px 12px; /* Reducido padding */ border-radius: 4px; cursor: pointer; font-size: 0.8rem; /* Letra más pequeña */ }
.btn-delete:hover { background: rgba(231, 76, 60, 0.1); }

.sql-editor { flex-grow: 1; background: #051419; color: #e0e0e0; border: 1px solid #1a4d5e; border-radius: 8px; padding: 15px; /* Reducido padding */ font-family: 'Consolas', 'Monaco', 'Courier New', monospace; font-size: 0.85rem; /* Letra del editor más pequeña */ resize: none; outline: none; line-height: 1.4; /* Ajustado interlineado */ }
.sql-editor:focus { border-color: #007bff; box-shadow: 0 0 8px rgba(0,123,255,0.15); }

/* Mensajes de Estado */
.status-msg { padding: 6px 10px; /* Reducido padding */ border-radius: 4px; margin-bottom: 10px; font-size: 0.75rem; /* Letra más pequeña */ }
.success { background: rgba(46, 204, 113, 0.2); color: #2ecc71; border: 1px solid rgba(46, 204, 113, 0.3); }
.error { background: rgba(231, 76, 60, 0.2); color: #e74c3c; border: 1px solid rgba(231, 76, 60, 0.3); }
.info { background: rgba(0, 123, 255, 0.2); color: #007bff; border: 1px solid rgba(0, 123, 255, 0.3); }

.no-selection { flex-grow: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; color: #1a4d5e; background: #093342; font-size: 0.85rem; }
.empty-icon { font-size: 4rem; /* Icono más pequeño */ margin-bottom: 15px; opacity: 0.2; }
</style>