import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
process.env.FORNO_DATA=mkdtempSync(join(tmpdir(),'forno-test-'))
const {createServer}=await import('vite')
const srv=await createServer({server:{port:5294,watch:null},optimizeDeps:{noDiscovery:true,include:['react','react-dom/client','react/jsx-dev-runtime','lucide-react','idb']},cacheDir:join(process.env.FORNO_DATA,'cache')})
await srv.listen()
try{
 const {stdout}=await promisify(execFile)(process.execPath,['avaliacao/contas.cjs'],{env:{...process.env,TEST_ORIGIN:'http://127.0.0.1:5294'}})
 console.log(stdout)
}finally{await srv.close()}
