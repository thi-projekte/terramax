import { KiHinweis } from '../ki/KiHinweis'
import { KonfidenzBalken } from '../konfidenz/Konfidenz'
import { balkenFuer } from '../konfidenz/datenquellen'
import '../konfidenz/Konfidenz.css'
import type { Bewertung } from './empfehlung'
import './empfehlung.css'

// Grundlage („basierend auf …“) und Konfidenz einer Empfehlung (#131). Gleiche Balken und Stufen wie die Konfidenz
// der Marktkarte (#20). Die Begründung der Note schreibt ein zweites KI-Modell, deshalb trägt sie das KI-Etikett (#27).

export const KI_BEWERTUNG = 'KI-Bewertung'
export const KI_BEWERTUNG_ERKLAERUNG =
  'Ein zweites KI-Modell hat diese Empfehlung unabhängig geprüft und benotet. Die Bewertung kann Fehler enthalten.'

type Props = Readonly<{
  bewertung: Bewertung
  /** Angaben, auf die sich die Empfehlung stützt */
  grundlage?: readonly string[]
}>

export function EmpfehlungKonfidenz({ bewertung, grundlage = [] }: Props) {
  const { level, score, reason } = bewertung
  return (
    <div className="konfidenz empfehlung-konfidenz">
      {grundlage.length > 0 && (
        <p className="empfehlung-grundlage">
          <span className="konfidenz-label">Basierend auf:</span> {grundlage.join(' · ')}
        </p>
      )}
      <p className="konfidenz-stufe">
        <span className="konfidenz-label">Konfidenz:</span> <KonfidenzBalken anzahl={balkenFuer(level)} />{' '}
        <strong>{level}</strong>
        {score !== null && <span className="empfehlung-note">Note {score}/10</span>}
      </p>
      {reason ? (
        // Etikett vorn: Es kennzeichnet den folgenden Text, und sein Tooltip öffnet sich vom linken Rand aus nach
        // rechts, ragt also auch auf schmalen Bildschirmen nicht über den Rand
        <p className="konfidenz-grund empfehlung-urteil">
          <KiHinweis text={KI_BEWERTUNG} erklaerung={KI_BEWERTUNG_ERKLAERUNG} /> {reason}
        </p>
      ) : (
        // Note ohne Begründung kommt praktisch nicht vor; dann nur die Note zeigen, nicht „nicht bewertet“
        score === null && <p className="konfidenz-grund">Noch nicht unabhängig bewertet</p>
      )}
    </div>
  )
}
