import assert from 'node:assert/strict'
import test from 'node:test'
import { auditQuestions } from '../supabase/functions/generate-quiz/audit.ts'

const draft = (over = {}) => ({
  question: '¿En qué provincia está la ciudad de Manta?', correct: 'Manabí', distractors: ['Guayas', 'El Oro', 'Azuay'],
  explanation: 'Es un puerto.', ...over,
})
const passes = (over) => auditQuestions([draft(over)]).length === 1

test('acepta una pregunta limpia', () => assert.ok(passes()))
test('descarta si la correcta sobresale por larga', () => assert.ok(!passes({ correct: 'La provincia costera de Manabí' })))
test('descarta si un distractor sobresale por corto', () =>
  assert.ok(!passes({ correct: 'Batalla de Pichincha', distractors: ['Batalla de Ayacucho', 'Batalla de Carabobo', 'Junín'] })))
test('descarta palabras de la misma familia', () =>
  assert.ok(!passes({ question: '¿Qué cultura antigua vivió en la zona de Manta?', correct: 'La manteña', distractors: ['La cañari', 'La valdivia', 'La chorrera'] })))
test('descarta opciones duplicadas', () => assert.ok(!passes({ distractors: [' manabí ', 'Guayas', 'Azuay'] })))
test('descarta si faltan opciones', () => assert.ok(!passes({ distractors: ['Guayas'] })))
test('descarta enunciados incompletos', () => assert.ok(!passes({ question: '¿Cuál?' })))
test('descarta preguntas repetidas', () => assert.equal(auditQuestions([draft(), draft()]).length, 1))
test('descarta otra pregunta con la misma respuesta', () =>
  assert.equal(auditQuestions([draft(), draft({ question: '¿Qué provincia tiene por capital a Portoviejo?', correct: 'manabi' })]).length, 1))
test('iguala el formato de las opciones', () =>
  assert.deepEqual(auditQuestions([draft({ correct: 'manabí.', distractors: ['guayas', 'El  Oro', 'azuay'] })])[0].distractors, ['Guayas', 'El Oro', 'Azuay']))
test('acepta fechas y nombres cortos', () => assert.ok(passes({ question: '¿En qué año llegó el ser humano a la Luna?', correct: '1969', distractors: ['1957', '1972', '1981'] })))
