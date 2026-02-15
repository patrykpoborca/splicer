function Toolbar({
  activeTool, setActiveTool, onClear, onExport, onExportImage,
  onLoadImage, hasImage, annotationCount, hasSwappedRegions,
  onSaveProject, onLoadProject,
}) {
  return (
    <div className="toolbar">
      <span className="toolbar-title">Image Annotator</span>

      <div className="toolbar-divider" />

      <button onClick={onLoadImage}>Load Image</button>

      <div className="toolbar-divider" />

      <button onClick={onLoadProject}>Load Project</button>
      <button onClick={onSaveProject} disabled={!hasImage}>Save Project</button>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className={activeTool === 'regionSquare' ? 'active' : ''}
          onClick={() => setActiveTool('regionSquare')}
        >
          <RegionSquareIcon /> Region Square
        </button>
        <button
          className={activeTool === 'regionCircle' ? 'active' : ''}
          onClick={() => setActiveTool('regionCircle')}
        >
          <RegionCircleIcon /> Region Circle
        </button>
        <button
          className={activeTool === 'overlay' ? 'active' : ''}
          onClick={() => setActiveTool('overlay')}
        >
          <OverlayIcon /> Overlay
        </button>
      </div>

      <div className="toolbar-divider" />

      <div className="toolbar-group">
        <button
          className={activeTool === 'point' ? 'active' : ''}
          onClick={() => setActiveTool('point')}
        >
          <PointIcon /> Point
        </button>
        <button
          className={activeTool === 'box' ? 'active' : ''}
          onClick={() => setActiveTool('box')}
        >
          <BoxIcon /> Box
        </button>
      </div>

      <div className="toolbar-divider" />

      <button
        className={activeTool === 'eyedropper' ? 'active' : ''}
        onClick={() => setActiveTool('eyedropper')}
      >
        <EyedropperIcon /> Sample Color
      </button>

      <div className="toolbar-divider" />

      <button
        onClick={onExportImage}
        disabled={!hasImage || !hasSwappedRegions}
      >
        Export Image
      </button>

      <button
        onClick={onExport}
        disabled={!hasImage || annotationCount === 0}
      >
        Export JSON
      </button>

      <button
        className="danger"
        onClick={onClear}
        disabled={annotationCount === 0}
      >
        Clear All
      </button>
    </div>
  )
}

function PointIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="4" fill="currentColor" opacity="0.3" />
      <circle cx="7" cy="7" r="2.5" fill="currentColor" />
    </svg>
  )
}

function BoxIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="2" y="2" width="10" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.15" />
    </svg>
  )
}

function EyedropperIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <path d="M10.5 1.5L12.5 3.5L10 6L8 4L10.5 1.5Z" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.15" />
      <path d="M8 4L4 8L3 11L6 10L10 6" stroke="currentColor" strokeWidth="1.2" />
      <path d="M3 11L2 12" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function OverlayIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="1" y="1" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.1" />
      <rect x="5" y="5" width="8" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" fill="currentColor" fillOpacity="0.25" />
    </svg>
  )
}

function RegionSquareIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <rect x="2" y="2" width="10" height="10" rx="1" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" fill="currentColor" fillOpacity="0.1" />
    </svg>
  )
}

function RegionCircleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" fill="currentColor" fillOpacity="0.1" />
    </svg>
  )
}

export default Toolbar
