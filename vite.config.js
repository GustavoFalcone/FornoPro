import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {api} from './server.mjs'
const setup=server=>{server.middlewares.use(api(true))}
export default defineConfig({plugins:[react(),{name:'forno-local',configureServer:setup,configurePreviewServer:setup}],server:{watch:{ignored:['**/avaliacao/**','**/output/**','**/tmp/**']},host:'127.0.0.1',port:5193,strictPort:true}})
