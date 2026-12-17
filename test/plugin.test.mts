import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';

const dir = mkdtempSync(join(tmpdir(), 'sculta project '));
const cache = join(dir, 'cache');
const skill = resolve('skills/sculta-3d-modeling');
const cli = join(skill, 'scripts/sculta.mts');
const radio = join(skill, 'examples/radio.sculta');
const run = (args: string[], input = '', home = cache) => spawnSync(process.execPath, [cli, ...args], {
  cwd: dir, input, encoding: 'utf8', timeout: 60000,
  env: { ...process.env, SCULTA_CACHE: home },
});
after(() => rmSync(dir, {recursive: true, force: true}));

interface Manifest { name: string; version: string; description: string }
interface Publisher { output: string[] }
interface Server { command: string; args: string[] }
interface Config { mcpServers: { 'sculta-3d-modeling': Server } }
interface Part { genus: number; size: number[]; components: number; consistent_winding: boolean; watertight: boolean; non_manifold_edges: number; degenerate_faces: number }
interface Report { lint: { clean: boolean }; ok: boolean; parts: { [name: string]: Part } }
interface Reply {
  id: number;
  result: { tools: { name: string }[]; isError: boolean; content: { text: string }[] };
}

test('all client manifests and the release payload agree', () => {
  const vendor: Publisher = JSON.parse(readFileSync('vendor.json','utf8'));
  const pkg: Manifest = JSON.parse(readFileSync('package.json','utf8'));
  for (const name of ['.claude-plugin','.codex-plugin','.cursor-plugin','.antigravity-plugin','.']) {
    const manifest: Manifest = JSON.parse(readFileSync(join(name,'plugin.json'),'utf8'));
    for (const key of ['name','version','description'] as const) assert.equal(manifest[key],pkg[key]);
    assert.ok(vendor.output.includes(name === '.' ? 'plugin.json' : name));
  }
  assert.ok(vendor.output.includes('skills'));
  assert.ok(vendor.output.every(path => existsSync(path) && !path.startsWith('showcase')));
  assert.ok(existsSync(join(skill,'SKILL.md')));
  for (const path of ['.mcp.json','mcp.json','mcp_config.json']) {
    assert.ok(vendor.output.includes(path));
    const config: Config = JSON.parse(readFileSync(path,'utf8'));
    const server = config.mcpServers['sculta-3d-modeling'];
    assert.equal(server.command,'node');
    assert.deepEqual(server.args.map(arg=>arg.replace(/^\$\{(?:CLAUDE_)?PLUGIN_ROOT\}/,process.cwd())),[cli,'mcp']);
  }
});

test('a cold launch gets the pinned engine and warm launches work offline', () => {
  for (let i = 0; i < 2; i++) {
    const result = run(['version']);
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/^sculta 0\.4\.7/);
    assert.ok(existsSync(join(cache,'sculta-3d-0.4.7.tgz')));
  }
});

test('a corrupted archive fails closed before extraction', () => {
  const bad = join(dir,'corrupt');
  mkdirSync(bad);
  writeFileSync(join(bad,'sculta-3d-0.4.7.tgz'),'invalid');
  const result = run(['version'],'',bad);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/SHA-256/);
});

test('build keeps editable input, full assembly, geometry audit and previews together', () => {
  const result = run(['build', radio, 'my radio']);
  assert.equal(result.status,0,result.stderr);
  const asset = (ext: string): Buffer => readFileSync(join(dir, 'my radio', 'radio.'+ext));
  assert.deepEqual(asset('sculta'), readFileSync(radio));
  assert.equal(asset('png').toString('ascii',1,4), 'PNG');
  assert.match(asset('svg').toString(), /<svg/);
  const glb = asset('glb');
  assert.equal(glb.toString('utf8',0,4),'glTF');
  assert.equal(glb.readUInt32LE(8),glb.length);
  const info: Report = JSON.parse(asset('json').toString());
  assert.equal(info.ok,true);
  assert.equal(info.lint.clean,true);
  assert.equal(info.parts.grille?.genus,11);
  assert.equal(Object.keys(info.parts).length,18);
  assert.deepEqual(info.parts.cabinet?.size.map(Math.round),[192,58,116]);
  for (const name of ['cabinet','grille','tuning']) {
    assert.ok(info.parts[name]?.watertight);
    assert.ok(glb.includes('"'+name+'"'),name);
  }
  for (const part of Object.values(info.parts)) {
    assert.equal(part.non_manifold_edges,0);
    assert.equal(part.consistent_winding,true);
    assert.equal(part.degenerate_faces,0);
  }
  assert.notEqual(run(['build',radio,'my radio']).status,0);
  assert.deepEqual(asset('glb'),glb);
});

test('invalid builds explain usage or report engine errors and leave no partial output', () => {
  for (const args of [[],['a.txt','bad'],['','bad'],[radio,''],[radio,'bad','extra']]) {
    assert.match(run(['build',...args]).stderr,/Usage:/);
  }
  writeFileSync(join(dir,'invalid.sculta'),'cannot_build(');
  const result = run(['build','invalid.sculta','failed']);
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/error/i);
  assert.ok(!existsSync(join(dir,'failed')));
});

test('CLI supports a separate single-part millimetre design and rejects mistakes', () => {
  const ok = run(['eval','--unit','mm','--out','washer.stl','-'],'hub = pipe(12,6,4)');
  assert.equal(ok.status,0,ok.stderr);
  assert.ok(readFileSync(join(dir,'washer.stl')).length>84);
  assert.notEqual(run(['nonsense']).status,0);
});

test('MCP supports editing, inspection, rollback and workspace-scoped file access', () => {
  const calls = [
    {method:'initialize',params:{}},
    {method:'tools/list',params:{}},
    ...[
      {name:'eval',arguments:{code:'ring = pipe(1,0.8,0.2)'}},
      {name:'tx',arguments:{action:'checkpoint',tag:'first'}},
      {name:'eval',arguments:{code:'cap = box(2,2,0.1)'}},
      {name:'tx',arguments:{action:'rollback',tag:'first'}},
      {name:'inspect',arguments:{part:'ring'}},
      {name:'export',arguments:{path:'ring.glb',scene:true}},
      {name:'export',arguments:{path:'../'+dir.split('/').at(-1)+'-escape.glb'}},
      {name:'eval',arguments:{code:'bad = load("../outside.stl")'}},
    ].map(params=>({method:'tools/call',params}))
  ];
  const input = calls.map((req,id)=>JSON.stringify({jsonrpc:'2.0',id,...req})).join('\n')+'\n';
  const result = run(['mcp'],input);
  assert.equal(result.status,0,result.stderr);
  const replies: Reply[] = result.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(replies.length,calls.length);
  assert.deepEqual(replies[1]?.result.tools.map(t=>t.name),['eval','inspect','tx','export']);
  for (const reply of replies.slice(2,8)) assert.equal(reply.result.isError,false, JSON.stringify(reply));
  const scene = readFileSync(join(dir,'ring.glb'));
  assert.ok(scene.includes('"ring"'));
  assert.ok(!scene.includes('"cap"'));
  for (const reply of replies.slice(-2)) {
    assert.equal(reply.result.isError,true);
    assert.match(JSON.stringify(reply.result.content),/outside the allowed/);
  }
});

test('the default cache works with a preloaded archive and an offline launcher', () => {
  const home = join(dir,'home');
  const cacheDir = join(home,'.cache','helms-ai','sculta');
  mkdirSync(cacheDir,{ recursive:true });
  const archive = 'sculta-3d-0.4.7.tgz';
  writeFileSync(join(cacheDir,archive),readFileSync(join(cache,archive)));
  const result = spawnSync(process.execPath,[cli,'version'], {
    env: {...process.env, SCULTA_CACHE:'', HOME:home, USERPROFILE:home,
      NODE_USE_ENV_PROXY:'1', HTTPS_PROXY:'http://localhost:1', NO_PROXY:''},
    encoding:'utf8', timeout:5000,
  });
  assert.equal(result.status,0,result.stderr);
});

test('a plate has three through holes, one component and millimetre dimensions', () => {
  const part = join(skill,'examples/mount.sculta');
  const result = run(['eval','--json','--strict','--out','plate.3mf','--out','plate.step',part]);
  assert.equal(result.status,0,result.stderr);
  const plate: Report = JSON.parse(result.stdout);
  assert.equal(plate.parts.plate?.genus,3);
  assert.equal(plate.parts.plate?.components,1);
  assert.deepEqual(plate.parts.plate?.size,[84,34,5]);
  assert.equal(readFileSync(join(dir,'plate.3mf')).toString('ascii',0,2),'PK');
  assert.match(readFileSync(join(dir,'plate.step'),'utf8'),/ISO-10303-21/);
});

test('rejects ambiguous filenames before they can split the output paths', () => {
  for (const name of ['a,b.sculta',' space.sculta','.sculta']) {
    writeFileSync(join(dir,name),'cube = box(1,1,1)');
    const result = run(['build',name,'output']);
    assert.match(result.stderr,/Usage:/);
    assert.ok(!existsSync(join(dir,'output')));
  }
});
