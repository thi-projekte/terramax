import { parseConfig, type AnsichtConfig } from './ansichtConfig'

export const MAP_CONFIG_PARAM = 'mapConfig'
const MAX_CONFIG_LENGTH = 8192

export type MapDeepLinkResult =
  | { status: 'absent' }
  | { status: 'invalid' }
  | { status: 'valid'; config: AnsichtConfig }

export function readMapDeepLink(
  search: string
): MapDeepLinkResult {
  const params = new URLSearchParams(search)
  const values = params.getAll(MAP_CONFIG_PARAM)

  if (values.length === 0) {
    return { status: 'absent' }
  }

  if (
    values.length !== 1 ||
    values[0].length > MAX_CONFIG_LENGTH
  ) {
    return { status: 'invalid' }
  }

  try {
    const config = parseConfig(JSON.parse(values[0]))

    return config
      ? { status: 'valid', config }
      : { status: 'invalid' }
  } catch {
    return { status: 'invalid' }
  }
}
