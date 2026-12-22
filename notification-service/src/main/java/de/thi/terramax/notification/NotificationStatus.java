package de.thi.terramax.notification;

/** Gelesen-/Archiv-Status einer Mitteilung für einen User (#193). Ohne Eintrag gilt {@link #NEU}. */
public record NotificationStatus(boolean read, boolean archived) {

    static final NotificationStatus NEU = new NotificationStatus(false, false);

    /** Neuer Stand; null lässt den jeweiligen Wert unverändert. */
    NotificationStatus with(Boolean read, Boolean archived) {
        return new NotificationStatus(read != null ? read : this.read, archived != null ? archived : this.archived);
    }
}
