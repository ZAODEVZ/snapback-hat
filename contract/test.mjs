// In-memory EVM test of SnapbackHats: deploy, two wallets mint, metadata and image read back, bad input refused.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { VM } from '@ethereumjs/vm';
import { Address, hexToBytes, bytesToHex } from '@ethereumjs/util';
import { Interface } from '../../SPARKZ/sparkz/node_modules/ethers/lib.esm/index.js';

const art = JSON.parse(fs.readFileSync('SnapbackHats.json', 'utf8'));
const iface = new Interface(art.abi);
const vm = await VM.create();
const A = new Address(hexToBytes('0x' + '11'.repeat(20)));
const B = new Address(hexToBytes('0x' + '22'.repeat(20)));

const dep = await vm.evm.runCall({ caller: A, data: hexToBytes(art.bytecode), gasLimit: 10_000_000n });
assert.equal(dep.execResult.exceptionError, undefined, 'deploy');
const C = dep.createdAddress;
console.log('deployed, gas', dep.execResult.executionGasUsed);

async function call(from, fn, args = [], expectFail = false) {
  const r = await vm.evm.runCall({ caller: from, to: C, data: hexToBytes(iface.encodeFunctionData(fn, args)), gasLimit: 30_000_000n });
  if (expectFail) {
    assert.ok(r.execResult.exceptionError, `${fn} should fail`);
    let msg = '';
    try { msg = iface.parseError(bytesToHex(r.execResult.returnValue))?.name || ''; } catch {}
    try { msg = msg || new Interface(['function Error(string)']).decodeFunctionData('Error', bytesToHex(r.execResult.returnValue))[0]; } catch {}
    return msg;
  }
  assert.equal(r.execResult.exceptionError, undefined, `${fn} failed`);
  return { out: iface.decodeFunctionResult(fn, bytesToHex(r.execResult.returnValue)), gas: r.execResult.executionGasUsed };
}

const img = 'data:image/webp;base64,' + 'A'.repeat(15000);
const m1 = await call(A, 'mint', ['Zaal Hat', new TextEncoder().encode(img)]);
console.log('mint 15 KB image, gas', m1.gas);
assert.equal(m1.out[0], 1n);
const m2 = await call(B, 'mint', ['IMan', new TextEncoder().encode('data:image/png;base64,iVBOR')]);
assert.equal(m2.out[0], 2n);

assert.equal((await call(A, 'ownerOf', [1n])).out[0].toLowerCase(), A.toString());
assert.equal((await call(A, 'ownerOf', [2n])).out[0].toLowerCase(), B.toString());
assert.equal((await call(A, 'totalSupply')).out[0], 2n);
assert.equal((await call(A, 'imageURI', [1n])).out[0], img);
const uri = (await call(A, 'tokenURI', [1n])).out[0];
const meta = JSON.parse(Buffer.from(uri.split(',')[1], 'base64').toString());
assert.equal(meta.name, 'SNAPBACK #1: Zaal Hat');
assert.equal(meta.image, img);
assert.equal((await call(A, 'hatName', [2n])).out[0], 'IMan');

const enc = (s) => new TextEncoder().encode(s);
console.log('refused:', await call(A, 'mint', ['x', enc('hello')], true));
console.log('refused:', await call(A, 'mint', ['x', enc('data:text/html,<script>')], true));
console.log('refused:', await call(A, 'mint', ['bad"name', enc('data:image/png;base64,AA')], true));
// a quote in the image is allowed now (only affects that token)
console.log('refused:', await call(A, 'mint', ['x', enc('data:image/png;base64,' + 'A'.repeat(24000))], true));
await call(A, 'tokenURI', [9n], true);
// B can transfer its own hat, A can't take it
await call(A, 'transferFrom', [B.toString(), A.toString(), 2n], true);
await call(B, 'transferFrom', [B.toString(), A.toString(), 2n]);
assert.equal((await call(A, 'ownerOf', [2n])).out[0].toLowerCase(), A.toString());
console.log('ALL PASS');
