import { FunctionsHttpError } from '@supabase/supabase-js'
import type { Rules } from '../domain/rules.ts'
import { getSupabase } from './supabase.ts'
import type { GameReport, GameState, HistoryItem, Player, Question, QuestionResult, Room, RoomProgress } from './types.ts'

let pendingSession: Promise<string> | undefined

async function openSession(): Promise<string> {
  const { auth } = getSupabase()
  const { data } = await auth.getSession()
  if (data.session) return data.session.user.id
  const { data: created, error } = await auth.signInAnonymously()
  if (error || !created.user) throw error ?? new Error('No se pudo iniciar sesión')
  return created.user.id
}

/** Devuelve el id del usuario; comparte la promesa para no crear dos sesiones a la vez. */
export function ensureSession(): Promise<string> {
  pendingSession ??= openSession().catch((error: unknown) => {
    pendingSession = undefined
    throw error
  })
  return pendingSession
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  await ensureSession()
  const { data, error } = await getSupabase().rpc(name, args)
  if (error) throw error
  return data as T
}

export const createRoomFromQuiz = (quizId: string) =>
  rpc<string>('create_room_from_quiz', { p_quiz_id: quizId })
export const findMyRoom = (code: string) => rpc<string | null>('find_my_room', { p_code: code })
export const joinRoom = (code: string, nickname: string) =>
  rpc<string>('join_room', { p_code: code, p_nickname: nickname })
export const startGame = (roomId: string) => rpc<void>('start_game', { p_room_id: roomId })

/** Convierte una sala propia y vacía en práctica individual, y la empieza. */
export async function startSoloGame(code: string): Promise<void> {
  await rpc<void>('start_solo', { p_room_id: await findMyRoom(code) })
}

export const submitAnswer = (roomId: string, index: number, choice: number) =>
  rpc<boolean>('submit_answer', { p_room_id: roomId, p_index: index, p_choice: choice })
/** Da la pregunta por correcta gastando el comodín. */
export const playWildcard = (roomId: string, index: number) =>
  rpc<boolean>('use_wildcard', { p_room_id: roomId, p_index: index })
export const updateSettings = (roomId: string, rules: Rules) =>
  rpc<void>('update_settings', {
    p_room_id: roomId,
    p_seconds: rules.seconds,
    p_hearts: rules.hearts,
    p_error_cost: rules.errorCost,
    p_timeout_cost: rules.timeoutCost,
    p_eliminates: rules.eliminates,
    p_fast_slots: rules.fastSlots,
    p_wildcard_threshold: rules.wildcardThreshold,
    p_ko_mode: rules.koMode,
  })
export const revealQuestion = (roomId: string, index: number) =>
  rpc<void>('reveal_question', { p_room_id: roomId, p_index: index })
export const nextQuestion = (roomId: string, index: number) =>
  rpc<void>('next_question', { p_room_id: roomId, p_index: index })
export const getResults = (roomId: string) =>
  rpc<QuestionResult[]>('get_room_results', { p_room_id: roomId })

export const getHistory = () => rpc<HistoryItem[]>('get_my_history', {})
export const getGameReport = (roomId: string) =>
  rpc<GameReport | null>('get_game_report', { p_room_id: roomId })

export interface QuizOptions {
  topic: string
  count: number
  seconds: number
}

/** Error cuyo mensaje se puede mostrar tal cual al usuario. */
export class FriendlyError extends Error {}

/** Genera la trivia con IA y devuelve el código de la sala nueva. */
export async function createAiRoom(options: QuizOptions): Promise<string> {
  await ensureSession()
  const { data, error } = await getSupabase().functions.invoke<{ code?: string }>('generate-quiz', { body: options })
  if (data?.code) return data.code
  if (error instanceof FunctionsHttpError) {
    const body: { error?: string } | null = await error.context.json().catch(() => null)
    if (body?.error) throw new FriendlyError(body.error)
  }
  throw error ?? new Error('La IA no devolvió una trivia')
}

export async function loadGame(roomId: string): Promise<GameState> {
  const userId = await ensureSession()
  const db = getSupabase()
  const roomResult = await db.from('rooms').select('*').eq('id', roomId).single<Room>()
  if (roomResult.error) throw roomResult.error
  const room = roomResult.data

  const [playersResult, questionResult, progress] = await Promise.all([
    db
      .from('players')
      .select('id, user_id, nickname, joined_at, score, hearts, fast_count, wildcards, status, last_result')
      .eq('room_id', roomId)
      .order('score', { ascending: false })
      .order('joined_at')
      .returns<Player[]>(),
    db
      .from('room_questions')
      .select('idx, text, options')
      .eq('room_id', roomId)
      .eq('idx', room.current_index)
      .maybeSingle<Question>(),
    rpc<RoomProgress>('get_room_status', { p_room_id: roomId }),
  ])
  if (playersResult.error) throw playersResult.error
  if (questionResult.error) throw questionResult.error

  return {
    userId,
    room,
    players: playersResult.data,
    question: questionResult.data,
    progress,
    clockOffset: Date.parse(progress.now) - Date.now(),
  }
}

export function watchRoom(roomId: string, onChange: () => void): () => void {
  const db = getSupabase()
  const channel = db
    .channel(`room-${roomId}-${crypto.randomUUID()}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` },
      onChange,
    )
    .subscribe()
  return () => void db.removeChannel(channel)
}
