import { createConnection } from '@machbase/ts-client';
import { readFileSync } from 'node:fs';
import { Readable, Writable } from 'node:stream';
import { finished } from 'node:stream/promises';
import { strict as assert } from 'node:assert';

async function main() {
  const conn = createConnection({
    host: process.env.MACH_HOST!, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER!, password: process.env.MACHBASE_PASSWORD!
  });
  await conn.connect();
  try {
    const sent = await new Promise<bigint>((resolve, reject) => {
      conn.putFile('sensor.csv', '@~/ts.csv', (err, n) => {
        if (err) reject(err);
        else if (n === undefined) reject(new Error('Missing byte count'));
        else resolve(n);
      });
    });
    const received = await conn.getFile('@~/ts.csv', 'ts-copy.csv');
    assert.equal(received, sent);
    assert.deepEqual(readFileSync('sensor.csv'), readFileSync('ts-copy.csv'));
    const data = Buffer.from([97, 98, 99, 0, 100, 101, 102]);
    const parts: Buffer[] = [];
    const src = Readable.from([data]);
    const dst = new Writable({
      write(chunk, encoding, done) { parts.push(Buffer.from(chunk)); done(); }
    });
    try {
      const n = await conn.putStream(src, '@~/ts.bin');
      const m = await conn.getStream('@~/ts.bin', dst);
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
    await conn.end();
  }
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
