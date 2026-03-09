"use client"

import { useEffect } from "react"
import type { Mention } from "@/lib/dashboard-data"
import { fmtNum, fmtDate, narLabel, topicLabel, intensityDots, ToneBadge, PlatformBadge, PartyBadge, EngagementRow } from "./ui"

export default function MentionModal({ mention, onClose }: { mention: Mention; onClose: () => void }) {
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <PlatformBadge platform={mention.platform} />
            <PartyBadge partyShort={mention.partyShort} />
            <span className="text-sm font-semibold text-slate-800">{mention.candidateName}</span>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-xl font-bold w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 transition-colors"
            aria-label="Cerrar"
          >
            &times;
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Tone + Narrative + Topic row */}
          <div className="flex flex-wrap items-center gap-2">
            <ToneBadge tone={mention.tone} />
            {mention.narrative && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {narLabel(mention.narrative)}
              </span>
            )}
            {mention.topic && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {topicLabel(mention.topic)}
              </span>
            )}
            {mention.intensity != null && (
              <span className="text-xs text-slate-500" title={`Intensidad: ${mention.intensity}/5`}>
                {intensityDots(mention.intensity)}
              </span>
            )}
            {mention.confidence != null && (
              <span className="text-xs text-slate-400">
                conf. {Math.round(mention.confidence * 100)}%
              </span>
            )}
          </div>

          {/* Key phrase */}
          {mention.keyPhrase && (
            <blockquote className="pl-4 border-l-4 border-orange-400 py-2 bg-orange-50 rounded-r-lg">
              <p className="text-sm text-slate-700 italic">
                &ldquo;{mention.keyPhrase}&rdquo;
              </p>
            </blockquote>
          )}

          {/* Full text */}
          {mention.text && (
            <div className="bg-slate-50 rounded-lg p-4">
              <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                {mention.text}
              </p>
            </div>
          )}

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-slate-500">Plataforma:</span>{" "}
              <span className="text-slate-800 font-medium">{mention.platform}</span>
            </div>
            <div>
              <span className="text-slate-500">Publicado:</span>{" "}
              <span className="text-slate-800">{fmtDate(mention.publishedAt)}</span>
            </div>
            {mention.authorProfile && (
              <div className="col-span-2">
                <span className="text-slate-500">Perfil autor:</span>{" "}
                <span className="text-slate-800">{mention.authorProfile}</span>
              </div>
            )}
            <div>
              <span className="text-slate-500">Capa fuente:</span>{" "}
              <span className="text-slate-800">
                {mention.sourceLayer === 1 ? "Post propio FB" :
                 mention.sourceLayer === 3 ? "X/Twitter" :
                 mention.sourceLayer === 4 ? "TikTok" :
                 mention.sourceLayer === 6 ? "FB Search" :
                 mention.sourceLayer === 7 ? "Comentario FB/YT" :
                 `L${mention.sourceLayer}`}
              </span>
            </div>
          </div>

          {/* Engagement */}
          <div className="flex items-center gap-4 pt-2 border-t border-slate-100">
            <EngagementRow
              likes={mention.likes}
              comments={mention.comments}
              shares={mention.shares}
              views={mention.views}
            />
          </div>

          {/* Link */}
          {mention.url && (
            <a
              href={mention.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-sm text-orange-600 hover:text-orange-800 font-medium transition-colors"
            >
              Ver publicacion original
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
