// The page's hand-made mint(string,bytes) encoding must match ethers byte for byte, and mint on the EVM.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { Interface } from '../../SPARKZ/sparkz/node_modules/ethers/lib.esm/index.js';
import { VM } from '@ethereumjs/vm';
import { Address, hexToBytes, bytesToHex } from '@ethereumjs/util';
const page = fs.readFileSync('../index.html', 'utf8');
const pick = (start, end) => page.slice(page.indexOf(start), page.indexOf(end, page.indexOf(start)));
const code = pick("const MINT_SELECTOR", "const hats =");
const mintData = new Function(code + '; return mintData;')();
const art = JSON.parse(fs.readFileSync('SnapbackHats.json', 'utf8'));
const iface = new Interface(art.abi);
for (const [n, u] of [['', 'data:image/png;base64,AA'], ['Zaal Hat', 'data:image/webp;base64,' + 'B'.repeat(20000)], ['x'.repeat(32), 'data:image/jpeg;base64,' + 'C'.repeat(31)]]) {
  assert.equal(mintData(n, u), iface.encodeFunctionData('mint', [n, new TextEncoder().encode(u)]));
}
const vm = await VM.create();
const A = new Address(hexToBytes('0x' + '33'.repeat(20)));
const C = (await vm.evm.runCall({ caller: A, data: hexToBytes(art.bytecode), gasLimit: 10_000_000n })).createdAddress;
const r = await vm.evm.runCall({ caller: A, to: C, data: hexToBytes(mintData('Test', 'data:image/webp;base64,' + 'D'.repeat(20000))), gasLimit: 30_000_000n });
assert.equal(r.execResult.exceptionError, undefined);
const topic = bytesToHex(r.execResult.logs[0][1][0]);
assert.equal(topic, '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef');
console.log('ENCODING MATCHES ETHERS, page mint works on the EVM, gas', r.execResult.executionGasUsed);
