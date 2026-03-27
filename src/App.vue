<template>
  <div class="app-container">
    <nav class="sidebar">
      <div class="sidebar-header">
        <img src="/logo2.webp" alt="AMSYSTEM" class="sidebar-logo">
      </div>

      <ul class="nav-links">
        <li><router-link to="/">INICIO</router-link></li>
        <li><router-link to="/sql">Vista SQL</router-link></li>
        <li><router-link to="/traspaso">Vista Traspaso</router-link></li>
        <li><router-link to="/parametros">Vista Parámetros</router-link></li>
    </ul>

    </nav>

    <main class="content">
      <router-view></router-view>
    </main>
  </div>
</template>

<style>
/* Estilos base para eliminar espacios blancos */
html, body, #app {
  margin: 0;
  padding: 0;
  height: 100%;
  background-color: #0b3d4f;
}

.app-container {
  display: flex;
  height: 100vh;
}

/* SIDEBAR - Estilo exacto de tu captura */
.sidebar {
  width: 260px;
  background-color: #0d2b33; /* El tono azul petróleo oscuro */
  display: flex;
  flex-direction: column;
  border-right: 1px solid rgba(255, 255, 255, 0.05);
}

.sidebar-header {
  padding: 30px 20px;
  text-align: center;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1); /* Línea divisoria tenue */
}

.sidebar-logo {
  max-width: 140px; /* Ajusta según el tamaño de tu imagen */
  height: auto;
}

.nav-links {
  list-style: none;
  padding: 0;
  margin: 20px 0;
}

.nav-links li {
  margin: 5px 15px;
}

.nav-links a {
  display: block;
  padding: 12px 20px;
  color: #a0aec0; /* Color grisáceo para texto no activo */
  text-decoration: none;
  font-size: 0.95rem;
  text-align: center;
  transition: all 0.2s ease;
  border-radius: 8px; /* Bordes redondeados como en la foto */
}

/* ESTADO ACTIVO (Botón gris como en tu captura) */
.nav-links a.router-link-active {
  background-color: #718096; /* El color gris del botón INICIO activo */
  color: white;
  font-weight: bold;
}

.nav-links a:hover:not(.router-link-active) {
  background-color: rgba(255, 255, 255, 0.05);
  color: white;
}

.content {
  flex: 1;
  overflow-y: auto;
  background-color: #0b3d4f;
}
</style>