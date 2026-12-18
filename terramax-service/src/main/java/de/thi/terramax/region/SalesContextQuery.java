package de.thi.terramax.region;

import de.thi.terramax.customer.Customer;
import de.thi.terramax.customer.CustomerStatus;
import de.thi.terramax.location.Location;
import de.thi.terramax.location.LocationCategory;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.List;
import java.util.Optional;

/**
 * Zählt Kunden, Leads und Standorte im Umkreis von {@value #RADIUS_KM} km um die Mitte einer Zelle. Die Mengen sind
 * klein (Kunden eines Händlers, einige hundert Standorte), daher wird in Java gefiltert statt mit PostGIS.
 */
@ApplicationScoped
public class SalesContextQuery {

    static final int RADIUS_KM = 15;
    private static final double EARTH_RADIUS_KM = 6371.0;

    /** @return leer ohne Koordinaten */
    public Optional<SalesContext> around(String dealerId, Double latitude, Double longitude) {
        if (latitude == null || longitude == null) {
            return Optional.empty();
        }
        List<Customer> customers = Customer.list("dealer.id = ?1 and latitude is not null and longitude is not null",
                dealerId);
        long own = customers.stream().filter(c -> c.status == CustomerStatus.CUSTOMER)
                .filter(c -> near(latitude, longitude, c.latitude, c.longitude)).count();
        long leads = customers.stream().filter(c -> c.status.isOpenLead())
                .filter(c -> near(latitude, longitude, c.latitude, c.longitude)).count();
        long lost = customers.stream().filter(c -> c.status == CustomerStatus.LOST)
                .filter(c -> near(latitude, longitude, c.latitude, c.longitude)).count();
        List<Location> locations = Location.listAll();
        return Optional.of(new SalesContext(RADIUS_KM, own, leads, lost,
                count(locations, LocationCategory.COMPETITOR, latitude, longitude),
                count(locations, LocationCategory.MIXED_COMPETITOR, latitude, longitude),
                count(locations, LocationCategory.JOHN_DEERE, latitude, longitude)));
    }

    private static long count(List<Location> locations, LocationCategory category, double latitude,
            double longitude) {
        return locations.stream().filter(l -> l.category == category)
                .filter(l -> near(latitude, longitude, l.latitude, l.longitude)).count();
    }

    static boolean near(double lat1, double lon1, double lat2, double lon2) {
        return distanceKm(lat1, lon1, lat2, lon2) <= RADIUS_KM;
    }

    /** Großkreisentfernung (Haversine). */
    static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(Math.toRadians(lat1))
                * Math.cos(Math.toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
    }
}
