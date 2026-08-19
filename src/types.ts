export interface Repo {
  id: number
  name: string
  full_name: string
  html_url: string
  description: string | null
  updated_at: string
  pushed_at: string
  has_pages: boolean
  private: boolean
  fork: boolean
  archived: boolean
}

export interface PagesInfo {
  html_url: string
  status: string | null
}

export type RunStatus = 'success' | 'failure' | 'in_progress' | 'unknown'

export interface DeployRow {
  repo: Repo
  pagesUrl: string | null
  pagesStatus: string | null
  lastRunStatus: RunStatus
  lastRunUrl: string | null
  lastRunAt: string | null
}
