import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {exportHtmlFile,findProjectIdByDirectory,listProjectFiles,resolveOpenDesignCli,verifyProject} from '../../../scripts/open-design-cli.mjs';

const dir=process.env.CANVAS_ACCEPTANCE_DIR || 'components/html-canvas/benchmark/reports/phase01-03-full-regression';
const project='projects/walk-earn';
const {openDesignProjectId:id}=JSON.parse(await readFile(join(project,'project.json')));
const result={id,binding:'UNVERIFIED'};
const temp=await mkdtemp(join(tmpdir(),'canvas-verify-binding-'));
try{
  result.cli=(await resolveOpenDesignCli()).version;
  try{await verifyProject(id,project,true);result.binding='PASS';}
  catch(e){result.error=e.message;if(e.message.includes('PROJECT_NOT_FOUND')||e.message.includes('不匹配'))result.binding='FAIL';}
  result.directoryBinding=await findProjectIdByDirectory(project);
  if(result.directoryBinding){
    const files=await listProjectFiles(result.directoryBinding),file='preview/screens/home.html';
    if(files.has(file)){
      const target=join(temp,'home.html');
      await exportHtmlFile(result.directoryBinding,file,target);
      const content=await readFile(target);
      result.export={file,bytes:content.length,html:/<(?:!doctype html|html)/i.test(content.toString())};
    }
  }
}catch(e){result.lookupError=e.message;}
finally{
  await mkdir(dir,{recursive:true});await writeFile(join(dir,'opendesign.json'),JSON.stringify(result,null,2)+'\n');
  await rm(temp,{recursive:true,force:true});
}
console.log(result.binding,'configured project binding',result.export?.html?'verified HTML export':'export unavailable');
if(result.binding==='FAIL')process.exitCode=1;
