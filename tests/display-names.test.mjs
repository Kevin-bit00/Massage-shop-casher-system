import test from 'node:test';
import assert from 'node:assert/strict';
import {displayName} from '../lib/display-names.mjs';

test('existing sample names are shown in English without changing saved data', () => {
  const saved={shop:'按摩店',service:'背部按摩',extra:'大力'};
  assert.equal(displayName(saved.shop),'Massage Shop');
  assert.equal(displayName(saved.service),'Back massage');
  assert.equal(displayName(saved.extra),'Firm pressure（大力）');
  assert.deepEqual(saved,{shop:'按摩店',service:'背部按摩',extra:'大力'});
});

test('custom names and English labels are kept as entered', () => {
  for(const name of ['Monica','小李','悦来按摩','Deep tissue','Firm pressure（大力）','',undefined]) assert.equal(displayName(name),name);
});
