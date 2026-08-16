# Momentos do Nosso Sim — versão corrigida

## Fluxo

- Convidado: React/Vite -> `/api` (dev) ou `/.netlify/functions/api` (produção) -> Google Apps Script -> Google Drive
- Telão: mesma API -> lista as fotos -> recebe cada imagem pelo Apps Script -> slideshow

A mesma URL do Apps Script é usada nos dois ambientes, mas o navegador **nunca chama o Apps Script diretamente**. Isso evita CORS/redirect quebrando o `fetch`.

## 1. Google Apps Script

Use `google-apps-script/Code.gs`.

Pasta do Drive:
`1bRbkvEdSgnAqu8x_Z2FbwsUp5yiayk26`

Na implantação do Web App:
- Executar como: **Eu**
- Quem tem acesso: **Qualquer pessoa**
- Salve como uma **nova versão** e implante.

## 2. Rodar localmente

```powershell
npm install
npm run dev
```

Convidados: `http://localhost:3000/`

Telão: `http://localhost:3000/?telao=1`

No modo dev, o Vite faz o proxy de `/api` para o Apps Script. Não é necessário mudar o `src/config.js`.

## 3. Testar produção

```powershell
npm run build
npm run preview
```

## 4. Publicar no Netlify

Este projeto precisa da função `netlify/functions/api.mjs`, então **não publique somente a pasta `dist`**.

Use GitHub + Netlify (recomendado) ou Netlify CLI.

O `netlify.toml` já define:
- build: `npm run build`
- publish: `dist`
- functions: `netlify/functions`

## 5. Erros conhecidos

### `Unexpected token '<'`
O navegador recebeu HTML quando esperava JSON. A API agora converte respostas HTML do Apps Script em um erro JSON legível.

### `getFolderById`
Esse erro acontece quando o Web App não está executando com uma conta que tenha acesso à pasta. A implantação deve estar como **Executar como: Eu** e a conta do publicador deve ter acesso à pasta.
