export function isEmailHistoryQuestion(text: string) {
  if (/^(hat|haben|zeige|welche|wann|was)\b/i.test(text)
      && /antwort|rückmeldung|geantwortet|reagiert/i.test(text)) {
    return true
  }

  if (!/e[\s-]?mail|mail\b|angebot|versandhistorie/i.test(text)) return false

  if (/^(bitte\s+)?(verfass|schreib|formulier|erstell|schick|send)\w*\b/i.test(text)) {
    return false
  }

  return /historie|verlauf|verschickt|versendet|gesendet|geschickt|zuletzt|letzte|welche|wann/i.test(text)
}
