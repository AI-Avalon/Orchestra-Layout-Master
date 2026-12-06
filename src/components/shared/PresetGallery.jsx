import React, { useMemo } from 'react';
import { Music, Users } from 'lucide-react';
import { PRESETS } from '../../constants/presets';

const CATEGORIES = [
  { id: 'all', label: 'すべて' },
  { id: '小編成', label: '小編成' },
  { id: '大編成', label: '大編成' },
];

export function PresetGallery({
  mobile = false,
  category = 'all',
  onCategoryChange,
  onSelectPreset,
}) {
  const filteredPresets = useMemo(() => {
    if (category === 'all') return PRESETS;
    return PRESETS.filter((preset) => preset.category === category);
  }, [category]);

  return (
    <>
      <div
        className={`preset-category-tabs${mobile ? ' mobile' : ''}`}
        role="tablist"
        aria-label="編成カテゴリ"
      >
        {CATEGORIES.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={category === tab.id}
            className={category === tab.id ? 'active' : ''}
            onClick={() => onCategoryChange?.(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="preset-gallery">
        {filteredPresets.map((preset) => {
          const isLarge = preset.category === '大編成';
          return (
            <button
              key={preset.id}
              type="button"
              className="preset-card"
              onClick={() => onSelectPreset?.(preset.id)}
            >
              <span className="preset-icon" aria-hidden="true">
                {isLarge ? (
                  <Users size={18} strokeWidth={1.6} />
                ) : (
                  <Music size={18} strokeWidth={1.6} />
                )}
              </span>
              <span className="preset-info">
                <span className="preset-name">{preset.name}</span>
                <span className="preset-desc">{preset.desc}</span>
                <span className="preset-people">{preset.people}</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}
