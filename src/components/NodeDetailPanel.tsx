import { useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  MAX_ATTACHMENT_BYTES,
  dataUrlToText,
  fileToAttachment,
  formatBytes,
  isMarkdownFile,
  isTextLike,
} from '../lib/nodeDetail'
import { cacheAttachment } from '../lib/vault'
import { useStore } from '../store'
import type { NodeAttachment } from '../types'

type ViewMode = 'edit' | 'preview' | 'split'

const MODES: [ViewMode, string][] = [
  ['edit', '편집'],
  ['split', '분할'],
  ['preview', '미리보기'],
]

export function MarkdownView({ text }: { text: string }) {
  if (!text.trim()) {
    return (
      <p className="text-[13px] leading-6 text-[var(--faint)]">
        아직 내용이 없습니다. 편집 탭에서 Markdown으로 작성해 보세요.
      </p>
    )
  }
  return (
    <div className="md-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noreferrer noopener">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}

export function NodeDetailPanel() {
  const detailNodeId = useStore((s) => s.detailNodeId)
  const project = useStore((s) => s.active())
  const closeDetail = useStore((s) => s.closeDetail)
  const setNodeDetail = useStore((s) => s.setNodeDetail)
  const addAttachments = useStore((s) => s.addAttachments)
  const removeAttachment = useStore((s) => s.removeAttachment)
  const renameNode = useStore((s) => s.renameNode)

  const node = detailNodeId ? project?.nodes[detailNodeId] : undefined
  const [draft, setDraft] = useState(() => node?.detail ?? '')
  const [mode, setMode] = useState<ViewMode>(() => (node?.detail?.trim() ? 'split' : 'edit'))
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const draftRef = useRef(draft)
  useEffect(() => {
    draftRef.current = draft
  }, [draft])
  const savedRef = useRef(node?.detail ?? '')

  // 닫힐 때(백드롭/Esc/X) 디바운스 대기 중인 초안을 흘려보낸다.
  useEffect(() => {
    const id = detailNodeId
    return () => {
      if (id && draftRef.current !== savedRef.current) {
        useStore.getState().setNodeDetail(id, draftRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailNodeId])

  // 디바운스 자동 저장 (localStorage + Vault 동기화는 store 변경을 구독한다)
  useEffect(() => {
    if (!node) return
    if (draft === (node.detail ?? '')) {
      savedRef.current = draft
      return
    }
    const t = window.setTimeout(() => {
      savedRef.current = draft
      setNodeDetail(node.id, draft)
    }, 700)
    return () => window.clearTimeout(t)
  }, [draft, node, setNodeDetail])

  // 첨부 미리보기가 열려 있으면 Esc는 미리보기만 닫는다.
  useEffect(() => {
    if (!previewId) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setPreviewId(null)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [previewId])

  const breadcrumb = useMemo(() => {
    if (!project || !node) return []
    const chain: string[] = []
    let cur: typeof node | undefined = node
    while (cur) {
      chain.unshift(cur.text || '아이디어')
      cur = cur.parentId ? project.nodes[cur.parentId] : undefined
    }
    return chain
  }, [project, node])

  if (!detailNodeId || !node) return null

  const attachments = node.attachments ?? []
  const previewAtt = previewId ? attachments.find((a) => a.id === previewId) : undefined
  const dirty = draft !== (node.detail ?? '')
  const hasContent = Boolean(draft.trim() || attachments.length)

  async function handleFiles(files: FileList | File[]) {
    setError(null)
    const list = [...files]
    const oversized = list.filter((f) => f.size > MAX_ATTACHMENT_BYTES)
    if (oversized.length) {
      setError(`파일당 최대 ${formatBytes(MAX_ATTACHMENT_BYTES)}까지 가능합니다: ${oversized.map((f) => f.name).join(', ')}`)
    }
    const ok = list.filter((f) => f.size <= MAX_ATTACHMENT_BYTES)
    if (!ok.length) return
    try {
      // 본문은 IndexedDB 캐시에 먼저 저장한 뒤 메타데이터를 노드에 추가한다.
      // (localStorage/Gist 메타데이터에는 base64가 저장되지 않는다.)
      const added = await Promise.all(
        ok.map(async (file) => {
          const att = await fileToAttachment(file)
          await cacheAttachment(att.id, att.dataUrl).catch(() => undefined)
          return att
        }),
      )
      addAttachments(node!.id, added)
    } catch {
      setError('파일을 읽지 못했습니다')
    }
  }

  function importAsMemo(att: NodeAttachment) {
    if (!att.dataUrl) {
      setError('첨부 파일을 불러올 수 없습니다')
      return
    }
    const text = dataUrlToText(att.dataUrl)
    if (!text.trim()) {
      setError('텍스트를 읽지 못했습니다')
      return
    }
    setDraft((d) => (d.trim() ? `${d.replace(/\s+$/, '')}\n\n---\n\n${text}` : text))
    setMode('split')
  }

  return (
    <div
      className="absolute inset-0 z-30 grid place-items-center bg-[var(--scrim)] p-3 backdrop-blur-md sm:p-6"
      onClick={closeDetail}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files)
      }}
    >
      <div
        className="animate-sheet-in relative flex max-h-[92vh] w-full max-w-[1120px] flex-col overflow-hidden rounded-[26px] border border-[color-mix(in_srgb,var(--line-strong)_65%,transparent)] bg-[color-mix(in_srgb,var(--bg-soft)_88%,var(--bg))] shadow-[var(--shadow)] sm:rounded-[30px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[2px] opacity-80"
          style={{ background: `linear-gradient(90deg, transparent, ${project?.color ?? 'var(--accent)'} 30%, var(--accent) 70%, transparent)` }}
        />
        {/* 헤더 */}
        <header className="shrink-0 border-b border-[var(--line)] px-5 pt-5 pb-4 sm:px-8 sm:pt-6 sm:pb-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: project?.color ?? 'var(--accent)' }} />
              <span className="shrink-0 text-[10px] tracking-[0.2em] text-[var(--faint)] uppercase">Node detail</span>
              <span className="h-3 w-px shrink-0 bg-[var(--line-strong)]" />
              <div className="truncate text-[11.5px] tracking-[0.02em] text-[var(--muted)]">
                {breadcrumb.map((part, i) => (
                  <span key={`${part}-${i}`}>
                    {i > 0 && <span className="mx-1.5 text-[var(--faint)]">›</span>}
                    {part}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--elev)] px-2.5 py-1 text-[10.5px] text-[var(--muted)]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${dirty ? 'animate-pulse bg-[var(--accent)]' : 'bg-[var(--line-strong)]'}`}
                />
                {dirty ? '저장 중…' : hasContent ? '저장됨' : '새 메모'}
              </span>
              <button
                onClick={closeDetail}
                title="닫기 (Esc)"
                aria-label="닫기"
                className="grid h-8 w-8 place-items-center rounded-full border border-transparent text-[var(--muted)] transition hover:border-[var(--line)] hover:bg-[var(--elev)] hover:text-[var(--text)]"
              >
                <CloseIcon />
              </button>
            </div>
          </div>
          <input
            defaultValue={node.text}
            key={node.id}
            onBlur={(e) => renameNode(node.id, e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              if (e.key === 'Escape') e.currentTarget.blur()
            }}
            placeholder="노드 제목"
            className="mt-3 w-full bg-transparent pr-4 font-serif text-[26px] leading-tight font-medium tracking-tight caret-[var(--accent)] outline-none placeholder:text-[var(--faint)] sm:text-[32px]"
          />
        </header>

        {/* 본문 */}
        <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[minmax(0,1fr)_310px] md:grid-rows-[minmax(0,1fr)] md:overflow-hidden">
          {/* 메모 영역 */}
          <section className="flex min-h-0 flex-col">
            <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-8">
              <div className="inline-flex rounded-full border border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_70%,transparent)] p-1">
                {MODES.map(([m, label]) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    className={`rounded-full px-3.5 py-1.5 text-[12px] transition ${
                      mode === m
                        ? 'bg-[color-mix(in_srgb,var(--accent)_16%,var(--bg-soft))] text-[var(--text)] shadow-sm ring-1 ring-[color-mix(in_srgb,var(--accent)_35%,transparent)]'
                        : 'text-[var(--muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="text-[10.5px] tracking-[0.04em] text-[var(--faint)]">
                {draft.trim() ? `${draft.trim().length.toLocaleString()}자` : '빈 메모'} · Markdown
              </span>
            </div>

            <div className="px-5 pb-6 sm:px-8">
              <div className={`grid gap-4 ${mode === 'split' ? 'lg:grid-cols-2' : ''}`}>
                {mode !== 'preview' && (
                  <div className="flex h-[clamp(260px,46vh,520px)] flex-col overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--bg)] transition focus-within:border-[color-mix(in_srgb,var(--accent)_55%,transparent)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_12%,transparent)]">
                    <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg-soft)_60%,transparent)] px-4 py-2.5">
                      <span className="flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[var(--muted)] uppercase">
                        <span className="h-1 w-1 rounded-full bg-[var(--accent)]" />
                        Write
                      </span>
                      <span className="text-[10px] text-[var(--faint)]">Markdown</span>
                    </div>
                    <textarea
                      value={draft}
                      onChange={(e) => setDraft(e.currentTarget.value)}
                      placeholder={'상세 메모를 Markdown으로 작성하세요.\n\n# 제목\n\n- 목록\n- **굵게**\n\n```\n코드 블록\n```'}
                      autoFocus={mode === 'edit'}
                      className="min-h-0 flex-1 resize-none overflow-y-auto bg-transparent p-4 font-mono text-[13px] leading-7 text-[var(--text)] caret-[var(--accent)] outline-none placeholder:text-[var(--faint)] scrollbar-thin"
                    />
                  </div>
                )}
                {mode !== 'edit' && (
                  <div className="flex h-[clamp(260px,46vh,520px)] flex-col overflow-hidden rounded-[20px] border border-[var(--line)] bg-[var(--bg)]">
                    <div className="flex shrink-0 items-center justify-between border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg-soft)_60%,transparent)] px-4 py-2.5">
                      <span className="flex items-center gap-1.5 text-[10px] tracking-[0.18em] text-[var(--muted)] uppercase">
                        <span className="h-1 w-1 rounded-full bg-[var(--accent)]" />
                        Preview
                      </span>
                      <span className="text-[10px] text-[var(--faint)]">GFM</span>
                    </div>
                    <div className="min-h-0 flex-1 overflow-y-auto p-5 scrollbar-thin">
                      <MarkdownView text={draft} />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 첨부 레일 */}
          <aside className="flex min-h-0 flex-col border-t border-[var(--line)] bg-[color-mix(in_srgb,var(--accent)_5%,var(--bg-soft))] md:overflow-hidden md:border-t-0 md:border-l">
            <div className="shrink-0 px-4 pt-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] tracking-[0.2em] text-[var(--faint)] uppercase">Attachments</span>
                  {attachments.length > 0 && (
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] px-1.5 py-0.5 text-[10px] leading-none text-[var(--accent)]">
                      {attachments.length}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-full border border-[color-mix(in_srgb,var(--accent)_35%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] px-2.5 py-1 text-[11px] text-[var(--text)] transition hover:bg-[color-mix(in_srgb,var(--accent)_18%,transparent)]"
                >
                  <PlusIcon />
                  추가
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void handleFiles(e.target.files)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className={`mt-3 flex w-full flex-col items-center gap-1.5 rounded-2xl border border-dashed px-3 py-4 text-center transition ${
                  dragOver
                    ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent)_10%,transparent)] text-[var(--text)]'
                    : 'border-[color-mix(in_srgb,var(--accent)_28%,var(--line-strong))] text-[var(--muted)] hover:border-[color-mix(in_srgb,var(--accent)_55%,transparent)] hover:bg-[color-mix(in_srgb,var(--accent)_7%,transparent)]'
                }`}
              >
                <span className="grid h-8 w-8 place-items-center rounded-full border border-[color-mix(in_srgb,var(--accent)_30%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-[var(--accent)]">
                  <PlusIcon />
                </span>
                <span className="text-[12px]">{dragOver ? '여기에 놓아 첨부' : '파일 끌어다 놓기'}</span>
                <span className="text-[10px] text-[var(--faint)]">
                  또는 클릭해서 선택 · 최대 {formatBytes(MAX_ATTACHMENT_BYTES)}
                </span>
              </button>
              {error && (
                <div className="mt-3 rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-3 py-2 text-[11px] leading-5 text-[var(--danger)]">
                  {error}
                </div>
              )}
            </div>

            <div className="mt-3 space-y-2 px-4 pb-4 md:min-h-0 md:flex-1 md:overflow-y-auto scrollbar-thin">
              {attachments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--line-strong)] bg-[color-mix(in_srgb,var(--bg)_55%,transparent)] px-3 py-5 text-center text-[11px] leading-5 text-[var(--faint)]">
                  첨부된 파일이 없습니다.
                </div>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className={`group rounded-2xl border bg-[color-mix(in_srgb,var(--bg)_78%,var(--bg-soft))] p-2.5 transition ${
                      previewId === att.id
                        ? 'border-[var(--accent)] ring-1 ring-[color-mix(in_srgb,var(--accent)_30%,transparent)]'
                        : 'border-[var(--line)] hover:border-[color-mix(in_srgb,var(--accent)_35%,var(--line-strong))]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => setPreviewId(previewId === att.id ? null : att.id)}
                        className="shrink-0"
                        title="미리보기"
                      >
                        <AttachmentIcon att={att} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => setPreviewId(previewId === att.id ? null : att.id)}
                          className="block w-full truncate text-left text-[12.5px] text-[var(--text)]"
                        >
                          {att.name}
                        </button>
                        <div className="mt-0.5 text-[10.5px] text-[var(--faint)]">
                          {formatBytes(att.size)}
                          {att.addedAt ? ` · ${new Date(att.addedAt).toLocaleDateString()}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        title="삭제"
                        aria-label={`${att.name} 삭제`}
                        onClick={() => {
                          removeAttachment(node.id, att.id)
                          if (previewId === att.id) setPreviewId(null)
                        }}
                        className="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[var(--faint)] opacity-60 transition hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] hover:text-[var(--danger)] group-hover:opacity-100"
                      >
                        <TrashIcon />
                      </button>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-[var(--line)] pt-2">
                      <button
                        type="button"
                        onClick={() => setPreviewId(previewId === att.id ? null : att.id)}
                        className="rounded-lg px-2 py-1 text-[10.5px] text-[var(--muted)] transition hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] hover:text-[var(--text)]"
                      >
                        미리보기
                      </button>
                      {isTextLike(att) && (
                        <button
                          type="button"
                          onClick={() => importAsMemo(att)}
                          className="rounded-lg px-2 py-1 text-[10.5px] text-[var(--muted)] transition hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] hover:text-[var(--text)]"
                        >
                          메모로 가져오기
                        </button>
                      )}
                      {att.dataUrl ? (
                        <a
                          href={att.dataUrl}
                          download={att.name}
                          className="rounded-lg px-2 py-1 text-[10.5px] text-[var(--muted)] transition hover:bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] hover:text-[var(--text)]"
                        >
                          다운로드
                        </a>
                      ) : (
                        <span className="px-2 py-1 text-[10.5px] text-[var(--faint)]">불러오는 중…</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>

        {/* 첨부 미리보기 */}
        {previewAtt && (
          <div
            data-attachment-preview
            className="absolute inset-0 z-20 grid place-items-center bg-[color-mix(in_srgb,var(--bg)_72%,transparent)] p-4 backdrop-blur-md sm:p-8"
            onClick={() => setPreviewId(null)}
          >
            <div
              className="animate-sheet-in flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-[24px] border border-[color-mix(in_srgb,var(--line-strong)_65%,transparent)] bg-[color-mix(in_srgb,var(--bg-soft)_88%,var(--bg))] shadow-[var(--shadow)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-5 py-3.5">
                <AttachmentIcon att={previewAtt} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-[var(--text)]">{previewAtt.name}</div>
                  <div className="text-[10.5px] text-[var(--faint)]">
                    {formatBytes(previewAtt.size)}
                    {previewAtt.addedAt ? ` · ${new Date(previewAtt.addedAt).toLocaleString('ko-KR')}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewId(null)}
                  aria-label="미리보기 닫기"
                  title="닫기 (Esc)"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] transition hover:bg-[var(--elev)] hover:text-[var(--text)]"
                >
                  <CloseIcon />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-auto p-5 scrollbar-thin">
                <AttachmentPreviewContent att={previewAtt} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <path d="M6 1.8v8.4M1.8 6h8.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path
        d="M2.5 4h9M5.5 4V2.8h3V4M4 4l.4 7.2h5.2L10 4M6 6.2v3M8 6.2v3"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function AttachmentIcon({ att }: { att: NodeAttachment }) {
  if (att.type.startsWith('image/') && att.dataUrl) {
    return (
      <img
        src={att.dataUrl}
        alt=""
        className="h-10 w-10 shrink-0 rounded-xl border border-[color-mix(in_srgb,var(--accent)_25%,var(--line))] object-cover"
      />
    )
  }
  const glyph = att.type === 'application/pdf' ? 'PDF' : isMarkdownFile(att) ? 'MD' : att.type.startsWith('text/') ? 'TXT' : 'FILE'
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[color-mix(in_srgb,var(--accent)_25%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_10%,var(--bg-soft))] text-[9px] font-semibold tracking-[0.08em] text-[var(--accent)]">
      {glyph}
    </span>
  )
}

function AttachmentPreviewContent({ att }: { att: NodeAttachment }) {
  const dataUrl = att.dataUrl
  const text = useMemo(() => (isTextLike(att) && dataUrl ? dataUrlToText(dataUrl) : ''), [att, dataUrl])
  if (!dataUrl) {
    return (
      <p className="text-[13px] leading-6 text-[var(--muted)]">
        첨부 파일 본문을 불러오지 못했습니다. GitHub 동기화 상태를 확인해 주세요.
      </p>
    )
  }
  if (att.type.startsWith('image/')) {
    return <img src={dataUrl} alt={att.name} className="mx-auto max-h-[60vh] w-auto rounded-2xl" />
  }
  if (att.type === 'application/pdf') {
    return <iframe title={att.name} src={dataUrl} className="h-[62vh] w-full rounded-2xl bg-white" />
  }
  if (isMarkdownFile(att)) {
    return <MarkdownView text={text} />
  }
  if (isTextLike(att)) {
    return (
      <pre className="max-h-[60vh] overflow-auto font-mono text-[12px] leading-6 whitespace-pre-wrap scrollbar-thin">
        {text || '(빈 파일)'}
      </pre>
    )
  }
  return (
    <p className="text-[13px] text-[var(--muted)]">
      이 파일 형식은 미리볼 수 없습니다.{' '}
      <a href={dataUrl} download={att.name} className="text-[var(--accent)] underline underline-offset-2">
        다운로드
      </a>
      해서 확인하세요.
    </p>
  )
}
