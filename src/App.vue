<script setup>
import { ref, onMounted } from 'vue';

// --- 1. LÓGICA DEL SIDEBAR (Expandir/Comprimir) ---
const isCollapsed = ref(localStorage.getItem('sidebar_collapsed') === 'true');

const toggleSidebar = () => {
  isCollapsed.value = !isCollapsed.value;
  // Solo guardamos preferencia en PC, en móvil siempre empieza cerrado
  if (window.innerWidth > 768) {
    localStorage.setItem('sidebar_collapsed', isCollapsed.value);
  }
};

// --- 2. LÓGICA DEL MODO CLARO (Lo que faltaba) ---
const isLightMode = ref(localStorage.getItem('theme') === 'light');

// Función que se ejecuta al pulsar el botón Sol/Luna
const toggleTheme = () => {
  isLightMode.value = !isLightMode.value;
  localStorage.setItem('theme', isLightMode.value ? 'light' : 'dark');
  
  applyTheme(); // Cambia los colores de la web

  // AVISO GLOBAL: Importante para que los gráficos se redibujen
  window.dispatchEvent(new Event('theme-changed'));
};

// Aplica la clase al body
const applyTheme = () => {
  if (isLightMode.value) {
    document.body.classList.add('light-mode');
  } else {
    document.body.classList.remove('light-mode');
  }
};

// Al cargar el componente, aplicamos el tema guardado
onMounted(() => {
  applyTheme();
  if (window.innerWidth <= 768) {
    isCollapsed.value = true;
  }
});
</script>

<template>
  <div class="app-container">
    <button class="mobile-menu-toggle" @click="toggleSidebar">
      {{ isCollapsed ? '☰' : '✕' }}
    </button>
    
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
            <span class="nav-icon">📄</span>
            <span v-show="!isCollapsed" class="nav-text">VISTA DOCUMENTOS</span>
          </router-link>
        </li>
        <li>
          <router-link to="/nuevo-datos">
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
/* --- 1. SISTEMA DE VARIABLES Y RESET TOTAL (Elimina scroll derecho) --- */
:root {
  /* MODO OSCURO */
  --bg-body: #0b3d4f;
  --bg-sidebar: #0d2b33;
  --bg-content: #0b3d4f;
  --bg-card: #102a31;
  --text-main: #ffffff;
  --text-muted: #a0aec0;
  --border-ui: rgba(255, 255, 255, 0.1); 
  --hover-ui: rgba(255, 255, 255, 0.05);
  --input-bg: #0b1e24;
}

body.light-mode {
  --bg-body: #f0f2f5;
  --bg-sidebar: #ffffff;
  --bg-content: #f0f2f5;
  --bg-card: #ffffff;
  --text-main: #1a202c;
  --text-muted: #4a5568;
  --border-ui: #e2e8f0;
  --hover-ui: #edf2f7;
  --input-bg: #ffffff;
}

html {
  /* CORREGIDO: Eliminamos 'stable' para que no reserve el hueco de la barra */
  scrollbar-gutter: auto !important; 
}

/* LA CLAVE: Bloqueamos el scroll en los padres de todo el proyecto */
/* --- 1. RESET TOTAL Y OCULTACIÓN VISUAL DE SCROLL --- */
html, body, #app {
  margin: 0 !important;
  padding: 0 !important;
  height: 100vh !important;
  width: 100% !important;
  max-height: 100vh !important;
  max-width: 100vw !important;
  
  /* Bloqueo funcional */
  overflow: hidden !important; 
  position: fixed; 
  
  /* OCULTAR BARRA VISUALMENTE EN TODOS LOS NAVEGADORES */
  scrollbar-width: none !important;          /* Firefox */
  -ms-overflow-style: none !important;       /* IE y Edge antiguo */
  background-color: var(--bg-body);
  color: var(--text-main);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  transition: background-color 0.3s ease, color 0.3s ease;
}

/* CORREGIDO: Aplicamos el borrado a TODOS los elementos de la web para Chrome/Safari */
*::-webkit-scrollbar {
  display: none !important;
  width: 0 !important;
  height: 0 !important;
}

* { 
  box-sizing: border-box; 
  /* CORREGIDO: Cambiamos 'thin' por 'none' para eliminar la barra en Firefox */
  scrollbar-width: none !important; 
  -ms-overflow-style: none !important;
}

/* --- 2. ESTRUCTURA PRINCIPAL (PC) --- */
.app-container {
  display: flex;
  height: 100vh !important;
  width: 100vw !important;
  max-height: 100vh !important;
  overflow: hidden !important;
}

/* OCULTAR BOTÓN MÓVIL EN PC */
.mobile-menu-toggle { display: none !important; }

/* --- 3. SIDEBAR (PC) --- */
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

.sidebar.collapsed { width: 70px; }

/* --- AJUSTE LOGO PEQUEÑO (COMO ANTES) --- */
.sidebar-header {
  padding: 15px 10px;          /* Reducimos padding vertical (antes 30px) */
  text-align: center;
  border-bottom: 1px solid var(--border-ui);
  min-height: 60px;
  display: flex;
  justify-content: center;
  align-items: center;
}

.sidebar-logo {
  max-width: 90px;             /* Logo más pequeño (antes 120px) */
  height: auto;
  transition: max-width 0.3s ease;
}

.sidebar.collapsed .sidebar-logo {
  max-width: 40px;             /* Logo mini cuando está colapsado */
}

/* logo-mini para texto AMS */
.logo-mini {
  font-weight: bold;
  color: #3aa6ff;
  font-size: 1.2rem;
}

/* --- LINKS DE NAVEGACIÓN (PC) --- */
.nav-links { list-style: none; padding: 0; margin: 20px 0; flex-grow: 1; overflow-y: auto; }
.nav-links li { margin: 5px 10px; }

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

.sidebar.collapsed .nav-links a { justify-content: center; padding: 12px 0; }

.nav-icon { font-size: 1.2rem; min-width: 30px; text-align: center; }
.nav-text { margin-left: 10px; white-space: nowrap; }

/* Link activo y hover */
.nav-links a.router-link-active { background-color: #718096; color: white; font-weight: bold; }
.nav-links a:hover { background-color: var(--hover-ui); color: #3aa6ff; }

/* --- FOOTER DEL SIDEBAR --- */
.sidebar-footer { display: flex; flex-direction: column; border-top: 1px solid var(--border-ui); }
.toggle-btn, .theme-btn { background: transparent; border: none; color: var(--text-muted); padding: 15px; cursor: pointer; width: 100%; font-size: 0.8rem; display: flex; align-items: center; justify-content: flex-start; gap: 10px; }
.theme-btn { padding-left: 22px; }
.sidebar.collapsed .theme-btn, .sidebar.collapsed .toggle-btn { justify-content: center; padding-left: 15px; }
.toggle-btn:hover, .theme-btn:hover { background: var(--hover-ui); color: var(--text-main); }
.theme-btn .nav-text { font-weight: 600; }

/* --- 4. ÁREA DE CONTENIDO (PC - Scroll Independiente) --- */
.content {
  flex: 1;
  height: 100vh;
  max-height: 100vh;
  /* CORREGIDO: Cambiamos a auto para que la barra se elimine si el contenido es corto */
  overflow-y: hidden !important; 
  overflow-x: hidden !important; 
  background-color: var(--bg-content);
  padding: 10px;
  min-width: 0;
  transition: background-color 0.3s;
}

/* --- 5. VISTA MÓVIL (768px) --- */
@media (max-width: 768px) {
  .app-container { display: block; }

  /* Botón flotante ABAJO */
  .mobile-menu-toggle {
    display: flex !important;
    position: fixed;
    bottom: 30px; 
    left: 20px;
    top: auto !important; 
    z-index: 3000;
    background-color: #3498db;
    color: white;
    border: none;
    width: 60px;
    height: 60px;
    border-radius: 50%;
    font-size: 1.5rem;
    justify-content: center;
    align-items: center;
    box-shadow: 0 4px 15px rgba(0,0,0,0.4);
  }

  /* SIDEBAR: Vuela sobre el contenido */
  .sidebar {
    position: fixed !important;
    transform: translateX(-100%);
    z-index: 2000;
    width: 280px !important;
    height: 100vh;
    border-right: 1px solid var(--border-ui);
    box-shadow: 10px 0 20px rgba(0,0,0,0.3);
  }

  .sidebar:not(.collapsed) { transform: translateX(0); }

  /* --- AJUSTE DATOS CENTRADOS EN MÓVIL --- */
  .nav-links li { margin: 10px 15px; }

  .nav-links a {
    justify-content: center !important; 
    padding: 15px !important;
    text-align: center;
  }

  .nav-text {
    margin-left: 8px !important;
    font-size: 0.9rem;
  }

  /* Pie de sidebar en móvil (centrado) */
  .sidebar-footer {
    padding: 20px 15px !important;
    margin-top: auto; 
    justify-content: center !important;
    align-items: center;
  }

  .sidebar-footer .toggle-btn {
    display: none !important; 
  }

  /* Botón Modo Claro centrado en móvil */
  .sidebar-footer .theme-btn {
    width: 100% !important;
    justify-content: center !important; 
    background: var(--hover-ui) !important;
    padding: 12px !important;
    border-radius: 10px !important;
    border: 1px solid var(--border-ui);
    display: flex !important;
    gap: 10px;
    font-size: 0.9rem !important;
  }

  /* Contenido principal */
  .content {
    width: 100% !important;
    padding: 15px !important;
    padding-top: 20px !important;
    /* CORREGIDO: Usamos height fijo para evitar que empuje el scroll del body */
    height: 100vh !important; 
  }
}
</style>