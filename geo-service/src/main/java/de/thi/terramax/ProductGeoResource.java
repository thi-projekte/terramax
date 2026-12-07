package de.thi.terramax;

import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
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
public class ProductGeoResource {

    @Inject
    DataSource dataSource;

    private Response queryJson(
            String sql,
            String... parameters) throws Exception {

        try (
                Connection connection = dataSource.getConnection();
                PreparedStatement statement = connection.prepareStatement(sql)) {

            for (int i = 0; i < parameters.length; i++) {
                statement.setString(i + 1, parameters[i]);
            }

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
    @Path("/products")
    public Response getProducts() throws Exception {

        String sql = """
                SELECT COALESCE(
                    jsonb_agg(
                        jsonb_build_object(
                            'series', p.series,
                            'manufacturer', p.manufacturer,
                            'segment', p.segment,
                            'application', p.application,
                            'sourceType', p.source_type,
                            'syntheticFarmCount',
                                COALESCE(s.farms, 0),
                            'regionalCellCount',
                                COALESCE(s.cells, 0)
                        )
                        ORDER BY p.series
                    ),
                    '[]'::jsonb
                )::text AS data
                FROM john_deere_products p
                LEFT JOIN (
                    SELECT
                        series,
                        SUM(synthetic_farm_count) AS farms,
                        COUNT(*) AS cells
                    FROM h3_product_potential
                    GROUP BY series
                ) s ON p.series = s.series
                """;

        return queryJson(sql);
    }

    @GET
    @Path("/products/potential")
    public Response getProductPotential(
            @QueryParam("series") String series) throws Exception {

        if (series == null || series.isBlank()) {
            return Response.status(
                    Response.Status.BAD_REQUEST).build();
        }

        String sql = """
                WITH model_cells AS (
                    SELECT
                        h3_id,
                        COUNT(*) AS farm_count
                    FROM synthetic_product_affinities
                    GROUP BY h3_id
                )
                SELECT COALESCE(
                    jsonb_agg(
                        jsonb_build_object(
                            'h3Index', h.h3_id,
                            'series', j.series,
                            'hasModelData',
                                m.h3_id IS NOT NULL,
                            'syntheticFarmCount',
                                CASE
                                    WHEN m.h3_id IS NULL THEN NULL
                                    ELSE COALESCE(
                                        p.synthetic_farm_count, 0
                                    )
                                END,
                            'totalSyntheticFarms',
                                m.farm_count,
                            'meanAffinityScore',
                                p.mean_affinity_score,
                            'regionalFarmShare',
                                CASE
                                    WHEN m.h3_id IS NULL THEN NULL
                                    ELSE COALESCE(
                                        p.regional_farm_share, 0
                                    )
                                END,
                            'productPotentialScore',
                                CASE
                                    WHEN m.h3_id IS NULL THEN NULL
                                    ELSE COALESCE(
                                        p.product_potential_score, 0
                                    )
                                END,
                            'dataType', 'synthetic'
                        )
                        ORDER BY h.h3_id
                    ),
                    '[]'::jsonb
                )::text AS data
                FROM john_deere_products j
                CROSS JOIN h3_cells h
                LEFT JOIN model_cells m
                    ON h.h3_id = m.h3_id
                LEFT JOIN h3_product_potential p
                    ON h.h3_id = p.h3_id
                    AND p.series = j.series
                WHERE j.series = ?
                GROUP BY j.series
                """;

        return queryJson(sql, series);
    }

    @GET
    @Path("/h3/{h3Index}/products")
    public Response getCellProducts(
            @PathParam("h3Index") String h3Index,
            @QueryParam("crop") String crop) throws Exception {

        if (crop != null && !crop.isBlank()) {

            String sql = """
                    SELECT jsonb_build_object(
                        'h3Index', h.h3_id,
                        'cropCategory', CAST(? AS TEXT),
                        'dataType', 'synthetic',
                        'hasModelData', EXISTS (
                            SELECT 1
                            FROM synthetic_product_affinities a
                            WHERE a.h3_id = h.h3_id
                        ),
                        'hasCropModelData', EXISTS (
                            SELECT 1
                            FROM synthetic_product_affinities a
                            WHERE a.h3_id = h.h3_id
                            AND a.crop_category = ?
                        ),
                        'products', COALESCE((
                            SELECT jsonb_agg(
                                jsonb_build_object(
                                    'series', p.series,
                                    'segment', j.segment,
                                    'application', j.application,
                                    'syntheticFarmCount',
                                        p.synthetic_farm_count,
                                    'totalCropFarms',
                                        p.total_crop_farms,
                                    'recordedCropAreaHa',
                                        p.recorded_crop_area_ha,
                                    'cropFarmShare',
                                        p.crop_farm_share,
                                    'meanAffinityScore',
                                        p.mean_affinity_score
                                )
                                ORDER BY
                                    p.synthetic_farm_count DESC,
                                    p.mean_affinity_score DESC,
                                    p.series
                            )
                            FROM h3_crop_product_affinities p
                            JOIN john_deere_products j
                                ON p.series = j.series
                            WHERE p.h3_id = h.h3_id
                            AND p.crop_category = ?
                        ), '[]'::jsonb)
                    )::text AS data
                    FROM h3_cells h
                    WHERE h.h3_id = ?
                    """;

            return queryJson(
                    sql, crop, crop, crop, h3Index);
        }

        String sql = """
                SELECT jsonb_build_object(
                    'h3Index', h.h3_id,
                    'cropCategory', NULL,
                    'dataType', 'synthetic',
                    'hasModelData', EXISTS (
                        SELECT 1
                        FROM synthetic_product_affinities a
                        WHERE a.h3_id = h.h3_id
                    ),
                    'products', COALESCE((
                        SELECT jsonb_agg(
                            jsonb_build_object(
                                'series', p.series,
                                'segment', j.segment,
                                'application', j.application,
                                'syntheticFarmCount',
                                    p.synthetic_farm_count,
                                'totalSyntheticFarms',
                                    p.total_synthetic_farms,
                                'regionalFarmShare',
                                    p.regional_farm_share,
                                'meanAffinityScore',
                                    p.mean_affinity_score,
                                'productPotentialScore',
                                    p.product_potential_score
                            )
                            ORDER BY
                                p.synthetic_farm_count DESC,
                                p.mean_affinity_score DESC,
                                p.series
                        )
                        FROM h3_product_potential p
                        JOIN john_deere_products j
                            ON p.series = j.series
                        WHERE p.h3_id = h.h3_id
                    ), '[]'::jsonb)
                )::text AS data
                FROM h3_cells h
                WHERE h.h3_id = ?
                """;

        return queryJson(sql, h3Index);
    }

}
