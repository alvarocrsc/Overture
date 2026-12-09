import rule from '../rules/no-await-in-loop.mjs';
import { ruleTester } from './rule-tester.mjs';

const errors = [{ messageId: 'awaitInLoop' }];

ruleTester.run('no-await-in-loop', rule, {
  valid: [
    'async function f(ids) { await Promise.all(ids.map((id) => load(id))); }',
    'async function f(ids) { for (const id of ids) { queue.push(async () => { await load(id); }); } }',
    'async function f(stream) { for await (const chunk of stream) { await write(chunk); } }',
    'async function f() { for (let i = await start(); i < 3; i++) { log(i); } }',
    'async function f(rows) { await executeMany(sql, [rows]); }',
  ],
  invalid: [
    { code: 'async function f(ids) { for (const id of ids) { await load(id); } }', errors },
    { code: 'async function f(ids) { for (const id in ids) { const row = await load(id); use(row); } }', errors },
    { code: 'async function f() { while (await hasMore()) { step(); } }', errors },
    { code: 'async function f() { do { await step(); } while (more()); }', errors },
    { code: 'async function f() { for (let i = 0; i < 3; i = await next(i)) { log(i); } }', errors },
    { code: 'async function f(streams) { for (const s of streams) { for await (const c of s) { use(c); } } }', errors },
  ],
});
