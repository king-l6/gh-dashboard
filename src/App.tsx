import { useEffect, useState } from 'react'
import { fetchDeployRows } from './api'
import type { DeployRow, RunStatus } from './types'

const DEFAULT_USER = 'king-l6'
const TOKEN_KEY = 'gh-dashboard-token'

const STATUS_LABEL: Record<RunStatus, string> = {
  success: '成功',
  failure: '失败',
  in_progress: '进行中',
  unknown: '无记录',
}

function timeAgo(iso: string | null): string {
  if (!iso) return '-'
  const diff = Date.now() - new Date(iso).getTime()
  const day = Math.floor(diff / 86_400_000)
  if (day > 0) return `${day} 天前`
  const hour = Math.floor(diff / 3_600_000)
  if (hour > 0) return `${hour} 小时前`
  const min = Math.floor(diff / 60_000)
  return `${min} 分钟前`
}

export default function App() {
  const [user, setUser] = useState(DEFAULT_USER)
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || '')
  const [rows, setRows] = useState<DeployRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setRows([])
    fetchDeployRows(user, token, (row) => {
      if (!cancelled) setRows((prev) => [...prev, row])
    })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [user, token, reloadKey])

  const saveToken = (value: string) => {
    setToken(value)
    if (value) localStorage.setItem(TOKEN_KEY, value)
    else localStorage.removeItem(TOKEN_KEY)
  }

  const pagesRows = rows.filter((r) => r.pagesUrl)
  const sorted = [...rows].sort((a, b) => {
    if (!!b.pagesUrl !== !!a.pagesUrl) return b.pagesUrl ? 1 : -1
    return (b.repo.pushed_at || '').localeCompare(a.repo.pushed_at || '')
  })

  return (
    <div className="app">
      <header className="header">
        <h1>🚀 我的 GitHub 部署面板</h1>
        <p className="subtitle">
          汇总名下所有仓库的 GitHub Pages 与最近一次 Actions 部署状态
        </p>
      </header>

      <div className="controls">
        <input
          className="text-input"
          value={user}
          onChange={(e) => setUser(e.target.value.trim())}
          placeholder="GitHub 用户名"
        />
        <input
          className="text-input"
          type="password"
          value={token}
          onChange={(e) => saveToken(e.target.value.trim())}
          placeholder="Personal Access Token(可选,仅存本地)"
        />
        <button className="btn" onClick={() => setReloadKey((k) => k + 1)} disabled={loading}>
          {loading ? '刷新中…' : '刷新'}
        </button>
      </div>

      <p className="hint">
        未填 Token 时限速 60 次/小时且看不到私有仓库。Token 只保存在你本地浏览器,不会上传。
        在{' '}
        <a href="https://github.com/settings/tokens" target="_blank" rel="noreferrer">
          github.com/settings/tokens
        </a>{' '}
        创建,勾选 repo 权限即可。
      </p>

      {rows.length > 0 && (
        <div className="stats">
          <span>共 {rows.length} 个仓库</span>
          <span>已开 Pages {pagesRows.length} 个</span>
        </div>
      )}

      {error && <div className="state error">{error}</div>}
      {loading && rows.length === 0 && <div className="state">加载中…</div>}
      {!loading && !error && rows.length === 0 && <div className="state">暂无仓库</div>}

      <ul className="row-list">
        {sorted.map((row) => (
          <li key={row.repo.id} className="deploy-card">
            <div className="card-head">
              <a className="repo-name" href={row.repo.html_url} target="_blank" rel="noreferrer">
                {row.repo.name}
              </a>
              {row.repo.private && <span className="badge private">私有</span>}
              <span className={`badge status-${row.lastRunStatus}`}>
                {STATUS_LABEL[row.lastRunStatus]}
              </span>
            </div>
            {row.repo.description && <p className="repo-desc">{row.repo.description}</p>}
            <div className="card-meta">
              {row.pagesUrl ? (
                <a className="pages-link" href={row.pagesUrl} target="_blank" rel="noreferrer">
                  🌐 {row.pagesUrl.replace(/^https?:\/\//, '')}
                </a>
              ) : (
                <span className="no-pages">未开启 Pages</span>
              )}
              <span className="meta-time">
                最近部署 {timeAgo(row.lastRunAt)}
                {row.lastRunUrl && (
                  <>
                    {' · '}
                    <a href={row.lastRunUrl} target="_blank" rel="noreferrer">
                      查看
                    </a>
                  </>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>

      <footer className="footer">数据来源:GitHub REST API · 状态取每个仓库最近一次 Actions 运行</footer>
    </div>
  )
}
