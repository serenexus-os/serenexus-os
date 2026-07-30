-- S1. Postgres Event Store Schema

CREATE TABLE event_streams (
    stream_id UUID PRIMARY KEY,
    entity_type VARCHAR(50) NOT NULL, -- e.g. 'Combat', 'Actor'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE domain_events (
    id VARCHAR(100) PRIMARY KEY, -- e.g. 'e1', 'e2' (or UUID)
    stream_id UUID NOT NULL REFERENCES event_streams(stream_id),
    seq BIGINT NOT NULL,
    v INT NOT NULL DEFAULT 1,
    timestamp BIGINT NOT NULL,
    type VARCHAR(100) NOT NULL,
    payload JSONB NOT NULL,
    supersedes VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Crucial for optimistic concurrency and preventing event collisions (C1)
    UNIQUE (stream_id, seq)
);

-- Index for fast sequential replay
CREATE INDEX idx_domain_events_stream_seq ON domain_events (stream_id, seq);
