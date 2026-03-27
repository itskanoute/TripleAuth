import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FormCard from '../components/FormCard';
import { api, getErrorMessage } from '../services/api';
import { KEYS, getItem, clearAuth } from '../services/authStorage';

function lineKey(row, i) {
  return `${row.timestamp ?? 't'}-${i}-${row.message?.slice(0, 8) ?? ''}`;
}

export default function DashboardPage() {
  const goto = useNavigate();
  const jwt = getItem(KEYS.accessToken);
  const [rows, rowsSet] = useState([]);
  const [stats, statsSet] = useState({ totalLinesInFile: 0, limit: 150 });
  const [err, errSet] = useState('');
  const [busy, busySet] = useState(true);
  const [tick, tickSet] = useState(true);

  useEffect(() => {
    if (!jwt) {
      goto('/login');
      return;
    }

    let off = false;

    const pull = async () => {
      busySet(true);
      errSet('');
      try {
        const { data } = await api.get('/logs', {
          params: { limit: 200 },
          headers: { Authorization: `Bearer ${jwt}` },
        });
        if (off) return;
        rowsSet(data.entries ?? []);
        statsSet({
          totalLinesInFile: data.totalLinesInFile ?? 0,
          limit: data.limit ?? 200,
        });
      } catch (e) {
        if (!off) errSet(getErrorMessage(e));
      } finally {
        if (!off) busySet(false);
      }
    };

    pull();

    return () => {
      off = true;
    };
  }, [jwt, goto]);

  useEffect(() => {
    if (!jwt || !tick) return undefined;

    const id = setInterval(async () => {
      try {
        const { data } = await api.get('/logs', {
          params: { limit: 200 },
          headers: { Authorization: `Bearer ${jwt}` },
        });
        rowsSet(data.entries ?? []);
        statsSet({
          totalLinesInFile: data.totalLinesInFile ?? 0,
          limit: data.limit ?? 200,
        });
      } catch (e) {
        errSet(getErrorMessage(e));
      }
    }, 8000);

    return () => clearInterval(id);
  }, [jwt, tick]);

  const manualRefresh = () => {
    if (!jwt) return;
    busySet(true);
    errSet('');
    api
      .get('/logs', {
        params: { limit: 200 },
        headers: { Authorization: `Bearer ${jwt}` },
      })
      .then(({ data }) => {
        rowsSet(data.entries ?? []);
        statsSet({
          totalLinesInFile: data.totalLinesInFile ?? 0,
          limit: data.limit ?? 200,
        });
      })
      .catch((e) => errSet(getErrorMessage(e)))
      .finally(() => busySet(false));
  };

  if (!jwt) return null;

  return (
    <FormCard
      title="Journal des logs"
      subtitle="Extrait de app.log en JSON. Option auto toutes les 8s."
      footer={
        <div className="log-dashboard-actions">
          <label className="log-toggle">
            <input type="checkbox" checked={tick} onChange={(ev) => tickSet(ev.target.checked)} />
            auto
          </label>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={manualRefresh}>
            {busy ? '…' : 'Rafraîchir'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              clearAuth();
              goto('/login');
            }}
          >
            Déconnexion
          </button>
        </div>
      }
    >
      {err ? (
        <div className="alert alert-error" role="alert">
          {err} — <Link to="/login">Reconnexion</Link>
        </div>
      ) : null}

      <p className="log-meta">
        <span className="mono">logs/app.log</span> — {stats.totalLinesInFile} lignes, affichage max{' '}
        {stats.limit}
      </p>

      <div className="log-scroll" role="region" aria-label="journal">
        {busy && rows.length === 0 ? (
          <p className="alert alert-info">lecture…</p>
        ) : (
          <ul className="log-list">
            {rows.map((row, i) => (
              <li key={lineKey(row, i)} className={`log-line log-level-${row.level || 'info'}`}>
                <div className="log-line-head">
                  <span className="log-badge">{row.level ?? '—'}</span>
                  <span className="log-time">{row.timestamp ?? '—'}</span>
                </div>
                <div className="log-message">{row.message}</div>
                <div className="log-detail">
                  {row.ip ? <span>ip {row.ip}</span> : null}
                  {row.route ? <span className="log-route">{row.route}</span> : null}
                  {row.userAgent ? (
                    <span className="log-ua" title={row.userAgent}>
                      {row.userAgent.length > 80 ? row.userAgent.slice(0, 80) + '…' : row.userAgent}
                    </span>
                  ) : null}
                </div>
                {row.meta && Object.keys(row.meta).length ? (
                  <pre className="log-meta-json">{JSON.stringify(row.meta, null, 2)}</pre>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </FormCard>
  );
}
