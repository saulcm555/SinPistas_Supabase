import { createClient } from 'npm:@supabase/supabase-js@2'
import { auditQuestions } from './audit.ts'
import { generateQuiz, OpenAiError } from './openai.ts'

const QUESTION_COUNT = 5
const SPARE_QUESTIONS = 2
const MIN_VALID_QUESTIONS = 3
const MAX_TOPIC_LENGTH = 80
// Protegen el saldo de OpenAI: cualquiera puede crear una sesión anónima.
const MAX_QUIZZES_PER_USER_HOUR = 10
const MAX_QUIZZES_PER_HOUR = 100
const HOUR_MS = 3_600_000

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

async function readTopic(request: Request): Promise<string> {
  const body = await request.json().catch(() => null)
  const topic = typeof body?.topic === 'string' ? body.topic.trim() : ''
  if (!topic || topic.length > MAX_TOPIC_LENGTH) throw new HttpError(400, 'Tema no válido')
  return topic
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
  const topic = await readTopic(request)

  const since = new Date(Date.now() - HOUR_MS).toISOString()
  const recent = () =>
    asAdmin.from('quizzes').select('id', { count: 'exact', head: true }).eq('is_fallback', false).gte('created_at', since)
  const [mine, everyone] = await Promise.all([recent().eq('owner_id', ownerId), recent()])
  if (mine.error || everyone.error) throw mine.error ?? everyone.error
  if ((mine.count ?? 0) >= MAX_QUIZZES_PER_USER_HOUR || (everyone.count ?? 0) >= MAX_QUIZZES_PER_HOUR) {
    throw new HttpError(429, 'Demasiadas trivias por ahora. Usa la de respaldo.')
  }

  const draft = await generateQuiz(requireEnv('OPENAI_API_KEY'), topic, QUESTION_COUNT + SPARE_QUESTIONS)
  const questions = auditQuestions(draft.questions).slice(0, QUESTION_COUNT)
  if (questions.length < MIN_VALID_QUESTIONS) throw new HttpError(422, 'Muy pocas preguntas superaron la auditoría')

  const quiz = await asAdmin
    .from('quizzes')
    .insert({ owner_id: ownerId, topic, monster: draft.monster, questions })
    .select('id')
    .single()
  if (quiz.error) throw quiz.error

  const room = await asUser.rpc('create_room_from_quiz', {
    p_quiz_id: quiz.data.id,
    p_question_count: questions.length,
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
    if (error instanceof OpenAiError) return reply({ error: error.message }, 502)
    return reply({ error: 'No se pudo crear la trivia' }, 500)
  }
})
