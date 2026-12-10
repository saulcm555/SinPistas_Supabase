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
const MAX_LENGTH_RATIO = 1.35
const MIN_LENGTH_GAP = 8
const MIN_KEYWORD_LENGTH = 5
const ABSOLUTE_WORDS = /(^|\s)(siempre|nunca|jamás|todos|todas|ninguno|ninguna)(\s|$)/i

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

const keywords = (text: string) =>
  new Set((normalize(text).match(/\p{L}+/gu) ?? []).filter((word) => word.length >= MIN_KEYWORD_LENGTH))

function sharesKeyword(option: string, question: Set<string>): boolean {
  return [...keywords(option)].some((word) => question.has(word))
}

function isRejected({ question, correct, distractors, explanation }: DraftQuestion): boolean {
  const options = [correct, ...distractors].map(normalize)
  if (options.length !== OPTION_COUNT || options.includes('') || !question.trim() || !explanation.trim()) return true
  if (new Set(options).size !== OPTION_COUNT) return true

  const average = distractors.reduce((sum, option) => sum + option.trim().length, 0) / distractors.length
  const length = correct.trim().length
  return length > average * MAX_LENGTH_RATIO && length - average >= MIN_LENGTH_GAP
}

function findAlerts({ question, correct, distractors }: DraftQuestion): string[] {
  const alerts: string[] = []
  const questionWords = keywords(question)

  if (distractors.every((option) => option.trim().length < correct.trim().length)) {
    alerts.push('La correcta es la más larga')
  }
  if (sharesKeyword(correct, questionWords) && !distractors.some((option) => sharesKeyword(option, questionWords))) {
    alerts.push('La correcta repite palabras del enunciado')
  }
  if ([correct, ...distractors].some((option) => ABSOLUTE_WORDS.test(option))) {
    alerts.push('Usa palabras absolutas')
  }
  return alerts
}

/** Descarta las preguntas que delatan la respuesta y anota alertas en las demás. */
export function auditQuestions(drafts: DraftQuestion[]): AuditedQuestion[] {
  return drafts.filter((draft) => !isRejected(draft)).map((draft) => ({ ...draft, alerts: findAlerts(draft) }))
}
