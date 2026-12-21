import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ListChecks,
  Lock,
  Mic,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import './HeroIllustration.css';

export default function HeroIllustration() {
  return (
    <div className="hero-visual-wrapper" aria-label="ECHO Laptop and Mobile Preview">
      <div className="hero-visual-panel">
        <div className="device-stage">
          {/* Laptop Mockup: ECHO Web Dashboard */}
          <div className="laptop-mockup">
            <div className="laptop-bezel">
              <div className="laptop-camera-bar" aria-hidden="true">
                <span className="laptop-camera-dot" />
              </div>

              <div className="laptop-screen">
                {/* Mini Top Navbar */}
                <div className="mini-topbar">
                  <div className="mini-brand">
                    <span className="mini-brand-dot" aria-hidden="true" />
                    <span>ECHO</span>
                  </div>
                  <div className="mini-nav-pills" aria-hidden="true">
                    <span className="is-active">Dashboard</span>
                    <span>Meetings</span>
                    <span>Tasks</span>
                  </div>
                  <span className="mini-avatar" aria-hidden="true">
                    A
                  </span>
                </div>

                {/* Mini Dashboard Workspace */}
                <div className="mini-dash-body">
                  <div className="mini-dash-header">
                    <span className="mini-dash-title">Meeting Intelligence</span>
                    <span className="mini-dash-badge">AI Synced</span>
                  </div>

                  {/* Mini Stat Row */}
                  <div className="mini-stats-row">
                    <div className="mini-stat-box mini-stat-box--teal">
                      <div className="mini-stat-val">12</div>
                      <div className="mini-stat-lbl">Meetings</div>
                    </div>
                    <div className="mini-stat-box mini-stat-box--peach">
                      <div className="mini-stat-val">24</div>
                      <div className="mini-stat-lbl">Action Items</div>
                    </div>
                    <div className="mini-stat-box">
                      <div className="mini-stat-val">92%</div>
                      <div className="mini-stat-lbl">Verified</div>
                    </div>
                  </div>

                  {/* Mini Summary + Insights Grid */}
                  <div className="mini-content-grid">
                    <div className="mini-panel">
                      <div className="mini-panel-title">
                        <ListChecks size={11} />
                        <span>Task Extraction</span>
                      </div>
                      <div className="mini-task-item">
                        <div className="mini-task-left">
                          <CheckCircle2 size={10} color="#136F63" />
                          <span>Jira API webhook sync</span>
                        </div>
                        <span className="mini-task-tag">Rohan</span>
                      </div>
                      <div className="mini-task-item">
                        <div className="mini-task-left">
                          <CheckCircle2 size={10} color="#136F63" />
                          <span>Calendar deadline alert</span>
                        </div>
                        <span className="mini-task-tag">Kabir</span>
                      </div>
                    </div>

                    <div className="mini-panel">
                      <div className="mini-panel-title">
                        <BarChart3 size={11} />
                        <span>Insights</span>
                      </div>
                      <div className="mini-bars" aria-hidden="true">
                        <span className="mini-bar" style={{ height: '42%' }} />
                        <span className="mini-bar" style={{ height: '70%' }} />
                        <span className="mini-bar" style={{ height: '56%' }} />
                        <span className="mini-bar is-coral" style={{ height: '94%' }} />
                        <span className="mini-bar" style={{ height: '64%' }} />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="laptop-base" aria-hidden="true">
              <div className="laptop-notch" />
            </div>
          </div>

          {/* Mobile Mockup: ECHO Mobile Companion */}
          <div className="mobile-mockup" aria-label="ECHO Mobile App Preview">
            <div className="mobile-screen">
              <div className="mobile-notch" aria-hidden="true" />

              <div className="mobile-header">
                <span className="mobile-header-brand">
                  <Sparkles size={11} />
                  ECHO
                </span>
                <span className="mobile-live-pill">
                  <span className="mobile-live-dot" aria-hidden="true" />
                  Live
                </span>
              </div>

              <div className="mobile-body">
                {/* Meeting Recording Icon + Waveform */}
                <div className="mobile-rec-card">
                  <div className="mobile-mic-btn" aria-hidden="true">
                    <Mic size={13} />
                  </div>
                  <div className="mobile-wave" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                </div>

                {/* Meeting Summary Card */}
                <div className="mobile-summary-card">
                  <div className="mobile-card-lbl">AI Summary</div>
                  <div className="mobile-card-text">
                    Sprint priorities aligned · 3 tasks extracted &amp; verified
                  </div>
                </div>

                {/* Sync Pill */}
                <div className="mobile-sync-pill">
                  <Calendar size={11} />
                  <span>Jira &amp; Calendar Synced</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Privacy & Security Indicator */}
        <div className="panel-footer-strip">
          <div className="panel-footer-left">
            <ShieldCheck size={16} color="#136F63" />
            <span>Private, evidence-verified sync across Web &amp; Mobile</span>
          </div>
          <span className="panel-footer-tag">
            <Lock size={11} style={{ marginRight: '4px', verticalAlign: '-1px' }} />
            256-bit Encrypted
          </span>
        </div>
      </div>
    </div>
  );
}
