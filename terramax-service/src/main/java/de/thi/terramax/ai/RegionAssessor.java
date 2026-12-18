package de.thi.terramax.ai;

import java.util.List;
import java.util.Optional;

/**
 * Schätzt Potenzial und Geschäftshypothese für eine Region der Marktkarte (H3-Zelle) aus deren Fakten (#186).
 * <ul>
 * <li>Die Einschätzung darf sich nur auf die übergebenen Fakten stützen. {@link Assessment#basedOn()} nennt die
 * Bezeichnungen dieser Fakten.</li>
 * <li>Die Fakten enthalten nur Kennzahlen der Region und Anzahlen, nie Namen oder Kontaktdaten: Sie gehen beim LLM an
 * einen externen Anbieter.</li>
 * </ul>
 * Implementierungen: {@link LlmRegionAssessor} (OpenAI, Standard) und {@link NoRegionAssessor} (aus). Auswahl über
 * {@code terramax.region-assessment.mode=llm|off}, siehe {@link RegionAssessorProducer}. Ohne Einschätzung zeigt das
 * Frontend die regelbasierten Texte (regionalBusinessAssessment.ts).
 */
public interface RegionAssessor {

    /**
     * @return leer, wenn die Einschätzung ausgeschaltet ist
     *
     * @throws RegionAssessmentException
     *             wenn keine verwertbare Einschätzung zustande kommt (z. B. LLM nicht erreichbar, Antwort nennt Zahlen,
     *             die nicht in den Fakten stehen)
     */
    Optional<Assessment> assess(List<Fact> facts);

    /**
     * Eine Angabe zur Region, z. B. {@code Agrarfläche: 1234,5 ha}.
     *
     * @param label
     *            Bezeichnung, eindeutig innerhalb eines Aufrufs; darauf verweist {@link Assessment#basedOn()}
     * @param value
     *            Wert mit Einheit und, wo nötig, Quelle
     */
    record Fact(String label, String value) {
    }

    /**
     * Bezeichnungen von Fakten, die mit diesem Präfix beginnen, sind die John-Deere-Baureihen, die für die Region in
     * Frage kommen, z. B. {@code Produkt John Deere 6M}. Nur daraus darf {@link Assessment#products()} wählen.
     */
    String PRODUCT_PREFIX = "Produkt John Deere ";

    /**
     * So beginnt der Anlass im Wert eines Produkt-Fakts, z. B. {@code Anlass Ersatz (Regel: ...)}. Der Service legt ihn
     * nach Regeln fest (vorhandene Traktoren der Leistungsklasse, eigene Kunden); das LLM übernimmt ihn nur.
     */
    String OCCASION_PREFIX = "Anlass ";

    /** Anlass, aus dem ein Produkt in der Region verkauft werden könnte. */
    enum Occasion {
        ERSATZ("Ersatz"), UPSELL("Upsell"), NEUKUNDEN("Neukunden");

        private final String value;

        Occasion(String value) {
            this.value = value;
        }

        public String value() {
            return value;
        }

        /** Anlass aus dem Wert eines Produkt-Fakts ({@link RegionAssessor#OCCASION_PREFIX}), sonst leer. */
        public static java.util.Optional<Occasion> fromFactValue(String value) {
            if (value == null || !value.startsWith(OCCASION_PREFIX)) {
                return java.util.Optional.empty();
            }
            String rest = value.substring(OCCASION_PREFIX.length());
            for (Occasion o : values()) {
                if (rest.startsWith(o.value)) {
                    return java.util.Optional.of(o);
                }
            }
            return java.util.Optional.empty();
        }
    }

    /**
     * Produktvorschlag für die Region.
     *
     * @param series
     *            Baureihe ohne „John Deere“, z. B. {@code 6M}; immer eine der Kandidaten aus den Fakten
     * @param occasion
     *            Anlass des Verkaufs
     * @param reason
     *            Begründung, die auf Potenzial oder Hypothese aufbaut
     * @param check
     *            was der Händler zuerst prüfen sollte
     */
    record ProductSuggestion(String series, Occasion occasion, String reason, String check) {
    }

    /** Stufe für Potenzial und Konfidenz, Werte wie im Frontend ({@code Konfidenzstufe}). */
    enum Level {
        HOCH("hoch"), MITTEL("mittel"), NIEDRIG("niedrig");

        private final String value;

        Level(String value) {
            this.value = value;
        }

        public String value() {
            return value;
        }

        /** Die niedrigere der beiden Stufen. */
        public Level min(Level other) {
            return other.ordinal() > ordinal() ? other : this;
        }
    }

    /**
     * Einschätzung der Region.
     *
     * @param potentialLevel
     *            Vertriebspotenzial als Stufe
     * @param potential
     *            Potenzialeinschätzung in ein bis zwei Sätzen
     * @param hypothesis
     *            überprüfbare Geschäftshypothese für genau diese Region
     * @param action
     *            empfohlene nächste Vertriebsmaßnahme
     * @param limitation
     *            Einschränkungen und Unsicherheit
     * @param basedOn
     *            Bezeichnungen der Fakten ({@link Fact#label()}), auf die sich die Einschätzung stützt; nie leer
     * @param confidence
     *            wie belastbar die Einschätzung laut Modell ist
     * @param confidenceReason
     *            Begründung der Konfidenz
     * @param products
     *            je Anlass höchstens zwei John-Deere-Baureihen in der Reihenfolge der Fakten; leer ohne Kandidaten
     */
    record Assessment(Level potentialLevel, String potential, String hypothesis, String action, String limitation,
            List<String> basedOn, Level confidence, String confidenceReason, List<ProductSuggestion> products) {

        public Assessment {
            basedOn = basedOn == null ? List.of() : List.copyOf(basedOn);
            products = products == null ? List.of() : List.copyOf(products);
        }

        /** Ohne Produktvorschläge. */
        public Assessment(Level potentialLevel, String potential, String hypothesis, String action,
                String limitation, List<String> basedOn, Level confidence, String confidenceReason) {
            this(potentialLevel, potential, hypothesis, action, limitation, basedOn, confidence, confidenceReason,
                    List.of());
        }
    }
}
