import { Card, ComingSoon } from '../ui/components'

// Aufgaben vom Dealer Principal (Prototyp: viewTasks) – noch ohne Backend
export default function Aufgaben() {
  return (
    <Card
      title="Meine Aufgaben"
      sub="Aufgaben, die der Dealer Principal zuweist"
      actions={
        <div className="chips">
          {['Offen', 'In Arbeit', 'Erledigt', 'Alle'].map((c, i) => (
            <button key={c} type="button" className={`chip ${i === 0 ? 'on' : ''}`} disabled>
              {c}
            </button>
          ))}
        </div>
      }
    >
      <ComingSoon title="Aufgaben folgen">
        Zuweisen, Annehmen und Erledigen braucht einen Aufgaben-Endpunkt im terramax-service (siehe
        docs/vision/BACKLOG-UI.md).
      </ComingSoon>
    </Card>
  )
}
