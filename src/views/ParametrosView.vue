<template>
  <div class="sql-view-container">
    <h1 class="main-title">CONFIGURACIÓN DEL MOTOR</h1>

    <div class="pill-wrapper">
      
      <div class="capsule-card">
        <h2 class="capsule-title">PARÁMETROS DE EJECUCIÓN</h2>
        
        <div class="selector-container">
          <label class="selector-label">RUTA DE SCRIPTS SQL (SERVER):</label>
          <div class="input-with-icon">
            <input 
              type="text" 
              v-model="rutaScripts" 
              class="sql-input" 
              placeholder="C:\AyFa\Scripts\SqlFiles\" 
            />
            <span class="folder-icon">📁</span>
          </div>
          <small class="helper-text">Ubicación física de los archivos .sql en el servidor.</small>
        </div>

        <div class="selector-container">
          <label class="selector-label">TIEMPO DE ESPERA (TIMEOUT SEG):</label>
          <input 
            type="number" 
            v-model="timeout" 
            class="sql-input w-half" 
          />
          <small class="helper-text">Tiempo máximo permitido para scripts pesados.</small>
        </div>

        <div class="actions-wrapper">
          <button class="btn-ejecutar btn-apply" @click="aplicarConfiguracion">
            APLICAR CONFIGURACIÓN
          </button>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

// 1. Definimos las variables reactivas
const rutaScripts = ref("");
const timeout = ref(300);

// 2. Cuando la pantalla se carga (onMounted), leemos lo que hay en el "cajón"
onMounted(() => {
  const rutaGuardada = localStorage.getItem('config_ruta_sql');
  const timeoutGuardado = localStorage.getItem('config_timeout_sql');

  // Si ya existía algo guardado, lo ponemos en los inputs
  if (rutaGuardada) {
    rutaScripts.value = rutaGuardada;
  } else {
    rutaScripts.value = "C:\\AyFa\\Scripts\\SqlFiles\\"; // Valor por defecto
  }

  if (timeoutGuardado) {
    timeout.value = Number(timeoutGuardado);
  } else {
    timeout.value = 300; // Valor por defecto
  }
});

// 3. Función para guardar los cambios en el "cajón"
const aplicarConfiguracion = () => {
  localStorage.setItem('config_ruta_sql', rutaScripts.value);
  localStorage.setItem('config_timeout_sql', timeout.value);
  
  console.log("Configuración guardada en LocalStorage:", {
    ruta: rutaScripts.value,
    timeout: timeout.value
  });
  
  alert("✅ Parámetros actualizados y guardados correctamente.");
};
</script>

<style scoped>
/* Tu CSS se mantiene exactamente igual, está perfecto */
.sql-view-container {
  padding: 40px;
  background-color: #0b3d4f;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.main-title { color: white; font-weight: 300; letter-spacing: 3px; font-size: 1.5rem; margin-bottom: 3rem; text-transform: uppercase; }
.pill-wrapper { width: 100%; max-width: 600px; display: flex; justify-content: center; }
.capsule-card { background: #051d25; border: 1px solid #1a4d5e; border-radius: 12px; width: 100%; padding: 2rem !important; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }
.capsule-title { color: #ffd700; font-size: 0.9rem !important; letter-spacing: 1.5px; border-bottom: 1px solid rgba(255, 215, 0, 0.2); padding-bottom: 12px; margin-bottom: 20px; text-transform: uppercase; }
.selector-container { margin-bottom: 1.5rem; display: flex; flex-direction: column; }
.selector-label { font-size: 0.7rem; color: #9b9b9a; margin-bottom: 8px; font-weight: bold; letter-spacing: 0.5px; }
.sql-input { background: #072a36; border: 1px solid #1a4d5e; color: #2ecc71; padding: 12px !important; border-radius: 6px; font-size: 0.9rem; font-family: 'Consolas', monospace; outline: none; transition: 0.3s; }
.sql-input:focus { border-color: #ffd700; }
.w-half { width: 120px; }
.input-with-icon { display: flex; align-items: center; position: relative; }
.input-with-icon input { width: 100%; padding-right: 40px !important; }
.folder-icon { position: absolute; right: 15px; opacity: 0.5; }
.helper-text { color: #557a84; font-size: 0.65rem; margin-top: 6px; font-style: italic; }
.actions-wrapper { margin-top: 1rem; display: flex; justify-content: flex-end; }
.btn-ejecutar { border: none; padding: 12px 25px; border-radius: 4px; color: #e0e0e0; font-weight: bold; cursor: pointer; transition: 0.3s; font-size: 0.8rem; text-transform: uppercase; }
.btn-apply { background: #2ecc71; }
.btn-ejecutar:hover { background: #fff; transform: translateY(-2px); color: #0b3d4f; }
</style>