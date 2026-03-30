<template>
  <div class="sql-view-container">
    <h1 class="main-title">CONFIGURACIÓN GENERAL</h1>

    <div class="pill-wrapper">
      
      <div class="capsule-card">
        <h2 class="capsule-title">1. ENTORNO</h2>
        
        <div class="selector-container">
          <label class="selector-label">BBDD ORIGEN:</label>
          <input type="text" v-model="bbddOrigen" class="sql-input" placeholder="Ej: SRV-PROD" />
        </div>
        <div class="selector-container">
          <label class="selector-label">TIPO:</label>
          <select v-model="tipoMigracion" class="bbdd-select">
            <option value="Full">Completa</option>
            <option value="Estructura">Estructura</option>
          </select>
        </div>

        <button class="btn-ejecutar btn-save-small" @click="guardar(1)">GUARDAR</button>
      </div>

      <div class="capsule-card">
        <h2 class="capsule-title">2. EJECUCIÓN</h2>
        
        <div class="selector-container">
          <label class="selector-label">TIMEOUT (SEG):</label>
          <input type="number" v-model="timeout" class="sql-input" />
        </div>
        <div class="selector-container">
          <label class="selector-label">LOGS:</label>
          <div class="db-info-active">
            <input type="checkbox" v-model="checkLogs" id="logs" />
            <label for="logs">Activar trazado</label>
          </div>
        </div>

        <button class="btn-ejecutar btn-apply-small" @click="guardar(2)">APLICAR</button>
      </div>

      <div class="capsule-card">
        <h2 class="capsule-title">3. SEGURIDAD</h2>
        
        <div class="selector-container">
          <label class="selector-label">USUARIO:</label>
          <input type="text" v-model="usuarioSql" class="sql-input" placeholder="sa" />
        </div>
        <div class="selector-container">
          <label class="selector-label">PASSWORD:</label>
          <input type="password" v-model="passSql" class="sql-input" />
        </div>

        <button class="btn-ejecutar btn-validate" @click="guardar(3)">VALIDAR</button>
      </div>

      <div class="capsule-card">
        <h2 class="capsule-title">4. MANTENIMIENTO</h2>
        
        <div class="selector-container">
          <label class="selector-label">BACKUP:</label>
          <select v-model="hacerBackup" class="bbdd-select">
            <option value="Si">Sí</option>
            <option value="No">No</option>
          </select>
        </div>
        <div class="selector-container">
          <label class="selector-label">CACHÉ:</label>
          <p class="cache-text">Última: hace 2h</p>
        </div>

        <button class="btn-ejecutar btn-update" @click="guardar(4)">ACTUALIZAR</button>
      </div>

      <div class="capsule-card">
        <h2 class="capsule-title">5. MANTENIMIENTO 2</h2>
        
        <div class="selector-container">
          <label class="selector-label">BACKUP:</label>
          <select v-model="hacerBackup" class="bbdd-select">
            <option value="Si">Sí</option>
            <option value="No">No</option>
          </select>
        </div>
        <div class="selector-container">
          <label class="selector-label">CACHÉ:</label>
          <p class="cache-text">Última: hace 2h</p>
        </div>

        <button class="btn-ejecutar btn-update" @click="guardar(5)">ACTUALIZAR</button>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';

// Estado reactivo (Equivalente al bloque @code)
const bbddOrigen = ref("");
const tipoMigracion = ref("Full");
const timeout = ref(30);
const checkLogs = ref(true);
const usuarioSql = ref("");
const passSql = ref("");
const hacerBackup = ref("Si");

const guardar = (seccion) => {
  console.log(`Sección ${seccion} guardada.`);
  alert(`Configuración de la sección ${seccion} aplicada correctamente.`);
};
</script>

<style scoped>
.sql-view-container {
  padding: 20px;
  background-color: #0b3d4f;
  min-height: 100vh;
}

.main-title {
  text-align: center;
  color: white;
  font-weight: 300;
  letter-spacing: 2px;
  font-size: 1.8rem;
  margin-bottom: 2rem;
}

.pill-wrapper {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 15px;
}

.capsule-card {
  background: #051d25;
  border: 1px solid #1a4d5e;
  border-radius: 12px;
  max-width: 350px;
  padding: 1.5rem !important;
  margin: 10px;
  flex: 1 1 300px;
  display: flex;
  flex-direction: column;
}

.capsule-title {
  color: #9b9b9a;
  font-size: 1.1rem !important;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  padding-bottom: 10px;
  margin-top: 0;
}

.selector-container {
  margin-top: 1rem;
  margin-bottom: 0.8rem;
  display: flex;
  flex-direction: column;
}

.selector-label {
  font-size: 0.8rem;
  color: #9b9b9a;
  margin-bottom: 5px;
  font-weight: bold;
}

.sql-input, .bbdd-select {
  background: #072a36;
  border: 1px solid #1a4d5e;
  color: white;
  padding: 8px !important;
  border-radius: 4px;
  font-size: 0.9rem;
  outline: none;
}

.db-info-active {
  padding: 6px;
  background: transparent;
  border: 1px solid #4a5568;
  display: flex;
  align-items: center;
  border-radius: 4px;
}

.db-info-active label {
  margin-left: 5px;
  cursor: pointer;
  font-size: 0.8rem;
  color: #ccc;
}

.cache-text {
  font-size: 0.75rem;
  color: #a0aec0;
  margin: 0;
}

.btn-ejecutar {
  margin-top: auto;
  border: none;
  padding: 8px;
  border-radius: 20px;
  color: white;
  font-weight: bold;
  cursor: pointer;
  transition: 0.2s;
  font-size: 0.8rem;
}

.btn-save-small { background: #28a745; }
.btn-apply-small { background: #fd7e14; }
.btn-validate { background: #e53e3e; }
.btn-update { background: #3182ce; }

.btn-ejecutar:hover {
  opacity: 0.8;
}
</style>