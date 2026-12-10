import { createRoomFromQuiz } from '../../lib/api.ts'
import { useStartGame } from '../game/useStartGame.ts'

/** Vuelve a jugar una trivia guardada con las mismas preguntas. */
export default function ReplayButtons({ quizId }: { quizId: string }) {
  const { busy, error, start } = useStartGame()
  const createRoom = () => createRoomFromQuiz(quizId)

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <button className="btn" disabled={busy} onClick={() => void start('room', createRoom)}>Crear sala</button>
        <button className="btn btn-secondary" disabled={busy} onClick={() => void start('solo', createRoom)}>Jugar solo</button>
      </div>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </div>
  )
}
