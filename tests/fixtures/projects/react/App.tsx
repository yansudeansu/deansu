import './styles/theme.css'
import './styles/tokens.scss'
import { StatusCard } from './components/StatusCard'
import { StatusBadge } from './components/StatusBadge'

interface AppProps {
  active: boolean
}

export function App({ active }: AppProps) {
  return (
    <main className="dashboard&#32;surface">
      <StatusCard active={active} />
      <StatusBadge active={active} />
    </main>
  )
}
