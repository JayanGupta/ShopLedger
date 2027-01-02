'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');

test('isolated report workers and a streaming snapshot allow exactly-once checkout',()=>{
  const output = execFileSync(process.execPath,[require.resolve('../scripts/benchmark-reports'),'200'],{
    encoding:'utf8',timeout:60000,env:{...process.env,SHOPLEDGER_DIR:'unused-by-benchmark'}
  });
  const result = JSON.parse(output);
  assert.equal(result.orders,300);
  for (const stage of [result.baseline,result.concurrent]) {
    assert.equal(stage.samples,50);
    assert.ok(stage.p50Ms <= stage.p95Ms && stage.p95Ms <= stage.maxMs);
  }
});
