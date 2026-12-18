package de.thi.terramax.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.ai.RegionAssessmentAnswer.Stufe;
import de.thi.terramax.ai.RegionAssessor.Assessment;
import de.thi.terramax.ai.RegionAssessor.Fact;
import de.thi.terramax.ai.RegionAssessor.Level;
import dev.langchain4j.exception.HttpException;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Prüft Aufbereitung und Prüfung der Antwort ohne Quarkus und ohne echtes LLM.
 */
class LlmRegionAssessorTest {

    private static final List<Fact> FACTS = List.of(new Fact("Marktpotenzial-Index", "72,4 von 100"),
            new Fact("Kultur Weinbau", "312,5 ha, 25,3 % der Agrarfläche"), new Fact("Agrarfläche", "1234,5 ha"),
            new Fact("Eigene Kunden im Umkreis von 15 km", "0"),
            new Fact("Produkt John Deere 5GF", "Segment Schmalspur, 14 modellierte Betriebe, Affinität 81,2 von 100"),
            new Fact("Produkt John Deere 6M", "Segment Mittelklasse, 9 modellierte Betriebe, Affinität 64 von 100"));

    private static RegionAssessmentAnswer answer(String potential, List<String> basedOn) {
        return new RegionAssessmentAnswer(Stufe.HOCH, potential, "Weinbaubetriebe brauchen Schmalspurtraktoren.",
                "Weinbaubetriebe im Umkreis gezielt ansprechen.", "Maschinenbestand nur modelliert.", basedOn,
                Stufe.MITTEL, "Kulturdaten amtlich.", null);
    }

    private static LlmRegionAssessor answering(RegionAssessmentAnswer answer) {
        return new LlmRegionAssessor(facts -> answer);
    }

    @Test
    void factsAreSentOneLinePerFact() {
        String[] sent = new String[1];
        new LlmRegionAssessor(facts -> {
            sent[0] = facts;
            return answer("Hohes Potenzial durch 312 ha Weinbau.", List.of("Kultur Weinbau"));
        }).assess(List.of(new Fact("Kultur Weinbau", "312,5 ha"), new Fact("Notiz: x", "Zeile1\nZeile2 --- Ende")));

        assertEquals("Kultur Weinbau: 312,5 ha\nNotiz  x: Zeile1 Zeile2 – Ende", sent[0]);
    }

    @Test
    void validAnswerIsTakenOverWithKnownLabelsOnly() {
        Assessment a = answering(answer(" Hohes Potenzial: rund 72 Punkte und 1.234,5 ha Agrarfläche. ",
                Arrays.asList("kultur weinbau", "Erfundene Kennzahl", null, "Kultur Weinbau", "Agrarfläche")))
                        .assess(FACTS).orElseThrow();

        assertEquals(Level.HOCH, a.potentialLevel());
        assertEquals("Hohes Potenzial: rund 72 Punkte und 1.234,5 ha Agrarfläche.", a.potential());
        assertEquals(List.of("Kultur Weinbau", "Agrarfläche"), a.basedOn());
        assertEquals(Level.MITTEL, a.confidence());
    }

    @Test
    void inventedNumbersRejectTheAnswer() {
        var assessor = answering(answer("Rund 45 Weinbaubetriebe in der Region.", List.of("Kultur Weinbau")));

        RegionAssessmentException e = assertThrows(RegionAssessmentException.class, () -> assessor.assess(FACTS));
        assertTrue(e.getMessage().contains("Zahlen"));
    }

    @Test
    void answerWithoutKnownBasisIsRejected() {
        var assessor = answering(answer("Hohes Potenzial.", List.of("Bauchgefühl")));

        assertThrows(RegionAssessmentException.class, () -> assessor.assess(FACTS));
    }

    @Test
    void emptyOrIncompleteAnswerIsAnError() {
        assertThrows(RegionAssessmentException.class, () -> answering(null).assess(FACTS));
        assertThrows(RegionAssessmentException.class,
                () -> answering(answer(" ", List.of("Agrarfläche"))).assess(FACTS));
    }

    @Test
    void llmErrorsAreTranslatedWithoutDetails() {
        var assessor = new LlmRegionAssessor(facts -> {
            throw new HttpException(401, "secret body");
        });

        RegionAssessmentException e = assertThrows(RegionAssessmentException.class, () -> assessor.assess(FACTS));
        assertEquals("LLM nicht konfiguriert (OPENAI_API_KEY prüfen)", e.getMessage());
    }

    @Test
    void numbersAreParsedInGermanAndEnglishNotation() {
        assertEquals(1234.5, LlmRegionAssessor.parse("1.234,5"));
        assertEquals(1234.5, LlmRegionAssessor.parse("1234,5"));
        assertEquals(1234.0, LlmRegionAssessor.parse("1.234"));
        assertEquals(72.4, LlmRegionAssessor.parse("72.4"));
    }

    @Test
    void roundedAndSmallNumbersCountAsKnown() {
        List<Double> known = List.of(72.4, 1234.5);
        assertTrue(LlmRegionAssessor.isKnown(72, known));
        assertTrue(LlmRegionAssessor.isKnown(1200, known));
        assertTrue(LlmRegionAssessor.isKnown(3, known));
        assertEquals(List.of("50"), LlmRegionAssessor.numbersNotIn(java.util.stream.Stream.of("50 Betriebe"), known));
    }

    private static RegionAssessmentAnswer withProducts(List<RegionAssessmentAnswer.Product> products) {
        RegionAssessmentAnswer a = answer("Hohes Potenzial.", List.of("Kultur Weinbau"));
        return new RegionAssessmentAnswer(a.potentialLevel(), a.potential(), a.hypothesis(), a.action(),
                a.limitation(), a.basedOn(), a.confidence(), a.confidenceReason(), products);
    }

    private static RegionAssessmentAnswer.Product product(String series, String reason) {
        return new RegionAssessmentAnswer.Product(series, RegionAssessmentAnswer.Anlass.ERSATZ, reason,
                "Alter der Traktoren prüfen.");
    }

    @Test
    void productsAreLimitedToCandidatesFromTheFacts() {
        Assessment a = answering(withProducts(Arrays.asList(product("John Deere 5gf", "Passt zur Hypothese."),
                product("8R", "Erfunden."), product("5GF", "Doppelt."), null,
                new RegionAssessmentAnswer.Product("6M", RegionAssessmentAnswer.Anlass.UPSELL, " ", null),
                product("6M", "Für größere Betriebe."))))
                        .assess(FACTS).orElseThrow();

        assertEquals(List.of("5GF", "6M"),
                a.products().stream().map(RegionAssessor.ProductSuggestion::series).toList());
        assertEquals(RegionAssessor.Occasion.ERSATZ, a.products().get(0).occasion());
        assertEquals("Passt zur Hypothese.", a.products().get(0).reason());
    }

    @Test
    void productsKeepTheOrderOfTheFactsNotOfTheAnswer() {
        Assessment a = answering(withProducts(List.of(product("6M", "Zweiter."), product("5GF", "Erster."))))
                .assess(FACTS).orElseThrow();

        assertEquals(List.of("5GF", "6M"),
                a.products().stream().map(RegionAssessor.ProductSuggestion::series).toList());
    }

    @Test
    void inventedNumbersInProductReasonsRejectTheAnswer() {
        var assessor = answering(withProducts(List.of(product("6M", "Rund 37 Betriebe brauchen einen 6M."))));

        assertThrows(RegionAssessmentException.class, () -> assessor.assess(FACTS));
    }

    @Test
    void occasionFromTheFactRuleWinsOverTheAnswer() {
        List<Fact> facts = new java.util.ArrayList<>(FACTS.subList(0, 4));
        facts.add(new Fact("Produkt John Deere 6M",
                "Anlass Upsell (Regel: eigene Kunden in der Nähe); Segment Mittelklasse (synthetisch, Modell)"));
        Assessment a = answering(withProducts(List.of(product("6M", "Passt.")))).assess(facts).orElseThrow();

        assertEquals(RegionAssessor.Occasion.UPSELL, a.products().get(0).occasion());
    }

    @Test
    void withoutCandidatesNoProducts() {
        Assessment a = answering(withProducts(List.of(product("6M", "Passt."))))
                .assess(FACTS.subList(0, 4)).orElseThrow();
        assertTrue(a.products().isEmpty());
    }
}
