function RegionList({ regions, selectedRegionId, onSelect, onDelete }) {
  return (
    <div className="region-list">
      {regions.length === 0 ? (
        <div className="sidebar-empty">
          Use Region Square or Region Circle tool to draw regions on the image
        </div>
      ) : (
        regions.map((r) => (
          <div
            key={r.id}
            className={`annotation-item ${selectedRegionId === r.id ? 'selected' : ''}`}
            onClick={() => onSelect(r.id)}
          >
            <div className={`annotation-icon ${r.overlay ? 'region-overlay' : `region-${r.type}`}`}>
              {r.overlay ? '⬚' : r.type === 'square' ? '▢' : '○'}
            </div>
            <div className="annotation-details">
              <div className="annotation-label">
                {r.label || '(unlabeled)'}
              </div>
              <div className="annotation-coords">
                {r.type === 'circle'
                  ? `center(${r.cx}, ${r.cy}) r=${r.radius}`
                  : `(${r.x}, ${r.y}) ${r.width}x${r.height}`}
              </div>
            </div>
            <div className="region-status-group">
              <span className={`region-status-dot ${r.punchThrough ? 'punch' : r.swapImage ? 'swapped' : 'empty'}`} />
              <span className="region-status-label">
                {r.punchThrough ? 'Punch' : r.swapImage ? 'Swapped' : 'Empty'}
                {r.layer === 'behind' ? ' / Behind' : ''}
              </span>
            </div>
            <button
              className="annotation-delete"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(r.id)
              }}
              title="Delete region"
            >
              ✕
            </button>
          </div>
        ))
      )}
    </div>
  )
}

export default RegionList
