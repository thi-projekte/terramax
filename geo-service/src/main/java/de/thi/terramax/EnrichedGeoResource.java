package de.thi.terramax;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

@Path("/api/geo")
@Produces(MediaType.APPLICATION_JSON)
@RolesAllowed({
        Roles.SALES_PROFESSIONAL,
        Roles.DEALER_PRINCIPAL
})
public class EnrichedGeoResource {

    @Inject
    DataSource dataSource;

    @GET
    @Path("/h3/enriched")
    public Response getEnrichedCells() throws Exception {

        String sql = """
                SELECT COALESCE(
                    jsonb_agg(
                        jsonb_build_object(
                            'h3Index', m.h3_id,
                            'totalAreaHa', m.total_recorded_area_ha,
                            'state', m.dominant_agricultural_state,
                            'elevationM', m.elevation_m,
                            'slopeDeg', m.slope_deg,
                            'estimatedFarmCount',
                                f.estimated_farm_count,
                            'syntheticFarmCount',
                                s.synthetic_farm_count,
                            'syntheticTractorCount',
                                s.synthetic_tractor_count,
                            'precisionFarmingRate',
                                s.precision_farming_rate,
                            'cropCategories', m.crop_categories,
                            'mountainFarmCount',
                                f.estimated_mountain_farm_count,
                            'cattleFarmCount',
                                f.estimated_cattle_farm_count,
                            'cattleLivestockUnits',
                                f.estimated_cattle_livestock_units,
                            'agriculturalFarmCount',
                                f.estimated_agricultural_farm_count,
                            'irrigableAreaHa',
                                f.estimated_irrigable_area_ha,
                            'areaPerFarmHa',
                                m.recorded_area_per_estimated_farm_ha,
                            'tractorsPerFarm',
                                s.tractors_per_farm,
                            'tractorsUpTo40Kw',
                                s.tractors_up_to_40_kw,
                            'tractors41To60Kw',
                                s.tractors_41_60_kw,
                            'tractors61To100Kw',
                                s.tractors_61_100_kw,
                            'tractors101PlusKw',
                                s.tractors_101_plus_kw,
                            'gpsFarms', s.gps_farms,
                            'roboticsFarms', s.robotics_farms,
                            'variableRateFarms', s.variable_rate_farms,
                            'sharedMachineFarms', s.shared_machine_farms,
                            'externalTractorFarms', s.external_tractor_farms,
                            'temperatureC',
                                m.climate -> 'mean_annual_temperature_c',
                            'precipitationMm',
                                m.climate -> 'mean_annual_precipitation_mm',
                            'sunshineHours',
                                m.climate -> 'mean_annual_sunshine_hours',
                            'vegetationTemperatureC',
                                m.climate -> 'mean_vegetation_temperature_c',
                            'vegetationPrecipitationMm',
                                m.climate -> 'mean_vegetation_precipitation_mm',
                            'vegetationSunshineHours',
                                m.climate -> 'mean_vegetation_sunshine_hours',
                            'hasCropData', m.has_crop_data,
                            'hasTerrainData', m.has_terrain_data,
                            'hasClimateData',
                                m.has_complete_climate_data,
                            'hasFarmData', m.has_farm_data,
                            'hasSyntheticData', s.h3_id IS NOT NULL
                        )
                        ORDER BY m.h3_id
                    ),
                    '[]'::jsonb
                )::text AS data
                FROM h3_master_dataset m
                LEFT JOIN h3_farm_estimates f
                    ON m.h3_id = f.h3_id
                LEFT JOIN h3_machine_estimates s
                    ON m.h3_id = s.h3_id
                """;

        try (
                Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql);
                ResultSet result = statement.executeQuery()) {
            result.next();
            return Response.ok(
                    result.getString("data")).build();
        }
    }

    @GET
    @Path("/h3/{h3Index}/details")
    public Response getCellDetails(
            @PathParam("h3Index") String h3Index) throws Exception {

        String sql = """
                SELECT jsonb_build_object(
                    'h3Index', m.h3_id,
                    'regionalProfile',
                        to_jsonb(m) - 'h3_id',
                    'machineProfile',
                        to_jsonb(s) - 'h3_id',
                    'syntheticData', s.h3_id IS NOT NULL,
                    'sources', jsonb_build_object(
                        'agriculture', 'INVEKOS 2024',
                        'terrain', 'DGM Oesterreich',
                        'climate', 'GeoSphere Austria 2015-2024',
                        'farms', 'GeDaBa / BEV / INVEKOS',
                        'machines',
                            'Synthetic model / Statistik Austria 2023'
                    )
                )::text AS data
                FROM h3_master_dataset m
                LEFT JOIN h3_machine_estimates s
                    ON m.h3_id = s.h3_id
                WHERE m.h3_id = ?
                """;

        try (
                Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, h3Index);

            try (ResultSet result = statement.executeQuery()) {

                if (!result.next()) {
                    return Response.status(
                            Response.Status.NOT_FOUND).build();
                }

                return Response.ok(
                        result.getString("data")).build();
            }
        }
    }

    @GET
    @Path("/h3/crops")
    public Response getCropTypes() throws Exception {
        String sql = """
                SELECT COALESCE(
                    jsonb_agg(crop_type ORDER BY crop_type),
                    '[]'::jsonb
                )::text AS data
                FROM (
                    SELECT DISTINCT crop_type
                    FROM h3_crop_details
                ) crops
                """;

        try (
                Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql);
                ResultSet result = statement.executeQuery()) {
            result.next();
            return Response.ok(result.getString("data")).build();
        }
    }

    @GET
    @Path("/h3/crop-areas")
    public Response getCropAreas(
            @jakarta.ws.rs.QueryParam("crop") String crop) throws Exception {

        if (crop == null || crop.isBlank()) {
            return Response.status(Response.Status.BAD_REQUEST).build();
        }

        String sql = """
                SELECT COALESCE(
                    jsonb_agg(
                        jsonb_build_object(
                            'h3Index', h3_id,
                            'areaHa', area_ha
                        )
                    ),
                    '[]'::jsonb
                )::text AS data
                FROM h3_crop_details
                WHERE crop_type = ?
                """;

        try (
                Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, crop);

            try (ResultSet result = statement.executeQuery()) {
                result.next();
                return Response.ok(result.getString("data")).build();
            }
        }
    }

}
