import { createApp } from 'vue'
import init from './wasm/webcore.js'
import App from './App.vue'
import 'katex/dist/katex.min.css'
import './style.css'

init().then(() => createApp(App).mount('#app'))
