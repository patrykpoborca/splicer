import { useRef, useState, useCallback, useEffect } from 'react'
import { cropRegion } from '../utils/regionExport'
import { applyChromaKey } from '../utils/chromaKey'
import SwapCropOverlay from './SwapCropOverlay'

function RegionPanel({ region, baseImage, onUpdateRegion, activeTool, setActiveTool, eyedropperTarget, setEyedropperTarget }) {
  const fileInputRef = useRef(null)
  const [showCropOverlay, setShowCropOverlay] = useState(false)
  const [pendingSwapImage, setPendingSwapImage] = useState(null)
  const autoOpenedRef = useRef(null)

  // Auto-open file picker for new overlay regions
  useEffect(() => {
    if (region.overlay && !region.swapImage && autoOpenedRef.current !== region.id) {
      autoOpenedRef.current = region.id
      // Small delay so the panel renders first
      const t = setTimeout(() => fileInputRef.current?.click(), 100)
      return () => clearTimeout(t)
    }
  }, [region.id, region.overlay, region.swapImage])

  const handleDownload = useCallback(() => {
    if (!baseImage || !region) return
    cropRegion(baseImage, region)
  }, [baseImage, region])

  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file || !file.type.startsWith('image/')) return
    const img = new Image()
    img.onload = () => {
      // Overlays always use full image (user already defined placement area)
      if (region.overlay) {
        onUpdateRegion(region.id, {
          swapImage: img,
          swapCrop: null,
          processedCanvas: null,
        })
        return
      }
      // Check if dimensions differ significantly from region
      const wRatio = img.naturalWidth / region.width
      const hRatio = img.naturalHeight / region.height
      if (Math.abs(wRatio - hRatio) > 0.3 || wRatio > 2 || hRatio > 2) {
        // Show crop overlay
        setPendingSwapImage(img)
        setShowCropOverlay(true)
      } else {
        // Use full image directly
        onUpdateRegion(region.id, {
          swapImage: img,
          swapCrop: null,
          processedCanvas: null,
        })
      }
    }
    img.src = URL.createObjectURL(file)
    // Reset input so same file can be re-selected
    e.target.value = ''
  }, [region, onUpdateRegion])

  const handleCropApply = useCallback((cropRect) => {
    if (!pendingSwapImage) return
    onUpdateRegion(region.id, {
      swapImage: pendingSwapImage,
      swapCrop: cropRect,
      processedCanvas: null,
    })
    setShowCropOverlay(false)
    setPendingSwapImage(null)
  }, [pendingSwapImage, region, onUpdateRegion])

  const handleUseFullImage = useCallback(() => {
    if (!pendingSwapImage) return
    onUpdateRegion(region.id, {
      swapImage: pendingSwapImage,
      swapCrop: null,
      processedCanvas: null,
    })
    setShowCropOverlay(false)
    setPendingSwapImage(null)
  }, [pendingSwapImage, region, onUpdateRegion])

  const handleCropCancel = useCallback(() => {
    setShowCropOverlay(false)
    setPendingSwapImage(null)
  }, [])

  const handleRemoveSwap = useCallback(() => {
    onUpdateRegion(region.id, {
      swapImage: null,
      swapCrop: null,
      chromaKey: null,
      processedCanvas: null,
    })
  }, [region, onUpdateRegion])

  const handleReCrop = useCallback(() => {
    if (!region.swapImage) return
    setPendingSwapImage(region.swapImage)
    setShowCropOverlay(true)
  }, [region])

  const handleToggleChromaKey = useCallback((enabled) => {
    if (enabled) {
      const ck = { color: '#00ff00', tolerance: 30 }
      // Immediately process
      const processed = buildProcessedCanvas(region.swapImage, region.swapCrop, ck)
      onUpdateRegion(region.id, {
        chromaKey: ck,
        processedCanvas: processed,
      })
    } else {
      onUpdateRegion(region.id, {
        chromaKey: null,
        processedCanvas: null,
      })
    }
  }, [region, onUpdateRegion])

  const handleChromaColorChange = useCallback((color) => {
    const ck = { ...region.chromaKey, color }
    const processed = buildProcessedCanvas(region.swapImage, region.swapCrop, ck)
    onUpdateRegion(region.id, {
      chromaKey: ck,
      processedCanvas: processed,
    })
  }, [region, onUpdateRegion])

  const handleChromaToleranceChange = useCallback((tolerance) => {
    const ck = { ...region.chromaKey, tolerance }
    const processed = buildProcessedCanvas(region.swapImage, region.swapCrop, ck)
    onUpdateRegion(region.id, {
      chromaKey: ck,
      processedCanvas: processed,
    })
  }, [region, onUpdateRegion])

  if (!region) return null

  return (
    <div className="region-panel">
      <div className="region-panel-header">
        {region.type === 'square' ? '▢' : '○'} {region.label || region.id}
      </div>

      {/* Layer toggle */}
      <div className="region-panel-section">
        <div className="region-panel-section-title">Layer</div>
        <div className="layer-toggle">
          <button
            className={`layer-toggle-btn ${region.layer === 'behind' ? 'active' : ''}`}
            onClick={() => onUpdateRegion(region.id, { layer: 'behind' })}
          >
            Behind
          </button>
          <button
            className={`layer-toggle-btn ${region.layer !== 'behind' ? 'active' : ''}`}
            onClick={() => onUpdateRegion(region.id, { layer: 'front' })}
          >
            Front
          </button>
        </div>
      </div>

      {/* Punch Through toggle */}
      <div className="region-panel-section">
        <label className="region-panel-toggle">
          <input
            type="checkbox"
            checked={!!region.punchThrough}
            onChange={(e) => onUpdateRegion(region.id, { punchThrough: e.target.checked })}
          />
          Punch Through Background
        </label>
      </div>

      {/* Download section */}
      <div className="region-panel-section">
        <div className="region-panel-section-title">Download</div>
        <button className="region-panel-btn" onClick={handleDownload} disabled={!baseImage}>
          Download Region
        </button>
      </div>

      {/* Upload section */}
      <div className="region-panel-section">
        <div className="region-panel-section-title">Upload Replacement</div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          style={{ display: 'none' }}
        />
        <button
          className="region-panel-btn"
          onClick={() => fileInputRef.current?.click()}
        >
          Upload Replacement
        </button>
      </div>

      {/* Chroma Key section — only shown when swap exists */}
      {region.swapImage && (
        <>
          <div className="region-panel-section">
            <div className="region-panel-section-title">Chroma Key (Color-to-Alpha)</div>
            <label className="region-panel-toggle">
              <input
                type="checkbox"
                checked={!!region.chromaKey}
                onChange={(e) => handleToggleChromaKey(e.target.checked)}
              />
              Enable Color-to-Alpha
            </label>
            {region.chromaKey && (
              <div className="chroma-controls">
                <div className="chroma-color-row">
                  <input
                    type="color"
                    value={region.chromaKey.color}
                    onChange={(e) => handleChromaColorChange(e.target.value)}
                  />
                  <input
                    type="text"
                    className="chroma-hex-input"
                    value={region.chromaKey.color}
                    onChange={(e) => {
                      const v = e.target.value
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                        handleChromaColorChange(v)
                      }
                    }}
                  />
                </div>
                <button
                  className={`region-panel-btn sample-btn ${activeTool === 'eyedropper' && eyedropperTarget === 'region' ? 'active' : ''}`}
                  onClick={() => {
                    if (activeTool === 'eyedropper' && eyedropperTarget === 'region') {
                      setActiveTool('regionSquare')
                    } else {
                      setEyedropperTarget('region')
                      setActiveTool('eyedropper')
                    }
                  }}
                >
                  {activeTool === 'eyedropper' && eyedropperTarget === 'region' ? 'Click image to sample...' : 'Sample from Image'}
                </button>
                <div className="chroma-tolerance-row">
                  <label>Threshold: {region.chromaKey.tolerance}</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={region.chromaKey.tolerance}
                    onChange={(e) => handleChromaToleranceChange(Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="region-panel-section">
            <div className="region-panel-actions">
              <button className="region-panel-btn danger" onClick={handleRemoveSwap}>
                Remove Swap
              </button>
              <button className="region-panel-btn" onClick={handleReCrop}>
                Re-crop
              </button>
            </div>
          </div>
        </>
      )}

      {showCropOverlay && pendingSwapImage && (
        <SwapCropOverlay
          image={pendingSwapImage}
          onApplyCrop={handleCropApply}
          onUseFullImage={handleUseFullImage}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  )
}

/**
 * Build a processed canvas from swap image + optional crop + chroma key settings.
 */
function buildProcessedCanvas(swapImage, swapCrop, chromaKey) {
  if (!swapImage || !chromaKey) return null

  // Draw the swap image (with optional crop) onto a temp canvas
  let sw, sh
  if (swapCrop) {
    sw = swapCrop.w
    sh = swapCrop.h
  } else {
    sw = swapImage.naturalWidth
    sh = swapImage.naturalHeight
  }

  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = sw
  tempCanvas.height = sh
  const ctx = tempCanvas.getContext('2d')

  if (swapCrop) {
    ctx.drawImage(swapImage, swapCrop.x, swapCrop.y, swapCrop.w, swapCrop.h, 0, 0, sw, sh)
  } else {
    ctx.drawImage(swapImage, 0, 0)
  }

  return applyChromaKey(tempCanvas, chromaKey.color, chromaKey.tolerance)
}

export default RegionPanel
