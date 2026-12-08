package de.thi.terramax.speech;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PromptCalendarTest {

    private static final LocalDate TUESDAY = LocalDate.of(2026, 12, 8);

    @Test
    void todayNamesWeekday() {
        assertEquals("Dienstag, der 08.12.2026", PromptCalendar.today(TUESDAY));
    }

    @Test
    void weeksStartWithCurrentWeekAndCrossYearEnd() {
        String[] lines = PromptCalendar.weeks(TUESDAY).split("\n");

        assertEquals(8, lines.length);
        assertEquals(
                "- KW 50 (diese Woche): Mo 07.12., Di 08.12., Mi 09.12., Do 10.12., Fr 11.12., Sa 12.12., So 13.12.",
                lines[0]);
        assertTrue(lines[1].startsWith("- KW 51 (nächste Woche): Mo 14.12.,"), lines[1]);
        assertTrue(lines[2].startsWith("- KW 52 (übernächste Woche): Mo 21.12.,"), lines[2]);
        assertEquals("- KW 1 (in 4 Wochen): 04.01.2027 – 10.01.2027", lines[4]);
    }
}
