CREATE TABLE agricultural_statistical_references (
    source_file TEXT NOT NULL,
    sheet TEXT NOT NULL,
    section TEXT NOT NULL,
    category TEXT NOT NULL,
    source_row INTEGER NOT NULL,
    source_column INTEGER NOT NULL,
    metric_header TEXT,
    value DOUBLE PRECISION,
    status VARCHAR(50),
    source TEXT,
    PRIMARY KEY (source_file, sheet, source_row, source_column)
);

CREATE TABLE agricultural_model_parameters (
    parameter_type VARCHAR(50) NOT NULL,
    category TEXT NOT NULL,
    parameters JSONB NOT NULL,
    PRIMARY KEY (parameter_type, category)
);
