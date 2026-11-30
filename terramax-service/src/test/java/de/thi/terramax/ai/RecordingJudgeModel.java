package de.thi.terramax.ai;

import dev.langchain4j.data.message.AiMessage;
import dev.langchain4j.data.message.ChatMessage;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.model.chat.request.ChatRequest;
import dev.langchain4j.model.chat.response.ChatResponse;
import io.quarkiverse.langchain4j.ModelName;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Alternative;
import java.util.List;

/**
 * Ersetzt das Bewerter-Modell ({@value JudgeAssistant#MODEL}) in den Tests, getrennt von {@link RecordingChatModel} für
 * die Erstellung. Merkt sich die zuletzt gesendeten Nachrichten und antwortet mit einer festen Bewertung.
 */
@Alternative
@Priority(1)
@ApplicationScoped
@ModelName(JudgeAssistant.MODEL)
public class RecordingJudgeModel implements ChatModel {

    static final String ANSWER = """
            {"ratings": [{"id": "1", "score": 9, "reason": "Klar durch die Fakten gestützt"},
                         {"id": "2", "score": 3, "reason": "Behauptung ohne Grundlage"}]}
            """;

    private List<ChatMessage> lastMessages = List.of();
    private int calls;

    List<ChatMessage> lastMessages() {
        return lastMessages;
    }

    int calls() {
        return calls;
    }

    @Override
    public ChatResponse doChat(ChatRequest request) {
        calls++;
        lastMessages = List.copyOf(request.messages());
        return ChatResponse.builder().aiMessage(AiMessage.from(ANSWER)).build();
    }
}
