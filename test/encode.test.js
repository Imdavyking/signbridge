import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fromBraille, fromMorse, readInput, toBraille, toMorse } from '../src/lib/encode.js'

test('Braille round trip keeps capitals, numbers and punctuation', () => {
  for (const s of ['I need help. Please call my sister.', 'COVID-19 has 2 doses, ok?', 'Room 4b!'])
    assert.equal(fromBraille(toBraille(s)), s)
})

test('Morse round trip', () => {
  assert.equal(fromMorse(toMorse('help is coming, stay calm.')), 'help is coming, stay calm.')
})

test('reads Morse changed by phone punctuation', () => {
  assert.equal(readInput('… — …').format, 'Morse')
  assert.equal(readInput('… .').text, 'Se')
  assert.equal(readInput('.... ..').text, 'Hi')
})

test('leaves ordinary text alone', () => {
  assert.deepEqual(readInput(' Hello there. '), { format: null, text: 'Hello there.' })
})
