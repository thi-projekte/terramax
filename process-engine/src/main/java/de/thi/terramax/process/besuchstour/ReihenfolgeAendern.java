package de.thi.terramax.process.besuchstour;

import de.thi.terramax.process.terramax.TerraMaxClient;
import de.thi.terramax.process.terramax.TerraMaxFachlicherFehler;
import org.cibseven.bpm.engine.delegate.DelegateExecution;
import org.cibseven.bpm.engine.delegate.JavaDelegate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

import static de.thi.terramax.process.besuchstour.BesuchstourFehler.REIHENFOLGE_ABGELEHNT;
import static de.thi.terramax.process.besuchstour.BesuchstourVariablen.KUNDE_ID;
import static de.thi.terramax.process.besuchstour.BesuchstourVariablen.KUNDEN_IDS;
import static de.thi.terramax.process.besuchstour.BesuchstourVariablen.NEUE_REIHENFOLGE;

/**
 * Service Task "Reihenfolge ändern" ({@code ${reihenfolgeAendern}}, #180): ordnet die offenen Besuche während der Tour
 * neu, damit der Sales Professional einen Besuch vorziehen oder auf später verschieben kann.
 * <p>
 * {@code neueReihenfolge} enthält alle offenen Besuche einschließlich des aktuellen, der nächste zuerst. Erledigte
 * Besuche bleiben an ihrer Stelle. Die Schleife "Kunden nacheinander besuchen" liest {@code kundenIds} bei jedem
 * Durchlauf neu; der laufende Durchlauf bekommt seinen neuen Kunden hier über {@code kundeId}. Danach erscheint "Besuch
 * vorbereiten" wieder. Fachlicher Fehler von TerraMax: BPMN-Fehler {@code REIHENFOLGE_ABGELEHNT}, die Reihenfolge
 * bleibt.
 */
@Component("reihenfolgeAendern")
public class ReihenfolgeAendern implements JavaDelegate {

    private final TerraMaxClient terraMax;

    public ReihenfolgeAendern(TerraMaxClient terraMax) {
        this.terraMax = terraMax;
    }

    @Override
    public void execute(DelegateExecution execution) {
        List<Long> bisher = BesuchstourVariablen.ids(execution, KUNDEN_IDS);
        List<Long> offeneNeu = BesuchstourVariablen.ids(execution, NEUE_REIHENFOLGE);
        // Sonst würde das Gateway "Anderer Besuch zuerst?" nach dem nächsten Abschluss wieder hierher führen
        execution.setVariable(NEUE_REIHENFOLGE, null);

        int aktuell = bisher.indexOf(BesuchstourVariablen.kundeId(execution));
        List<Long> erledigte = bisher.subList(0, aktuell);
        List<Long> offene = bisher.subList(aktuell, bisher.size());
        if (offeneNeu.size() != offene.size() || !new HashSet<>(offeneNeu).equals(new HashSet<>(offene))) {
            throw new IllegalArgumentException("Die neue Reihenfolge muss alle offenen Besuche genau einmal enthalten ("
                    + NEUE_REIHENFOLGE + ")");
        }

        List<Long> reihenfolge = new ArrayList<>(erledigte);
        reihenfolge.addAll(offeneNeu);
        try {
            terraMax.reihenfolgeAendern(BesuchstourVariablen.tourId(execution), reihenfolge);
        } catch (TerraMaxFachlicherFehler e) {
            throw BesuchstourFehler.bpmnFehler(REIHENFOLGE_ABGELEHNT, e);
        }
        execution.setVariable(KUNDEN_IDS, reihenfolge);
        execution.setVariable(KUNDE_ID, offeneNeu.getFirst());
    }
}
