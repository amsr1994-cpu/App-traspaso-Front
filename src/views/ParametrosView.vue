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
          <small class="helper-text">Dirección IP o instancia de SQL Server.</small>
        </div>

        <div class="selector-container">
          <label class="selector-label">TIEMPO DE ESPERA (TIMEOUT SEG):</label>
          <input 
            type="number" 
            v-model="timeout" 
            class="sql-input w-half" 
          />
          <small class="helper-text">Tiempo máximo para consultas pesadas.</small>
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
        
        <p class="helper-text mb-20 italic">Declara las tablas que contienen archivos binarios para el tratamiento especial del motor.</p>

        <div class="table-container">
          <table class="config-table">
            <thead>
              <tr>
                <th>BASE DE DATOS</th>
                <th>TABLA</th>
                <th class="text-center">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, index) in tablasBinarias" :key="index">
                <td>
                  <input 
                    v-model="item.db" 
                    @change="guardarTablasBinarias"
                    placeholder="Ej: Resiplus_Comun" 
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
                <td class="text-center">
                  <button class="btn-delete" @click="eliminarFilaBinaria(index)">🗑️</button>
                </td>
              </tr>
              <tr v-if="tablasBinarias.length === 0">
                <td colspan="3" class="empty-msg">No hay tablas configuradas para objetos binarios.</td>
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

// --- CONFIGURACIÓN API ---
const apiBase = 'http://localhost:5179/api/ConsultasSql';

// --- ESTADO REACTIVO ---
const rutaScripts = ref("");
const timeout = ref(300);
const tablasBinarias = ref([]); // Almacena [{db: '...', tabla: '...'}]

// --- LÓGICA DE CARGA ---
onMounted(async () => {
  // 1. Cargar Parámetros desde LocalStorage
  const rutaGuardada = localStorage.getItem('config_ruta_sql');
  const timeoutGuardado = localStorage.getItem('config_timeout_sql');

  rutaScripts.value = rutaGuardada || "localhost";
  timeout.value = timeoutGuardado ? Number(timeoutGuardado) : 300;

  // 2. Cargar Configuración de Binarios desde el Servidor (Backend)
  cargarTablasBinarias();
});

const cargarTablasBinarias = async () => {
  try {
    const res = await axios.get(`${apiBase}/config-tablas-binarias`);
    // Convertimos el formato "DB|Tabla" del servidor a objetos de Vue
    tablasBinarias.value = res.data.map(linea => {
      const parts = linea.split('|');
      return { db: parts[0] || '', tabla: parts[1] || '' };
    });
  } catch (e) {
    console.error("Error al cargar configuración binaria:", e);
  }
};

// --- LÓGICA DE GUARDADO ---

// Guarda la IP y Timeout en el navegador
const aplicarConfiguracion = () => {
  localStorage.setItem('config_ruta_sql', rutaScripts.value);
  localStorage.setItem('config_timeout_sql', timeout.value);
  alert("✅ Configuración de conexión guardada localmente.");
};

// Envía la lista de tablas al servidor (Backend)
const guardarTablasBinarias = async () => {
  try {
    // Filtramos filas vacías y las convertimos al formato "DB|Tabla"
    const payload = tablasBinarias.value
      .filter(t => t.db.trim() !== '' && t.tabla.trim() !== '')
      .map(t => `${t.db.trim()}|${t.tabla.trim()}`);

    await axios.post(`${apiBase}/config-tablas-binarias`, payload);
    console.log("Configuración binaria sincronizada con el servidor.");
  } catch (e) {
    console.error("Error al guardar en el servidor:", e);
  }
};

// --- GESTIÓN DE FILAS ---
const nuevaFilaBinaria = () => {
  tablasBinarias.value.push({ db: '', tabla: '' });
};

const eliminarFilaBinaria = (index) => {
  tablasBinarias.value.splice(index, 1);
  guardarTablasBinarias(); // Guardamos el cambio inmediatamente
};
</script>

<style scoped>
/* REUTILIZACIÓN DE TUS ESTILOS EXISTENTES */
.sql-view-container { padding: 40px; background-color: #0b3d4f; min-height: 100vh; display: flex; flex-direction: column; align-items: center; }
.main-title { color: white; font-weight: 300; letter-spacing: 3px; font-size: 1.2rem; margin-bottom: 2rem; text-transform: uppercase; }
.pill-wrapper { width: 100%; max-width: 700px; display: flex; flex-direction: column; gap: 20px; }
.capsule-card { background: #051d25; border: 1px solid #1a4d5e; border-radius: 12px; width: 100%; padding: 1.5rem !important; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
.capsule-title { color: #ffd700; font-size: 0.8rem !important; letter-spacing: 1.5px; border-bottom: 1px solid rgba(255, 215, 0, 0.1); padding-bottom: 10px; margin-bottom: 15px; text-transform: uppercase; }
.mt-30 { margin-top: 20px; }
.mb-20 { margin-bottom: 20px; }
.no-margin { margin: 0; border: none; padding: 0; }
.italic { font-style: italic; opacity: 0.7; }

/* INPUTS Y SELECTORES */
.selector-container { margin-bottom: 1.2rem; display: flex; flex-direction: column; }
.selector-label { font-size: 0.65rem; color: #9b9b9a; margin-bottom: 6px; font-weight: bold; }
.sql-input { background: #072a36; border: 1px solid #1a4d5e; color: #2ecc71; padding: 10px !important; border-radius: 4px; font-size: 0.8rem; font-family: 'Consolas', monospace; outline: none; }
.w-half { width: 100px; }
.helper-text { color: #557a84; font-size: 0.6rem; margin-top: 4px; }

/* NUEVA TABLA DE CONFIGURACIÓN */
.header-flex { display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; border-bottom: 1px solid rgba(255, 215, 0, 0.1); padding-bottom: 10px; }
.btn-add { background: transparent; border: 1px solid #2ecc71; color: #2ecc71; padding: 4px 12px; border-radius: 4px; font-size: 0.7rem; cursor: pointer; transition: 0.3s; }
.btn-add:hover { background: #2ecc71; color: white; }

.table-container { width: 100%; overflow-x: auto; }
.config-table { width: 100%; border-collapse: collapse; font-size: 0.75rem; }
.config-table th { text-align: left; color: #ffd700; padding: 8px; border-bottom: 1px solid #1a4d5e; font-size: 0.65rem; opacity: 0.8; }
.config-table td { padding: 6px 4px; border-bottom: 1px solid rgba(255, 255, 255, 0.05); }

.table-input { width: 100%; background: #051419; border: 1px solid #1a4d5e; color: #2ecc71; padding: 6px 10px; border-radius: 3px; font-size: 0.75rem; outline: none; transition: 0.3s; }
.table-input:focus { border-color: #ffd700; background: #072a36; }

.btn-delete { background: transparent; border: none; cursor: pointer; font-size: 1rem; opacity: 0.5; transition: 0.3s; }
.btn-delete:hover { opacity: 1; transform: scale(1.2); }
.empty-msg { text-align: center; padding: 20px; color: #557a84; font-style: italic; }

.text-center { text-align: center; }

/* BOTÓN APLICAR */
.actions-wrapper { margin-top: 1rem; display: flex; justify-content: flex-end; }
.btn-ejecutar { border: none; padding: 10px 20px; border-radius: 4px; color: #e0e0e0; font-weight: bold; cursor: pointer; transition: 0.3s; font-size: 0.7rem; text-transform: uppercase; }
.btn-apply { background: #2ecc71; }
.btn-ejecutar:hover { background: #fff; color: #0b3d4f; }
</style>