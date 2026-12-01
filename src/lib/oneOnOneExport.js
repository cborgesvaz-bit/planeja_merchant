// Exporta 1:1s no formato:
//   DD/MM/AAAA
//   No nosso 1:1 falamos:
//   <resumo>
//   • Título: texto
// Google Docs não tem import direto sem OAuth; oferecemos:
//  - copiar como texto formatado (colar no Google Docs mantém negrito/listas)
//  - baixar .doc (Google Drive abre/converte em Google Docs)

const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const fmtDateBR = iso => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

// "Título: texto" → {titulo, texto}; linha sem ":" vira texto puro
export function parseTopicos(txt) {
  return String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const i = l.indexOf(':');
    if (i > 0 && i < 80) return { titulo: l.slice(0, i).trim(), texto: l.slice(i + 1).trim() };
    return { titulo: '', texto: l };
  });
}

const sortDesc = list => [...list].sort((a, b) => (b.data || '').localeCompare(a.data || ''));

export function oneOnOnesToHTML(list, pessoa) {
  const body = sortDesc(list).map(o => {
    const tops = parseTopicos(o.topicos);
    const resumo = o.resumo?.trim() ? esc(o.resumo) : 'Resumo não registrado.';
    return `<p style="margin:16px 0 2px"><b>${fmtDateBR(o.data)}</b></p>
<p style="margin:0 0 4px">No nosso 1:1 falamos:</p>
<p style="margin:0 0 4px">${resumo}</p>
${tops.length ? `<ul style="margin:0 0 8px">${tops.map(t => `<li>${t.titulo ? `<b>${esc(t.titulo)}:</b> ` : ''}${esc(t.texto)}</li>`).join('')}</ul>` : ''}`;
  }).join('\n');
  const title = pessoa ? `1:1 — ${esc(pessoa)}` : '1:1';
  return `<h1 style="font-size:18pt">${title}</h1>\n${body}`;
}

export function oneOnOnesToText(list) {
  return sortDesc(list).map(o => {
    const tops = parseTopicos(o.topicos).map(t => (t.titulo ? `${t.titulo}: ` : '') + t.texto);
    return [fmtDateBR(o.data), 'No nosso 1:1 falamos:', o.resumo?.trim() || 'Resumo não registrado.', ...tops].join('\n');
  }).join('\n');
}

export async function copyForGoogleDocs(list, pessoa) {
  const html = oneOnOnesToHTML(list, pessoa);
  const text = oneOnOnesToText(list);
  if (navigator.clipboard && window.ClipboardItem) {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob([text], { type: 'text/plain' }),
    })]);
  } else {
    await navigator.clipboard.writeText(text);
  }
}

export function downloadDoc(list, pessoa) {
  const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>1:1</title></head><body style="font-family:Arial;font-size:11pt">${oneOnOnesToHTML(list, pessoa)}</body></html>`;
  const blob = new Blob(['﻿', html], { type: 'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `1on1-${(pessoa || 'todos').replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().slice(0, 10)}.doc`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
