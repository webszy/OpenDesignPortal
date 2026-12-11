import {spawnSync} from 'node:child_process';
// Keep independent suites running when a confirmed product defect turns one red.
for (const suite of ['unit','integration','e2e','portal']) {
  const child=spawnSync(process.platform==='win32'?'npm.cmd':'npm',['run',`test:canvas:${suite}`],{stdio:'inherit',shell:process.platform==='win32'});
  if(child.status!==0)process.exitCode=1;
}
