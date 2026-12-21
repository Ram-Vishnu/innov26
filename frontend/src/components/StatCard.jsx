export default function StatCard({ title, value, subtitle, icon: Icon, variant = 'teal' }) {
  return (
    <div className={`stat-card stat-card--${variant}`}>
      <div className="stat-card-top">
        <span className="stat-card-icon" aria-hidden="true">
          <Icon size={20} />
        </span>
        <span className="stat-card-value">{value}</span>
      </div>
      <div className="stat-card-title">{title}</div>
      {subtitle && <div className="stat-card-sub">{subtitle}</div>}
    </div>
  );
}
