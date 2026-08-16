const FOLDER_ID = '1bRbkvEdSgnAqu8x_Z2FbwsUp5yiayk26';
const FOLDER_NAME = 'Fotos do Casamento';
const TIMEZONE = 'America/Sao_Paulo';

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'list';
    if (action === 'list') return json_(listPhotos_());
    if (action === 'image') return jsonImage_(e.parameter.id);
    return json_({ ok: true, service: 'Momentos do Nosso Sim' });
  } catch (err) {
    return json_({ ok: false, message: friendlyError_(err) });
  }
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '';
    const body = JSON.parse(raw || '{}');
    if (body.action !== 'upload') throw new Error('Ação inválida.');
    if (!body.base64) throw new Error('A foto não foi recebida.');

    const folder = getFolder_();
    const bytes = Utilities.base64Decode(body.base64);
    const originalName = String(body.fileName || 'foto.jpg');
    const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const stamp = Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss-SSS');
    const blob = Utilities.newBlob(bytes, 'image/jpeg', stamp + '-' + safeName);
    const file = folder.createFile(blob);

    // O telão recebe a imagem pelo próprio Apps Script, então não dependemos
    // de compartilhamento público do arquivo. Tentamos compartilhar apenas como
    // compatibilidade; se a conta bloquear isso, o sistema continua funcionando.
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_) {}

    return json_({ ok: true, id: file.getId(), message: 'Foto enviada!' });
  } catch (err) {
    return json_({ ok: false, message: friendlyError_(err) });
  }
}

function getFolder_() {
  // Primeiro usa o ID fornecido.
  try {
    return DriveApp.getFolderById(FOLDER_ID);
  } catch (firstError) {
    // Fallback: se o ID tiver sido alterado, procura a pasta pelo nome.
    const folders = DriveApp.getFoldersByName(FOLDER_NAME);
    if (folders.hasNext()) return folders.next();
    throw new Error(
      'Não consegui acessar a pasta do Google Drive. Verifique se o Web App está publicado como "Executar como: Eu" e se a conta que publicou tem acesso à pasta. Detalhe: ' +
      String(firstError.message || firstError)
    );
  }
}

function listPhotos_() {
  const folder = getFolder_();
  const files = folder.getFiles();
  const photos = [];

  while (files.hasNext()) {
    const file = files.next();
    const type = file.getMimeType();
    if (!type || !type.startsWith('image/')) continue;
    photos.push({
      id: file.getId(),
      name: file.getName(),
      created: file.getDateCreated().getTime(),
      caption: '',
    });
  }

  photos.sort(function(a, b) { return a.created - b.created; });
  return { ok: true, photos: photos };
}

function jsonImage_(id) {
  if (!id) throw new Error('ID da imagem não informado.');
  const file = DriveApp.getFileById(id);
  const blob = file.getBlob();
  return json_({
    ok: true,
    mimeType: blob.getContentType() || 'image/jpeg',
    base64: Utilities.base64Encode(blob.getBytes()),
  });
}

function friendlyError_(err) {
  const message = String((err && err.message) || err || 'Erro desconhecido.');
  return message;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
