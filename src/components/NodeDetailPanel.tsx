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
import { hasNodeDetail } from '../types'

type ViewMode = 'edit' | 'preview' | 'split'

export function MarkdownView({ text }: { text: string }) {
  if (!text.trim()) {
    return <p className="text-sm text-[var(--faint)]">아직 내용이 없습니다. 편집 탭에서 Markdown으로 작성해 보세요.</p>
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
      className="absolute inset-0 z-30 grid place-items-center bg-black/40 p-4 backdrop-blur-sm sm:p-6"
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
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-[24px] border border-[var(--line)] shadow-[var(--shadow)]"
        style={{ background: 'color-mix(in srgb, var(--bg) 96%, transparent)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="border-b border-[var(--line)] px-6 pt-5 pb-4">
          <div className="mb-1 flex items-center justify-between gap-3">
            <div className="truncate text-[11px] tracking-[0.08em] text-[var(--faint)]">{breadcrumb.join(' › ')}</div>
            <button
              onClick={closeDetail}
              title="닫기 (Esc)"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--elev)] hover:text-[var(--text)]"
            >
              ✕
            </button>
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
            className="w-full bg-transparent font-serif text-[26px] tracking-tight outline-none placeholder:text-[var(--faint)]"
          />
          <div className="mt-1 text-[11px] text-[var(--faint)]">
            {dirty ? '작성 중… 자동 저장됨' : hasNodeDetail({ ...node, detail: draft }) ? '저장됨' : '메모·첨부 없음'}
            {' · Esc로 닫기'}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          {/* 보기 모드 */}
          <div className="flex items-center justify-between gap-3 px-6 pt-4">
            <div className="flex rounded-full border border-[var(--line)] p-0.5">
              {(
                [
                  ['edit', '편집'],
                  ['split', '분할'],
                  ['preview', '미리보기'],
                ] as [ViewMode, string][]
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`rounded-full px-3 py-1 text-[12px] ${mode === m ? 'bg-[var(--elev-strong)] text-[var(--text)]' : 'text-[var(--muted)] hover:text-[var(--text)]'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="hidden text-[11px] text-[var(--faint)] sm:block">Markdown · GFM 지원</span>
          </div>

          <div className={`grid gap-4 px-6 py-4 ${mode === 'split' ? 'md:grid-cols-2' : ''}`}>
            {mode !== 'preview' && (
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.currentTarget.value)}
                placeholder={'상세 메모를 Markdown으로 작성하세요.\n\n# 제목\n\n- 목록\n- **굵게**\n\n```\n코드 블록\n```'}
                autoFocus={mode === 'edit'}
                className="min-h-[320px] w-full resize-y rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4 font-mono text-[13px] leading-6 outline-none placeholder:text-[var(--faint)] focus:border-[var(--line-strong)]"
              />
            )}
            {mode !== 'edit' && (
              <div className="min-h-[320px] rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-5">
                <MarkdownView text={draft} />
              </div>
            )}
          </div>

          {/* 첨부 */}
          <div className="border-t border-[var(--line)] px-6 py-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[12px] tracking-[0.14em] text-[var(--faint)] uppercase">
                첨부 파일 {attachments.length > 0 && `· ${attachments.length}`}
              </h3>
              <button
                onClick={() => fileRef.current?.click()}
                className="rounded-full border border-[var(--line-strong)] bg-[var(--elev)] px-3 py-1.5 text-[12px] text-[var(--text)] hover:bg-[var(--elev-strong)]"
              >
                파일 추가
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
            <div
              className={`rounded-2xl border border-dashed px-4 py-4 text-center text-[12px] ${dragOver ? 'border-[var(--accent)] text-[var(--text)]' : 'border-[var(--line-strong)] text-[var(--muted)]'}`}
            >
              이 영역에 파일을 끌어다 놓아도 됩니다 (파일당 최대 {formatBytes(MAX_ATTACHMENT_BYTES)})
            </div>
            {error && <p className="mt-3 text-[12px] text-[#e08a7a]">{error}</p>}
            {attachments.length > 0 && (
              <ul className="mt-4 space-y-2">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] px-3.5 py-2.5"
                  >
                    <AttachmentIcon att={att} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px]">{att.name}</div>
                      <div className="text-[11px] text-[var(--faint)]">
                        {formatBytes(att.size)}
                        {att.addedAt ? ` · ${new Date(att.addedAt).toLocaleDateString()}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => setPreviewId(previewId === att.id ? null : att.id)}
                      className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-[var(--muted)] hover:bg-[var(--elev)] hover:text-[var(--text)]"
                    >
                      미리보기
                    </button>
                    {isTextLike(att) && (
                      <button
                        onClick={() => importAsMemo(att)}
                        className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-[var(--muted)] hover:bg-[var(--elev)] hover:text-[var(--text)]"
                      >
                        메모로 가져오기
                      </button>
                    )}
                    {att.dataUrl ? (
                      <a
                        href={att.dataUrl}
                        download={att.name}
                        className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-[var(--muted)] hover:bg-[var(--elev)] hover:text-[var(--text)]"
                      >
                        다운로드
                      </a>
                    ) : (
                      <span className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-[var(--faint)]">불러오는 중…</span>
                    )}
                    <button
                      onClick={() => {
                        removeAttachment(node.id, att.id)
                        if (previewId === att.id) setPreviewId(null)
                      }}
                      className="shrink-0 rounded-lg px-2 py-1 text-[12px] text-[#e08a7a] hover:bg-[var(--elev)]"
                    >
                      삭제
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {previewAtt && <AttachmentPreview att={previewAtt} />}
          </div>
        </div>
      </div>
    </div>
  )
}

function AttachmentIcon({ att }: { att: NodeAttachment }) {
  if (att.type.startsWith('image/') && att.dataUrl) {
    return <img src={att.dataUrl} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" />
  }
  const glyph = att.type === 'application/pdf' ? 'PDF' : isMarkdownFile(att) ? 'MD' : att.type.startsWith('text/') ? 'TXT' : 'FILE'
  return (
    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--elev-strong)] text-[10px] font-semibold text-[var(--muted)]">
      {glyph}
    </span>
  )
}

function AttachmentPreview({ att }: { att: NodeAttachment }) {
  const dataUrl = att.dataUrl
  const text = useMemo(() => (isTextLike(att) && dataUrl ? dataUrlToText(dataUrl) : ''), [att, dataUrl])
  return (
    <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] p-4">
      <div className="mb-3 text-[12px] text-[var(--muted)]">{att.name} 미리보기</div>
      {!dataUrl ? (
        <p className="text-[13px] text-[var(--muted)]">첨부 파일 본문을 불러오지 못했습니다. GitHub 동기화 상태를 확인해 주세요.</p>
      ) : att.type.startsWith('image/') ? (
        <img src={dataUrl} alt={att.name} className="max-h-[420px] w-auto rounded-xl" />
      ) : att.type === 'application/pdf' ? (
        <iframe title={att.name} src={dataUrl} className="h-[420px] w-full rounded-xl bg-white" />
      ) : isMarkdownFile(att) ? (
        <MarkdownView text={text} />
      ) : isTextLike(att) ? (
        <pre className="max-h-[360px] overflow-auto font-mono text-[12px] leading-6 whitespace-pre-wrap scrollbar-thin">{text || '(빈 파일)'}</pre>
      ) : (
        <p className="text-[13px] text-[var(--muted)]">
          이 파일 형식은 미리볼 수 없습니다. <a href={dataUrl} download={att.name} className="underline">다운로드</a>해서 확인하세요.
        </p>
      )}
    </div>
  )
}
