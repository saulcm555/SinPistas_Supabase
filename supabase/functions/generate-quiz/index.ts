import { createClient } from 'npm:@supabase/supabase-js@2'
import { auditQuestions, type AuditedQuestion } from './audit.ts'
import { generateQuiz, OpenAiError, reviewQuestions, type GeneratedQuiz } from './openai.ts'

const MIN_QUESTIONS = 3
const MAX_QUESTIONS = 10
const DEFAULT_QUESTIONS = 5
const DEFAULT_SECONDS = 20
const ALLOWED_SECONDS = [10, 15, 20, 30]
// Se piden de más porque la auditoría y la revisión descartan algunas.
const SPARE_QUESTIONS = 4
const MAX_ATTEMPTS = 2
const MAX_TOPIC_LENGTH = 80
// Protegen el saldo de OpenAI: cualquiera puede crear una sesión anónima.
const MAX_QUIZZES_PER_USER_HOUR = 10
const MAX_QUIZZES_PER_HOUR = 100

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS_HEADERS })

function requireEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`Falta la variable ${name}`)
  return value
}

interface QuizRequest {
  topic: string
  count: number
  seconds: number
}

async function readRequest(request: Request): Promise<QuizRequest> {
  const body = await request.json().catch(() => null)
  const topic = typeof body?.topic === 'string' ? body.topic.trim() : ''
  if (!topic || topic.length > MAX_TOPIC_LENGTH) throw new HttpError(400, 'Tema no válido')

  const count = body.count ?? DEFAULT_QUESTIONS
  if (!Number.isInteger(count) || count < MIN_QUESTIONS || count > MAX_QUESTIONS) {
    throw new HttpError(400, 'Cantidad de preguntas no válida')
  }
  const seconds = body.seconds ?? DEFAULT_SECONDS
  if (!ALLOWED_SECONDS.includes(seconds)) throw new HttpError(400, 'Tiempo no válido')
  return { topic, count, seconds }
}

interface ReadyQuiz {
  monster: GeneratedQuiz['monster']
  questions: AuditedQuestion[]
}

/** Genera, audita y revisa hasta reunir las preguntas pedidas; acepta menos si llega al mínimo. */
async function buildQuiz(apiKey: string, topic: string, count: number): Promise<ReadyQuiz> {
  let monster: GeneratedQuiz['monster'] | undefined
  let questions: AuditedQuestion[] = []

  for (let attempt = 0; attempt < MAX_ATTEMPTS && questions.length < count; attempt++) {
    const draft = await generateQuiz(apiKey, topic, count - questions.length + SPARE_QUESTIONS, questions.map(({ question }) => question))
    monster ??= draft.monster
    const approved = await reviewQuestions(apiKey, auditQuestions(draft.questions))
    // Se vuelve a auditar el conjunto para quitar repetidas entre intentos.
    questions = auditQuestions([...questions, ...approved])
  }
  if (!monster || questions.length < MIN_QUESTIONS) {
    throw new HttpError(422, 'Muy pocas preguntas superaron la auditoría. Prueba con otro tema.')
  }
  return { monster, questions: questions.slice(0, count) }
}

async function createRoom(request: Request): Promise<string> {
  const url = requireEnv('SUPABASE_URL')
  const authorization = request.headers.get('Authorization') ?? ''
  // Cliente del usuario: conserva auth.uid() para que sea el anfitrión de la sala.
  const asUser = createClient(url, requireEnv('SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  })
  const asAdmin = createClient(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

  const { data: auth } = await asUser.auth.getUser(authorization.replace(/^Bearer /i, ''))
  if (!auth.user) throw new HttpError(401, 'Necesitas una sesión')
  const ownerId = auth.user.id
  const { topic, count, seconds } = await readRequest(request)

  const reservation = await asAdmin.rpc('reserve_ai_generation', {
    p_owner_id: ownerId,
    p_user_limit: MAX_QUIZZES_PER_USER_HOUR,
    p_total_limit: MAX_QUIZZES_PER_HOUR,
  })
  if (reservation.error) throw reservation.error
  if (!reservation.data) throw new HttpError(429, 'Demasiadas trivias por ahora. Juega una de tu historial.')

  const { monster, questions } = await buildQuiz(requireEnv('OPENAI_API_KEY'), topic, count)

  const quiz = await asAdmin
    .from('quizzes')
    .insert({ owner_id: ownerId, topic, monster, questions })
    .select('id')
    .single()
  if (quiz.error) throw quiz.error

  const room = await asUser.rpc('create_room_from_quiz', {
    p_quiz_id: quiz.data.id,
    p_question_count: questions.length,
    p_seconds: seconds,
  })
  if (room.error) throw room.error
  return room.data
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  try {
    return reply({ code: await createRoom(request) })
  } catch (error) {
    if (error instanceof HttpError) return reply({ error: error.message }, error.status)
    console.error(error)
    if (error instanceof OpenAiError && error.isOverloaded) {
      return reply({ error: 'La IA está saturada. Inténtalo de nuevo o juega una trivia de tu historial.' }, 503)
    }
    if (error instanceof OpenAiError) return reply({ error: error.message }, 502)
    return reply({ error: 'No se pudo crear la trivia' }, 500)
  }
})
