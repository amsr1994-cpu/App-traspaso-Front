<template>
  <div class="sql-view-container">
    <h1 class="main-title">CONFIGURACIÓN DEL MOTOR</h1>

    <div class="pill-wrapper">
      
      <div class="capsule-card">
        <h2 class="capsule-title">PARÁMETROS DE EJECUCIÓN</h2>
        
        <div class="selector-container">
          <label class="selector-label">IP / RUTA DEL SERVIDOR SQL:</label>
          <div class="input-with-icon">
            <input 
              type="text" 
              v-model="rutaScripts" 
              class="sql-input" 
              placeholder="localhost" 
            />
            <span class="folder-icon">🖥️</span>
          </div>
          <small class="helper-text">Dirección IP o instancia de SQL Server donde reside la data.</small>
        </div>

        <div class="selector-container">
          <label class="selector-label">TIEMPO DE ESPERA (TIMEOUT SEG):</label>
          <input 
            type="number" 
            v-model="timeout" 
            class="sql-input w-half" 
          />
          <small class="helper-text">Segundos máximos antes de abortar una consulta pesada.</small>
        </div>

        <div class="actions-wrapper">
          <button class="btn-ejecutar btn-apply" @click="aplicarConfiguracion">
            APLICAR CONFIGURACIÓN
          </button>
        </div>
      </div>

      <div class="capsule-card mt-30">
        <div class="header-flex">
          <h2 class="capsule-title no-margin">OBJETOS SERIALIZADOS (FOTOS/DOCS)</h2>
          <button class="btn-add" @click="nuevaFilaBinaria">+ Añadir</button>
        </div>
        
        <p class="helper-text mb-20 italic">
          Configura las tablas binarias y vincúlalas a su Base de Datos Principal de ResiPlus para el mapeo de IDs.
        </p>

        <div class="table-container">
          <table class="config-table">
            <thead>
              <tr>
                <th>BBDD BINARIA</th>
                <th>TABLA</th>
                <th>BBDD PRINCIPAL</th> 
                <th class="text-center">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in tablasBinarias" :key="index">
                <td>
                  <input 
                    v-model="item.db" 
                    @change="guardarTablasBinarias"
                    placeholder="Ej: ResiPlus_Datos" 
                    class="table-input" 
                  />
                </td>
                <td>
                  <input 
                    v-model="item.tabla" 
                    @change="guardarTablasBinarias"
                    placeholder="Ej: tblImagenes" 
                    class="table-input" 
                  />
                </td>
                <td>
                  <input 
                    v-model="item.dbPrincipal" 
                    @change="guardarTablasBinarias"
                    placeholder="Ej: ResiPlus_Comun" 
                    class="table-input highlight-input" 
                  />
                </td>
                <td class="text-center">
                  <button class="btn-delete" @click="eliminarFilaBinaria(index)">🗑️</button>
                </td>
              </tr>
              <tr v-if="tablasBinarias.length === 0">
                <td colspan="4" class="empty-msg">No hay tablas configuradas para objetos binarios.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// Endpoint centralizado de la API
const apiBase = 'http://localhost:5179/api/ConsultasSql';

// --- ESTADO REACTIVO ---
const rutaScripts = ref("");
const timeout = ref(300);
const tablasBinarias = ref([]); // Estructura: { db: '', tabla: '', dbPrincipal: '' }

// --- LÓGICA DE INICIALIZACIÓN ---
onMounted(async () => {
  // Recuperamos la configuración básica del navegador (LocalStorage)
  const rutaGuardada = localStorage.getItem('config_ruta_sql');
  const timeoutGuardado = localStorage.getItem('config_timeout_sql');

  rutaScripts.value = rutaGuardada || "localhost";
  timeout.value = timeoutGuardado ? Number(timeoutGuardado) : 300;

  // Cargamos la configuración de tablas desde el servidor
  cargarTablasBinarias();
});

/**
 * Obtiene del servidor el archivo de configuración de binarios
 * y lo transforma de formato plano (string) a objetos de Vue.
 */
const cargarTablasBinarias = async () => {
  try {
    const res = await axios.get(`${apiBase}/config-tablas-binarias`);
    // El formato en el servidor es "DB_BIN|TABLA|DB_PRI"
    tablasBinarias.value = res.data.map(linea => {
      const parts = linea.split('|');
      return { 
        db: parts[0] || '', 
        tabla: parts[1] || '', 
        dbPrincipal: parts[2] || '' 
      };
    });
  } catch (e) {
    console.error("Error al cargar configuración binaria:", e);
  }
};

// --- LÓGICA DE PERSISTENCIA (GUARDADO) ---

/**
 * Guarda los parámetros de conexión en el LocalStorage del cliente.
 */
const aplicarConfiguracion = () => {
  localStorage.setItem('config_ruta_sql', rutaScripts.value);
  localStorage.setItem('config_timeout_sql', timeout.value);
  alert("✅ Parámetros de conexión actualizados correctamente.");
};

/**
 * Envía la lista de tablas mapeadas al servidor.
 * Se activa automáticamente al cambiar cualquier input de la tabla.
 */
const guardarTablasBinarias = async () => {
  try {
    // Filtramos filas que no estén totalmente rellenas para evitar basura en el .txt
    const payload = tablasBinarias.value
      .filter(t => t.db.trim() !== '' && t.tabla.trim() !== '' && t.dbPrincipal.trim() !== '')
      .map(t => `${t.db.trim()}|${t.tabla.trim()}|${t.dbPrincipal.trim()}`);

    await axios.post(`${apiBase}/config-tablas-binarias`, payload);
    console.log("Configuración binaria sincronizada con éxito.");
  } catch (e) {
    console.error("Error al guardar en el servidor:", e);
  }
};

// --- GESTIÓN DE LA TABLA DINÁMICA ---
const nuevaFilaBinaria = () => {
  tablasBinarias.value.push({ db: '', tabla: '', dbPrincipal: '' });
};

const eliminarFilaBinaria = (index) => {
  tablasBinarias.value.splice(index, 1);
  guardarTablasBinarias(); // Sincronizamos el borrado con el servidor
};
</script>

<style scoped>
/* CONTENEDORES PRINCIPALES */
.sql-view-container { padding: 40px; background-color: #0b3d4f; min-height: 100vh; display: flex; flex-direction: column; align-items: center; }
.main-title { color: white; font-weight: 300; letter-spacing: 3px; font-size: 1.2rem; margin-bottom: 2rem; text-transform: uppercase; }
.pill-wrapper { width: 100%; max-width: 850px; display: flex; flex-direction: column; gap: 20px; }

/* ESTILO DE LAS TARJETAS (CAPSULE CARD) */
.capsule-card { background: #051d25; border: 1px solid #1a4d5e; border-radius: 12px; width: 100%; padding: 1.5rem !important; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
.capsule-title { color: #ffd700; font-size: 0.8rem !important; letter-spacing: 1.5px; border-bottom: 1px solid rgba(255, 215, 0, 0.1); padding-bottom: 10px; margin-bottom: 15px; text-transform: uppercase; }

/* TEXTOS Y TIPOGRAFÍA */
.helper-text { color: #636262; font-size: 0.65rem; margin-top: 6px; font-style: italic; opacity: 0.9; } /* Color corregido a blanco/gris */
.empty-msg { text-align: center; padding: 20px; color: #ffffff; font-style: italic; font-size: 0.8rem; opacity: 0.8; } /* Color corregido a blanco */
.mb-20 { margin-bottom: 20px; }
.italic { font-style: italic; }

/* TABLA DE CONFIGURACIÓN */
.config-table { width: 100%; border-collapse: collapse; font-size: 0.75rem; }
.config-table th { text-align: left; color: #ffd700; padding: 10px 8px; border-bottom: 1px solid #1a4d5e; font-size: 0.65rem; opacity: 0.8; }
.config-table td { padding: 8px 4px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }

/* INPUTS */
.table-input { width: 100%; background: #051419; border: 1px solid #1a4d5e; color: #ffffff; padding: 8px 10px; border-radius: 4px; font-size: 0.75rem; outline: none; transition: 0.3s; }
.table-input:focus { border-color: #ffd700; background: #072a36; }
.highlight-input { color: #2ecc71; border-color: rgba(46, 204, 113, 0.3); } /* Verde para DB Principal */

/* BOTONES Y ACCIONES */
.header-flex { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; }
.btn-add { background: transparent; border: 1px solid #2ecc71; color: #2ecc71; padding: 4px 12px; border-radius: 4px; font-size: 0.7rem; cursor: pointer; transition: 0.3s; font-weight: bold; }
.btn-add:hover { background: #2ecc71; color: white; }

.btn-delete { background: transparent; border: none; cursor: pointer; font-size: 1rem; opacity: 0.6; transition: 0.2s; }
.btn-delete:hover { opacity: 1; transform: scale(1.2); }

.actions-wrapper { margin-top: 1rem; display: flex; justify-content: flex-end; }
.btn-apply { background: #2ecc71; border: none; padding: 10px 20px; border-radius: 4px; color: #fff; font-weight: bold; cursor: pointer; font-size: 0.7rem; text-transform: uppercase; transition: 0.3s; }
.btn-apply:hover { background: #fff; color: #0b3d4f; }

/* OTROS ELEMENTOS */
.selector-container { margin-bottom: 1.2rem; display: flex; flex-direction: column; }
.selector-label { font-size: 0.65rem; color: #9b9b9a; margin-bottom: 6px; font-weight: bold; }
.sql-input { background: #072a36; border: 1px solid #1a4d5e; color: #2ecc71; padding: 10px !important; border-radius: 4px; font-size: 0.8rem; outline: none; }
.w-half { width: 100px; }
.mt-30 { margin-top: 20px; }
.text-center { text-align: center; }
</style>