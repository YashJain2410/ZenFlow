import 'dotenv/config';
import { spawn } from 'node:child_process';

// Keep the development stack on one origin. Deployments may run the two
// processes separately by pointing PANICANCHOR_API_URL at the FastAPI service.
const externalApi = process.env.PANICANCHOR_API_URL;
const processes = [];
let stopping = false;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) child.kill('SIGTERM');
  process.exitCode = exitCode;
}

if (!externalApi) {
  const python = process.env.PANICANCHOR_PYTHON || 'python3';
  const backend = spawn(python, [
    '-m', 'uvicorn', 'panicanchor_api.app:app', '--host', '127.0.0.1', '--port', '8010',
  ], { stdio: 'inherit' });
  backend.on('error', () => console.error('Could not start FastAPI. Local wellness tools remain available.'));
  backend.on('exit', code => {
    if (!stopping && code !== 0) console.error('FastAPI is unavailable. Check requirements.txt and the local API port.');
  });
  processes.push(backend);
}

const dev = process.argv.includes('--dev');
if (dev && process.argv.includes('--auth-emulator')) {
  process.env.VITE_FIREBASE_AUTH_EMULATOR_SAME_ORIGIN = 'true';
  process.env.PORT = process.env.ZENFLOW_AUTH_PORT || '3002';
  process.env.DISABLE_HMR = 'true';
  delete process.env.MONGODB_URI;
}
const web = spawn(process.execPath, dev ? ['--import', 'tsx', 'server.ts', '--dev'] : ['dist/server.cjs'], {
  stdio: 'inherit',
});
web.on('error', () => stop(1));
web.on('exit', code => stop(code ?? 0));
processes.push(web);

process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
