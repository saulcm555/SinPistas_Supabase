/** Auditoría de pistas: detecta señales de forma que delatan la respuesta. Funciones puras. */

export interface DraftQuestion {
  question: string
  correct: string
  distractors: string[]
  explanation: string
}

export interface AuditedQuestion extends DraftQuestion {
  alerts: string[]
}

const OPTION_COUNT = 4
const MAX_OPTION_LENGTH = 60
const MIN_QUESTION_LENGTH = 15
const MAX_QUESTION_LENGTH = 140
/** La opción más larga no puede superar a la más corta por más de esto: caracteres y proporción. */
const MAX_LENGTH_GAP = 6
const MAX_LENGTH_RATIO = 1.5
/** Dos palabras son de la misma familia si comparten este comienzo (Manta, manteña). */
const WORD_ROOT_LENGTH = 4
const ABSOLUTE_WORDS = /(^|\s)(siempre|nunca|jamás|todos|todas|ninguno|ninguna)(\s|$)/i
/** Comienzos tan comunes que compartirlos no es una pista. */
const COMMON_WORDS = new Set([
  'cual', 'cuales', 'cuando', 'cuanto', 'cuantos', 'cuantas', 'donde', 'como', 'quien', 'para', 'por', 'sobre',
  'entre', 'desde', 'hasta', 'este', 'esta', 'estos', 'estas', 'tiene', 'tienen', 'fueron', 'siglo',
])

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ')
const normalize = (text: string) => collapse(text).toLowerCase()
const withoutAccents = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '')

/** Quita el punto final y empieza con mayúscula, para que ninguna opción destaque por su formato. */
function tidyOption(option: string): string {
  const text = collapse(option).replace(/[.;,]+$/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function wordRoots(text: string): Set<string> {
  const words = withoutAccents(normalize(text)).match(/\p{L}+/gu) ?? []
  return new Set(
    words
      .filter((word) => word.length >= WORD_ROOT_LENGTH && !COMMON_WORDS.has(word))
      .map((word) => word.slice(0, WORD_ROOT_LENGTH)),
  )
}

const sharesRoot = (option: string, question: Set<string>) => [...wordRoots(option)].some((root) => question.has(root))

/** La correcta repite una palabra del enunciado, o su familia, y ningún distractor lo hace. */
function echoesQuestion({ question, correct, distractors }: DraftQuestion): boolean {
  const roots = wordRoots(question)
  return sharesRoot(correct, roots) && !distractors.some((option) => sharesRoot(option, roots))
}

function hasUnevenLengths(options: string[]): boolean {
  const lengths = options.map((option) => option.length)
  const longest = Math.max(...lengths)
  const shortest = Math.min(...lengths)
  return longest - shortest > MAX_LENGTH_GAP && longest > shortest * MAX_LENGTH_RATIO
}

function isRejected(draft: DraftQuestion): boolean {
  const options = [draft.correct, ...draft.distractors]
  const questionLength = draft.question.length
  return (
    options.length !== OPTION_COUNT ||
    options.some((option) => option === '' || option.length > MAX_OPTION_LENGTH) ||
    new Set(options.map(normalize)).size !== OPTION_COUNT ||
    questionLength < MIN_QUESTION_LENGTH ||
    questionLength > MAX_QUESTION_LENGTH ||
    draft.explanation === '' ||
    hasUnevenLengths(options) ||
    echoesQuestion(draft)
  )
}

function findAlerts({ correct, distractors }: DraftQuestion): string[] {
  const alerts: string[] = []
  if (distractors.every((option) => option.length < correct.length)) alerts.push('La correcta es la más larga')
  if ([correct, ...distractors].some((option) => ABSOLUTE_WORDS.test(option))) alerts.push('Usa palabras absolutas')
  return alerts
}

/** Descarta las preguntas que delatan la respuesta y las repetidas, y anota alertas en las demás. */
export function auditQuestions(drafts: DraftQuestion[]): AuditedQuestion[] {
  const seenQuestions = new Set<string>()
  // Dos preguntas con la misma respuesta suelen ser la misma, o una delata a la otra.
  const seenAnswers = new Set<string>()
  return drafts
    .map((draft) => ({
      question: collapse(draft.question),
      correct: tidyOption(draft.correct),
      distractors: draft.distractors.map(tidyOption),
      explanation: collapse(draft.explanation),
    }))
    .filter((draft) => {
      const question = normalize(draft.question)
      const answer = withoutAccents(normalize(draft.correct))
      if (isRejected(draft) || seenQuestions.has(question) || seenAnswers.has(answer)) return false
      seenQuestions.add(question)
      seenAnswers.add(answer)
      return true
    })
    .map((draft) => ({ ...draft, alerts: findAlerts(draft) }))
}
