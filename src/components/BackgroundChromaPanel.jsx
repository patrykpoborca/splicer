import { useCallback } from 'react'

function BackgroundChromaPanel({
  bgChromaKey, onUpdateBgChromaKey, hasImage,
  activeTool, setActiveTool, eyedropperTarget, setEyedropperTarget,
}) {
  const handleToggle = useCallback((enabled) => {
    if (enabled) {
      onUpdateBgChromaKey({ color: '#00ff00', tolerance: 30 })
    } else {
      onUpdateBgChromaKey(null)
    }
  }, [onUpdateBgChromaKey])

  const handleColorChange = useCallback((color) => {
    onUpdateBgChromaKey({ ...bgChromaKey, color })
  }, [bgChromaKey, onUpdateBgChromaKey])

  const handleToleranceChange = useCallback((tolerance) => {
    onUpdateBgChromaKey({ ...bgChromaKey, tolerance })
  }, [bgChromaKey, onUpdateBgChromaKey])

  const isEyedropperActiveForBg = activeTool === 'eyedropper' && eyedropperTarget === 'background'

  const handleSampleClick = useCallback(() => {
    if (isEyedropperActiveForBg) {
      setActiveTool('regionSquare')
    } else {
      setEyedropperTarget('background')
      setActiveTool('eyedropper')
    }
  }, [isEyedropperActiveForBg, setActiveTool, setEyedropperTarget])

  if (!hasImage) return null

  return (
    <div className="bg-chroma-panel">
      <div className="bg-chroma-header">Background Color-to-Alpha</div>
      <label className="region-panel-toggle">
        <input
          type="checkbox"
          checked={!!bgChromaKey}
          onChange={(e) => handleToggle(e.target.checked)}
        />
        Enable
      </label>
      {bgChromaKey && (
        <div className="chroma-controls">
          <div className="chroma-color-row">
            <input
              type="color"
              value={bgChromaKey.color}
              onChange={(e) => handleColorChange(e.target.value)}
            />
            <input
              type="text"
              className="chroma-hex-input"
              value={bgChromaKey.color}
              onChange={(e) => {
                const v = e.target.value
                if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                  handleColorChange(v)
                }
              }}
            />
          </div>
          <button
            className={`region-panel-btn sample-btn ${isEyedropperActiveForBg ? 'active' : ''}`}
            onClick={handleSampleClick}
          >
            {isEyedropperActiveForBg ? 'Click image to sample...' : 'Sample from Image'}
          </button>
          <div className="chroma-tolerance-row">
            <label>Threshold: {bgChromaKey.tolerance}</label>
            <input
              type="range"
              min="0"
              max="100"
              value={bgChromaKey.tolerance}
              onChange={(e) => handleToleranceChange(Number(e.target.value))}
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default BackgroundChromaPanel
