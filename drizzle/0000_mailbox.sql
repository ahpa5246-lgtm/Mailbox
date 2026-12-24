CREATE TABLE IF NOT EXISTS galaxies(id TEXT PRIMARY KEY,name TEXT NOT NULL,body TEXT NOT NULL,owner_hash TEXT NOT NULL,created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY,galaxy_id TEXT NOT NULL REFERENCES galaxies(id),text TEXT NOT NULL,name TEXT,created TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY,galaxy_id TEXT NOT NULL,message_id TEXT NOT NULL,reason TEXT NOT NULL,snapshot TEXT NOT NULL,created TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open',UNIQUE(message_id,reason));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS msg_galaxy ON messages(galaxy_id,created);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS rate_limits(bucket TEXT PRIMARY KEY,window INTEGER NOT NULL,count INTEGER NOT NULL);
