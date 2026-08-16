const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwpOQ3vTEm8BrxNlSF-5xY8b9wWqeEmoSsNUXXHxaEXL_csVVLJxjIf7GCyxGtzGvyN/exec'

export const CONFIG = {
  coupleName: 'Nosso Sim',
  eventDate: '',
  // Em desenvolvimento, Vite faz o proxy de /api para o Apps Script.
  // Em produção, o Netlify Function faz a mesma ponte.
  apiUrl: import.meta.env.PROD ? '/.netlify/functions/api' : '/api',
  appsScriptUrl: APPS_SCRIPT_URL,
  maxPhotosPerBatch: 5,
  maxPhotoSizeMB: 12,
  slideshowSeconds: 7,
  refreshSeconds: 8,
  accent: '#1d4ed8',
}

export const isConfigured = () => Boolean(CONFIG.apiUrl)
