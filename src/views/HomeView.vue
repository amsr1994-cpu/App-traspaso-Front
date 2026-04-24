<template>
  <div class="home-wrapper">
    <transition name="fade-out-splash">
      <div v-if="showSplash" class="splash-screen">
        <div class="sync-loader">
          <div class="ring"></div>
          <div class="ring"></div>
          <div class="ring"></div>
          <span class="sync-text">AM SYSTEM </span>
        </div>
      </div>
    </transition>

    <transition name="fade-in-content">
      <div v-if="!showSplash" class="home-dashboard-content scroll-activo">
        
        <header class="home-header">
          <div class="welcome-text">
            <h1>AMS <span class="user-highlight">Traspasos 🚀</span></h1>
            <p>Estado actual de los sistemas de traspaso.</p>
          </div>
          <div class="server-status">
            <span class="status-dot"></span>
            <span class="status-text">SERVIDOR SQL: ONLINE</span>
          </div>
        </header>

        <div class="stats-overview">
          <div class="stat-card">
            <div class="stat-icon orange">⚡</div>
            <div class="stat-info">
              <span class="stat-value">124</span>
              <span class="stat-label">Traspasos Hoy</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon blue">📜</div>
            <div class="stat-info">
              <span class="stat-value">42</span>
              <span class="stat-label">Scripts Activos</span>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-icon green">✅</div>
            <div class="stat-info">
              <span class="stat-value">99.2%</span>
              <span class="stat-label">Tasa Éxito</span>
            </div>
          </div>
        </div>

        <div class="main-chart-section">
          <div class="chart-header">
            <h3>Histórico de Accesos al Sistema</h3>
          </div>
          <div class="canvas-container">
            <canvas ref="homeChartRef"></canvas>
          </div>
        </div>

      </div> 
    </transition>
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue';
import Chart from 'chart.js/auto';

const showSplash = ref(true);
const homeChartRef = ref(null);
let homeChartInstance = null;

const renderHomeChart = () => {
  if (!homeChartRef.value) return;
  if (homeChartInstance) homeChartInstance.destroy();

  const ctx = homeChartRef.value.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, 'rgba(52, 152, 219, 0.4)');
  gradient.addColorStop(1, 'rgba(52, 152, 219, 0)');

  homeChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
      datasets: [{
        label: 'Accesos',
        data: [65, 59, 80, 81, 56, 40, 30],
        borderColor: '#3498db',
        borderWidth: 3,
        pointBackgroundColor: '#3498db',
        pointRadius: 4,
        pointHoverRadius: 8,
        pointHoverBackgroundColor: '#ffffff',
        fill: true,
        backgroundColor: gradient,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { intersect: false, mode: 'index' },
      animations: {
        y: { duration: 2000, from: 500 },
        tension: { duration: 3000, easing: 'linear', from: 0.3, to: 0.5, loop: true }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: true,
          backgroundColor: 'rgba(11, 30, 36, 0.9)',
          padding: 12,
          cornerRadius: 10,
          callbacks: { label: (context) => `📈 ${context.parsed.y} Accesos` }
        }
      },
      scales: {
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
        x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
      }
    }
  });
};

onMounted(() => {
  // Duración del splash igual que antes para que no se haga largo
  setTimeout(async () => {
    showSplash.value = false;
    await nextTick();
    renderHomeChart();
  }, 2500);
});
</script>

<style scoped>
/* --- ESTRUCTURA Y SCROLL --- */
.home-wrapper { height: 100vh; background-color: var(--bg-app); overflow: hidden; }

.scroll-activo {
  flex: 1;
  height: 100%;
  overflow-y: auto !important;
  padding: 30px;
  max-width: 1200px;
  margin: 0 auto;
  scrollbar-width: none;
}
.scroll-activo::-webkit-scrollbar { display: none; }

/* --- NUEVO SPLASH SCREEN (Opción 3) --- */
.splash-screen {
  position: fixed; top: 0; left: 0; width: 100%; height: 100%;
  background: #0b0f19; display: flex; align-items: center; justify-content: center; z-index: 9999;
}

.sync-loader {
  position: relative; width: 180px; height: 180px;
  display: flex; align-items: center; justify-content: center;
}

.ring {
  position: absolute; width: 100%; height: 100%;
  border: 4px solid transparent; border-radius: 50%;
  border-top-color: #3498db;
  animation: spin-ring 2s linear infinite;
}

.ring:nth-child(2) {
  width: 80%; height: 80%;
  border-top-color: #2ecc71;
  animation-duration: 1.5s;
  animation-direction: reverse;
}

.ring:nth-child(3) {
  width: 60%; height: 60%;
  border-top-color: #f1c40f;
  animation-duration: 1s;
}

.sync-text {
  color: white; font-size: 0.7rem; font-weight: bold;
  letter-spacing: 3px; animation: pulse-text 1.5s infinite;
}

@keyframes spin-ring {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

@keyframes pulse-text {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
}

/* --- DASHBOARD --- */
.home-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 30px; }
.user-highlight { color: #3498db; font-weight: bold; }
.server-status { background: rgba(46, 204, 113, 0.1); padding: 8px 15px; border-radius: 20px; display: flex; align-items: center; gap: 8px; border: 1px solid rgba(46, 204, 113, 0.2); }
.status-dot { width: 8px; height: 8px; background: #2ecc71; border-radius: 50%; box-shadow: 0 0 8px #2ecc71; animation: pulse 2s infinite; }

.stats-overview { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; margin-bottom: 30px; }
.stat-card { background: var(--bg-card); padding: 20px; border-radius: 15px; border: 1px solid var(--border-ui); display: flex; align-items: center; gap: 15px; transition: transform 0.3s; }
.stat-card:hover { transform: translateY(-5px); box-shadow: 0 8px 15px rgba(0,0,0,0.2); border-color: #3498db; }
.stat-icon { font-size: 1.5rem; width: 50px; height: 50px; display: flex; align-items: center; justify-content: center; border-radius: 10px; }
.stat-icon.orange { background: rgba(230, 126, 34, 0.1); }
.stat-icon.blue { background: rgba(52, 152, 219, 0.1); }
.stat-icon.green { background: rgba(46, 204, 113, 0.1); }
.stat-value { display: block; font-size: 1.5rem; font-weight: bold; color: var(--text-main); }
.stat-label { color: var(--text-muted); font-size: 0.85rem; }

.main-chart-section { background: var(--bg-card); padding: 20px; border-radius: 15px; border: 1px solid var(--border-ui); margin-bottom: 40px; }
.canvas-container { height: 280px; }

/* TRANSICIONES */
.fade-out-splash-leave-active { transition: opacity 0.5s ease; }
.fade-out-splash-leave-to { opacity: 0; }
.fade-in-content-enter-active { transition: opacity 1s ease-out 0.3s; }
.fade-in-content-enter-from { opacity: 0; }

@media (max-width: 768px) {
  .home-header { flex-direction: column; text-align: center; gap: 15px; }
  .stats-overview { grid-template-columns: 1fr; }
}
</style>