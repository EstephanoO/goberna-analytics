// ─── Dashboard data layer — un solo fetch, toda la data ──────────────────────
// Server-side only. Se llama desde page.tsx y se pasa al client component.

import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL!)

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Mention {
  id:            string
  candidateId:   string
  candidateName: string
  partyShort:    string
  platform:      string
  sourceLayer:   number
  text:          string | null
  url:           string | null
  publishedAt:   string | null
  likes:         number
  comments:      number
  shares:        number
  views:         number
  // sentiment (null if not yet analyzed)
  tone:          string | null
  topic:         string | null
  narrative:     string | null
  intensity:     number | null
  confidence:    number | null
  keyPhrase:     string | null
  authorProfile: string | null
}

export interface CandidateStats {
  id:            string
  name:          string
  party:         string
  partyShort:    string
  fbFollowers:   number | null
  // Mention counts
  totalMentions: number
  ownPosts:      number
  xMentions:     number
  fbSearchPosts: number
  tiktokPosts:   number
  fbComments:    number
  // Engagement totals
  totalLikes:    number
  totalComments: number
  totalShares:   number
  totalViews:    number
  // Sentiment
  favorable:     number
  neutro:        number
  critico:       number
  hostil:        number
  sentimentTotal:number
  hostilPct:     number
  favorablePct:  number
  avgIntensity:  number
  // Top narratives
  topNarratives: Array<{ narrative: string; count: number; hostilPct: number }>
  topTopics:     Array<{ topic: string; count: number }>
}

export interface NarrativeRow {
  narrative:    string
  total:        number
  avgIntensity: number
  dominantTone: string
  topPhrase:    string | null
}

export interface MatrixCell {
  narrative:   string
  candidateId: string
  total:       number
  hostilPct:   number
}

export interface EngagementByPlatform {
  candidateId:   string
  candidateName: string
  partyShort:    string
  platform:      string
  sourceLayer:   number
  posts:         number
  totalLikes:    number
  totalComments: number
  totalShares:   number
  totalViews:    number
  avgLikes:      number
  avgComments:   number
  avgShares:     number
  engagementRate: number
}

export interface FollowerSnapshot {
  candidateId:   string
  candidateName: string
  partyShort:    string
  platform:      string
  followers:     number
  snapshotDate:  string
}

export interface AccountInfo {
  candidateId: string
  platform:    string
  handle:      string
  url:         string
  isOfficial:  boolean
  followers:   number | null
}

export interface TopPost {
  id:            string
  candidateId:   string
  candidateName: string
  partyShort:    string
  platform:      string
  sourceLayer:   number
  text:          string | null
  url:           string | null
  publishedAt:   string | null
  likes:         number
  comments:      number
  shares:        number
  views:         number
  engagement:    number
}

export interface TimelineWeek {
  week:       string
  weekLabel:  string
  total:      number
  favorable:  number
  neutro:     number
  critico:    number
  hostil:     number
  hostilPct:  number
}

// ─── Press / News types ──────────────────────────────────────────────────────

export interface NewsArticle {
  id:            string
  candidateId:   string
  candidateName: string
  partyShort:    string
  title:         string
  source:        string   // media outlet name (author_handle)
  publishedAt:   string | null
  url:           string | null
  tone:          string | null
  topic:         string | null
  narrative:     string | null
  keyPhrase:     string | null
}

export interface NewsBySource {
  source:    string
  total:     number
  neutro:    number
  critico:   number
  hostil:    number
  favorable: number
}

export interface NewsByCandidate {
  candidateId:   string
  candidateName: string
  partyShort:    string
  total:         number
  neutro:        number
  critico:       number
  hostil:        number
  favorable:     number
  topTopics:     Array<{ topic: string; count: number }>
}

export interface NewsTopicRow {
  topic:       string
  total:       number
  dominantTone: string
}

export interface DashboardData {
  mentions:            Mention[]
  candidates:          CandidateStats[]
  narratives:          NarrativeRow[]
  matrix:              MatrixCell[]
  engagementByPlatform: EngagementByPlatform[]
  followerSnapshots:    FollowerSnapshot[]
  accounts:             AccountInfo[]
  topPosts:             TopPost[]
  timeline:             TimelineWeek[]
  // Press / news
  newsArticles:         NewsArticle[]
  newsBySources:        NewsBySource[]
  newsByCandidates:     NewsByCandidate[]
  newsTopics:           NewsTopicRow[]
  meta: {
    totalMentions:    number
    totalSentiment:   number
    totalHostil:      number
    hostilPctGlobal:  number
    totalNews:        number
    lastUpdate:       string
    dateRange:        { from: string; to: string }
  }
}

// ─── Noise filter fragment (reused across queries) ───────────────────────────
// Excludes layer-3 (X/Twitter) mentions tagged as extraregional noise
const NOISE_FILTER = `
  AND (m.source_layer != 3
       OR m.narrative_tags IS NULL
       OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
`

// ─── Main loader ─────────────────────────────────────────────────────────────

export async function getDashboardData(): Promise<DashboardData> {
  const [
    mentionRows,
    candidateRows,
    sentimentRows,
    narrativeDetailRows,
    topicDetailRows,
    narrativeRows,
    matrixRows,
    followersRows,
    metaRows,
    engagementPlatformRows,
    followerSnapshotRows,
    topPostRows,
    timelineRows,
    accountRows,
    newsArticleRows,
    newsBySourceRows,
    newsByCandidateRows,
    newsTopicRows,
  ] = await Promise.all([
    // 1. All mentions with sentiment — includes layer 7 (FB/YT comments)
    sql`
      SELECT
        m.id, m.candidate_id AS "candidateId",
        c.name AS "candidateName", c.party_short AS "partyShort",
        m.platform, m.source_layer AS "sourceLayer",
        m.text, m.url, m.published_at AS "publishedAt",
        COALESCE(m.likes, 0) AS likes,
        COALESCE(m.comments, 0) AS comments,
        COALESCE(m.shares, 0) AS shares,
        COALESCE(m.views, 0) AS views,
        s.tone, s.topic, s.narrative, s.intensity, s.confidence,
        s.key_phrase AS "keyPhrase", s.author_profile AS "authorProfile"
      FROM mentions m
      JOIN candidates c ON c.id = m.candidate_id
      LEFT JOIN sentiment s ON s.mention_id = m.id
      WHERE m.source_layer IN (1, 3, 4, 6, 7)
        AND (m.source_layer != 3
             OR m.narrative_tags IS NULL
             OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
      ORDER BY (COALESCE(m.likes,0) + COALESCE(m.comments,0) + COALESCE(m.shares,0)) DESC
    `,

    // 2. Candidate mention counts — includes layer 7
    sql`
      SELECT
        c.id, c.name, c.party, c.party_short AS "partyShort",
        COUNT(*) AS "totalMentions",
        COUNT(*) FILTER (WHERE m.source_layer = 1) AS "ownPosts",
        COUNT(*) FILTER (WHERE m.source_layer = 3) AS "xMentions",
        COUNT(*) FILTER (WHERE m.source_layer = 6) AS "fbSearchPosts",
        COUNT(*) FILTER (WHERE m.source_layer = 4) AS "tiktokPosts",
        COUNT(*) FILTER (WHERE m.source_layer = 7) AS "fbComments",
        COALESCE(SUM(m.likes), 0)    AS "totalLikes",
        COALESCE(SUM(m.comments), 0) AS "totalComments",
        COALESCE(SUM(m.shares), 0)   AS "totalShares",
        COALESCE(SUM(m.views), 0)    AS "totalViews"
      FROM candidates c
      LEFT JOIN mentions m ON m.candidate_id = c.id
        AND m.source_layer IN (1, 3, 4, 6, 7)
        AND (m.source_layer != 3
             OR m.narrative_tags IS NULL
             OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
      GROUP BY c.id, c.name, c.party, c.party_short
      ORDER BY "totalMentions" DESC
    `,

    // 3. Sentiment per candidate
    sql`
      SELECT
        m.candidate_id AS "candidateId",
        COUNT(*) FILTER (WHERE s.tone = 'favorable')  AS favorable,
        COUNT(*) FILTER (WHERE s.tone = 'neutro')     AS neutro,
        COUNT(*) FILTER (WHERE s.tone = 'critico')    AS critico,
        COUNT(*) FILTER (WHERE s.tone = 'hostil')     AS hostil,
        COUNT(*)                                       AS total,
        ROUND(AVG(s.intensity)::numeric, 2)            AS "avgIntensity"
      FROM sentiment s
      JOIN mentions m ON m.id = s.mention_id
      WHERE s.confidence >= 0.3
      GROUP BY m.candidate_id
    `,

    // 4. Narratives per candidate (for profile cards)
    sql`
      SELECT
        m.candidate_id AS "candidateId", s.narrative,
        COUNT(*) AS cnt,
        ROUND(COUNT(*) FILTER (WHERE s.tone = 'hostil')::numeric / NULLIF(COUNT(*),0) * 100, 0) AS "hostilPct"
      FROM sentiment s
      JOIN mentions m ON m.id = s.mention_id
      WHERE s.narrative IS NOT NULL AND s.narrative NOT IN ('otro')
        AND s.confidence >= 0.3
      GROUP BY m.candidate_id, s.narrative
      ORDER BY cnt DESC
    `,

    // 5. Topics per candidate
    sql`
      SELECT m.candidate_id AS "candidateId", s.topic, COUNT(*) AS cnt
      FROM sentiment s
      JOIN mentions m ON m.id = s.mention_id
      WHERE s.topic IS NOT NULL AND s.topic != 'otro' AND s.confidence >= 0.3
      GROUP BY m.candidate_id, s.topic
      ORDER BY cnt DESC
    `,

    // 6. Global narratives
    sql`
      SELECT
        s.narrative,
        COUNT(*) AS total,
        ROUND(AVG(s.intensity)::numeric, 1) AS "avgIntensity",
        MODE() WITHIN GROUP (ORDER BY s.tone) AS "dominantTone",
        (SELECT s2.key_phrase FROM sentiment s2
         WHERE s2.narrative = s.narrative AND s2.key_phrase IS NOT NULL
         ORDER BY s2.intensity DESC LIMIT 1) AS "topPhrase"
      FROM sentiment s
      WHERE s.narrative IS NOT NULL AND s.narrative NOT IN ('otro', 'apoyo_militante')
        AND s.confidence >= 0.3
      GROUP BY s.narrative ORDER BY total DESC LIMIT 15
    `,

    // 7. Narrative x candidate matrix
    sql`
      SELECT
        s.narrative, m.candidate_id AS "candidateId",
        COUNT(*) AS total,
        ROUND(COUNT(*) FILTER (WHERE s.tone = 'hostil')::numeric / NULLIF(COUNT(*),0) * 100, 0) AS "hostilPct"
      FROM sentiment s
      JOIN mentions m ON m.id = s.mention_id
      WHERE s.narrative IS NOT NULL
        AND s.narrative NOT IN ('otro', 'apoyo_militante')
        AND s.confidence >= 0.3
      GROUP BY s.narrative, m.candidate_id
      HAVING COUNT(*) >= 3
    `,

    // 8. Followers (for candidate assembly)
    sql`
      SELECT DISTINCT ON (candidate_id, platform)
        candidate_id AS "candidateId", platform, followers
      FROM followers_snapshot
      ORDER BY candidate_id, platform, snapshot_date DESC
    `,

    // 9. Meta
    sql`
      SELECT
        MAX(scraped_at)::text AS "lastUpdate",
        MIN(published_at)::text AS "dateFrom",
        MAX(published_at)::text AS "dateTo"
      FROM mentions WHERE source_layer IN (1, 3, 4, 6, 7)
    `,

    // 10. Engagement by candidate + platform
    sql`
      SELECT
        m.candidate_id AS "candidateId",
        c.name AS "candidateName",
        c.party_short AS "partyShort",
        m.platform,
        m.source_layer AS "sourceLayer",
        COUNT(*) AS posts,
        COALESCE(SUM(m.likes), 0)    AS "totalLikes",
        COALESCE(SUM(m.comments), 0) AS "totalComments",
        COALESCE(SUM(m.shares), 0)   AS "totalShares",
        COALESCE(SUM(m.views), 0)    AS "totalViews",
        ROUND(AVG(m.likes)::numeric, 1)    AS "avgLikes",
        ROUND(AVG(m.comments)::numeric, 1) AS "avgComments",
        ROUND(AVG(m.shares)::numeric, 1)   AS "avgShares"
      FROM mentions m
      JOIN candidates c ON c.id = m.candidate_id
      WHERE m.source_layer IN (1, 3, 4, 6, 7)
        AND (m.source_layer != 3
             OR m.narrative_tags IS NULL
             OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
      GROUP BY m.candidate_id, c.name, c.party_short, m.platform, m.source_layer
      ORDER BY "totalLikes" DESC
    `,

    // 11. Follower snapshots (latest per candidate+platform)
    sql`
      SELECT DISTINCT ON (fs.candidate_id, fs.platform)
        fs.candidate_id AS "candidateId",
        c.name AS "candidateName",
        c.party_short AS "partyShort",
        fs.platform,
        fs.followers,
        fs.snapshot_date::text AS "snapshotDate"
      FROM followers_snapshot fs
      JOIN candidates c ON c.id = fs.candidate_id
      ORDER BY fs.candidate_id, fs.platform, fs.snapshot_date DESC
    `,

    // 12. Top posts by engagement (top 50)
    sql`
      SELECT
        m.id, m.candidate_id AS "candidateId",
        c.name AS "candidateName", c.party_short AS "partyShort",
        m.platform, m.source_layer AS "sourceLayer",
        m.text, m.url, m.published_at AS "publishedAt",
        COALESCE(m.likes, 0) AS likes,
        COALESCE(m.comments, 0) AS comments,
        COALESCE(m.shares, 0) AS shares,
        COALESCE(m.views, 0) AS views,
        (COALESCE(m.likes,0) + COALESCE(m.comments,0) + COALESCE(m.shares,0)) AS engagement
      FROM mentions m
      JOIN candidates c ON c.id = m.candidate_id
      WHERE m.source_layer IN (1, 3, 4, 6, 7)
        AND (m.source_layer != 3
             OR m.narrative_tags IS NULL
             OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
      ORDER BY engagement DESC
      LIMIT 50
    `,

    // 13. Timeline: sentiment by week (full 3-month horizon)
    sql`
      SELECT
        DATE_TRUNC('week', m.published_at)::date::text AS week,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE s.tone = 'favorable')  AS favorable,
        COUNT(*) FILTER (WHERE s.tone = 'neutro')     AS neutro,
        COUNT(*) FILTER (WHERE s.tone = 'critico')    AS critico,
        COUNT(*) FILTER (WHERE s.tone = 'hostil')     AS hostil
      FROM mentions m
      JOIN sentiment s ON s.mention_id = m.id
      WHERE m.published_at >= NOW() - INTERVAL '3 months'
        AND (m.source_layer != 3
             OR m.narrative_tags IS NULL
             OR NOT (m.narrative_tags @> ARRAY['noise:extraregional']))
      GROUP BY 1
      ORDER BY 1
    `,

    // 14. Accounts with latest follower count
    sql`
      SELECT
        a.candidate_id AS "candidateId",
        a.platform,
        a.handle,
        a.url,
        a.is_official AS "isOfficial",
        fs.followers
      FROM accounts a
      LEFT JOIN LATERAL (
        SELECT followers FROM followers_snapshot f
        WHERE f.candidate_id = a.candidate_id AND f.platform = a.platform
        ORDER BY f.snapshot_date DESC LIMIT 1
      ) fs ON true
      ORDER BY a.candidate_id, a.platform
    `,

    // 15. News articles (layer 2) with sentiment
    sql`
      SELECT
        m.id, m.candidate_id AS "candidateId",
        c.name AS "candidateName", c.party_short AS "partyShort",
        m.text AS title,
        m.author_handle AS source,
        m.published_at AS "publishedAt",
        m.url,
        s.tone, s.topic, s.narrative, s.key_phrase AS "keyPhrase"
      FROM mentions m
      JOIN candidates c ON c.id = m.candidate_id
      LEFT JOIN sentiment s ON s.mention_id = m.id
      WHERE m.source_layer = 2
      ORDER BY m.published_at DESC
    `,

    // 16. News by media source with sentiment breakdown
    sql`
      SELECT
        m.author_handle AS source,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE s.tone = 'neutro')    AS neutro,
        COUNT(*) FILTER (WHERE s.tone = 'critico')   AS critico,
        COUNT(*) FILTER (WHERE s.tone = 'hostil')    AS hostil,
        COUNT(*) FILTER (WHERE s.tone = 'favorable') AS favorable
      FROM mentions m
      LEFT JOIN sentiment s ON s.mention_id = m.id
      WHERE m.source_layer = 2
      GROUP BY m.author_handle
      ORDER BY total DESC
    `,

    // 17. News by candidate with sentiment
    sql`
      SELECT
        m.candidate_id AS "candidateId",
        c.name AS "candidateName",
        c.party_short AS "partyShort",
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE s.tone = 'neutro')    AS neutro,
        COUNT(*) FILTER (WHERE s.tone = 'critico')   AS critico,
        COUNT(*) FILTER (WHERE s.tone = 'hostil')    AS hostil,
        COUNT(*) FILTER (WHERE s.tone = 'favorable') AS favorable
      FROM mentions m
      JOIN candidates c ON c.id = m.candidate_id
      LEFT JOIN sentiment s ON s.mention_id = m.id
      WHERE m.source_layer = 2
      GROUP BY m.candidate_id, c.name, c.party_short
      ORDER BY total DESC
    `,

    // 18. News topics with dominant tone
    sql`
      SELECT
        s.topic,
        COUNT(*) AS total,
        MODE() WITHIN GROUP (ORDER BY s.tone) AS "dominantTone"
      FROM sentiment s
      JOIN mentions m ON m.id = s.mention_id
      WHERE m.source_layer = 2
        AND s.topic IS NOT NULL AND s.topic != 'otro'
      GROUP BY s.topic
      ORDER BY total DESC
    `,
  ])

  // Build sentiment map: candidateId -> sentiment
  const sentMap = new Map<string, (typeof sentimentRows)[0]>()
  for (const r of sentimentRows) sentMap.set(r.candidateId as string, r)

  // Build narrative map: candidateId -> narratives[]
  const narMap = new Map<string, Array<{ narrative: string; count: number; hostilPct: number }>>()
  for (const r of narrativeDetailRows) {
    const cid = r.candidateId as string
    if (!narMap.has(cid)) narMap.set(cid, [])
    narMap.get(cid)!.push({
      narrative: r.narrative as string,
      count:     Number(r.cnt),
      hostilPct: Number(r.hostilPct),
    })
  }

  // Build topic map
  const topicMap = new Map<string, Array<{ topic: string; count: number }>>()
  for (const r of topicDetailRows) {
    const cid = r.candidateId as string
    if (!topicMap.has(cid)) topicMap.set(cid, [])
    topicMap.get(cid)!.push({ topic: r.topic as string, count: Number(r.cnt) })
  }

  // Build followers map
  const follMap = new Map<string, number>()
  for (const r of followersRows) {
    if (r.platform === "facebook") follMap.set(r.candidateId as string, Number(r.followers))
  }

  // Assemble candidates
  const candidates: CandidateStats[] = candidateRows.map(r => {
    const s = sentMap.get(r.id as string)
    const total = s ? Number(s.total) : 0
    const hostil = s ? Number(s.hostil) : 0
    const favorable = s ? Number(s.favorable) : 0
    return {
      id:            r.id as string,
      name:          r.name as string,
      party:         r.party as string,
      partyShort:    r.partyShort as string,
      fbFollowers:   follMap.get(r.id as string) ?? null,
      totalMentions: Number(r.totalMentions),
      ownPosts:      Number(r.ownPosts),
      xMentions:     Number(r.xMentions),
      fbSearchPosts: Number(r.fbSearchPosts),
      tiktokPosts:   Number(r.tiktokPosts),
      fbComments:    Number(r.fbComments),
      totalLikes:    Number(r.totalLikes),
      totalComments: Number(r.totalComments),
      totalShares:   Number(r.totalShares),
      totalViews:    Number(r.totalViews),
      favorable,
      neutro:        s ? Number(s.neutro) : 0,
      critico:       s ? Number(s.critico) : 0,
      hostil,
      sentimentTotal:total,
      hostilPct:     total > 0 ? Math.round(hostil / total * 100) : 0,
      favorablePct:  total > 0 ? Math.round(favorable / total * 100) : 0,
      avgIntensity:  s ? Number(s.avgIntensity) : 0,
      topNarratives: (narMap.get(r.id as string) ?? []).slice(0, 6),
      topTopics:     (topicMap.get(r.id as string) ?? []).slice(0, 6),
    }
  })

  // Assemble mentions
  const mentions: Mention[] = mentionRows.map(r => ({
    id:            r.id as string,
    candidateId:   r.candidateId as string,
    candidateName: r.candidateName as string,
    partyShort:    r.partyShort as string,
    platform:      r.platform as string,
    sourceLayer:   Number(r.sourceLayer),
    text:          r.text as string | null,
    url:           r.url as string | null,
    publishedAt:   r.publishedAt as string | null,
    likes:         Number(r.likes),
    comments:      Number(r.comments),
    shares:        Number(r.shares),
    views:         Number(r.views),
    tone:          r.tone as string | null,
    topic:         r.topic as string | null,
    narrative:     r.narrative as string | null,
    intensity:     r.intensity != null ? Number(r.intensity) : null,
    confidence:    r.confidence != null ? Number(r.confidence) : null,
    keyPhrase:     r.keyPhrase as string | null,
    authorProfile: r.authorProfile as string | null,
  }))

  const totalSentiment = candidates.reduce((s, c) => s + c.sentimentTotal, 0)
  const totalHostil    = candidates.reduce((s, c) => s + c.hostil, 0)

  return {
    mentions,
    candidates,
    narratives: narrativeRows.map(r => ({
      narrative:    r.narrative as string,
      total:        Number(r.total),
      avgIntensity: Number(r.avgIntensity),
      dominantTone: r.dominantTone as string,
      topPhrase:    r.topPhrase as string | null,
    })),
    matrix: matrixRows.map(r => ({
      narrative:   r.narrative as string,
      candidateId: r.candidateId as string,
      total:       Number(r.total),
      hostilPct:   Number(r.hostilPct),
    })),
    engagementByPlatform: engagementPlatformRows.map(r => {
      const posts = Number(r.posts)
      const totalLikes = Number(r.totalLikes)
      const totalComments = Number(r.totalComments)
      const totalShares = Number(r.totalShares)
      return {
        candidateId:   r.candidateId as string,
        candidateName: r.candidateName as string,
        partyShort:    r.partyShort as string,
        platform:      r.platform as string,
        sourceLayer:   Number(r.sourceLayer),
        posts,
        totalLikes,
        totalComments,
        totalShares,
        totalViews:    Number(r.totalViews),
        avgLikes:      Number(r.avgLikes),
        avgComments:   Number(r.avgComments),
        avgShares:     Number(r.avgShares),
        engagementRate: posts > 0 ? Math.round((totalLikes + totalComments + totalShares) / posts) : 0,
      }
    }),
    followerSnapshots: followerSnapshotRows.map(r => ({
      candidateId:   r.candidateId as string,
      candidateName: r.candidateName as string,
      partyShort:    r.partyShort as string,
      platform:      r.platform as string,
      followers:     Number(r.followers),
      snapshotDate:  r.snapshotDate as string,
    })),
    accounts: accountRows.map(r => ({
      candidateId: r.candidateId as string,
      platform:    r.platform as string,
      handle:      r.handle as string,
      url:         r.url as string,
      isOfficial:  Boolean(r.isOfficial),
      followers:   r.followers != null ? Number(r.followers) : null,
    })),
    topPosts: topPostRows.map(r => ({
      id:            r.id as string,
      candidateId:   r.candidateId as string,
      candidateName: r.candidateName as string,
      partyShort:    r.partyShort as string,
      platform:      r.platform as string,
      sourceLayer:   Number(r.sourceLayer),
      text:          r.text as string | null,
      url:           r.url as string | null,
      publishedAt:   r.publishedAt as string | null,
      likes:         Number(r.likes),
      comments:      Number(r.comments),
      shares:        Number(r.shares),
      views:         Number(r.views),
      engagement:    Number(r.engagement),
    })),
    timeline: timelineRows.map(r => {
      const total = Number(r.total)
      const hostil = Number(r.hostil)
      const d = new Date(r.week as string)
      // Compact label: "08 dic", "05 ene", "02 mar" — short enough for XAxis
      const dd = String(d.getUTCDate()).padStart(2, "0")
      const MONTHS = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]
      const mm = MONTHS[d.getUTCMonth()]
      const label = `${dd} ${mm}`
      return {
        week:      r.week as string,
        weekLabel: label,
        total,
        favorable: Number(r.favorable),
        neutro:    Number(r.neutro),
        critico:   Number(r.critico),
        hostil,
        hostilPct: total > 0 ? Math.round(hostil / total * 100) : 0,
      }
    }),
    // ── Press / News ────────────────────────────────────────────────────────
    newsArticles: newsArticleRows.map(r => ({
      id:            r.id as string,
      candidateId:   r.candidateId as string,
      candidateName: r.candidateName as string,
      partyShort:    r.partyShort as string,
      title:         r.title as string,
      source:        r.source as string,
      publishedAt:   r.publishedAt as string | null,
      url:           r.url as string | null,
      tone:          r.tone as string | null,
      topic:         r.topic as string | null,
      narrative:     r.narrative as string | null,
      keyPhrase:     r.keyPhrase as string | null,
    })),
    newsBySources: newsBySourceRows.map(r => ({
      source:    r.source as string,
      total:     Number(r.total),
      neutro:    Number(r.neutro),
      critico:   Number(r.critico),
      hostil:    Number(r.hostil),
      favorable: Number(r.favorable),
    })),
    newsByCandidates: (() => {
      // Build news topics per candidate from newsArticleRows
      const newsTopicMap = new Map<string, Map<string, number>>()
      for (const r of newsArticleRows) {
        const cid = r.candidateId as string
        const t = r.topic as string | null
        if (!t || t === "otro") continue
        if (!newsTopicMap.has(cid)) newsTopicMap.set(cid, new Map())
        const m = newsTopicMap.get(cid)!
        m.set(t, (m.get(t) ?? 0) + 1)
      }
      return newsByCandidateRows.map(r => {
        const cid = r.candidateId as string
        const topics = newsTopicMap.get(cid)
        const topTopics = topics
          ? [...topics.entries()]
              .sort((a, b) => b[1] - a[1])
              .slice(0, 5)
              .map(([topic, count]) => ({ topic, count }))
          : []
        return {
          candidateId:   cid,
          candidateName: r.candidateName as string,
          partyShort:    r.partyShort as string,
          total:         Number(r.total),
          neutro:        Number(r.neutro),
          critico:       Number(r.critico),
          hostil:        Number(r.hostil),
          favorable:     Number(r.favorable),
          topTopics,
        }
      })
    })(),
    newsTopics: newsTopicRows.map(r => ({
      topic:        r.topic as string,
      total:        Number(r.total),
      dominantTone: r.dominantTone as string,
    })),
    meta: {
      totalMentions:   mentions.length,
      totalSentiment,
      totalHostil,
      hostilPctGlobal: totalSentiment > 0 ? Math.round(totalHostil / totalSentiment * 100) : 0,
      totalNews:       newsArticleRows.length,
      lastUpdate:      metaRows[0]?.lastUpdate as string ?? "—",
      dateRange: {
        from: metaRows[0]?.dateFrom as string ?? "—",
        to:   metaRows[0]?.dateTo   as string ?? "—",
      },
    },
  }
}
