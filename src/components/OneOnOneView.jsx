import React, { useEffect, useMemo, useState } from 'react';
import { deleteOneOnOne, loadOneOnOnes, saveOneOnOne } from '../lib/api';
import { copyForGoogleDocs, downloadDoc, fmtDateBR, parseTopicos } from '../lib/oneOnOneExport';

const today = () => new Date().toISOString().slice(0, 10);
const EMPTY = { pessoa: '', data: '', resumo: '', topicos: '' };

const ist = { background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--txt1)', fontSize: 13, padding: '8px 11px', outline: 'none', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit' };
const lbl = { fontSize: 10, fontWeight: 700, color: 'var(--txt3)', textTransform: 'uppercase', letterSpacing: .8, marginBottom: 6, display: 'block' };
const btn = (bg, bd, c) => ({ padding: '6px 13px', background: bg, border: '1px solid ' + bd, borderRadius: 8, color: c, fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' });
const primary = { padding: '8px 18px', background: 'linear-gradient(135deg,var(--accent),var(--cyan))', border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' };

export function OneOnOneView({ resps, canEdit, notify }) {
  const [oneOnOnes, setOneOnOnes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    loadOneOnOnes().then(setOneOnOnes)
      .catch(e => setLoadErr(e.message.includes('one_on_ones') ? 'Tabela one_on_ones não encontrada — rode sql/one_on_ones.sql no Supabase.' : e.message))
      .finally(() => setLoading(false));
  }, []);
  const pessoas = useMemo(() => [...new Set([...resps, ...oneOnOnes.map(o => o.pessoa).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [resps, oneOnOnes]);
  const [pessoa, setPessoa] = useState(() => pessoas[0] || '');
  const [form, setForm] = useState(null); // {..., id?}
  const [confirmDel, setConfirmDel] = useState(null);

  const list = useMemo(() => oneOnOnes.filter(o => o.pessoa === pessoa).sort((a, b) => (b.data || '').localeCompare(a.data || '')), [oneOnOnes, pessoa]);
  const countBy = useMemo(() => oneOnOnes.reduce((a, o) => { a[o.pessoa] = (a[o.pessoa] || 0) + 1; return a; }, {}), [oneOnOnes]);

  const save = async () => {
    if (!form.data) { setForm(f => ({ ...f, err: 'Informe a data da conversa' })); return; }
    const { err, ...rec } = form;
    setBusy(true);
    try {
      const saved = await saveOneOnOne({ ...rec, pessoa: rec.pessoa || pessoa });
      setOneOnOnes(prev => rec.id ? prev.map(o => o.id === rec.id ? saved : o) : [...prev, saved]);
      setForm(null);
      notify(rec.id ? '1:1 atualizado' : '1:1 registrado');
    } catch (e) { setForm(f => ({ ...f, err: e.message })); }
    finally { setBusy(false); }
  };
  const remove = async id => {
    try { await deleteOneOnOne(id); setOneOnOnes(prev => prev.filter(x => x.id !== id)); }
    catch (e) { notify(e.message); }
    setConfirmDel(null);
  };

  const copy = async () => {
    try { await copyForGoogleDocs(list, pessoa); notify('Copiado! Cole no Google Docs (Ctrl+V)'); }
    catch (e) { console.error(e); notify('Não foi possível copiar'); }
  };

  return (
    <div style={{ display: 'flex', height: 'calc(100vh - 61px)' }}>
      {/* Pessoas */}
      <div style={{ width: 220, borderRight: '1px solid var(--border)', background: 'var(--bg1)', overflowY: 'auto', padding: 12, flexShrink: 0 }}>
        <span style={lbl}>Pessoas</span>
        {pessoas.map(p => (
          <button key={p} onClick={() => { setPessoa(p); setForm(null); }} style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', marginBottom: 2, borderRadius: 8, border: 'none', cursor: 'pointer', textAlign: 'left', background: p === pessoa ? 'var(--bg2)' : 'transparent', color: 'var(--txt1)', fontSize: 13, fontWeight: p === pessoa ? 700 : 500 }}>
            <span>{p}</span><span style={{ fontSize: 11, color: 'var(--txt3)' }}>{countBy[p] || 0}</span>
          </button>
        ))}
      </div>

      {/* Conteúdo */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 18, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--txt1)' }}>1:1 com {pessoa || '—'}</div>
            <div style={{ fontSize: 12, color: 'var(--txt3)' }}>🔒 Visível só para você · {list.length} conversa{list.length !== 1 ? 's' : ''}{list[0] ? ' · última em ' + fmtDateBR(list[0].data) : ''}</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button disabled={!list.length} onClick={copy} title="Copia formatado para colar num Google Docs" style={btn('rgba(37,99,235,.08)', 'rgba(37,99,235,.25)', '#2563EB')}>Copiar p/ Google Docs</button>
            <button disabled={!list.length} onClick={() => downloadDoc(list, pessoa)} title="Arquivo .doc — abra no Google Drive para converter" style={btn('rgba(16,185,129,.08)', 'rgba(16,185,129,.25)', '#059669')}>Baixar .doc</button>
            {canEdit && pessoa && <button onClick={() => setForm({ ...EMPTY, data: today() })} style={primary}>+ Novo 1:1</button>}
          </div>
        </div>

        {form && (
          <div style={{ background: 'var(--bg1)', border: '1px solid var(--accent)', borderRadius: 12, padding: 18, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ width: 180 }}>
              <span style={lbl}>Data da conversa</span>
              <input type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value, err: '' }))} style={ist} />
            </div>
            <div>
              <span style={lbl}>Resumo geral</span>
              <textarea rows={2} value={form.resumo} onChange={e => setForm(f => ({ ...f, resumo: e.target.value }))} placeholder="Reunião discutiu arquitetura de bancos de dados, migração para a API V2..." style={{ ...ist, resize: 'vertical' }} />
            </div>
            <div>
              <span style={lbl}>Tópicos (um por linha — "Título: descrição")</span>
              <textarea rows={6} value={form.topicos} onChange={e => setForm(f => ({ ...f, topicos: e.target.value }))} placeholder={'Banco de dados e incidentes: Debate sobre segurança no MongoDB...\nEvolução da API V2: Divergências estruturais entre V1 e V2...'} style={{ ...ist, resize: 'vertical' }} />
            </div>
            {form.err && <div style={{ fontSize: 12, color: '#DC2626' }}>{form.err}</div>}
            <div style={{ display: 'flex', gap: 8 }}>
              <button disabled={busy} onClick={save} style={{ ...primary, opacity: busy ? .6 : 1 }}>{busy ? 'Salvando...' : 'Salvar'}</button>
              <button onClick={() => setForm(null)} style={btn('transparent', 'var(--border)', 'var(--txt2)')}>Cancelar</button>
            </div>
          </div>
        )}

        {loading && <div style={{ color: 'var(--txt3)', fontSize: 13, padding: '40px 0', textAlign: 'center' }}>Carregando...</div>}
        {loadErr && <div style={{ color: '#DC2626', fontSize: 13, padding: 12, border: '1px solid rgba(220,38,38,.3)', borderRadius: 8, marginBottom: 12 }}>{loadErr}</div>}
        {!loading && !loadErr && !list.length && !form && <div style={{ color: 'var(--txt3)', fontSize: 13, padding: '40px 0', textAlign: 'center' }}>Nenhum 1:1 registrado com {pessoa}.</div>}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.map(o => (
            <div key={o.id} style={{ background: 'var(--bg1)', border: '1px solid var(--border)', borderRadius: 12, padding: '14px 18px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--txt1)' }}>{fmtDateBR(o.data)}</div>
                {canEdit && (confirmDel === o.id
                  ? <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span style={{ fontSize: 11, color: '#DC2626' }}>Excluir?</span>
                      <button onClick={() => remove(o.id)} style={btn('#DC2626', '#DC2626', '#fff')}>Sim</button>
                      <button onClick={() => setConfirmDel(null)} style={btn('transparent', 'var(--border)', 'var(--txt2)')}>Não</button>
                    </div>
                  : <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => setForm({ ...o })} style={btn('rgba(180,83,9,.07)', 'rgba(180,83,9,.2)', '#B45309')}>Editar</button>
                      <button onClick={() => setConfirmDel(o.id)} style={btn('rgba(220,38,38,.07)', 'rgba(220,38,38,.2)', '#DC2626')}>Excluir</button>
                    </div>)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--txt3)', marginBottom: 4 }}>No nosso 1:1 falamos:</div>
              <div style={{ fontSize: 13, color: 'var(--txt1)', marginBottom: 6, whiteSpace: 'pre-wrap' }}>{o.resumo || <i style={{ color: 'var(--txt3)' }}>Resumo não registrado.</i>}</div>
              <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {parseTopicos(o.topicos).map((t, i) => (
                  <li key={i} style={{ fontSize: 13, color: 'var(--txt2)' }}>{t.titulo && <b style={{ color: 'var(--txt1)' }}>{t.titulo}: </b>}{t.texto}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
