export type RoomStatus = 'lobby' | 'question' | 'reveal' | 'finished'
export type Palette = 'emerald' | 'violet' | 'amber' | 'crimson'

export interface Room {
  id: string
  code: string
  host_id: string
  quiz_id: string | null
  is_solo: boolean
  error_cost: number
  timeout_cost: number
  eliminates: boolean
  fast_slots: number
  wildcard_threshold: number | null
  ko_mode: 'honor' | 'watch'
  topic: string
  monster: { name: string; taunt: string; palette: Palette }
  status: RoomStatus
  question_count: number
  seconds: number
  max_hearts: number
  current_index: number
  question_started_at: string | null
  revealed_correct_index: number | null
  revealed_explanation: string | null
  reveal_event_id: number
  monster_hp: number
}

export interface Player {
  id: string
  user_id: string
  nickname: string
  joined_at: string
  score: number
  hearts: number
  fast_count: number
  wildcards: number
  status: 'active' | 'out'
  last_result: 'crit' | 'hit' | 'miss' | 'timeout' | 'wildcard' | null
}

export interface Question {
  idx: number
  text: string
  options: string[]
}

export interface RoomProgress {
  now: string
  participants: number
  answers: number
  my_choice: number | null
  my_wildcard: boolean
}

export interface QuestionResult {
  text: string
  correct: string
  explanation: string
  alerts: string[]
  accuracy: number | null
  mine: boolean | null
  my_wildcard: boolean
}

export interface GameState {
  userId: string
  room: Room
  players: Player[]
  question: Question | null
  progress: RoomProgress
  /** Milisegundos que el reloj del servidor va por delante del de este dispositivo. */
  clockOffset: number
}

export type RankedPlayer = Pick<Player, 'id' | 'nickname' | 'score' | 'status'>

export interface HistoryItem {
  id: string
  topic: string
  created_at: string
  question_count: number
  games: { room_id: string; played_at: string; is_solo: boolean; players: number }[]
}

export interface GameReport {
  topic: string
  quiz_id: string | null
  players: RankedPlayer[]
  questions: {
    text: string
    correct: string
    answers: { player_id: string; nickname: string; choice: string | null; is_correct: boolean }[]
  }[]
}
