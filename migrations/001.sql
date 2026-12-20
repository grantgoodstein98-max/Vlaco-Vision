PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS settings (
 scope TEXT PRIMARY KEY CHECK(scope IN ('draft','live')),
 data TEXT NOT NULL CHECK(json_valid(data)),
 updated TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS projects (
 id TEXT PRIMARY KEY, position INTEGER NOT NULL, archived INTEGER DEFAULT 0 NOT NULL,
 draft INTEGER REFERENCES revisions(id) ON DELETE SET NULL,
 live INTEGER REFERENCES revisions(id) ON DELETE SET NULL,
 scheduled INTEGER REFERENCES revisions(id) ON DELETE SET NULL,
 due TEXT, updated TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS due_date ON projects(due);
CREATE TABLE IF NOT EXISTS revisions (
 id INTEGER PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
 data TEXT NOT NULL CHECK(json_valid(data)), created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS history ON revisions(project,id);
CREATE TABLE IF NOT EXISTS blocks (
 revision INTEGER REFERENCES revisions(id) ON DELETE CASCADE,
 position INTEGER, data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(revision,position)
);
CREATE TABLE IF NOT EXISTS categories (
 name TEXT PRIMARY KEY, position INTEGER, hidden INTEGER, live_name TEXT
);
CREATE TABLE IF NOT EXISTS assignments (
 revision INTEGER REFERENCES revisions(id) ON DELETE CASCADE,
 category TEXT NOT NULL REFERENCES categories(name) ON UPDATE CASCADE, PRIMARY KEY(revision,category)
);
CREATE TABLE IF NOT EXISTS routes (
 slug TEXT PRIMARY KEY, project TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS media (
 id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)),
 url TEXT GENERATED ALWAYS AS (json_extract(data,'$.url')) UNIQUE
);
CREATE TABLE IF NOT EXISTS inquiries (
 id TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), created TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS latest ON inquiries(created);
CREATE TABLE IF NOT EXISTS activity(text TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS analytics(event TEXT,path TEXT,count INTEGER NOT NULL,PRIMARY KEY(event,path));
CREATE VIEW IF NOT EXISTS published AS SELECT p.id,r.data,r.id AS revision,p.position
 FROM projects p JOIN revisions r ON p.live=r.id WHERE p.archived=0;
CREATE VIEW IF NOT EXISTS pages AS SELECT scope,key,value FROM settings,json_each(data) WHERE key IN ('about','contact','home','privacy');
CREATE VIEW IF NOT EXISTS homepage_sections AS SELECT scope,key,value FROM settings,json_each(data,'$.home.sections');
CREATE VIEW IF NOT EXISTS clients AS SELECT scope,key,value FROM settings,json_each(data,'$.clients');
CREATE VIEW IF NOT EXISTS testimonials AS SELECT * FROM clients WHERE json_extract(value,'$.quote')<>'';
CREATE VIEW IF NOT EXISTS inquiry_notes AS SELECT id,json_extract(data,'$.notes') AS notes FROM inquiries;
COMMIT;

