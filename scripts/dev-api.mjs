import { spawn } from 'node:child_process';
import { loadDevDatabaseConfig } from './dev-config.mjs';

const config=await loadDevDatabaseConfig();
const port=Number(config.PORT||process.env.PORT||config.API_PORT||process.env.API_PORT||5002);
let alreadyRunning=false;
try{
  const response=await fetch(`http://127.0.0.1:${port}/api/health`,{signal:AbortSignal.timeout(1000)});
  const health=await response.json();
  alreadyRunning=response.ok&&health.status==='ok'&&health.database==='postgresql';
}catch{}

if(alreadyRunning){
  // Health alone cannot tell us whether the process is running the current API
  // source. Probe an endpoint added with the careers API before silently reusing it.
  let careersAvailable=false;
  try{
    const response=await fetch(`http://127.0.0.1:${port}/api/career-jobs`,{signal:AbortSignal.timeout(2000)});
    careersAvailable=response.status!==404;
  }catch{}
  if(careersAvailable){
    console.log(`Meraki API is already healthy on port ${port} and has the careers API; reusing the running server.`);
  }else{
    console.error(`A healthy but outdated API is already running on port ${port}. Stop that process, then run npm run dev:api again so the careers routes can load.`);
    process.exit(1);
  }
}else{
  const child=spawn(process.execPath,['backend/index.mjs'],{cwd:process.cwd(),stdio:'inherit',env:{...process.env,...config},windowsHide:true});
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>child.kill(signal));
  child.on('error',error=>{console.error(`Development API could not start: ${error.message}`);process.exitCode=1;});
  child.on('exit',(code,signal)=>{process.exitCode=code??(signal?1:0);});
}
