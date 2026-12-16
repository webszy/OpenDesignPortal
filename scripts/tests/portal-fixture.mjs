import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {cp, mkdir, symlink, writeFile} from 'node:fs/promises';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline';

const source = fileURLToPath(new URL('../../', import.meta.url));

// Build from local source files. No user projects, credentials, generated data
// or integration modules are copied into this temporary workspace.
export async function buildPortalFixture(root, slug) {
  for (const file of ['package.json', 'wrangler.jsonc', '_template', 'portal', 'scripts', 'worker', 'components/html-canvas']) {
    await cp(join(source, file), join(root, file), {
      recursive: true,
      filter: path => !['integrations', 'tests', 'examples', 'benchmark', '.generated'].includes(basename(path)),
    });
  }
  await mkdir(join(root, 'node_modules'));
  for (const pkg of ['parse5', 'serve-static']) {
    await symlink(resolve(source, 'node_modules', pkg), join(root, 'node_modules', pkg), 'junction');
  }
  const run = (name, ...args) => execFileSync(process.execPath, [`scripts/${name}.mjs`, ...args], {
    cwd: root, env: {HOME: root, PATH: dirname(process.execPath)}, stdio: 'inherit',
  });
  const put = async (project, file, body) => {
    const target = join(root, 'projects', project, file);
    await mkdir(dirname(target), {recursive: true});
    await writeFile(target, body);
  };
  run('create-project', slug);
  await put(slug, 'preview/assets/page.css', 'body { margin: 0; background: #f0f4fa; }');
  const components = `<link rel="stylesheet" href="../assets/components/v/1/styles.css">
    <script type="module" src="../assets/components/v/1/index.js"></script>`;
  for (const name of ['first', 'home', 'home_v2', 'last']) {
    await put(slug, `preview/screens/${name}.html`,
      `<!doctype html><link rel="stylesheet" href="../assets/page.css">${components}<main><odp-button icon="plus">${name}</odp-button></main>`);
  }
  await put(slug, 'preview/components/button.html', '<!doctype html><button>Sample action</button>');
  await put(slug, 'preview/prototypes/index.html', `<!doctype html>${components}<main><odp-button>Sample prototype</odp-button></main>`);
  for (const version of ['v1.0', 'v1.1']) {
    await put(slug, `prd/${version}/index.html`, `<!doctype html><main>Requirements ${version}</main>`);
  }
  run('create-project', 'canvas-qa');
  await put('canvas-qa', 'preview/screens/home.html',
    '<!doctype html><title>QA temporary board</title><style>body{margin:0;background:#18976a}</style><main>QA</main>');
  await put('canvas-qa', 'prd/v1.0/acceptance.txt', 'Canvas QA attachment\n');
  for (const id of ['app-store', 'google-play', 'ads']) {
    for (const name of id === 'ads' ? ['listing.html'] : ['en/1.html', 'en/2.html', 'fr/1.html']) {
      await put('canvas-qa', `preview/marketing/${id}/${name}`, `<!doctype html><main>QA ${id} ${name}</main>`);
    }
  }
  run('build');
  return join(root, 'dist');
}

export async function withStaticPreview(root, visit) {
  const server = spawn(process.execPath, ['scripts/dev.mjs', '--port', '0'], {
    cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
  });
  const closed = once(server, 'close');
  try {
    for await (const line of createInterface({input: server.stdout})) {
      const url = line.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (url) return await visit(url[0]);
    }
    throw new Error('Local preview exited before serving the test project');
  } finally {
    server.kill();
    await closed;
  }
}
