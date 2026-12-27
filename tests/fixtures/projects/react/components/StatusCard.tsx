import styles from '../styles/Card.module.css'

interface StatusCardProps {
  active: boolean
}

export function StatusCard({ active }: StatusCardProps) {
  return (
    <section
      className={active ? 'card active' : 'card inactive'}
      style={{
        color: 'var(--text-color)',
        marginTop: 8,
        opacity: active ? 1 : 0.5,
        '--card-accent': '#2563eb',
      }}
    >
      <h2 className={'card\u0020title'}>Status</h2>
      <div className={styles.content}>Available</div>
    </section>
  )
}

export const CardFooter = () => <footer className={`card-footer muted`}>Updated recently</footer>
