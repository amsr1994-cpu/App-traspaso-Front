<template>
  <div class="galeria-page">
    
    <header class="page-header">
      <div class="title-group">
        <span class="header-icon"></span>
        <h3>📂Panel de Control de Archivos Migrados</h3>
      </div>
      <p class="subtitle">Visualización en tiempo real de los últimos elementos transferidos con éxito.</p>
    </header>

    <div v-if="loading" class="state-container loading">
      <div class="spinner"></div>
      <p>Consultando base de datos de documentos...</p>
    </div>

    <div v-else-if="error" class="state-container error">
      <span class="icon">⚠️</span>
      <p>No se pudo conectar con el backend de visualización.</p>
      <small>{{ errorMsg }}</small>
    </div>

    <div v-else-if="archivos.length === 0" class="state-container empty">
      <span class="icon">📭</span>
      <p>Todavía no se han migrado archivos en esta sesión.</p>
    </div>

    <div v-else class="grid-archivos">
      <div v-for="archivo in archivos" :key="archivo.id" class="card-archivo">
        
        <div class="preview-area">
          <img v-if="archivo.extension === '.jpg' || archivo.extension === '.png'" 
               :src="getDownloadUrl(archivo.id)" 
               class="miniatura-img"
               alt="Vista previa" />

          <div v-else class="pdf-icon-wrapper">
            <svg class="pdf-svg" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 21C16.9706 21 21 16.9706 21 12C21 7.02944 16.9706 3 12 3C7.02944 3 3 7.02944 3 12C3 16.9706 7.02944 21 12 21Z" stroke="currentColor" stroke-width="2"/>
              <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span class="pdf-badge">PDF</span>
          </div>
        </div>

        <div class="file-info">
          <div class="name-wrapper">
            <p class="nombre-archivo" :title="archivo.nombre">
              {{ formatFileName(archivo.nombre) }}
            </p>
            <span class="extension-tag">{{ archivo.extension.toUpperCase() }}</span>
          </div>
          
          <a :href="getDownloadUrl(archivo.id)" target="_blank" class="btn-action">
            <span class="btn-text">Ver Documento</span>
            <span class="btn-arrow">→</span>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

// --- CONFIGURACIÓN ---
const API_URL = "http://localhost:5179/api/ConsultasSql";
const DB_DOCS = "AyFaResidenciaBuenosAiresDOC";

// --- ESTADO ---
const archivos = ref([]);
const loading = ref(true);
const error = ref(false);
const errorMsg = ref("");

// --- LÓGICA DE CARGA ---
const cargarArchivos = async () => {
  loading.value = true;
  error.value = false;
  try {
    const res = await axios.get(`${API_URL}/listar-migrados?dbDocs=${DB_DOCS}`);
    archivos.value = res.data;
  } catch (err) {
    console.error("Error cargando galería", err);
    error.value = true;
    errorMsg.value = err.message;
  } finally {
    loading.value = false;
  }
};

const getDownloadUrl = (id) => {
  return `${API_URL}/descargar/${DB_DOCS}/${id}`;
};

const formatFileName = (name) => {
  if (!name) return "Sin nombre";
  return name.replace('Doc_PDF_', '').replace('Foto_Enser_', '');
};

onMounted(cargarArchivos);
</script>

<style scoped>
/* --- 1. CONFIGURACIÓN DEL SCROLL --- */
.galeria-page {
  padding: 30px;
  background-color: var(--bg-body);
  color: var(--text-main);
  /* CORRECCIÓN: Altura fija y scroll activo */
  height: 100vh;
  overflow-y: auto !important;
  overflow-x: hidden;
  transition: background-color 0.3s, color 0.3s;
  
  /* Ocultamos la barra visualmente como en las otras vistas */
  scrollbar-width: none; 
  -ms-overflow-style: none;
}

/* Ocultar barra en Chrome/Safari */
.galeria-page::-webkit-scrollbar {
  display: none !important;
}

/* --- 2. CABECERA --- */
.page-header {
  margin-bottom: 40px;
  border-bottom: 1px solid var(--border-ui);
  padding-bottom: 20px;
}

.page-header h3 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 600;
  color: var(--text-main);
}

.subtitle {
  margin: 10px 0 0;
  color: var(--text-muted);
  font-size: 0.9rem;
}

/* --- ESTADOS (Loading, Error, Empty) --- */
.state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  background: var(--hover-ui);
  border-radius: 12px;
  border: 1px dashed var(--border-ui);
  color: var(--text-muted);
}

.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid var(--border-ui);
  border-left-color: #3aa6ff; 
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* --- REJILLA Y TARJETAS --- */
.grid-archivos {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 25px;
  /* Espacio extra al final para que no pegue abajo */
  padding-bottom: 50px;
}

.card-archivo {
  background-color: var(--bg-card);
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border-ui);
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
  transition: all 0.3s ease;
}

.card-archivo:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 20px rgba(0,0,0,0.15);
  border-color: #3aa6ff; 
}

/* --- ÁREA DE PREVIEW --- */
.preview-area {
  height: 120px;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.miniatura-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.pdf-icon-wrapper {
  color: #ff4d4d;
}

.pdf-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  background: #ff4d4d;
  color: white;
  font-size: 0.7rem;
  font-weight: bold;
  padding: 3px 8px;
  border-radius: 4px;
}

/* --- INFORMACIÓN DEL ARCHIVO --- */
.file-info {
  padding: 15px;
}

.nombre-archivo {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.extension-tag {
  background: var(--hover-ui);
  color: var(--text-muted);
  font-size: 0.7rem;
  padding: 2px 6px;
  border-radius: 4px;
}

/* Botón de Acción */
.btn-action {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background-color: #3aa6ff;
  color: white !important;
  text-decoration: none;
  padding: 10px 15px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  transition: background-color 0.2s;
  margin-top: 10px;
}

.btn-action:hover {
  background-color: #1e90ff;
}
</style>