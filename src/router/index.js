import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import SqlView from '../views/SqlView.vue'
import TraspasoView from '../views/TraspasoView.vue'
import ParametrosView from '../views/ParametrosView.vue'

const routes = [
  { path: '/', component: HomeView },           // <--- AQUÍ: Ahora cargará la pantalla limpia
  { path: '/traspaso', component: TraspasoView }, // <--- AQUÍ: Ahora cargará los paneles
  { path: '/sql', component: SqlView },
  { path: '/parametros', component: ParametrosView }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router