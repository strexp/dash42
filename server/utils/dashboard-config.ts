import { readFile } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { createError } from 'h3'
import type { DashboardConfig } from '../../shared/types/dashboard'
import { normalizeDashboardConfig } from '../../shared/utils/dashboard'

export interface DashboardRuntimeConfig {
  dashboardConfigUrl?: unknown
  dashboardConfigFile?: unknown
}

async function fetchConfigFromUrl(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    throw new Error(`The configuration URL returned HTTP ${response.status}`)
  }
  return await response.json()
}

async function readConfigFile(file: string): Promise<unknown> {
  const filePath = isAbsolute(file) ? file : resolve(process.cwd(), file)
  let contents: string
  try {
    contents = await readFile(filePath, 'utf8')
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`Unable to read ${filePath}: ${reason}`)
  }

  try {
    return JSON.parse(contents.replace(/^\uFEFF/, ''))
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new Error(`${filePath} is not valid JSON: ${reason}`)
  }
}

/**
 * Loads the static JSON configuration at request time. The file can live
 * anywhere on the server or be fetched from an external URL, and is never
 * imported into the client bundle.
 */
export async function loadDashboardConfig(
  runtime: DashboardRuntimeConfig,
): Promise<DashboardConfig> {
  const configUrl =
    typeof runtime.dashboardConfigUrl === 'string' ? runtime.dashboardConfigUrl.trim() : ''
  const configFile =
    typeof runtime.dashboardConfigFile === 'string' && runtime.dashboardConfigFile.trim()
      ? runtime.dashboardConfigFile.trim()
      : 'data/dashboard.json'

  let raw: unknown
  try {
    raw = configUrl ? await fetchConfigFromUrl(configUrl) : await readConfigFile(configFile)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Dashboard configuration unavailable',
      message: `Unable to load the dashboard configuration: ${reason}`,
    })
  }

  try {
    return normalizeDashboardConfig(raw)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Dashboard configuration invalid',
      message: `The dashboard configuration is invalid: ${reason}`,
    })
  }
}
