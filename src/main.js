import { createApp } from 'vue'
import App from './App.vue'
import router from './router' // Esto importa el archivo de arriba
import 'bootstrap-icons/font/bootstrap-icons.css' // Iconos locales

const app = createApp(App)
app.use(router) // ¡ESTA LÍNEA ES VITAL!
app.mount('#app')