// ─── Schema Drizzle — espejo exacto de las tablas en Neon ────────────────────
import {
  pgTable,
  text,
  uuid,
  boolean,
  integer,
  smallint,
  real,
  date,
  timestamp,
  jsonb,
  unique,
  index,
} from "drizzle-orm/pg-core"

// ─── Candidatos ───────────────────────────────────────────────────────────────
export const candidates = pgTable("candidates", {
  id:         text("id").primaryKey(),
  name:       text("name").notNull(),
  party:      text("party").notNull(),
  partyShort: text("party_short").notNull(),
  notes:      text("notes"),
  createdAt:  timestamp("created_at", { withTimezone: true }).defaultNow(),
})

// ─── Cuentas oficiales ────────────────────────────────────────────────────────
export const accounts = pgTable(
  "accounts",
  {
    id:          uuid("id").defaultRandom().primaryKey(),
    candidateId: text("candidate_id").notNull().references(() => candidates.id),
    platform:    text("platform").notNull(),
    handle:      text("handle"),
    url:         text("url").notNull(),
    isOfficial:  boolean("is_official").default(true),
    createdAt:   timestamp("created_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [unique().on(t.candidateId, t.platform, t.url)]
)

// ─── Snapshots de seguidores ──────────────────────────────────────────────────
export const followersSnapshot = pgTable(
  "followers_snapshot",
  {
    id:           uuid("id").defaultRandom().primaryKey(),
    candidateId:  text("candidate_id").notNull().references(() => candidates.id),
    platform:     text("platform").notNull(),
    followers:    integer("followers"),
    following:    integer("following"),
    postCount:    integer("post_count"),
    snapshotDate: date("snapshot_date").notNull(),
    scrapedAt:    timestamp("scraped_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("idx_followers_candidate").on(t.candidateId, t.snapshotDate)]
)

// ─── Menciones (owned + earned) ───────────────────────────────────────────────
export const mentions = pgTable(
  "mentions",
  {
    id:           uuid("id").defaultRandom().primaryKey(),
    candidateId:  text("candidate_id").notNull().references(() => candidates.id),
    sourceLayer:  smallint("source_layer").notNull(),   // 1–7
    sourceType:   text("source_type").notNull(),
    platform:     text("platform").notNull(),
    text:         text("text"),
    authorHandle: text("author_handle"),
    authorType:   text("author_type"),
    url:          text("url"),
    publishedAt:  timestamp("published_at", { withTimezone: true }).notNull(),
    scrapedAt:    timestamp("scraped_at", { withTimezone: true }).defaultNow(),
    likes:        integer("likes").default(0),
    comments:     integer("comments").default(0),
    shares:       integer("shares").default(0),
    views:        integer("views").default(0),
    rawData:      jsonb("raw_data"),
  },
  (t) => [
    index("idx_mentions_candidate").on(t.candidateId),
    index("idx_mentions_published").on(t.publishedAt),
    index("idx_mentions_platform").on(t.platform),
    index("idx_mentions_source_type").on(t.sourceType),
  ]
)

// ─── Sentimiento ──────────────────────────────────────────────────────────────
export const sentiment = pgTable(
  "sentiment",
  {
    id:            uuid("id").defaultRandom().primaryKey(),
    mentionId:     uuid("mention_id").notNull().references(() => mentions.id, { onDelete: "cascade" }),
    tone:            text("tone").notNull(),         // favorable | neutro | critico | hostil
    topic:           text("topic"),                  // propuestas | corrupcion | gestion | etc.
    narrative:       text("narrative"),              // narrativa estructurada (mafia_naranja, rospifujimori, etc.)
    detectedEntity:  text("detected_entity"),        // quién detectó Gemini como sujeto real del texto
    authorProfile:   text("author_profile"),         // militante | ciudadano | medio | etc.
    intensity:       smallint("intensity"),          // 1–5
    confidence:      real("confidence"),              // 0–1
    keyPhrase:       text("key_phrase"),
    model:           text("model").default("gemini-2.5-flash-lite"),
    processedAt:   timestamp("processed_at", { withTimezone: true }).defaultNow(),
  },
  (t) => [index("idx_sentiment_tone").on(t.tone)]
)

// ─── Tipos inferidos ──────────────────────────────────────────────────────────
export type Candidate       = typeof candidates.$inferSelect
export type Account         = typeof accounts.$inferSelect
export type FollowersSnap   = typeof followersSnapshot.$inferSelect
export type Mention         = typeof mentions.$inferSelect
export type Sentiment       = typeof sentiment.$inferSelect
export type NewMention      = typeof mentions.$inferInsert
export type NewFollowersSnap = typeof followersSnapshot.$inferInsert
