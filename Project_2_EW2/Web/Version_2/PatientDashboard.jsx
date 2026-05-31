import { useAuth } from '../context/AuthContext';
import { useECGStream } from '../hooks/useECGStream';
import ECGWaveform from '../components/ECGWaveform';
import HeartRateDisplay from '../components/HeartRateDisplay';

export default function PatientDashboard() {
  const { user, token, logout } = useAuth();
  const { samples, connected, leadOff } = useECGStream(user?._id, token);

  return (
    <div className="patient-layout">
      <header className="patient-header-bar">
        <div className="header-brand">
          <span className="pulse-dot" />
          CardioStream
        </div>
        <div className="header-right">
          <span className="patient-name-badge">{user?.name}</span>
          <button className="btn-logout-sm" onClick={logout}>Sign out</button>
        </div>
      </header>

      <div className="patient-content">
        <div className={`connection-banner ${connected ? 'banner-green' : 'banner-red'}`}>
          {connected
            ? '● Device connected — streaming live ECG'
            : '○ Device offline — connect your ECG sensor'}
        </div>

        {/* ECG waveform + HR panel side by side */}
        <div className="patient-ecg-hr-row">
          <div className="ecg-card ecg-card-wide">
            <div className="ecg-card-header">
              <span>Your ECG — Lead II</span>
              <span className="ecg-rate">250 Hz</span>
            </div>
            <ECGWaveform
              samples={samples}
              connected={connected}
              leadOff={leadOff}
              height={260}
            />
          </div>

          <HeartRateDisplay samples={samples} />
        </div>

        {/* Secondary vitals strip */}
        <div className="vitals-row">
          <div className="vital-card">
            <div className="vital-label">Lead Status</div>
            <div className={`vital-value ${leadOff ? 'warn' : 'ok'}`}>
              {leadOff ? 'Off' : 'On'}
            </div>
            <div className="vital-unit">Lead II</div>
          </div>
          <div className="vital-card">
            <div className="vital-label">Samples buffered</div>
            <div className="vital-value">{samples.length}</div>
            <div className="vital-unit">@ 250 Hz</div>
          </div>
          <div className="vital-card">
            <div className="vital-label">Stream</div>
            <div className={`vital-value ${connected ? 'ok' : 'warn'}`}>
              {connected ? 'Live' : 'Off'}
            </div>
            <div className="vital-unit">WiFi → MQTT</div>
          </div>
        </div>

        {user?.assignedDoctor && (
          <div className="doctor-info">
            <span>🩺</span>
            Monitored by{' '}
            <strong>{user.assignedDoctor?.name || 'your doctor'}</strong>
          </div>
        )}
      </div>
    </div>
  );
}
