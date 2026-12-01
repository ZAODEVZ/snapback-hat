// Compiles SnapbackHats.sol to SnapbackHats.json (abi + bytecode), used by the hat page and deploy page.
import fs from 'node:fs';
import solc from 'solc';
const input = { language: 'Solidity', sources: { 'SnapbackHats.sol': { content: fs.readFileSync('SnapbackHats.sol', 'utf8') } },
  settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: 'paris', outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } } } };
const findImports = (p) => { try { return { contents: fs.readFileSync(`node_modules/${p}`, 'utf8') }; } catch { return { error: 'not found' }; } };
const out = JSON.parse(solc.compile(JSON.stringify(input), { import: findImports }));
const errs = (out.errors || []).filter((e) => e.severity === 'error');
if (errs.length) { console.error(errs.map((e) => e.formattedMessage).join('\n')); process.exit(1); }
const c = out.contracts['SnapbackHats.sol'].SnapbackHats;
fs.writeFileSync('SnapbackHats.json', JSON.stringify({ compiler: solc.version(), abi: c.abi, bytecode: '0x' + c.evm.bytecode.object }, null, 1));
console.log('built', (c.evm.bytecode.object.length / 2) | 0, 'bytes', solc.version());
