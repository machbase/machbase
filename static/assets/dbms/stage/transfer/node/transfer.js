const { createConnection } = require('@machbase/ts-client');
const { readFileSync } = require('node:fs');
const { Readable, Writable } = require('node:stream');
const { finished } = require('node:stream/promises');
const assert = require('node:assert/strict');

async function main() {
  const conn = createConnection({
    host: process.env.MACH_HOST, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER, password: process.env.MACHBASE_PASSWORD
  });
  await conn.connect();
  const db = conn.promise();
  const cancel = () => conn.cancel().catch(() => conn.destroy());
  process.once('SIGINT', cancel);
  try {
    const sent = await db.putFile('sensor.csv', '@~/node.csv');
    const received = await db.getFile('@~/node.csv', 'node-copy.csv');
    assert.equal(received, sent);
    assert.deepEqual(readFileSync('sensor.csv'), readFileSync('node-copy.csv'));

    const data = Buffer.from([97, 98, 99, 0, 100, 101, 102]);
    const parts = [];
    const src = Readable.from([data]);
    const dst = new Writable({
      write(chunk, encoding, done) { parts.push(Buffer.from(chunk)); done(); }
    });
    try {
      const n = await db.putStream(src, '@~/node.bin');
      const m = await db.getStream('@~/node.bin', dst);
      dst.end();
      await finished(dst);
      assert.equal(n, BigInt(data.length));
      assert.equal(m, n);
      assert.deepEqual(Buffer.concat(parts), data);
      console.log('OK', String(sent), String(n));
    } finally {
      src.destroy();
      dst.destroy();
    }
  } finally {
    process.off('SIGINT', cancel);
    await conn.end();
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
