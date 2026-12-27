export function StatusBadge({ active }) {
  return (
    <span className={active ? 'badge online' : 'badge offline'} style={{ fontWeight: 600 }}>
      {active ? 'Online' : 'Offline'}
    </span>
  )
}
