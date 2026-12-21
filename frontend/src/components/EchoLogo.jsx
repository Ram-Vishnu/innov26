import { Link } from 'react-router-dom';

export default function EchoLogo({ to = '/', size = 'md' }) {
  const iconSize = size === 'sm' ? 28 : 34;

  return (
    <Link to={to} className="echo-brand" aria-label="ECHO Home">
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Outer left and right sound waves */}
        <path
          d="M8.5 10.5C5.2 14.5 5.2 21.5 8.5 25.5"
          stroke="#136F63"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M27.5 10.5C30.8 14.5 30.8 21.5 27.5 25.5"
          stroke="#136F63"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Inner sound waves */}
        <path
          d="M12.5 13.5C10.5 16 10.5 20 12.5 22.5"
          stroke="#0F3D3E"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M23.5 13.5C25.5 16 25.5 20 23.5 22.5"
          stroke="#0F3D3E"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Center Coral resonance node */}
        <circle cx="18" cy="18" r="3.4" fill="#F27059" />
      </svg>
      <span className="echo-brand-text">ECHO</span>
    </Link>
  );
}
