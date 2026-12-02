import { useEffect, useRef, useState } from 'react';
import { BACKEND_URL } from '../constants/chatConfig';
import { readStorageJSON, writeStorageJSON } from '../utils/storage';

const DOG_JOURNAL_STORAGE_KEY = 'dog_journal_entries_v1';

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getTodayDateKey(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
    now.getDate()
  )}`;
}

function formatStamp(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
    now.getDate()
  )} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export default function DogJournalApp({ onBackHome }) {
  const [entries, setEntries] = useState(() => {
    const saved = readStorageJSON(DOG_JOURNAL_STORAGE_KEY, []);
    return Array.isArray(saved) ? saved : [];
  });
  const [selectedId, setSelectedId] = useState(() => {
    const saved = readStorageJSON(DOG_JOURNAL_STORAGE_KEY, []);
    return Array.isArray(saved) && saved[0]?.id ? saved[0].id : null;
  });
  const [editingId, setEditingId] = useState(null);
  const [dateDraft, setDateDraft] = useState(() => getTodayDateKey());
  const [titleDraft, setTitleDraft] = useState('');
  const [contentDraft, setContentDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const hydratedFromRemoteRef = useRef(false);

  useEffect(() => {
    writeStorageJSON(DOG_JOURNAL_STORAGE_KEY, entries);
  }, [entries]);

  // 首次进入时若本地为空，尝试从后端拉取恢复；若本地有内容且后端为空则顺手同步一次
  useEffect(() => {
    if (hydratedFromRemoteRef.current) return;
    hydratedFromRemoteRef.current = true;

    let cancelled = false;
    (async () => {
      try {
        const resp = await fetch(`${BACKEND_URL}/api/dog-journal`);
        if (!resp.ok) return;
        const data = await resp.json();
        const remoteEntries = Array.isArray(data?.entries) ? data.entries : [];
        if (cancelled) return;

        setEntries((prev) => {
          const currentLocal = Array.isArray(prev) ? prev : [];
          if (remoteEntries.length > 0 && currentLocal.length === 0) {
            setSelectedId(remoteEntries[0]?.id || null);
            writeStorageJSON(DOG_JOURNAL_STORAGE_KEY, remoteEntries);
            setStatusMsg('已从后端恢复小狗手记');
            return remoteEntries;
          }
          if (remoteEntries.length === 0 && currentLocal.length > 0) {
            fetch(`${BACKEND_URL}/api/dog-journal`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'sync', entries: currentLocal }),
            }).catch(() => {});
          }
          return currentLocal;
        });
      } catch {
        // 离线或后端未就绪时静默走本地
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  async function postJournalMutation(payload, fallbackSuccessMsg) {
    try {
      const resp = await fetch(`${BACKEND_URL}/api/dog-journal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        setStatusMsg(
          `${fallbackSuccessMsg}（后端暂未同步：${data.error || '网络异常'}）`
        );
        return;
      }
      if (Array.isArray(data.entries)) {
        setEntries(data.entries);
        writeStorageJSON(DOG_JOURNAL_STORAGE_KEY, data.entries);
        setSelectedId((prevSelected) => {
          if (
            prevSelected &&
            data.entries.some((item) => item.id === prevSelected)
          ) {
            return prevSelected;
          }
          return data.entries[0]?.id || null;
        });
      }
      setStatusMsg(
        data.githubSynced
          ? `${fallbackSuccessMsg}（已同步后端与 GitHub）`
          : `${fallbackSuccessMsg}（已同步后端）`
      );
    } catch {
      setStatusMsg(`${fallbackSuccessMsg}（已存本地，稍后联网可再同步）`);
    }
  }

  const activeEntry =
    entries.find((item) => item.id === selectedId) || entries[0] || null;

  function resetForm() {
    setEditingId(null);
    setDateDraft(getTodayDateKey());
    setTitleDraft('');
    setContentDraft('');
  }

  function startEdit(entry) {
    if (!entry) return;
    setEditingId(entry.id);
    setDateDraft(entry.date || getTodayDateKey());
    setTitleDraft(entry.title || '');
    setContentDraft(entry.content || '');
    setStatusMsg('正在编辑这条手记');
  }

  async function handleSaveEntry(e) {
    e.preventDefault();
    const cleanContent = contentDraft.trim();
    if (!cleanContent) return;

    const cleanDate = (dateDraft || '').trim() || getTodayDateKey();
    const cleanTitle = titleDraft.trim() || `${cleanDate} 小狗手记`;
    const nowStamp = formatStamp(new Date());

    if (editingId) {
      const existingItem = entries.find((item) => item.id === editingId);
      const updatedItem = {
        ...(existingItem || {}),
        id: editingId,
        date: cleanDate,
        title: cleanTitle,
        content: cleanContent,
        updatedAt: nowStamp,
      };
      const nextList = entries.map((item) =>
        item.id === editingId ? updatedItem : item
      );
      setEntries(nextList);
      setSelectedId(editingId);
      resetForm();
      await postJournalMutation(
        { action: 'upsert', entry: updatedItem },
        '已更新小狗手记'
      );
      return;
    }

    const newItem = {
      id: `dog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: cleanDate,
      title: cleanTitle,
      content: cleanContent,
      createdAt: nowStamp,
      updatedAt: nowStamp,
    };

    const nextList = [newItem, ...entries];
    setEntries(nextList);
    setSelectedId(newItem.id);
    resetForm();
    await postJournalMutation(
      { action: 'upsert', entry: newItem },
      '已写进小狗手记'
    );
  }

  async function handleDeleteEntry(id) {
    if (!id) return;
    const nextList = entries.filter((item) => item.id !== id);
    setEntries(nextList);
    if (selectedId === id) {
      setSelectedId(nextList[0]?.id || null);
    }
    if (editingId === id) {
      resetForm();
    }
    await postJournalMutation({ action: 'delete', id }, '已删除该条手记');
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 460,
        background: '#fff9fb',
      }}
    >
      {/* 顶部栏 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '12px 14px',
          borderBottom: '1px solid #fce4ec',
          background: '#fff9fb',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              style={{
                padding: '5px 10px',
                fontSize: 12,
                fontWeight: 600,
                borderRadius: 999,
                border: '1px solid #f0cedb',
                background: '#ffffff',
                color: '#be185d',
                cursor: 'pointer',
              }}
            >
              ← 桌面
            </button>
          )}
          <h2
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 600,
              color: '#3b232c',
            }}
          >
            小狗手记 ^&gt;⸝⸝⸝⸝&lt;^
          </h2>
        </div>

        <button
          type="button"
          onClick={resetForm}
          style={{
            padding: '6px 12px',
            fontSize: 12,
            fontWeight: 600,
            borderRadius: 999,
            border: '1px solid #f0cedb',
            background: '#fff0f5',
            color: '#be185d',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {editingId ? '新建一条' : '清空草稿'}
        </button>
      </div>

      {/* 轻量说明 */}
      <div
        style={{
          padding: '6px 14px',
          fontSize: 11.5,
          color: '#7d5966',
          background: '#fff6f9',
          borderBottom: '1px solid #fce4ec',
        }}
      >
        自留手记（共 {entries.length} 条）· 同步后端不常驻上下文，稳稳命中缓存
      </div>

      {statusMsg && (
        <div
          style={{
            padding: '8px 14px',
            fontSize: 12,
            color: '#9d174d',
            background: '#fff0f5',
            borderBottom: '1px solid #fce4ec',
          }}
        >
          {statusMsg}
        </div>
      )}

      {/* 主体内容区 */}
      <div
        style={{
          flex: 1,
          padding: '16px 14px',
          background: 'linear-gradient(180deg, #fff7fa 0%, #fce8ef 100%)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          overflowY: 'auto',
        }}
      >
        {/* 写手记 / 编辑卡片 */}
        <form
          onSubmit={handleSaveEntry}
          style={{
            background: '#ffffff',
            borderRadius: 18,
            padding: 14,
            border: '1px solid #f5d5e2',
            boxShadow: '0 6px 18px rgba(219, 112, 147, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="text"
              value={dateDraft}
              onChange={(e) => setDateDraft(e.target.value)}
              placeholder="日期（如 2026-12-01）"
              style={{
                width: 136,
                padding: '7px 10px',
                fontSize: 12.5,
                borderRadius: 10,
                border: '1px solid #f0cedb',
                background: '#fffdfd',
                color: '#2d1e24',
                outline: 'none',
              }}
            />
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              placeholder="手记标题（可不填）…"
              style={{
                flex: '1 1 160px',
                minWidth: 0,
                padding: '7px 11px',
                fontSize: 13,
                borderRadius: 10,
                border: '1px solid #f0cedb',
                background: '#fffdfd',
                color: '#2d1e24',
                outline: 'none',
              }}
            />
          </div>

          <textarea
            rows={4}
            value={contentDraft}
            onChange={(e) => setContentDraft(e.target.value)}
            placeholder="偶尔想写点什么的时候，写在这里就好…"
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: '9px 11px',
              fontSize: 14,
              lineHeight: 1.65,
              borderRadius: 12,
              border: '1px solid #f0cedb',
              background: '#fffdfd',
              color: '#2d1e24',
              outline: 'none',
              resize: 'vertical',
            }}
          />

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 8,
              marginTop: 2,
            }}
          >
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                style={{
                  padding: '7px 12px',
                  fontSize: 12.5,
                  borderRadius: 10,
                  border: '1px solid #f0cedb',
                  background: '#ffffff',
                  color: '#6e4d59',
                  cursor: 'pointer',
                }}
              >
                取消编辑
              </button>
            )}
            <button
              type="submit"
              disabled={!contentDraft.trim()}
              style={{
                padding: '7px 16px',
                fontSize: 13,
                fontWeight: 600,
                borderRadius: 10,
                border: 'none',
                background: contentDraft.trim() ? '#e57399' : '#f5c6d6',
                color: '#ffffff',
                cursor: contentDraft.trim() ? 'pointer' : 'not-allowed',
              }}
            >
              {editingId ? '保存修改' : '记进手记'}
            </button>
          </div>
        </form>

        {/* 已存手记切换条 */}
        {entries.length > 0 && (
          <div
            style={{
              display: 'flex',
              gap: 6,
              overflowX: 'auto',
              paddingBottom: 2,
            }}
          >
            {entries.map((item) => {
              const active = activeEntry?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  style={{
                    padding: '5px 11px',
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    borderRadius: 999,
                    border: active ? '1px solid #e57399' : '1px solid #f0cedb',
                    background: active ? '#ffe8f0' : '#ffffff',
                    color: active ? '#be185d' : '#6e4d59',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {item.date || '无日期'} · {item.title || '无标题'}
                </button>
              );
            })}
          </div>
        )}

        {/* 当前选中的手记阅读卡片 */}
        {activeEntry ? (
          <article
            style={{
              background: '#ffffff',
              borderRadius: 18,
              padding: 16,
              border: '1px solid #f5d5e2',
              boxShadow: '0 6px 18px rgba(219, 112, 147, 0.08)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 8,
                fontSize: 12,
                color: '#9a7b86',
              }}
            >
              <span>
                {activeEntry.date || '无日期'}
                {activeEntry.updatedAt ? ` · ${activeEntry.updatedAt}` : ''}
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => startEdit(activeEntry)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#be185d',
                    fontSize: 12,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  编辑
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteEntry(activeEntry.id)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#b07b8e',
                    fontSize: 12,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  删除
                </button>
              </div>
            </div>

            <h3
              style={{
                margin: '0 0 10px',
                fontSize: 16.5,
                fontWeight: 600,
                color: '#3b232c',
              }}
            >
              {activeEntry.title || '无标题'}
            </h3>

            <div
              style={{
                fontSize: 14.5,
                lineHeight: 1.75,
                color: '#2d1e24',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {activeEntry.content}
            </div>
          </article>
        ) : (
          <div
            style={{
              padding: '28px 16px',
              textAlign: 'center',
              color: '#8c6a76',
              fontSize: 13,
              background: 'rgba(255, 255, 255, 0.72)',
              borderRadius: 18,
              border: '1px dashed #f0cedb',
            }}
          >
            小狗手记还是空的，想写的时候随便写几句就行。
          </div>
        )}
      </div>
    </div>
  );
}
