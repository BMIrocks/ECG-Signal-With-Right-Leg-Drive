import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import ECGWaveform from '../components/ECGWaveform';
import HeartRateDisplay from '../components/HeartRateDisplay';
import { useECGStream } from '../hooks/useECGStream';

function PatientCard({ patient, token, onSelect, selected }) {
  const { samples, connected, leadOff } = useECGStream(
    selected ? patient._id : null,
    token
  );

  return (
    <div
      className={`patient-card ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(patient._id)}
    >
      <div className="patient-header">
        <div className="patient-avatar">{patient.name[0]}</div>
        <div>
          <div className="patient-name">{patient.name}</div>
          <div className="patient-email">{patient.email}</div>
        </div>
        <div className={`status-dot ${connected ? 'online' : 'offline'}`} />
      </div>
      {selected && (
        <>
          <HeartRateDisplay samples={samples} compact />
          <div className="patient-ecg-preview">
            <ECGWaveform samples={samples} connected={connected} leadOff={leadOff} height={130} />
          </div>
        </>
      )}
    </div>
  );
}

export default function DoctorDashboard() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const [patients,  setPatients]  = useState([]);
  const [selected,  setSelected]  = useState(null);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    api.get('/patients')
      .then(r => { setPatients(r.data.patients); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const activePatient = patients.find(p => p._id === selected);
  const { samples, connected, leadOff } = useECGStream(selected, token);

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="pulse-dot" />
          CardioStream
        </div>
        <div className="sidebar-user">
          <div className="user-role">DR.</div>
          <div className="user-name">{user?.name}</div>
          <div className="user-specialty">{user?.specialty}</div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-label">PATIENTS</div>
          {loading ? (
            <div className="loading-text">Loading…</div>
          ) : patients.length === 0 ? (
            <div className="empty-text">No patients assigned yet.</div>
          ) : (
            patients.map(p => (
              <button
                key={p._id}
                className={`nav-patient ${selected === p._id ? 'active' : ''}`}
                onClick={() => setSelected(p._id === selected ? null : p._id)}
              >
                <span className="nav-avatar">{p.name[0]}</span>
                {p.name}
              </button>
            ))
          )}
        </nav>
        <button className="btn-logout" onClick={logout}>Sign out</button>
      </aside>

      {/* Main */}
      <main className="dashboard-main">
        <header className="dash-header">
          <div>
            <h1>ECG Monitor</h1>
            <span className="dash-subtitle">
              {activePatient ? `Viewing: ${activePatient.name}` : 'Select a patient'}
            </span>
          </div>
          <div className="header-stats">
            <div className="stat-chip">{patients.length} patients</div>
            {selected && (
              <div className={`stat-chip ${connected ? 'chip-green' : 'chip-red'}`}>
                {connected ? '● Live' : '○ Offline'}
              </div>
            )}
          </div>
        </header>

        {selected ? (
          <>
            <div className="doctor-ecg-hr-row">
              <div className="ecg-card ecg-card-wide">
                <div className="ecg-card-header">
                  <span>Lead II — Real-time ECG</span>
                  <span className="ecg-rate">250 Hz</span>
                </div>
                <ECGWaveform samples={samples} connected={connected} leadOff={leadOff} height={260} />
              </div>

              <HeartRateDisplay samples={samples} />
            </div>

            <div className="info-grid">
              <div className="info-chip">
                <div className="chip-label">Patient ID</div>
                <div className="chip-value mono">{selected.slice(-8)}</div>
              </div>
              <div className="info-chip">
                <div className="chip-label">Sample rate</div>
                <div className="chip-value">250 Hz</div>
              </div>
              <div className="info-chip">
                <div className="chip-label">Buffer</div>
                <div className="chip-value">{samples.length} pts</div>
              </div>
              <div className="info-chip">
                <div className="chip-label">Lead off</div>
                <div className={`chip-value ${leadOff ? 'warn' : ''}`}>{leadOff ? 'YES' : 'No'}</div>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">♡</div>
            <p>Select a patient from the sidebar to view their live ECG.</p>
          </div>
        )}
      </main>
    </div>
  );
}
