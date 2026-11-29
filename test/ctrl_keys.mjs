// CTRL se předává společně s dalším znakem (CTRL+C, CTRL+O); AltGr dál CTRL nenastavuje.
import assert from 'node:assert/strict';
import { IQ151 } from '../src/iq151.js';

const iq = new IQ151({ video: 'VIDEO32' });
const kb = iq.keyboard;
const send = (key, code, down, more = {}) => assert.equal(iq.setBrowserKey({ key, code, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, ...more }, down), true, key);

for (const [ch, code, row, col] of [['c', 'KeyC', 3, 2], ['o', 'KeyO', 4, 1]]) {
  send('Control', 'ControlLeft', true, { ctrlKey: true });
  send(ch, code, true, { ctrlKey: true });
  assert.equal(kb.ctrl, true, `CTRL+${ch}: CTRL zůstává aktivní`);
  assert.equal(kb.rows[row] & (1 << col), 0, `CTRL+${ch}: klávesa ${ch.toUpperCase()} je stisknutá v matici`);
  iq.ppi[3] = 0x9b;
  assert.equal(iq.ppiRead(2) & 0x20, 0, `CTRL+${ch}: PC5 = 0`);
  send(ch, code, false, { ctrlKey: true });
  send('Control', 'ControlLeft', false);
  assert.equal(kb.ctrl, false, 'po uvolnění CTRL zmizí');
  assert.equal(iq.ppiRead(2) & 0x20, 0x20);
}

// CTRL stisknutý až po znaku také zůstane
send('c', 'KeyC', true);
send('Control', 'ControlLeft', true, { ctrlKey: true });
assert.equal(kb.ctrl, true);
send('c', 'KeyC', false, { ctrlKey: true }); send('Control', 'ControlLeft', false);

// AltGr (Windows: Ctrl + Alt) CTRL pořád nenastavuje
send('Control', 'ControlLeft', true, { ctrlKey: true });
send('Alt', 'AltRight', true, { ctrlKey: true, altKey: true });
send('$', 'Digit4', true, { ctrlKey: true, altKey: true });
assert.equal(kb.ctrl, false, 'AltGr: CTRL se nepředává');
assert.equal(kb.fa, false, 'AltGr: FA se nepředává');
send('$', 'Digit4', false, { ctrlKey: true, altKey: true });
send('Alt', 'AltRight', false); send('Control', 'ControlLeft', false);

// AltGr hlášený přímo prohlížečem
const altgr = { key: '$', code: 'Digit4', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, getModifierState: m => m === 'AltGraph' };
assert.equal(iq.setBrowserKey(altgr, true), true);
assert.equal(kb.ctrl, false);
iq.setBrowserKey(altgr, false);

// holý CTRL (bez znaku) a holý Alt (FA) beze změny
send('Control', 'ControlLeft', true, { ctrlKey: true });
assert.equal(kb.ctrl, true);
send('Control', 'ControlLeft', false);
send('Alt', 'AltLeft', true, { altKey: true });
assert.equal(kb.fa, true, 'holý Alt = FA');
send('Alt', 'AltLeft', false);
console.log('PASS: CTRL+znak se předává, AltGr ne');
