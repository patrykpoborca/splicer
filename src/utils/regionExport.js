/**
 * Crop a region from the base image and trigger a PNG download.
 * For circles, pixels outside the circle radius get alpha=0.
 *
 * @param {HTMLImageElement} baseImage
 * @param {object} region
 */
export function cropRegion(baseImage, region) {
  const { x, y, width, height } = region
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  if (region.type === 'circle') {
    // Clip to circle before drawing
    ctx.beginPath()
    ctx.arc(width / 2, height / 2, region.radius, 0, Math.PI * 2)
    ctx.closePath()
    ctx.clip()
  }

  ctx.drawImage(baseImage, x, y, width, height, 0, 0, width, height)

  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `region_${region.label || region.id}.png`
    link.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}

/**
 * Draw a single swapped region onto a canvas context at original image coordinates.
 */
function drawRegionOnCtx(ctx, region) {
  if (!region.swapImage) return
  const { x, y, width, height } = region

  ctx.save()
  ctx.beginPath()
  if (region.type === 'circle') {
    ctx.arc(region.cx, region.cy, region.radius, 0, Math.PI * 2)
  } else {
    ctx.rect(x, y, width, height)
  }
  ctx.closePath()
  ctx.clip()

  if (region.processedCanvas) {
    ctx.drawImage(region.processedCanvas, x, y, width, height)
  } else if (region.swapCrop) {
    const c = region.swapCrop
    ctx.drawImage(region.swapImage, c.x, c.y, c.w, c.h, x, y, width, height)
  } else {
    ctx.drawImage(region.swapImage, x, y, width, height)
  }
  ctx.restore()
}

/**
 * Export the full composition with layering:
 *   behind regions → base image (with optional bg chroma key) → front regions
 *
 * @param {HTMLImageElement} baseImage
 * @param {object[]} regions
 * @param {string} filename
 * @param {HTMLCanvasElement|null} processedBgCanvas - chroma-keyed background, if any
 */
export function exportComposition(baseImage, regions, filename, processedBgCanvas) {
  const canvas = document.createElement('canvas')
  canvas.width = baseImage.naturalWidth
  canvas.height = baseImage.naturalHeight
  const ctx = canvas.getContext('2d')

  // 1. Behind-layer regions
  for (const region of regions) {
    if (region.layer !== 'behind') continue
    drawRegionOnCtx(ctx, region)
  }

  // 2. Base image (with optional chroma key + punch-through holes)
  const punchRegions = regions.filter((r) => r.punchThrough)

  if (punchRegions.length > 0) {
    // Draw bg onto temp canvas, punch holes, then composite
    const tmpCanvas = document.createElement('canvas')
    tmpCanvas.width = baseImage.naturalWidth
    tmpCanvas.height = baseImage.naturalHeight
    const tmpCtx = tmpCanvas.getContext('2d')

    if (processedBgCanvas) {
      tmpCtx.drawImage(processedBgCanvas, 0, 0)
    } else {
      tmpCtx.drawImage(baseImage, 0, 0)
    }

    tmpCtx.globalCompositeOperation = 'destination-out'
    for (const region of punchRegions) {
      tmpCtx.beginPath()
      if (region.type === 'circle') {
        tmpCtx.arc(region.cx, region.cy, region.radius, 0, Math.PI * 2)
      } else {
        tmpCtx.rect(region.x, region.y, region.width, region.height)
      }
      tmpCtx.fill()
    }
    tmpCtx.globalCompositeOperation = 'source-over'

    ctx.drawImage(tmpCanvas, 0, 0)
  } else {
    if (processedBgCanvas) {
      ctx.drawImage(processedBgCanvas, 0, 0)
    } else {
      ctx.drawImage(baseImage, 0, 0)
    }
  }

  // 3. Front-layer regions
  for (const region of regions) {
    if (region.layer === 'behind') continue
    drawRegionOnCtx(ctx, region)
  }

  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    const baseName = filename ? filename.replace(/\.[^.]+$/, '') : 'image'
    link.download = `${baseName}_composition.png`
    link.click()
    URL.revokeObjectURL(url)
  }, 'image/png')
}
