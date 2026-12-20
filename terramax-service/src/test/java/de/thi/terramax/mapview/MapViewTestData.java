package de.thi.terramax.mapview;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.transaction.Transactional;

/** Legt Ansichten anderer Nutzer direkt an, damit ein Test mehrere Nutzer abdecken kann. */
@ApplicationScoped
public class MapViewTestData {

    @Transactional
    public long view(String dealerId, String ownerSub, String name, MapViewVisibility visibility,
            boolean recommended) {
        MapView view = new MapView();
        view.dealerId = dealerId;
        view.ownerSub = ownerSub;
        view.ownerName = "Kim Kollege";
        view.name = name;
        view.visibility = visibility;
        view.recommended = recommended;
        view.config = "{\"version\": 1, \"layers\": {\"leads\": true}}";
        view.persist();
        return view.id;
    }
}
