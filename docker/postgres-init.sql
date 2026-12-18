-- Runs once, when the docker-compose volume is first created.
-- The dev database (careertrack) comes from POSTGRES_DB; this adds the separate test database.
CREATE DATABASE careertrack_test OWNER careertrack;
