'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../lib/store');

function temporaryStore(t, fsOverrides) {
  const parent = path.resolve(os.tmpdir());
  const directory = fs.mkdtempSync(path.join(parent, 'shopledger-d05-'));
  const filePath = path.join(directory, 'shopledger-test-snapshot.json');
  const initial = {
    products: [{ id: 1, stock: 7 }],
    orders: [{ id: 10, status: 'completed' }],
    customers: [{ id: 41, totalSettled: 0 }],
    settlements: [],
    auditLog: [],
    nextOrderId: 11,
    nextSettlementId: 1
  };
  fs.writeFileSync(filePath, JSON.stringify(initial, null, 2), 'utf8');
  const resolvedDirectory = path.resolve(directory);
  assert.equal(path.dirname(path.resolve(filePath)), resolvedDirectory);
  assert.ok(resolvedDirectory.startsWith(parent + path.sep));
  t.after(() => {
    const currentDirectory = path.resolve(directory);
    if (!currentDirectory.startsWith(parent + path.sep)) throw new Error('Refusing to clean outside the generated test directory');
    for (const entry of fs.readdirSync(currentDirectory)) {
      fs.unlinkSync(path.join(currentDirectory, entry));
    }
    fs.rmdirSync(currentDirectory);
  });

  return {
    directory,
    filePath,
    initial,
    store: createStore({ filePath, fs: Object.assign({}, fs, fsOverrides || {}) })
  };
}

function listDirectory(directory) {
  return fs.readdirSync(directory).sort();
}

test('REG-TX-04: temporary-file write failure preserves the previous snapshot and cleans up', t => {
  const fixture = temporaryStore(t, {
    writeFileSync(descriptor, value, encoding) {
      fs.writeFileSync(descriptor, String(value).slice(0, 12), encoding);
      throw new Error('injected temporary write failure');
    }
  });
  const previousBytes = fs.readFileSync(fixture.filePath);
  const candidate = structuredClone(fixture.initial);
  candidate.products[0].stock = 99;

  assert.throws(() => fixture.store.write(candidate), /injected temporary write failure/);
  assert.deepEqual(fs.readFileSync(fixture.filePath), previousBytes);
  assert.deepEqual(listDirectory(fixture.directory), [path.basename(fixture.filePath)]);
});

test('REG-TX-05: replacement failure preserves the previous snapshot and cleans up', t => {
  const fixture = temporaryStore(t, {
    renameSync() { throw new Error('injected replacement failure'); }
  });
  const previousBytes = fs.readFileSync(fixture.filePath);
  const candidate = structuredClone(fixture.initial);
  candidate.products[0].stock = 99;

  assert.throws(() => fixture.store.write(candidate), /injected replacement failure/);
  assert.deepEqual(fs.readFileSync(fixture.filePath), previousBytes);
  assert.deepEqual(listDirectory(fixture.directory), [path.basename(fixture.filePath)]);
});

test('REG-TX-06: serialization failure leaves the file unchanged and creates no temporary file', t => {
  const fixture = temporaryStore(t);
  const previousBytes = fs.readFileSync(fixture.filePath);
  const candidate = structuredClone(fixture.initial);
  candidate.loop = candidate;

  assert.throws(() => fixture.store.write(candidate), /circular|cyclic/i);
  assert.deepEqual(fs.readFileSync(fixture.filePath), previousBytes);
  assert.deepEqual(listDirectory(fixture.directory), [path.basename(fixture.filePath)]);
});

test('ACC-TX-04: a successful replacement reopens as one complete valid snapshot', t => {
  const fixture = temporaryStore(t);
  const candidate = structuredClone(fixture.initial);
  candidate.products[0].stock = 4;
  candidate.orders.push({ id: 11, status: 'pending' });
  candidate.auditLog.unshift({ action: 'TEST_COMMIT' });

  fixture.store.write(candidate);
  const reopened = createStore({ filePath: fixture.filePath });

  assert.deepEqual(reopened.read(), candidate);
  assert.deepEqual(listDirectory(fixture.directory), [path.basename(fixture.filePath)]);
});
