<script setup>
import { ref, onMounted } from 'vue';

// --- LÓGICA DEL SIDEBAR ---

// Estado para controlar si el menú está comprimido
const isCollapsed = ref(localStorage.getItem('sidebar_collapsed') === 'true');

const toggleSidebar = () => {
  isCollapsed.value = !isCollapsed.value;
  localStorage.setItem('sidebar_collapsed', isCollapsed.value);
};

// --- LÓGICA DEL MODO CLARO (CAMBIO TOTAL) ---

// Recuperamos la preferencia del usuario del localStorage
const isLightMode = ref(localStorage.getItem('theme') === 'light');

// Función para alternar el tema
const toggleTheme = () => {
  isLightMode.value = !isLightMode.value;
  localStorage.setItem('theme', isLightMode.value ? 'light' : 'dark');
  applyTheme();
  window.dispatchEvent(new Event('theme-changed'));
};

// Aplicamos la clase 'light-mode' al body para que afecte a TODA la web, incluidas las vistas
const applyTheme = () => {
  if (isLightMode.value) {
    document.body.classList.add('light-mode');
  } else {
    document.body.classList.remove('light-mode');
  }
};

// Al arrancar, verificamos qué tema debe estar activo
onMounted(() => {
  applyTheme();
});
</script>

<template>
  <div class="app-container">
    <nav class="sidebar" :class="{ 'collapsed': isCollapsed }">
      
      <div class="sidebar-header">
        <img v-if="!isCollapsed" src="/logo2.webp" alt="AMSYSTEM" class="sidebar-logo">
        <div v-else class="logo-mini">AMS</div>
      </div>

      <ul class="nav-links">
        <li>
          <router-link to="/">
            <span class="nav-icon">🏠</span>
            <span v-show="!isCollapsed" class="nav-text">INICIO</span>
          </router-link>
        </li>
        <li>
          <router-link to="/sql">
            <span class="nav-icon">📜</span>
            <span v-show="!isCollapsed" class="nav-text">VISTA SQL</span>
          </router-link>
        </li>
        <li>
          <router-link to="/traspaso">
            <span class="nav-icon">🚀</span>
            <span v-show="!isCollapsed" class="nav-text">VISTA TRASPASO</span>
          </router-link>
        </li>
        <li>
          <router-link to="/datos">
            <span class="nav-icon">📊</span>
            <span v-show="!isCollapsed" class="nav-text">VISTA DATOS</span>
          </router-link>
        </li>
        <li>
          <router-link to="/visualizador">
            <span class="nav-icon">🖼️</span>
            <span v-show="!isCollapsed" class="nav-text">VISUALIZADOR</span>
          </router-link>
        </li>
        <li>
          <router-link to="/parametros">
            <span class="nav-icon">⚙️</span>
            <span v-show="!isCollapsed" class="nav-text">VISTA PARÁMETROS</span>
          </router-link>
        </li>
        <li>
        <router-link to="/estadisticas">
            <span class="nav-icon">📈</span>
            <span v-show="!isCollapsed" class="nav-text">ESTADÍSTICAS</span>
          </router-link>
        </li>

      </ul>

      <div class="sidebar-footer">
        <button class="theme-btn" @click="toggleTheme" :title="isLightMode ? 'Modo Oscuro' : 'Modo Claro'">
          <span class="nav-icon">{{ isLightMode ? '🌙' : '☀️' }}</span>
          <span v-show="!isCollapsed" class="nav-text">
            {{ isLightMode ? 'MODO OSCURO' : 'MODO CLARO' }}
          </span>
        </button>

        <button class="toggle-btn" @click="toggleSidebar" :title="isCollapsed ? 'Expandir' : 'Comprimir'">
          {{ isCollapsed ? '▶' : '◀' }}
        </button>
      </div>
    </nav>

    <main class="content">
      <router-view></router-view>
    </main>
  </div>
</template>

<style>
/* --- SISTEMA DE VARIABLES PARA TODA LA APP --- */
:root {
  /* MODO OSCURO (Valores por defecto) */
  --bg-body: #0b3d4f;           /* Fondo general detrás de todo */
  --bg-sidebar: #0d2b33;        /* Fondo de la barra lateral */
  --bg-content: #0b3d4f;        /* Fondo del área principal */
  --bg-card: #102a31;           /* Fondo para tablas o cuadros en las vistas */
  --text-main: #ffffff;         /* Texto blanco */
  --text-muted: #a0aec0;        /* Texto grisáceo */
  --border-ui: rgba(255, 255, 255, 0.1); 
  --hover-ui: rgba(255, 255, 255, 0.05);
  --input-bg: #0b1e24;          /* Fondo de los cuadros de filtro/búsqueda */
}

/* --- COLORES CUANDO ACTIVAMOS EL MODO CLARO --- */
body.light-mode {
  --bg-body: #f0f2f5;           /* Gris muy claro (estilo Windows/Google) */
  --bg-sidebar: #ffffff;        /* Sidebar blanca pura */
  --bg-content: #f0f2f5;        /* Fondo de vistas claro */
  --bg-card: #ffffff;           /* Tablas y cuadros ahora son blancos */
  --text-main: #1a202c;         /* Texto casi negro para leer bien */
  --text-muted: #4a5568;        /* Texto secundario gris oscuro */
  --border-ui: #e2e8f0;         /* Bordes grises suaves */
  --hover-ui: #edf2f7;          /* Efecto hover gris claro */
  --input-bg: #ffffff;          /* Filtros blancos */
}

/* --- ESTILOS BASE ACTUALIZADOS --- */
html, body, #app {
  margin: 0;
  padding: 0;
  height: 100%;
  background-color: var(--bg-body);
  color: var(--text-main);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  transition: background-color 0.3s ease, color 0.3s ease; /* Transición suave */
}

.app-container {
  display: flex;
  height: 100vh;
}

/* --- SIDEBAR --- */
.sidebar {
  width: 240px; 
  background-color: var(--bg-sidebar);
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--border-ui);
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1), background-color 0.3s;
  position: relative;
  flex-shrink: 0;
}

.sidebar.collapsed {
  width: 70px;
}

.sidebar-header {
  padding: 30px 10px;
  text-align: center;
  border-bottom: 1px solid var(--border-ui);
  min-height: 50px;
}

.sidebar-logo {
  max-width: 120px;
  height: auto;
}

/* --- LINKS DE NAVEGACIÓN --- */
.nav-links {
  list-style: none;
  padding: 0;
  margin: 20px 0;
  flex-grow: 1;
}

.nav-links li {
  margin: 5px 10px;
}

.nav-links a {
  display: flex;
  align-items: center;
  padding: 12px;
  color: var(--text-muted);
  text-decoration: none;
  font-size: 0.85rem;
  transition: all 0.2s ease;
  border-radius: 8px;
}

.sidebar.collapsed .nav-links a {
  justify-content: center;
  padding: 12px 0;
}

.nav-icon {
  font-size: 1.2rem;
  min-width: 30px;
  text-align: center;
}

.nav-text {
  margin-left: 10px;
  white-space: nowrap;
}

/* Link activo */
.nav-links a.router-link-active {
  background-color: #718096;
  color: white;
  font-weight: bold;
}

.nav-links a:hover {
  background-color: var(--hover-ui);
  color: #3aa6ff;
}

/* --- FOOTER DEL SIDEBAR (BOTONES) --- */
.sidebar-footer {
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--border-ui);
}

.toggle-btn, .theme-btn {
  background: transparent;
  border: none;
  color: var(--text-muted);
  padding: 15px;
  cursor: pointer;
  width: 100%;
  font-size: 0.8rem;
  transition: background 0.2s, color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Alineación del botón de tema */
.theme-btn {
  justify-content: flex-start;
  padding-left: 22px; 
}

.sidebar.collapsed .theme-btn {
  justify-content: center;
  padding-left: 15px;
}

.toggle-btn:hover, .theme-btn:hover {
  background: var(--hover-ui);
  color: var(--text-main);
}

.theme-btn .nav-text {
    font-weight: 600;
}

/* --- ÁREA DE CONTENIDO PRINCIPAL --- */
.content {
  flex: 1;
  overflow-y: auto;
  background-color: var(--bg-content);
  transition: background-color 0.3s;
}

/* Estilo extra por si tienes tarjetas en tus vistas */
.card, .v-card {
  background-color: var(--bg-card) !important;
  color: var(--text-main) !important;
  border: 1px solid var(--border-ui) !important;
}
</style>