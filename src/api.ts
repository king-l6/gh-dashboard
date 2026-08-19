import type { DeployRow, PagesInfo, Repo, RunStatus } from './types'

const API = 'https://api.github.com'

function headers(token: string): HeadersInit {
  const h: Record<string, string> = { Accept: 'application/vnd.github+json' }
  if (token) h.Authorization = `Bearer ${token}`
  return h
}

async function ghFetch(path: string, token: string): Promise<Response> {
  const res = await fetch(`${API}${path}`, { headers: headers(token) })
  if (res.status === 403 && res.headers.get('X-RateLimit-Remaining') === '0') {
    throw new Error('GitHub API 已触发限速。填入 Personal Access Token 可将限额提升到 5000/小时。')
  }
  return res
}

async function listRepos(user: string, token: string): Promise<Repo[]> {
  const repos: Repo[] = []
  for (let page = 1; page <= 5; page++) {
    const path = token
      ? `/user/repos?per_page=100&page=${page}&affiliation=owner&sort=pushed`
      : `/users/${encodeURIComponent(user)}/repos?per_page=100&page=${page}&sort=pushed`
    const res = await ghFetch(path, token)
    if (!res.ok) throw new Error(`获取仓库列表失败:${res.status} ${res.statusText}`)
    const batch: Repo[] = await res.json()
    repos.push(...batch)
    if (batch.length < 100) break
  }
  return repos.filter((r) => !r.fork && !r.archived)
}

async function getPages(fullName: string, token: string): Promise<PagesInfo | null> {
  const res = await ghFetch(`/repos/${fullName}/pages`, token)
  if (!res.ok) return null
  const data = await res.json()
  return { html_url: data.html_url, status: data.status }
}

async function getLastRun(
  fullName: string,
  token: string,
): Promise<{ status: RunStatus; url: string | null; at: string | null }> {
  const res = await ghFetch(`/repos/${fullName}/actions/runs?per_page=1`, token)
  if (!res.ok) return { status: 'unknown', url: null, at: null }
  const data = await res.json()
  const run = data.workflow_runs?.[0]
  if (!run) return { status: 'unknown', url: null, at: null }

  let status: RunStatus = 'unknown'
  if (run.status !== 'completed') status = 'in_progress'
  else if (run.conclusion === 'success') status = 'success'
  else if (run.conclusion === 'failure') status = 'failure'

  return { status, url: run.html_url, at: run.updated_at }
}

export async function fetchDeployRows(
  user: string,
  token: string,
  onRow: (row: DeployRow) => void,
): Promise<void> {
  const repos = await listRepos(user, token)

  await Promise.all(
    repos.map(async (repo) => {
      const [pages, run] = await Promise.all([
        repo.has_pages ? getPages(repo.full_name, token) : Promise.resolve(null),
        getLastRun(repo.full_name, token),
      ])
      onRow({
        repo,
        pagesUrl: pages?.html_url ?? null,
        pagesStatus: pages?.status ?? null,
        lastRunStatus: run.status,
        lastRunUrl: run.url,
        lastRunAt: run.at,
      })
    }),
  )
}
