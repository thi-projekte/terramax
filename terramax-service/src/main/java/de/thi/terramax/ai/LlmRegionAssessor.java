package de.thi.terramax.ai;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Typed;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Einschätzung per OpenAI. Einschalten über {@code terramax.region-assessment.mode=llm} (Standard) mit
 * {@code OPENAI_API_KEY}.
 * <p>
 * Die Antwort wird geprüft, damit nichts Erfundenes angezeigt wird (#186: „kein Halluzinieren von Kunden oder Zahlen“):
 * <ul>
 * <li>Jedes Textfeld muss gefüllt sein; zu lange Texte werden gekürzt.</li>
 * <li>{@code basedOn} behält nur Bezeichnungen, die es in den Fakten gibt. Bleibt keine übrig, gilt die Antwort als
 * unbrauchbar.</li>
 * <li>Jede Zahl in den Texten muss (gerundet) in den Fakten vorkommen. Sonst gilt die Antwort als unbrauchbar und das
 * Frontend zeigt die regelbasierten Texte.</li>
 * </ul>
 */
@ApplicationScoped
@Typed(LlmRegionAssessor.class)
public class LlmRegionAssessor implements RegionAssessor {

    static final int MAX_TEXT_LENGTH = 400;
    static final int MAX_BASED_ON = 6;
    /** Je Anlass höchstens zwei, drei Anlässe. */
    static final int MAX_PRODUCTS = 6;
    /** Kleine ganze Zahlen („2 Schritte“, „3 von 3“) sind immer erlaubt. */
    static final int ALWAYS_ALLOWED_UP_TO = 10;
    /**
     * Gerundete Zahlen gelten als bekannt, wenn sie höchstens so weit (relativ) von einer Zahl der Fakten abweichen.
     */
    static final double ROUNDING_TOLERANCE = 0.05;

    private static final Pattern NUMBER = Pattern.compile("\\d+(?:[.,]\\d+)*");
    private static final Pattern THOUSANDS = Pattern.compile("\\d{1,3}(?:\\.\\d{3})+");

    private final RegionAssessmentAssistant assistant;

    @Inject
    public LlmRegionAssessor(RegionAssessmentAssistant assistant) {
        this.assistant = assistant;
    }

    @Override
    public Optional<Assessment> assess(List<Fact> facts) {
        if (facts.isEmpty()) {
            throw new RegionAssessmentException("Keine Fakten zur Region");
        }
        RegionAssessmentAnswer answer;
        try {
            answer = assistant.assess(describe(facts));
        } catch (RuntimeException e) {
            throw new RegionAssessmentException(LlmErrors.message(e));
        }
        return Optional.of(check(answer, facts));
    }

    static Assessment check(RegionAssessmentAnswer answer, List<Fact> facts) {
        if (answer == null || answer.potentialLevel() == null || answer.confidence() == null) {
            throw new RegionAssessmentException("Leere Antwort des LLM");
        }
        String potential = text(answer.potential(), "potential");
        String hypothesis = text(answer.hypothesis(), "hypothesis");
        String action = text(answer.action(), "action");
        String limitation = text(answer.limitation(), "limitation");
        String confidenceReason = shorten(answer.confidenceReason() == null ? "" : answer.confidenceReason().strip());

        List<String> basedOn = basedOn(answer.basedOn(), facts);
        if (basedOn.isEmpty()) {
            throw new RegionAssessmentException("Antwort nennt keine Fakten als Grundlage");
        }
        List<ProductSuggestion> products = products(answer.products(), facts);
        List<Double> known = numbersIn(facts.stream().flatMap(f -> Stream.of(f.label(), f.value())));
        Stream<String> texts = Stream.concat(Stream.of(potential, hypothesis, action, limitation, confidenceReason),
                products.stream().flatMap(p -> Stream.of(p.reason(), p.check())));
        if (!numbersNotIn(texts, known).isEmpty()) {
            throw new RegionAssessmentException("Antwort nennt Zahlen, die nicht in den Daten stehen");
        }
        return new Assessment(level(answer.potentialLevel()), potential, hypothesis, action, limitation, basedOn,
                level(answer.confidence()), confidenceReason, products);
    }

    /**
     * Nur Baureihen, die als Kandidat in den Fakten stehen ({@link RegionAssessor#PRODUCT_PREFIX}), jede einmal,
     * höchstens {@value #MAX_PRODUCTS}, in der Reihenfolge der Fakten. Das LLM wählt also nicht aus und sortiert nicht
     * um, es begründet nur. Vorschläge ohne Begründung fallen weg; fehlt nur der Prüfhinweis, bleibt er leer.
     */
    static List<ProductSuggestion> products(List<RegionAssessmentAnswer.Product> raw, List<Fact> facts) {
        if (raw == null) {
            return List.of();
        }
        Map<String, String> candidates = new LinkedHashMap<>();
        Map<String, Occasion> ruled = new HashMap<>();
        for (Fact fact : facts) {
            if (fact.label().startsWith(PRODUCT_PREFIX)) {
                String series = fact.label().substring(PRODUCT_PREFIX.length()).strip();
                candidates.putIfAbsent(seriesKey(series), series);
                Occasion.fromFactValue(fact.value()).ifPresent(o -> ruled.putIfAbsent(series, o));
            }
        }
        Map<String, ProductSuggestion> result = new LinkedHashMap<>();
        for (RegionAssessmentAnswer.Product p : raw) {
            if (result.size() == MAX_PRODUCTS) {
                break;
            }
            if (p == null || p.series() == null || p.occasion() == null || p.reason() == null
                    || p.reason().isBlank()) {
                continue;
            }
            String series = candidates.get(seriesKey(p.series()));
            if (series != null && !result.containsKey(series)) {
                // Der Anlass aus den Fakten (Regel) gilt, nicht der des LLM
                Occasion occasion = ruled.getOrDefault(series, occasion(p.occasion()));
                result.put(series, new ProductSuggestion(series, occasion, shorten(p.reason().strip()),
                        p.check() == null ? "" : shorten(p.check().strip())));
            }
        }
        // Reihenfolge der Fakten (Produktpotenzial wie auf der Karte), nicht die des LLM
        return candidates.values().stream().filter(result::containsKey).map(result::get).toList();
    }

    /** {@code John Deere 6M}, {@code 6m} und {@code 6M} sind dieselbe Baureihe. */
    private static String seriesKey(String series) {
        String s = series.strip().toLowerCase(Locale.ROOT);
        if (s.startsWith("john deere ")) {
            s = s.substring("john deere ".length());
        }
        return s.replaceAll("\\s+", " ").strip();
    }

    private static Occasion occasion(RegionAssessmentAnswer.Anlass anlass) {
        return switch (anlass) {
            case ERSATZ -> Occasion.ERSATZ;
            case UPSELL -> Occasion.UPSELL;
            case NEUKUNDEN -> Occasion.NEUKUNDEN;
        };
    }

    /** Eine Zeile pro Fakt: {@code Bezeichnung: Wert}. */
    static String describe(List<Fact> facts) {
        return facts.stream().map(f -> label(f.label()) + ": " + LlmErrors.oneLine(f.value()))
                .collect(Collectors.joining("\n"));
    }

    /** Bekannte Bezeichnungen in der Schreibweise der Fakten, ohne Doppelte, höchstens {@value #MAX_BASED_ON}. */
    static List<String> basedOn(List<String> raw, List<Fact> facts) {
        if (raw == null) {
            return List.of();
        }
        Map<String, String> labels = new LinkedHashMap<>();
        for (Fact fact : facts) {
            labels.putIfAbsent(key(fact.label()), fact.label());
        }
        return raw.stream().filter(s -> s != null).map(LlmRegionAssessor::key).map(labels::get)
                .filter(s -> s != null).distinct().limit(MAX_BASED_ON).toList();
    }

    /** Zahlen aus den Texten, die in keiner Form in den Fakten vorkommen. */
    static List<String> numbersNotIn(Stream<String> texts, List<Double> known) {
        List<String> unknown = new ArrayList<>();
        texts.forEach(text -> {
            Matcher m = NUMBER.matcher(text);
            while (m.find()) {
                Double value = parse(m.group());
                if (value != null && !isKnown(value, known)) {
                    unknown.add(m.group());
                }
            }
        });
        return unknown;
    }

    static List<Double> numbersIn(Stream<String> texts) {
        List<Double> numbers = new ArrayList<>();
        texts.forEach(text -> {
            Matcher m = NUMBER.matcher(text == null ? "" : text);
            while (m.find()) {
                Double value = parse(m.group());
                if (value != null) {
                    numbers.add(value);
                }
            }
        });
        return numbers;
    }

    static boolean isKnown(double value, List<Double> known) {
        if (value == Math.rint(value) && value >= 0 && value <= ALWAYS_ALLOWED_UP_TO) {
            return true;
        }
        for (double k : known) {
            double tolerance = Math.max(0.5, Math.abs(k) * ROUNDING_TOLERANCE);
            if (Math.abs(value - k) <= tolerance) {
                return true;
            }
        }
        return false;
    }

    /**
     * Deutsche und englische Schreibweise: {@code 1.234,5}, {@code 1234,5}, {@code 1.234} (Tausender) und {@code 72.4}.
     */
    static Double parse(String token) {
        String normalized;
        if (token.indexOf(',') >= 0) {
            normalized = token.replace(".", "").replace(',', '.');
        } else if (THOUSANDS.matcher(token).matches()) {
            normalized = token.replace(".", "");
        } else {
            normalized = token;
        }
        try {
            return Double.parseDouble(normalized);
        } catch (NumberFormatException e) {
            // z. B. eine Datumsangabe wie 1.2.3.4
            return null;
        }
    }

    private static String text(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new RegionAssessmentException("Antwort des LLM ohne " + field);
        }
        return shorten(value.strip());
    }

    static String shorten(String text) {
        return text.length() <= MAX_TEXT_LENGTH ? text : text.substring(0, MAX_TEXT_LENGTH - 1).strip() + "…";
    }

    private static Level level(RegionAssessmentAnswer.Stufe stufe) {
        return switch (stufe) {
            case HOCH -> Level.HOCH;
            case MITTEL -> Level.MITTEL;
            case NIEDRIG -> Level.NIEDRIG;
        };
    }

    /** Bezeichnung ohne Doppelpunkt, damit sie das Format {@code Bezeichnung: Wert} nicht stört. */
    private static String label(String label) {
        return LlmErrors.oneLine(label).replace(':', ' ').strip();
    }

    private static String key(String label) {
        return label(label).toLowerCase(Locale.GERMAN);
    }
}
