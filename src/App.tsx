import { Route, Routes, useParams } from 'react-router'
import DemoPage from './pages/DemoPage.tsx'
import GameReportPage from './pages/GameReportPage.tsx'
import HistoryPage from './pages/HistoryPage.tsx'
import HomePage from './pages/HomePage.tsx'
import HostPage from './pages/HostPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import PlayPage from './pages/PlayPage.tsx'

// La key reinicia la página si cambia el código de sala.
function HostRoute() {
  const { code = '' } = useParams()
  return <HostPage key={code} code={code} />
}

function PlayRoute() {
  const { code = '' } = useParams()
  return <PlayPage key={code} code={code} />
}

function GameReportRoute() {
  const { roomId = '' } = useParams()
  return <GameReportPage key={roomId} roomId={roomId} />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/host/:code" element={<HostRoute />} />
      <Route path="/j/:code" element={<PlayRoute />} />
      <Route path="/historial" element={<HistoryPage />} />
      <Route path="/historial/:roomId" element={<GameReportRoute />} />
      <Route path="/demo" element={<DemoPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
