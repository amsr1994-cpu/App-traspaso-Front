import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import SqlView from '../views/SqlView.vue'
import TraspasoView from '../views/TraspasoView.vue'
import ParametrosView from '../views/ParametrosView.vue'
import DatosView from '../views/DatosView.vue' 
import VisualView from '../views/VisualView.vue'
import EstadisticasView from '../views/EstadisticasView.vue'
import NuevoDatosView from '../views/NuevoDatosView.vue'

const routes = [
  { path: '/', component: HomeView },
  { path: '/traspaso', component: TraspasoView },
  { path: '/sql', component: SqlView },
  { path: '/parametros', component: ParametrosView },
  { path: '/datos', component: DatosView },
  { path: '/visualizador',name: 'visualizador',component: VisualView},
  { path: '/estadisticas', component: EstadisticasView},
  { path: '/nuevo-datos', component: NuevoDatosView}

]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router