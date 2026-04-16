<template>
  <div class="home-container">
    <div class="welcome-box">
      <h1 class="main-title">BIENVENIDO A TRASPASOS AM SYSTEM</h1>
      <p class="subtitle">Seleccione una opción del menú lateral para comenzar.</p>
    </div>
  </div>
</template>

<style scoped>
.home-container {
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  /* Ya usabas la variable, lo cual es perfecto */
  background-color: var(--bg-body);
  transition: background-color 0.3s ease;
}

.welcome-box { 
  text-align: center; 
  /* Eliminamos 'color: white' y usamos la variable de texto principal */
  color: var(--text-main); 
  transition: color 0.3s ease;
}

.main-title { 
  font-weight: 300; 
  letter-spacing: 3px; 
  margin-bottom: 10px; 
  /* Aseguramos que el título destaque */
  color: var(--text-main);
}

.subtitle { 
  /* Usamos la variable de texto atenuado para el subtítulo */
  color: var(--text-muted); 
  font-size: 1.1rem; 
}
</style>