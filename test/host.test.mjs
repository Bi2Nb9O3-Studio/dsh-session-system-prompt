import assert from 'node:assert/strict'
import { parseSystemPromptArgs, fold, __emptyState, __sectionOf } from '../index.js'

// Command grammar: the verb is read first, the rest of the line is the prompt
// text, and only the leading separator whitespace is dropped.
assert.deepEqual(parseSystemPromptArgs(''), { verb: 'show' })
assert.deepEqual(parseSystemPromptArgs('   '), { verb: 'show' })
assert.deepEqual(parseSystemPromptArgs(' show'), { verb: 'show' })
assert.deepEqual(parseSystemPromptArgs(' help'), { verb: 'help' })
assert.deepEqual(parseSystemPromptArgs(' clear'), { verb: 'clear' })
assert.deepEqual(parseSystemPromptArgs(' reset'), { verb: 'reset' })
assert.deepEqual(parseSystemPromptArgs(' append Hello'), { verb: 'append', mode: 'append', text: 'Hello' })
assert.deepEqual(parseSystemPromptArgs(' append  line1\nline2 '), { verb: 'append', mode: 'append', text: 'line1\nline2' })
assert.deepEqual(parseSystemPromptArgs(' replace X'), { verb: 'replace', mode: 'replace', text: 'X' })
assert.deepEqual(parseSystemPromptArgs(' append   '), { verb: 'empty' })
assert.deepEqual(parseSystemPromptArgs(' bogus text'), { verb: 'invalid' })
assert.equal(parseSystemPromptArgs(' append ' + 'x'.repeat(20001)).verb, 'too-long')

// Projection fold: only this command's records matter, and repeated no-ops
// return the same state reference.
const run = args => ({ type: 'command/run', data: { name: 'systemprompt', args } })
const unrelated = { type: 'command/run', data: { name: 'capabilities', args: ' append x' } }

let state = __emptyState()
assert.equal(fold(state, unrelated), state)
assert.equal(fold(state, { type: 'command/done', data: {} }), state)
assert.equal(fold(state, run(' show')), state)

state = fold(state, run(' append A'))
assert.deepEqual(state, { mode: 'append', text: 'A' })
assert.equal(fold(state, run(' append A')), state)
state = fold(state, run(' replace B\nC'))
assert.deepEqual(state, { mode: 'replace', text: 'B\nC' })
state = fold(state, run(' clear'))
assert.deepEqual(state, { mode: 'append', text: '' })
assert.equal(fold(state, run(' clear')), state)

// Section shape: append sorts after every built-in section; replace is a
// complete section, and both keep the user's text literal.
assert.equal(__sectionOf(__emptyState()), undefined)
assert.equal(__sectionOf(undefined), undefined)
assert.deepEqual(__sectionOf({ mode: 'append', text: 'A' }), {
  name: 'plugin:session-system-prompt', order: 20000, interpolate: false, text: 'A',
})
assert.deepEqual(__sectionOf({ mode: 'replace', text: 'A' }), {
  name: 'plugin:session-system-prompt', order: 0, complete: true, interpolate: false, text: 'A',
})

console.log('host assertions passed')
