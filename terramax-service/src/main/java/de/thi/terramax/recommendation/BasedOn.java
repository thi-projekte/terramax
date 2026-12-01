package de.thi.terramax.recommendation;

import java.util.Arrays;
import java.util.List;

/**
 * Speicherformat der Grundlage („basierend auf …“) einer Empfehlung oder eines Hinweises: eine Angabe pro Zeile.
 */
public final class BasedOn {

    private BasedOn() {
    }

    /** Text aus der Datenbank als Liste, leere Zeilen fallen weg. */
    public static List<String> split(String basedOn) {
        if (basedOn == null || basedOn.isBlank()) {
            return List.of();
        }
        return Arrays.stream(basedOn.split("\n")).map(String::strip).filter(s -> !s.isEmpty()).toList();
    }

    /** Liste als Text für die Datenbank; Zeilenumbrüche innerhalb einer Angabe werden zu Leerzeichen. */
    public static String join(List<String> basedOn) {
        return basedOn.isEmpty() ? null
                : String.join("\n", basedOn.stream().map(s -> s.replace('\r', ' ').replace('\n', ' ')).toList());
    }
}
