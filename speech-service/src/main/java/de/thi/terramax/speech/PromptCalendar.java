package de.thi.terramax.speech;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.time.temporal.IsoFields;
import java.util.Locale;
import java.util.StringJoiner;

/**
 * Datum und Kalender für den Prompt, damit das LLM relative Angaben ("Freitag", "übernächste Woche") nicht selbst
 * ausrechnen muss.
 */
final class PromptCalendar {

    private static final Locale DE = Locale.GERMANY;
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd.MM.", DE);
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd.MM.yyyy", DE);
    /** Wochen ab der aktuellen; die ersten drei mit allen Tagen, danach nur Anfang und Ende. */
    private static final int WEEKS = 8;
    private static final int WEEKS_WITH_DAYS = 3;
    private static final String[] LABELS = { "diese Woche", "nächste Woche", "übernächste Woche" };

    private PromptCalendar() {
    }

    /** z. B. "Dienstag, der 08.12.2026" */
    static String today(LocalDate today) {
        return today.getDayOfWeek().getDisplayName(TextStyle.FULL, DE) + ", der " + today.format(DATE);
    }

    /** Eine Zeile je Kalenderwoche, z. B. "- KW 51 (nächste Woche): Mo 14.12., Di 15.12., …" */
    static String weeks(LocalDate today) {
        LocalDate monday = today.with(DayOfWeek.MONDAY);
        StringJoiner lines = new StringJoiner("\n");
        for (int w = 0; w < WEEKS; w++) {
            LocalDate start = monday.plusWeeks(w);
            String label = w < WEEKS_WITH_DAYS ? LABELS[w] : "in " + w + " Wochen";
            String days;
            if (w < WEEKS_WITH_DAYS) {
                StringJoiner joiner = new StringJoiner(", ");
                for (int d = 0; d < 7; d++) {
                    LocalDate day = start.plusDays(d);
                    joiner.add(day.getDayOfWeek().getDisplayName(TextStyle.SHORT, DE).replace(".", "") + " "
                            + day.format(DAY));
                }
                days = joiner.toString();
            } else {
                days = start.format(DATE) + " – " + start.plusDays(6).format(DATE);
            }
            lines.add("- KW " + start.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR) + " (" + label + "): " + days);
        }
        return lines.toString();
    }
}
