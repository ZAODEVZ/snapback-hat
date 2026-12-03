// Verify SnapbackHats on Sourcify (free, no key): same compiler input as build.mjs, all imported sources inlined.
import fs from 'node:fs';
import solc from 'solc';
const [address, chainId = '8453'] = process.argv.slice(2);
const sources = { 'SnapbackHats.sol': { content: fs.readFileSync('SnapbackHats.sol', 'utf8') } };
const findImports = (p) => { try { const c = fs.readFileSync(`node_modules/${p}`, 'utf8'); sources[p] = { content: c }; return { contents: c }; } catch { return { error: 'not found' }; } };
const settings = { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } };
solc.compile(JSON.stringify({ language: 'Solidity', sources: { 'SnapbackHats.sol': sources['SnapbackHats.sol'] }, settings }), { import: findImports });
const stdJsonInput = { language: 'Solidity', sources, settings };
const body = { stdJsonInput, compilerVersion: solc.version().replace('.Emscripten.clang', ''), contractIdentifier: 'SnapbackHats.sol:SnapbackHats' };
console.log('sources', Object.keys(sources).length, 'compiler', body.compilerVersion);
const r = await fetch(`https://sourcify.dev/server/v2/verify/${chainId}/${address}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const j = await r.json(); console.log(r.status, JSON.stringify(j).slice(0, 300));
if (j.verificationId) {
  for (let i = 0; i < 20; i++) {
    await new Promise((z) => setTimeout(z, 5000));
    const s = await (await fetch(`https://sourcify.dev/server/v2/verify/${j.verificationId}`)).json();
    if (s.isJobCompleted) { console.log('done', JSON.stringify(s.contract || s.error).slice(0, 400)); break; }
  }
}
