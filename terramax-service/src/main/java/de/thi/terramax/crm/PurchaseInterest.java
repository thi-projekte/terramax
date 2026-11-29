package de.thi.terramax.crm;

/**
 * Kaufinteresse eines Kunden. Die Namen stehen so in der Datenbank ({@code crm_status.purchase_interest}) und in der
 * API. Je höher das Interesse, desto früher braucht der Kunde wieder einen Kontakt ({@link #maxDaysWithoutContact()}).
 */
public enum PurchaseInterest {

    NIEDRIG(120), MITTEL(60), HOCH(30);

    private final int maxDaysWithoutContact;

    PurchaseInterest(int maxDaysWithoutContact) {
        this.maxDaysWithoutContact = maxDaysWithoutContact;
    }

    /** Nach so vielen Tagen ohne Kontakt fehlt dem Kunden Aufmerksamkeit. */
    public int maxDaysWithoutContact() {
        return maxDaysWithoutContact;
    }
}
