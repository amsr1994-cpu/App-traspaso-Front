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

const cargarContenidoDelServidor = (data) => {
  const textoSql = data.contenido;
  
  // Buscamos si existe la marca "DESCRIPCION:" en los comentarios iniciales
  const regex = /\/\*[\s\S]*?DESCRIPCION:\s*(.*?)\s*\*\/ /;
  const coincidencia = textoSql.match(regex);
  
  archivoSeleccionado.value = {
    nombre: data.nombre,
    descripcion: coincidencia ? coincidencia[1] : '', // Si lo encuentra, lo pone
    contenido: textoSql.replace(regex, ''), // Quitamos el comentario para que no ensucie el editor
    esNuevo: false
  };
};

const seleccionarArchivo = async (nombre) => {
  mensaje.value = { texto: '', tipo: '' };
  const res = await axios.get(`${apiBase}/contenido/${nombre}`);
  
  const textoCompleto = res.data.contenido || '';
  
  // 1. Buscamos el patrón "/* DESCRIPCION: ... */" con una expresión regular
  const regex = /^\/\* DESCRIPCION: (.*?) \*\/\n\n/;
  const coincidencia = textoCompleto.match(regex);
  
  archivoSeleccionado.value = {
    nombre: nombre,
    // Si lo encuentra, lo extrae; si no, lo deja vacío
    descripcion: coincidencia ? coincidencia[1] : '',
    // Limpiamos el código SQL para que el usuario no vea el comentario en el editor
    contenido: textoCompleto.replace(regex, ''),
    esNuevo: false
  };
};

const prepararNuevo = () => {
  // Inicializamos también la descripción en vacío
  archivoSeleccionado.value = { 
    nombre: 'nuevo_script.sql', 
    contenido: '', 
    descripcion: '', 
    esNuevo: true 
  };
  mensaje.value = { texto: 'Creando nuevo script...', tipo: 'info' };
};

const guardar = async () => {
  if (!archivoSeleccionado.value.nombre.trim()) {
    alert("El nombre es obligatorio");
    return;
  }

  try {
    cargando.value = true;

    // 2. Antes de enviar, "horneamos" la descripción dentro del contenido SQL
    // Esto asegura que se guarde físicamente en el archivo de la carpeta "sql files"
    const encabezado = `/* DESCRIPCION: ${archivoSeleccionado.value.descripcion || ''} */\n\n`;
    const contenidoFinal = encabezado + archivoSeleccionado.value.contenido;

    await axios.post(apiBase, {
      nombre: archivoSeleccionado.value.nombre,
      contenido: contenidoFinal // Enviamos el código + la descripción arriba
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
    <aside class="local-sidebar">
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
        <div class="header-inputs">
          <div class="input-group name-field">
            <label>Nombre del archivo:</label>
            <input 
              v-model="archivoSeleccionado.nombre" 
              placeholder="nombre_del_script.sql"
              class="filename-input"
            />
          </div>

          <div class="input-group desc-field">
            <label>Descripción del proceso:</label>
            <input 
              v-model="archivoSeleccionado.descripcion" 
              placeholder="¿Qué hace este script?"
              class="description-input"
            />
          </div>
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
/* --- 1. CONTENEDOR PRINCIPAL --- */
.sql-manager { 
  display: flex; 
  flex-direction: row;
  height: calc(100vh - 60px); 
  width: 100%;
  background: var(--bg-content); 
  overflow: hidden; 
  gap: 20px;
}

/* --- 2. SIDEBAR (LISTA DE ARCHIVOS) --- */
.local-sidebar { 
  width: 270px; 
  flex-shrink: 0;
  background: var(--bg-sidebar);
  border: 1px solid var(--border-ui); 
  border-radius: 12px;
  display: flex; 
  flex-direction: column; 
  height: 100%; 
}

.file-list { 
  list-style: none; 
  padding: 0; 
  margin: 0; 
  flex: 1; 
  overflow-y: auto !important; 
}

/* --- 3. EDITOR AREA --- */
.editor-area { 
  flex: 1; 
  display: flex; 
  flex-direction: column; 
  height: 100%; 
  min-width: 0;
}

.editor-container { 
  display: flex; 
  flex-direction: column; 
  height: 100%; 
  padding: 20px; 
  background-color: var(--bg-card);
  border-radius: 12px;
  border: 1px solid var(--border-ui);
}

/* --- 4. NUEVA CABECERA (INPUTS LADO A LADO) --- */
.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end; /* Alinea etiquetas e inputs por la base */
  gap: 20px;
  margin-bottom: 20px;
}

.header-inputs {
  display: flex;
  flex: 1; /* Ocupa todo el espacio a la izquierda de los botones */
  gap: 15px;
}

.input-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.name-field { flex: 3; } /* El nombre es más corto */
.desc-field { flex: 7; } /* La descripción tiene más espacio */

.input-group label {
  font-size: 0.7rem;
  text-transform: uppercase;
  color: var(--text-muted);
  font-weight: bold;
  letter-spacing: 1px;
}

.filename-input,
.description-input {
  width: 100%;
  background: var(--bg-app);
  border: 1px solid var(--border-ui);
  color: var(--text-main);
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 0.9rem;
  transition: all 0.3s ease;
}

.description-input {
  border-color: rgba(52, 152, 219, 0.2); /* Un toque sutil azulado */
}

.filename-input:focus,
.description-input:focus {
  border-color: #3498db;
  outline: none;
  box-shadow: 0 0 8px rgba(52, 152, 219, 0.2);
}

/* --- 5. ACCIONES (BOTONES) --- */
.actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}

.btn-save, .btn-delete {
  padding: 10px 18px;
  border-radius: 8px;
  font-weight: bold;
  cursor: pointer;
  border: none;
  transition: 0.3s;
}

.btn-save { background: #2ecc71; color: white; }
.btn-save:hover { background: #27ae60; }
.btn-save:disabled { opacity: 0.5; cursor: not-allowed; }

.btn-delete { background: rgba(231, 76, 60, 0.1); color: #e74c3c; border: 1px solid #e74c3c; }
.btn-delete:hover { background: #e74c3c; color: white; }

/* --- 6. EL EDITOR SQL --- */
.sql-editor { 
  flex: 1; 
  background: #1e1e1e; 
  color: #d4d4d4; 
  border: 1px solid var(--border-ui); 
  border-radius: 8px; 
  padding: 15px; 
  font-family: 'Consolas', monospace; 
  font-size: 0.85rem; 
  resize: none; 
  outline: none;
  overflow-y: auto !important; 
}

/* --- 4. CLASE PARA OCULTAR BARRAS VISUALES --- */
.scroll-activo {
  scrollbar-width: none; 
}
.scroll-activo::-webkit-scrollbar {
  display: none; 
}

/* Resto de tus estilos base */
.sidebar-header { padding: 15px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border-ui); }
.sidebar-header h2 { font-size: 0.85rem; color: #919190; margin: 0; }
.btn-new { background: #2ecc71; border: none; padding: 4px 10px; border-radius: 4px; color: white; cursor: pointer; font-weight: bold; font-size: 0.75rem; }
.file-list li { padding: 8px 15px; cursor: pointer; border-bottom: 1px solid var(--border-ui); transition: 0.2s; font-size: 0.8rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.file-list li.active { background: var(--hover-ui); color: #ffd700; border-left: 3px solid #ffd700; padding-left: 12px; }
.editor-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; gap: 15px; }
.filename-input { background: var(--input-bg); border: 1px solid var(--border-ui); color: #2ecc71; padding: 8px; border-radius: 6px; width: 100%; }
.btn-save { background: #007bff; border: none; padding: 6px 15px; border-radius: 4px; color: white; cursor: pointer; font-weight: bold; }
.btn-delete { background: transparent; border: 1px solid #e74c3c; color: #e74c3c; padding: 5px 12px; border-radius: 4px; }
.no-selection { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: center; color: var(--text-muted); background: var(--bg-body); border-radius: 12px; }
.empty-icon { font-size: 4rem; margin-bottom: 15px; opacity: 0.2; }

/* --- 5. CORRECCIÓN VISTA MÓVIL (768px) --- */
@media (max-width: 768px) {
  .sql-manager { 
    flex-direction: column !important; 
    height: calc(100vh - 100px); /* Ajustamos altura para que quepa todo en el visor móvil */
    gap: 10px;
  }

  .local-sidebar { 
    width: 100% !important; 
    height: 180px !important; /* Altura fija para la lista de archivos arriba */
    flex-shrink: 0;
  }

  .editor-area {
    flex: 1; /* El editor ocupa todo el espacio restante abajo */
    width: 100% !important;
    min-height: 0; /* Permite que el flex funcione con el scroll interno */
  }

  .editor-container {
    padding: 10px;
  }

  .editor-header {
    flex-direction: column; /* Input arriba, botones abajo */
    align-items: stretch;
    gap: 10px;
  }

  .actions {
    justify-content: space-between;
  }

  .btn-save, .btn-delete {
    flex: 1; /* Botones anchos para dedos */
    padding: 10px;
  }

  .filename-input {
    width: 100%;
  }
}
</style>