<template>
  <div class="traspaso-container">
    <h1 class="main-title">VISTA TRASPASO</h1>

    <div class="comparison-grid">
      
      <div class="pill-card">
        <div class="card-header">
          <i class="bi bi-box-arrow-in-right"></i> ORIGEN
        </div>
        <div class="table-wrapper">
          <p class="placeholder-msg">Esperando conexión de origen...</p>
        </div>
      </div>

      <div class="pill-card">
        <div class="card-header">
          <i class="bi bi-box-arrow-right"></i> DESTINO
        </div>
        <div class="table-wrapper">
          <p class="placeholder-msg">Esperando conexión de destino...</p>
        </div>
      </div>

    </div>

    <div class="actions-bar" v-if="puedeTraspasar">
        <button class="btn-ams btn-blue">INICIAR TRASPASO</button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';

// Variables reactivas para controlar la vista
const puedeTraspasar = ref(false);
const datosOrigen = ref([]);
const datosDestino = ref([]);
</script>

<style scoped>
/* Estilos basados en tu diseño original de Razor */
.traspaso-container {
  padding: 20px;
  background-color: #0b3d4f;
  min-height: 100%;
}

.main-title {
  text-align: center;
  color: white;
  font-weight: 300;
  letter-spacing: 2px;
  margin-bottom: 30px;
}

.comparison-grid {
  display: grid;
  grid-template-columns: 1fr 1fr; /* Dos columnas iguales */
  gap: 25px;
  height: 70vh;
}

.pill-card {
  background: #051d25;
  border: 1px solid #1a4d5e;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.card-header {
  background: rgba(255, 255, 255, 0.03);
  padding: 10px 20px;
  color: #ffd700;
  font-weight: bold;
  font-size: 0.9rem;
  border-bottom: 1px solid #1a4d5e;
}

.table-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.placeholder-msg {
  color: #546e7a;
  font-style: italic;
  font-size: 0.9rem;
}

.actions-bar {
    margin-top: 20px;
    display: flex;
    justify-content: center;
}

/* Reutilizando tus botones de AMS */
.btn-ams {
  border: none;
  padding: 12px 30px;
  border-radius: 25px;
  color: white;
  font-weight: bold;
  cursor: pointer;
}
.btn-blue { background: #007bff; }
</style>