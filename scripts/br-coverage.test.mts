import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bindingRules,
  coverage,
  phaseInProgress,
  phaseOfTag,
  ruleIdsInTestNames,
} from './br-coverage.mts';

const table = { P1: ['BR-01', 'BR-04'], P2: ['BR-13'], P3: ['BR-06'] };

test('a phase binds its own rules and every earlier phase', () => {
  assert.deepEqual(bindingRules(table, 1), ['BR-01', 'BR-04']);
  assert.deepEqual(bindingRules(table, 2), ['BR-01', 'BR-04', 'BR-13']);
});

test('rule ids come from test and describe names only', () => {
  const source = `
    // BR-13 mentioned in a comment is not a test
    describe('BR-04 completing a Task', () => {
      it.each([1])("BR-01 and BR-06 keep the instant %s", () => {});
      test(\`BR-13 marks stale data\`, () => {});
    });
    const label = 'BR-05 in a plain string';
  `;
  assert.deepEqual([...ruleIdsInTestNames(source)].sort(), [
    'BR-01',
    'BR-04',
    'BR-06',
    'BR-13',
  ]);
});

test('a near-miss id names no rule', () => {
  const source = `
    it('BR-1 has one digit', () => {});
    it('BR-013 has three digits', () => {});
    it('XBR-02 is glued to a word', () => {});
    it('br-02 is lower case', () => {});
  `;
  assert.deepEqual([...ruleIdsInTestNames(source)], []);
});

test('a skipped, todo or non-test call covers no rule', () => {
  const source = `
    it.skip('BR-01 skipped', () => {});
    describe.skip('BR-02 skipped suite', () => {});
    it.todo('BR-03 not written yet');
    /BR/.test('BR-04 a regex test');
    myit('BR-05 a lookalike', () => {});
  `;
  assert.deepEqual([...ruleIdsInTestNames(source)], []);
});

test('a tagged-template table names its test', () => {
  const source = 'it.each`\n  a | b\n`("BR-06 adds $a and $b", () => {});';
  assert.deepEqual([...ruleIdsInTestNames(source)], ['BR-06']);
});

test('the gaps are the binding rules with no test', () => {
  const sources = ["it('BR-04 keeps history', () => {})"];
  assert.deepEqual(coverage(table, 2, sources), {
    phase: 2,
    binding: ['BR-01', 'BR-04', 'BR-13'],
    gaps: ['BR-01', 'BR-13'],
  });
});

test('only a p<N> tag is a phase tag', () => {
  assert.equal(phaseOfTag('p1'), 1);
  assert.equal(phaseOfTag('p7'), 7);
  for (const tag of ['p0', 'p8', 'p1.1', 'v1', 'phase-1', 'p12'])
    assert.equal(phaseOfTag(tag), null, tag);
});

test('the phase in progress follows the newest phase tag', () => {
  assert.equal(phaseInProgress([]), 1);
  assert.equal(phaseInProgress(['p1', 'p2', 'v0.1.0']), 3);
  assert.equal(phaseInProgress(['p7']), 7);
});
