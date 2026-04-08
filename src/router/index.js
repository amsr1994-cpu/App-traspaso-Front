import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import SqlView from '../views/SqlView.vue'
import TraspasoView from '../views/TraspasoView.vue'
import ParametrosView from '../views/ParametrosView.vue'
// 1. IMPORTAMOS LA NUEVA VISTA
import DatosView from '../views/DatosView.vue' 
import VisualView from '../views/VisualView.vue'

const routes = [
  { path: '/', component: HomeView },
  { path: '/traspaso', component: TraspasoView },
  { path: '/sql', component: SqlView },
  { path: '/parametros', component: ParametrosView },
  // 2. AÑADIMOS LA RUTA PARA DATOS
  { path: '/datos', component: DatosView },
  { path: '/visualizador',name: 'visualizador',component: VisualView}
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router