'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('FIX: escapeHtml encodes stored HTML text and attribute delimiters', () => {
  const window = {};
  const source = fs.readFileSync(require.resolve('../public/js/escape.js'), 'utf8');
  vm.runInNewContext(source, { window });
  assert.equal(
    window.escapeHtml(`<img src="x" onerror='run()'>&`),
    '&lt;img src=&quot;x&quot; onerror=&#39;run()&#39;&gt;&amp;'
  );
});
