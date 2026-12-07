-- Players a consultant manages always have full access to everything on the platform.
UPDATE `athlete_profiles` SET `tier` = 'goe_directed' WHERE `managed` = 1;
