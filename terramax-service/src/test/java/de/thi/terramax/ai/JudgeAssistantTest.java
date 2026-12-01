package de.thi.terramax.ai;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertTrue;

import de.thi.terramax.ai.RecommendationJudge.Item;
import de.thi.terramax.ai.RecommendationJudge.Judgement;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.data.message.SystemMessage;
import dev.langchain4j.data.message.UserMessage;
import io.quarkiverse.langchain4j.ModelName;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.junit.jupiter.api.Test;

/**
 * Bewertung über den echten LangChain4j-AI-Service, aber mit {@link RecordingJudgeModel} statt OpenAI. Prüft vor allem
 * die Vorgaben zu #131: eigenes Modell, kein Verlauf der Erstellung, Skala 1 bis 10 mit Ankerbeispielen.
 */
@QuarkusTest
class JudgeAssistantTest {

    private static final List<Item> ITEMS = List.of(
            new Item("1", "Region: Marchfeld | Segment: Ackerbau | letzter Besuch: nie",
                    "Zuerst (Grundlage: letzter Besuch: nie)"),
            new Item("2", "Region: Weinviertel | Segment: unbekannt | letzter Besuch: 2026-11-18",
                    "Ja (Grundlage: keine angegeben)"));

    @Inject
    LlmRecommendationJudge judge;

    @Inject
    RecommendationJudge configured;

    @Inject
    @ModelName(JudgeAssistant.MODEL)
    RecordingJudgeModel judgeModel;

    @Inject
    RecordingChatModel creatorModel;

    @ConfigProperty(name = "terramax.recommendations.plan-from")
    int planFrom;

    @ConfigProperty(name = "terramax.recommendations.alternative-from")
    int alternativeFrom;

    @Test
    void structuredAnswerIsMappedToJudgements() {
        assertEquals(List.of(new Judgement("1", 9, "Klar durch die Fakten gestützt"),
                new Judgement("2", 3, "Behauptung ohne Grundlage")), judge.judge(VisitJudging.RUBRIC, ITEMS));
    }

    @Test
    void judgeRunsOnItsOwnModel() {
        List<ChatMessage> creatorBefore = creatorModel.lastMessages();
        int callsBefore = judgeModel.calls();

        judge.judge(VisitJudging.RUBRIC, ITEMS);

        assertEquals(callsBefore + 1, judgeModel.calls());
        assertEquals(creatorBefore, creatorModel.lastMessages(), "Modell der Erstellung wurde nicht benutzt");
    }

    @Test
    void scaleWithBothAnchorsIsInTheSystemMessage() {
        judge.judge(VisitJudging.RUBRIC, ITEMS);

        String system = text(judgeModel.lastMessages(), SystemMessage.class);
        assertTrue(system.contains("ganzen Zahl von 1 bis 10"));
        assertTrue(system.contains("Beispiel für eine 1: " + VisitJudging.RUBRIC.lowAnchor()));
        assertTrue(system.contains("Beispiel für eine 10: " + VisitJudging.RUBRIC.highAnchor()));
    }

    @Test
    void promptMatchesTheThresholdsOfThePolicy() {
        judge.judge(VisitJudging.RUBRIC, ITEMS);

        String system = text(judgeModel.lastMessages(), SystemMessage.class);
        assertTrue(system.contains("Gib " + planFrom + " oder mehr nur"),
                "Prompt und terramax.recommendations.plan-from passen nicht zusammen");
        assertTrue(system.contains("Mittelfeld (" + alternativeFrom + " bis " + (planFrom - 1) + ")"),
                "Prompt und terramax.recommendations.alternative-from passen nicht zusammen");
    }

    @Test
    void weakButCorrectReasonsAreCalledOut() {
        judge.judge(VisitJudging.RUBRIC, ITEMS);

        String system = text(judgeModel.lastMessages(), SystemMessage.class);
        assertTrue(system.contains("Sachlich richtige, aber schwache oder unverbindliche Begründungen"));
        assertTrue(system.contains("ist kein überzeugender Grund"), "Kriterien für den Besuchsplan");
    }

    @Test
    void orderOfTheBlocksDoesNotCount() {
        judge.judge(VisitJudging.RUBRIC, ITEMS);

        assertTrue(text(judgeModel.lastMessages(), SystemMessage.class)
                .contains("Die Reihenfolge der Blöcke spielt für die Note keine Rolle."));
    }

    @Test
    void judgeSeesNeitherTheCreationPromptNorEarlierRequests() {
        judge.judge(VisitJudging.RUBRIC, List.of(new Item("1", "Region: Mühlviertel", "früher")));
        judge.judge(VisitJudging.RUBRIC, ITEMS);

        List<ChatMessage> messages = judgeModel.lastMessages();
        assertEquals(2, messages.size(), "nur Systemnachricht und aktuelle Anfrage");
        assertInstanceOf(SystemMessage.class, messages.get(0));
        String all = text(messages, SystemMessage.class) + text(messages, UserMessage.class);
        assertFalse(all.contains("Mühlviertel"), "keine früheren Anfragen");
        assertFalse(all.contains("Du hilfst dem Außendienst"), "nicht der Prompt der Erstellung");
        assertTrue(all.contains("ID: 2\nFakten: Region: Weinviertel"));
    }

    @Test
    void judgeIsOffByDefault() {
        int callsBefore = judgeModel.calls();

        assertEquals(List.of(), configured.judge(VisitJudging.RUBRIC, ITEMS));
        assertEquals(callsBefore, judgeModel.calls(), "ohne terramax.judge.mode=llm wird kein LLM gefragt");
    }

    private static String text(List<ChatMessage> messages, Class<? extends ChatMessage> type) {
        StringBuilder text = new StringBuilder();
        for (ChatMessage m : messages) {
            if (m instanceof SystemMessage s && type == SystemMessage.class) {
                text.append(s.text());
            } else if (m instanceof UserMessage u && type == UserMessage.class) {
                text.append(u.singleText());
            }
        }
        return text.toString();
    }
}
