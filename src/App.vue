<script setup>
import { ref } from 'vue';

// --- LÓGICA DEL SIDEBAR ---

// Estado para controlar si el menú está comprimido o no
// Lo recuperamos de localStorage para que la interfaz se mantenga como el usuario la dejó
const isCollapsed = ref(localStorage.getItem('sidebar_collapsed') === 'true');

// Función para alternar el estado del sidebar y guardarlo en el navegador
const toggleSidebar = () => {
  isCollapsed.value = !isCollapsed.value;
  localStorage.setItem('sidebar_collapsed', isCollapsed.value);
};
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
      </ul>

      <button class="toggle-btn" @click="toggleSidebar" :title="isCollapsed ? 'Expandir' : 'Comprimir'">
        {{ isCollapsed ? '▶' : '◀' }}
      </button>
    </nav>

    <main class="content">
      <router-view></router-view>
    </main>
  </div>
</template>

<style>
/* --- ESTILOS BASE Y RESET --- */
html, body, #app {
  margin: 0;
  padding: 0;
  height: 100%;
  background-color: #0b3d4f;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.app-container {
  display: flex;
  height: 100vh;
}

/* --- SIDEBAR (BARRA LATERAL) --- */
.sidebar {
  width: 240px; 
  background-color: #0d2b33;
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(255, 255, 255, 0.05);
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1); /* Transición suave de ancho */
  position: relative;
  flex-shrink: 0;
}

/* Estado comprimido: solo caben los iconos */
.sidebar.collapsed {
  width: 70px;
}

.sidebar-header {
  padding: 30px 10px;
  text-align: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  min-height: 50px;
}

.sidebar-logo {
  max-width: 120px;
  height: auto;
}

.logo-mini {
  color: #3aa6ff;
  font-weight: bold;
  font-size: 0.8rem;
}

/* --- ESTILOS DE LOS LINKS --- */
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
  color: #a0aec0;
  text-decoration: none;
  font-size: 0.85rem;
  transition: all 0.2s ease;
  border-radius: 8px;
  justify-content: flex-start;
}

/* Cuando el sidebar está comprimido, centramos los iconos */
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
  white-space: nowrap; /* Evita que el texto se rompa en dos líneas al comprimir */
}

/* Estilo para el link que está activo actualmente */
.nav-links a.router-link-active {
  background-color: #718096;
  color: white;
  font-weight: bold;
}

.nav-links a:hover {
  background-color: rgba(255, 255, 255, 0.05);
  color: #3aa6ff;
}

/* --- BOTÓN DE CONTROL (FOOTER DEL SIDEBAR) --- */
.toggle-btn {
  background: rgba(255, 255, 255, 0.05);
  border: none;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  color: #a0aec0;
  padding: 15px;
  cursor: pointer;
  width: 100%;
  text-align: center;
  font-size: 0.8rem;
  transition: background 0.2s;
}

.toggle-btn:hover {
  background: rgba(255, 255, 255, 0.1);
  color: white;
}

/* --- ÁREA DE CONTENIDO PRINCIPAL --- */
.content {
  flex: 1;
  overflow-y: auto; /* Permite scroll si el contenido es largo */
  background-color: #0b3d4f;
  transition: all 0.3s;
}
</style>