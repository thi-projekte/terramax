import { Card, ComingSoon } from '../ui/components'

// Vertriebssteuerung (Prototyp: viewSteuerung) – noch ohne Backend
export default function Steuerung() {
  return (
    <>
      <Card title="Vertriebsteam" sub="Regionen, Leads, Besuche, Follow-ups und Aufgaben je Sales Professional">
        <ComingSoon title="Team-Übersicht folgt" />
      </Card>
      <div className="grid-2">
        <Card title="Regionale Verantwortlichkeiten">
          <ComingSoon title="Zuständigkeit je Region folgt" />
        </Card>
        <div className="stack">
          <Card title="Leads ohne Zuständigkeit">
            <ComingSoon title="Zuweisung von Leads folgt" />
          </Card>
          <Card title="Vertriebsaufgaben">
            <ComingSoon title="Aufgaben folgen" />
          </Card>
        </div>
      </div>
    </>
  )
}
