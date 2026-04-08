<template>
  <div class="galeria-page">
    
    <header class="page-header">
      <div class="title-group">
        <span class="header-icon">📂</span>
        <h3>Panel de Control de Archivos Migrados</h3>
      </div>
      <p class="subtitle">Visualización en tiempo real de los últimos 10 elementos transferidos con éxito.</p>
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
          <img v-if="archivo.extension === '.jpg'" 
               :src="getDownloadUrl(archivo.id)" 
               class="miniatura-img"
               alt="Vista previa del enser" />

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
const DB_DOCS = "AyFaResidenciaJontoyaDOC"; // Tu base de documentos destino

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
    // Llamada al endpoint C# que creamos para listar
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

// Generar URL dinámica para el endpoint 'descargar' del C#
const getDownloadUrl = (id) => {
  return `${API_URL}/descargar/${DB_DOCS}/${id}`;
};

// Función para formatear nombres largos (quita el prefijo que generamos)
const formatFileName = (name) => {
  return name.replace('Doc_PDF_', '').replace('Foto_Enser_', '');
};

// Cargar al montar el componente
onMounted(cargarArchivos);
</script>

<style scoped>
/* --- ESTILOS DE PÁGINA (Acorde a AMSYSTEM) --- */
.galeria-page {
  padding: 30px;
  /* Color base de tu App.vue */
  background-color: #0b3d4f; 
  color: white;
  min-height: 100vh;
}

/* Cabecera Profesional */
.page-header {
  margin-bottom: 40px;
  border-bottom: 1px solid rgba(255,255,255,0.1);
  padding-bottom: 20px;
}

.title-group {
  display: flex;
  align-items: center;
  gap: 15px;
}

.header-icon { font-size: 1.8rem; }

.page-header h3 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 600;
  color: white;
}

.subtitle {
  margin: 10px 0 0;
  color: #a0aec0; /* Texto muted de tu App.vue */
  font-size: 0.9rem;
}

/* --- ESTADOS (Loading, Error, Empty) Pro --- */
.state-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 300px;
  background: rgba(0,0,0,0.2);
  border-radius: 12px;
  border: 1px dashed rgba(255,255,255,0.1);
  color: #a0aec0;
}

.state-container .icon { font-size: 3rem; margin-bottom: 20px; }

/* Spinner moderno */
.spinner {
  width: 40px;
  height: 40px;
  border: 4px solid rgba(58, 166, 255, 0.1);
  border-left-color: #3aa6ff; /* Tu color accent azul */
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 20px;
}
@keyframes spin { to { transform: rotate(360deg); } }

.state-container.error p { color: #ff4d4d; font-weight: bold; }
.state-container.error small { color: rgba(255,255,255,0.5); }

/* --- REJILLA Y TARJETAS (The "Pro" Look) --- */
.grid-archivos {
  display: grid;
  /* Rejilla responsive inteligente */
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 25px;
}

.card-archivo {
  /* Fondo oscuro como el Sidebar */
  background-color: #0d2b33; 
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(255,255,255,0.05);
  box-shadow: 0 4px 6px rgba(0,0,0,0.3);
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* Efecto Hover Refinado */
.card-archivo:hover {
  transform: translateY(-5px);
  box-shadow: 0 10px 15px rgba(0,0,0,0.5);
  border-color: rgba(58, 166, 255, 0.3); /* Brillo cián sutil */
}

/* --- ÁREA DE PREVIEW --- */
.preview-area {
  height: 100px;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  border-bottom: 1px solid rgba(255,255,255,0.05);
}

.miniatura-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain; /* Mantiene proporción sin estirar */
}

/* Icono PDF Estilizado */
.pdf-icon-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  color: #ff4d4d; /* Rojo PDF moderno */
}

.pdf-svg {
  width: 50px;
  height: 50px;
  opacity: 0.8;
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

.name-wrapper {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
  gap: 10px;
}

.nombre-archivo {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 500;
  color: white;
  /* Truco Pro: Truncado de texto largo con elipsis */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.extension-tag {
  background: rgba(255,255,255,0.1);
  color: #a0aec0;
  font-size: 0.7rem;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: monospace;
}

/* Botón de Acción AMS Accent */
.btn-action {
  display: flex;
  justify-content: space-between;
  align-items: center;
  /* Tu color accent azul de AMS */
  background-color: #3aa6ff; 
  color: white;
  text-decoration: none;
  padding: 10px 15px;
  border-radius: 8px;
  font-size: 0.85rem;
  font-weight: 600;
  transition: background-color 0.2s;
}

.btn-action:hover {
  background-color: #1e90ff; /* Azul más intenso al hover */
}

.btn-arrow {
  transition: transform 0.2s;
}

.btn-action:hover .btn-arrow {
  transform: translateX(3px); /* Pequeña animación de flecha */
}
</style>