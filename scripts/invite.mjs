import {invite} from '../backend/postgres.js'
const email=process.argv[2]
if(!/^\S+@\S+\.\S+$/.test(email))throw new Error('Informe o e-mail do comprador.')
try{console.log(await invite(email))}catch{console.error('Falha ao gerar convite. Verifique a conexão privada com o banco.');process.exitCode=1}
