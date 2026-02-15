import { useRef, useEffect, useState, useCallback } from 'react'

const POINT_COLORS = ['#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff', '#ff922b', '#cc5de8']
const BOX_COLORS = ['#4ecdc4', '#45b7d1', '#96ceb4', '#a29bfe', '#fd79a8', '#fdcb6e']

const REGION_COLOR_EMPTY = '#f7b731'
const REGION_COLOR_SWAPPED = '#20bf6b'
const REGION_COLOR_PUNCH = '#e84393'

function Canvas({
  image, imageInfo, annotations, activeTool, selectedId, onAddAnnotation,
  regions, selectedRegionId, onAddRegion, onColorSampled, processedBgCanvas,
}) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const imgRef = useRef(null)
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [dragging, setDragging] = useState(null)
  const [tooltip, setTooltip] = useState(null)
  const [labelInput, setLabelInput] = useState(null)
  const labelInputRef = useRef(null)

  // Fit image to container
  const fitImage = useCallback(() => {
    const container = containerRef.current
    const img = imgRef.current
    if (!container || !img) return
    const cw = container.clientWidth
    const ch = container.clientHeight
    const iw = img.naturalWidth
    const ih = img.naturalHeight
    const s = Math.min(cw / iw, ch / ih, 1)
    setScale(s)
    setOffset({
      x: (cw - iw * s) / 2,
      y: (ch - ih * s) / 2,
    })
  }, [])

  // Load image
  useEffect(() => {
    if (!image) {
      imgRef.current = null
      return
    }
    const img = new Image()
    img.onload = () => {
      imgRef.current = img
      fitImage()
    }
    img.src = image
  }, [image, fitImage])

  // Resize observer
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const ro = new ResizeObserver(() => fitImage())
    ro.observe(container)
    return () => ro.disconnect()
  }, [fitImage])

  // ═══════════════════════════════════════════════════
  // 6-STAGE RENDER PIPELINE
  // ═══════════════════════════════════════════════════
  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return
    const ctx = canvas.getContext('2d')
    const dpr = window.devicePixelRatio || 1
    canvas.width = container.clientWidth * dpr
    canvas.height = container.clientHeight * dpr
    canvas.style.width = container.clientWidth + 'px'
    canvas.style.height = container.clientHeight + 'px'
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    // ── STAGE 1: Clear ──
    ctx.clearRect(0, 0, container.clientWidth, container.clientHeight)

    // Helper: draw a swapped region onto the canvas
    const drawSwappedRegion = (region) => {
      if (!region.swapImage) return
      const rx = region.x * scale + offset.x
      const ry = region.y * scale + offset.y
      const rw = region.width * scale
      const rh = region.height * scale
      ctx.save()
      ctx.beginPath()
      if (region.type === 'circle') {
        ctx.arc(region.cx * scale + offset.x, region.cy * scale + offset.y, region.radius * scale, 0, Math.PI * 2)
      } else {
        ctx.rect(rx, ry, rw, rh)
      }
      ctx.closePath()
      ctx.clip()
      if (region.processedCanvas) {
        ctx.drawImage(region.processedCanvas, rx, ry, rw, rh)
      } else if (region.swapCrop) {
        const c = region.swapCrop
        ctx.drawImage(region.swapImage, c.x, c.y, c.w, c.h, rx, ry, rw, rh)
      } else {
        ctx.drawImage(region.swapImage, rx, ry, rw, rh)
      }
      ctx.restore()
    }

    const img = imgRef.current
    const iw = imageInfo ? imageInfo.width * scale : 0
    const ih = imageInfo ? imageInfo.height * scale : 0
    const cw = container.clientWidth
    const ch = container.clientHeight

    // ── STAGE 2: Draw behind-layer regions ──
    for (const region of regions) {
      if (region.layer !== 'behind') continue
      drawSwappedRegion(region)
    }

    // ── STAGE 3: Draw base image with punch-through holes ──
    if (img && imageInfo) {
      const punchRegions = regions.filter((r) => r.punchThrough)

      if (punchRegions.length > 0) {
        // Draw bg onto temp canvas, punch holes, then composite
        const tmpCanvas = document.createElement('canvas')
        tmpCanvas.width = cw * dpr
        tmpCanvas.height = ch * dpr
        const tmpCtx = tmpCanvas.getContext('2d')
        tmpCtx.setTransform(dpr, 0, 0, dpr, 0, 0)

        if (processedBgCanvas) {
          tmpCtx.drawImage(processedBgCanvas, offset.x, offset.y, iw, ih)
        } else {
          tmpCtx.drawImage(img, offset.x, offset.y, iw, ih)
        }

        // Punch holes using destination-out
        tmpCtx.globalCompositeOperation = 'destination-out'
        for (const region of punchRegions) {
          const rx = region.x * scale + offset.x
          const ry = region.y * scale + offset.y
          const rw = region.width * scale
          const rh = region.height * scale
          tmpCtx.beginPath()
          if (region.type === 'circle') {
            tmpCtx.arc(region.cx * scale + offset.x, region.cy * scale + offset.y, region.radius * scale, 0, Math.PI * 2)
          } else {
            tmpCtx.rect(rx, ry, rw, rh)
          }
          tmpCtx.fill()
        }
        tmpCtx.globalCompositeOperation = 'source-over'

        // Composite punched background onto main canvas
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.drawImage(tmpCanvas, 0, 0)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.restore()
      } else {
        if (processedBgCanvas) {
          ctx.drawImage(processedBgCanvas, offset.x, offset.y, iw, ih)
        } else {
          ctx.drawImage(img, offset.x, offset.y, iw, ih)
        }
      }
    }

    // ── STAGE 3b: Draw front-layer regions ──
    for (const region of regions) {
      if (region.layer === 'behind') continue
      drawSwappedRegion(region)
    }

    // ── STAGE 4: Draw region outlines ──
    for (const region of regions) {
      const isSelected = region.id === selectedRegionId
      const color = region.punchThrough ? REGION_COLOR_PUNCH
        : region.swapImage ? REGION_COLOR_SWAPPED
        : REGION_COLOR_EMPTY

      const rx = region.x * scale + offset.x
      const ry = region.y * scale + offset.y
      const rw = region.width * scale
      const rh = region.height * scale

      ctx.save()
      ctx.strokeStyle = color
      ctx.lineWidth = isSelected ? 3 : 2

      if (region.swapImage) {
        ctx.setLineDash([])
      } else {
        ctx.setLineDash([8, 4])
      }

      if (region.type === 'circle') {
        const ccx = region.cx * scale + offset.x
        const ccy = region.cy * scale + offset.y
        const cr = region.radius * scale
        ctx.beginPath()
        ctx.arc(ccx, ccy, cr, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ctx.strokeRect(rx, ry, rw, rh)
      }

      // Selected region highlight ring
      if (isSelected) {
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 1
        ctx.setLineDash([4, 4])
        if (region.type === 'circle') {
          const ccx = region.cx * scale + offset.x
          const ccy = region.cy * scale + offset.y
          const cr = region.radius * scale
          ctx.beginPath()
          ctx.arc(ccx, ccy, cr + 3, 0, Math.PI * 2)
          ctx.stroke()
        } else {
          ctx.strokeRect(rx - 2, ry - 2, rw + 4, rh + 4)
        }
      }

      ctx.setLineDash([])

      // Label
      if (region.label) {
        ctx.font = '12px -apple-system, sans-serif'
        const tw = ctx.measureText(region.label).width + 8
        ctx.fillStyle = color
        ctx.fillRect(rx, ry - 20, tw, 18)
        ctx.fillStyle = '#000'
        ctx.fillText(region.label, rx + 4, ry - 6)
      }

      ctx.restore()
    }

    // ── STAGE 5: Draw annotations ──
    let pointIdx = 0
    let boxIdx = 0
    for (const a of annotations) {
      const isSelected = a.id === selectedId
      if (a.type === 'point') {
        const color = POINT_COLORS[pointIdx % POINT_COLORS.length]
        pointIdx++
        const cx = a.x * scale + offset.x
        const cy = a.y * scale + offset.y
        ctx.beginPath()
        ctx.arc(cx, cy, isSelected ? 8 : 6, 0, Math.PI * 2)
        ctx.fillStyle = color + '80'
        ctx.fill()
        ctx.beginPath()
        ctx.arc(cx, cy, isSelected ? 5 : 3, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
        if (isSelected) {
          ctx.strokeStyle = '#fff'
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.arc(cx, cy, 10, 0, Math.PI * 2)
          ctx.stroke()
        }
        if (a.label) {
          ctx.font = '12px -apple-system, sans-serif'
          ctx.fillStyle = '#000'
          ctx.fillRect(cx + 8, cy - 16, ctx.measureText(a.label).width + 8, 18)
          ctx.fillStyle = color
          ctx.fillText(a.label, cx + 12, cy - 2)
        }
      } else if (a.type === 'box') {
        const color = BOX_COLORS[boxIdx % BOX_COLORS.length]
        boxIdx++
        const bx = a.x * scale + offset.x
        const by = a.y * scale + offset.y
        const bw = a.width * scale
        const bh = a.height * scale
        ctx.fillStyle = color + '20'
        ctx.fillRect(bx, by, bw, bh)
        ctx.strokeStyle = color
        ctx.lineWidth = isSelected ? 3 : 2
        ctx.strokeRect(bx, by, bw, bh)
        if (isSelected) {
          ctx.strokeStyle = '#fff'
          ctx.lineWidth = 1
          ctx.setLineDash([4, 4])
          ctx.strokeRect(bx - 2, by - 2, bw + 4, bh + 4)
          ctx.setLineDash([])
        }
        if (a.label) {
          ctx.font = '12px -apple-system, sans-serif'
          const tw = ctx.measureText(a.label).width + 8
          ctx.fillStyle = color
          ctx.fillRect(bx, by - 20, tw, 18)
          ctx.fillStyle = '#000'
          ctx.fillText(a.label, bx + 4, by - 6)
        }
      }
    }

    // ── STAGE 6: Draw drag preview ──
    if (dragging) {
      if (activeTool === 'box') {
        const bx = dragging.startX * scale + offset.x
        const by = dragging.startY * scale + offset.y
        const bw = (dragging.currentX - dragging.startX) * scale
        const bh = (dragging.currentY - dragging.startY) * scale
        ctx.fillStyle = '#4ecdc420'
        ctx.fillRect(bx, by, bw, bh)
        ctx.strokeStyle = '#4ecdc4'
        ctx.lineWidth = 2
        ctx.setLineDash([6, 3])
        ctx.strokeRect(bx, by, bw, bh)
        ctx.setLineDash([])
      } else if (activeTool === 'regionSquare' || activeTool === 'overlay') {
        const bx = dragging.startX * scale + offset.x
        const by = dragging.startY * scale + offset.y
        const bw = (dragging.currentX - dragging.startX) * scale
        const bh = (dragging.currentY - dragging.startY) * scale
        const previewColor = activeTool === 'overlay' ? '#6c5ce7' : REGION_COLOR_EMPTY
        ctx.fillStyle = previewColor + '20'
        ctx.fillRect(bx, by, bw, bh)
        ctx.strokeStyle = previewColor
        ctx.lineWidth = 2
        ctx.setLineDash([8, 4])
        ctx.strokeRect(bx, by, bw, bh)
        ctx.setLineDash([])
      } else if (activeTool === 'regionCircle') {
        const ccx = dragging.startX * scale + offset.x
        const ccy = dragging.startY * scale + offset.y
        const cr = dragging.radius * scale
        ctx.fillStyle = REGION_COLOR_EMPTY + '20'
        ctx.beginPath()
        ctx.arc(ccx, ccy, cr, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = REGION_COLOR_EMPTY
        ctx.lineWidth = 2
        ctx.setLineDash([8, 4])
        ctx.beginPath()
        ctx.arc(ccx, ccy, cr, 0, Math.PI * 2)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
  }, [annotations, selectedId, image, imageInfo, scale, offset, dragging, activeTool, regions, selectedRegionId, processedBgCanvas])

  // Convert canvas coords to image coords
  const canvasToImage = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas || !imageInfo) return null
    const rect = canvas.getBoundingClientRect()
    const cx = clientX - rect.left
    const cy = clientY - rect.top
    const ix = (cx - offset.x) / scale
    const iy = (cy - offset.y) / scale
    if (ix < 0 || iy < 0 || ix > imageInfo.width || iy > imageInfo.height) return null
    return { x: Math.round(ix), y: Math.round(iy), canvasX: cx, canvasY: cy }
  }, [offset, scale, imageInfo])

  // Sample pixel color from the rendered canvas at a given screen position
  const sampleColorAt = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const px = (clientX - rect.left) * dpr
    const py = (clientY - rect.top) * dpr
    const ctx = canvas.getContext('2d')
    const pixel = ctx.getImageData(Math.round(px), Math.round(py), 1, 1).data
    const hex = '#' + [pixel[0], pixel[1], pixel[2]]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
    return hex
  }, [])

  const handleMouseDown = useCallback((e) => {
    if (!imageInfo || labelInput) return
    const pos = canvasToImage(e.clientX, e.clientY)
    if (!pos) return

    if (activeTool === 'eyedropper') {
      const hex = sampleColorAt(e.clientX, e.clientY)
      if (hex && onColorSampled) {
        onColorSampled(hex)
      }
      return
    }

    if (activeTool === 'point') {
      setLabelInput({
        type: 'point',
        x: pos.x,
        y: pos.y,
        screenX: pos.canvasX,
        screenY: pos.canvasY,
      })
    } else if (activeTool === 'box') {
      setDragging({
        startX: pos.x,
        startY: pos.y,
        currentX: pos.x,
        currentY: pos.y,
      })
    } else if (activeTool === 'regionSquare' || activeTool === 'overlay') {
      setDragging({
        startX: pos.x,
        startY: pos.y,
        currentX: pos.x,
        currentY: pos.y,
      })
    } else if (activeTool === 'regionCircle') {
      setDragging({
        startX: pos.x,
        startY: pos.y,
        currentX: pos.x,
        currentY: pos.y,
        radius: 0,
      })
    }
  }, [activeTool, imageInfo, canvasToImage, labelInput, sampleColorAt, onColorSampled])

  const handleMouseMove = useCallback((e) => {
    const pos = canvasToImage(e.clientX, e.clientY)
    if (pos && imageInfo) {
      if (activeTool === 'eyedropper') {
        const hex = sampleColorAt(e.clientX, e.clientY)
        setTooltip({
          x: pos.canvasX + 16,
          y: pos.canvasY - 8,
          text: hex || '',
          color: hex,
        })
      } else {
        setTooltip({
          x: pos.canvasX + 16,
          y: pos.canvasY - 8,
          text: `px(${pos.x}, ${pos.y}) | norm(${(pos.x / imageInfo.width).toFixed(3)}, ${(pos.y / imageInfo.height).toFixed(3)})`,
        })
      }
    } else {
      setTooltip(null)
    }

    if (dragging) {
      const raw = canvasToImage(e.clientX, e.clientY)
      if (raw) {
        if (activeTool === 'regionCircle') {
          const dx = raw.x - dragging.startX
          const dy = raw.y - dragging.startY
          const radius = Math.round(Math.sqrt(dx * dx + dy * dy))
          setDragging((prev) => ({ ...prev, currentX: raw.x, currentY: raw.y, radius }))
        } else {
          setDragging((prev) => ({ ...prev, currentX: raw.x, currentY: raw.y }))
        }
      }
    }
  }, [canvasToImage, dragging, imageInfo, activeTool, sampleColorAt])

  const handleMouseUp = useCallback((e) => {
    if (!dragging) return

    if (activeTool === 'box') {
      const pos = canvasToImage(e.clientX, e.clientY)
      const endX = pos ? pos.x : dragging.currentX
      const endY = pos ? pos.y : dragging.currentY
      const x = Math.min(dragging.startX, endX)
      const y = Math.min(dragging.startY, endY)
      const width = Math.abs(endX - dragging.startX)
      const height = Math.abs(endY - dragging.startY)
      if (width < 5 || height < 5) {
        setDragging(null)
        return
      }
      const screenX = x * scale + offset.x
      const screenY = y * scale + offset.y
      setDragging(null)
      setLabelInput({
        type: 'box',
        x, y, width, height,
        screenX: screenX + width * scale / 2 - 70,
        screenY: screenY + height * scale + 4,
      })
    } else if (activeTool === 'regionSquare' || activeTool === 'overlay') {
      const pos = canvasToImage(e.clientX, e.clientY)
      const endX = pos ? pos.x : dragging.currentX
      const endY = pos ? pos.y : dragging.currentY
      const x = Math.min(dragging.startX, endX)
      const y = Math.min(dragging.startY, endY)
      const width = Math.abs(endX - dragging.startX)
      const height = Math.abs(endY - dragging.startY)
      if (width < 5 || height < 5) {
        setDragging(null)
        return
      }
      const screenX = x * scale + offset.x
      const screenY = y * scale + offset.y
      setDragging(null)
      setLabelInput({
        type: activeTool === 'overlay' ? 'overlay' : 'regionSquare',
        x, y, width, height,
        screenX: screenX + width * scale / 2 - 70,
        screenY: screenY + height * scale + 4,
      })
    } else if (activeTool === 'regionCircle') {
      const radius = dragging.radius
      if (radius < 5) {
        setDragging(null)
        return
      }
      const cx = dragging.startX
      const cy = dragging.startY
      const x = cx - radius
      const y = cy - radius
      const width = radius * 2
      const height = radius * 2
      const screenCx = cx * scale + offset.x
      const screenCy = cy * scale + offset.y
      setDragging(null)
      setLabelInput({
        type: 'regionCircle',
        x, y, width, height, cx, cy, radius,
        screenX: screenCx - 70,
        screenY: screenCy + radius * scale + 4,
      })
    }
  }, [dragging, activeTool, canvasToImage, scale, offset])

  const handleMouseLeave = useCallback(() => {
    setTooltip(null)
  }, [])

  const commitLabel = useCallback((label) => {
    if (!labelInput) return
    const trimmed = label.trim() || 'unlabeled'

    if (labelInput.type === 'point') {
      onAddAnnotation({
        type: 'point',
        label: trimmed,
        x: labelInput.x,
        y: labelInput.y,
      })
    } else if (labelInput.type === 'box') {
      onAddAnnotation({
        type: 'box',
        label: trimmed,
        x: labelInput.x,
        y: labelInput.y,
        width: labelInput.width,
        height: labelInput.height,
      })
    } else if (labelInput.type === 'regionSquare' || labelInput.type === 'overlay') {
      onAddRegion({
        type: 'square',
        label: trimmed,
        x: labelInput.x,
        y: labelInput.y,
        width: labelInput.width,
        height: labelInput.height,
        overlay: labelInput.type === 'overlay',
      })
    } else if (labelInput.type === 'regionCircle') {
      onAddRegion({
        type: 'circle',
        label: trimmed,
        x: labelInput.x,
        y: labelInput.y,
        width: labelInput.width,
        height: labelInput.height,
        cx: labelInput.cx,
        cy: labelInput.cy,
        radius: labelInput.radius,
      })
    }
    setLabelInput(null)
  }, [labelInput, onAddAnnotation, onAddRegion])

  const cancelLabel = useCallback(() => {
    setLabelInput(null)
    setDragging(null)
  }, [])

  // Focus the label input when it appears
  useEffect(() => {
    if (labelInput && labelInputRef.current) {
      labelInputRef.current.focus()
    }
  }, [labelInput])

  return (
    <div className="canvas-container" ref={containerRef}>
      {!image ? (
        <div className="canvas-placeholder">
          <div className="canvas-placeholder-icon">+</div>
          <div>Drag & drop an image or click "Load Image"</div>
        </div>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
            style={activeTool === 'eyedropper' ? { cursor: 'copy' } : undefined}
          />
          {tooltip && !labelInput && (
            <div
              className="coordinate-tooltip"
              style={{ left: tooltip.x, top: tooltip.y }}
            >
              {tooltip.color && (
                <span
                  className="tooltip-color-swatch"
                  style={{ background: tooltip.color }}
                />
              )}
              {tooltip.text}
            </div>
          )}
          {labelInput && (
            <div
              className="inline-label-input"
              style={{ left: labelInput.screenX, top: labelInput.screenY }}
            >
              <input
                ref={labelInputRef}
                placeholder="Label..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitLabel(e.target.value)
                  if (e.key === 'Escape') cancelLabel()
                }}
              />
              <button onClick={() => commitLabel(labelInputRef.current?.value || '')}>
                OK
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default Canvas
