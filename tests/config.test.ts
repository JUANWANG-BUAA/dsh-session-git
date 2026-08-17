import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveConfig } from '../src/client/config.ts'
import { Config } from '../src/index.ts'

describe('resolveConfig', () => {
  it('enables turnTail by default', () => {
    assert.deepEqual(resolveConfig(undefined), { turnTail: true, prefillComposer: false })
    assert.deepEqual(resolveConfig({}), { turnTail: true, prefillComposer: false })
    assert.deepEqual(resolveConfig({ turnTail: true }), { turnTail: true, prefillComposer: false })
  })

  it('can turn the historical turnTail entry off', () => {
    assert.deepEqual(resolveConfig({ turnTail: false }), { turnTail: false, prefillComposer: false })
  })

  it('never enables composer prefill, even when the flag is set', () => {
    assert.equal(resolveConfig(undefined).prefillComposer, false)
    assert.equal(resolveConfig({ prefillComposer: true }).prefillComposer, false)
  })
})

describe('host Config schema', () => {
  it('fills defaults and accepts an explicit turnTail: false', () => {
    assert.deepEqual(Config({}), { turnTail: true, prefillComposer: false })
    assert.deepEqual(Config({ turnTail: false }), { turnTail: false, prefillComposer: false })
  })

  it('accepts then still stores prefillComposer without treating it as a product switch', () => {
    const parsed = Config({ prefillComposer: true })
    assert.equal(parsed.prefillComposer, true)
    assert.equal(resolveConfig(parsed).prefillComposer, false)
  })
})
