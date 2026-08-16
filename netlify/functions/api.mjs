const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwpOQ3vTEm8BrxNlSF-5xY8b9wWqeEmoSsNUXXHxaEXL_csVVLJxjIf7GCyxGtzGvyN/exec'

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type',
    },
  })
}

export default async (request) => {
  if (request.method === 'OPTIONS') return jsonResponse({ ok: true })

  try {
    const incoming = new URL(request.url)
    const target = new URL(APPS_SCRIPT_URL)
    for (const [key, value] of incoming.searchParams) target.searchParams.set(key, value)

    const headers = new Headers()
    const contentType = request.headers.get('content-type')
    if (contentType) headers.set('content-type', contentType)

    const init = {
      method: request.method,
      headers,
      redirect: 'follow',
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      init.body = await request.text()
    }

    const upstream = await fetch(target, init)
    const body = await upstream.text()
    const upstreamType = upstream.headers.get('content-type') || ''
    const trimmed = body.trim()

    // O Apps Script pode devolver uma página HTML em alguns cenários de erro/redirect.
    // Nunca deixe isso chegar ao frontend como se fosse JSON.
    if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || upstreamType.includes('text/html')) {
      return jsonResponse({
        ok: false,
        message: `O Google Apps Script respondeu com uma página HTML (HTTP ${upstream.status}). Verifique a implantação do Web App: Executar como "Eu" e acesso "Qualquer pessoa".`,
      }, 502)
    }

    // Normalmente o Apps Script devolve JSON, mas mantemos fallback seguro.
    try {
      const parsed = JSON.parse(body)
      return jsonResponse(parsed, upstream.ok ? 200 : upstream.status)
    } catch {
      return jsonResponse({
        ok: false,
        message: `Resposta inválida do Google Apps Script (HTTP ${upstream.status}).`,
      }, 502)
    }
  } catch (error) {
    return jsonResponse({
      ok: false,
      message: error?.message || 'Falha ao conectar ao Google Apps Script.',
    }, 502)
  }
}
