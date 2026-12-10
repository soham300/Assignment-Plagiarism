const MODES = [
  { id: 'database', label: 'UserFile vs Database', icon: '#i-book' },
  { id: 'student', label: 'Student vs Student', icon: '#i-users' },
  { id: 'reference', label: 'Teacher vs Student', icon: 'book' },
];

export default function ModeSelector({ mode, onChange }) {
  return (
    <div className="mode-bar">
      <h2>Analyze Assignment</h2>
      <div className="mode-cards" role="radiogroup" aria-label="Comparison mode">
        {MODES.map((item) => {
          const selected = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`mode-card${selected ? ' selected' : ''}`}
              data-mode={item.id}
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(item.id)}
            >
              <span className="m-icon">
                <svg className="ic">
                  <use href={item.icon} />
                </svg>
              </span>
              <span>{item.label}</span>
              <span className="m-radio" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

