import { applyChromaKey } from './chromaKey'

/**
 * Convert an HTMLImageElement to a data URL via an offscreen canvas.
 */
function imageToDataURL(img) {
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0)
  return canvas.toDataURL('image/png')
}

/**
 * Load an HTMLImageElement from a data URL. Returns a promise.
 */
function dataURLToImage(dataURL) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image from data URL'))
    img.src = dataURL
  })
}

/**
 * Build a processed canvas from swap image + optional crop + chroma key settings.
 * Duplicated from RegionPanel / App for use during project load.
 */
function buildProcessedCanvas(swapImage, swapCrop, chromaKey) {
  if (!swapImage || !chromaKey) return null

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

/**
 * Build a processed background canvas from the base image + chroma key settings.
 */
function buildProcessedBgCanvas(baseImage, bgChromaKey) {
  if (!baseImage || !bgChromaKey) return null

  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = baseImage.naturalWidth
  tempCanvas.height = baseImage.naturalHeight
  const ctx = tempCanvas.getContext('2d')
  ctx.drawImage(baseImage, 0, 0)

  return applyChromaKey(tempCanvas, bgChromaKey.color, bgChromaKey.tolerance)
}

/**
 * Save a complete project session to a downloadable .annotator file.
 *
 * @param {object} imageInfo - { filename, width, height }
 * @param {HTMLImageElement} baseImage - the loaded base image element
 * @param {object[]} annotations - array of annotation objects
 * @param {object[]} regions - array of region objects (may contain swapImage HTMLImageElement)
 * @param {object|null} bgChromaKey - { color, tolerance } or null
 */
export function saveProject(imageInfo, baseImage, annotations, regions, bgChromaKey) {
  const baseImageDataURL = imageToDataURL(baseImage)

  const serializedRegions = regions.map((r) => {
    const serialized = {
      id: r.id,
      type: r.type,
      label: r.label,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      layer: r.layer,
      punchThrough: r.punchThrough,
      overlay: r.overlay || false,
      swapCrop: r.swapCrop || null,
      chromaKey: r.chromaKey || null,
      swapImageDataURL: null,
    }

    // Circle-specific fields
    if (r.cx !== undefined) serialized.cx = r.cx
    if (r.cy !== undefined) serialized.cy = r.cy
    if (r.radius !== undefined) serialized.radius = r.radius

    // Serialize swapImage to data URL
    if (r.swapImage) {
      serialized.swapImageDataURL = imageToDataURL(r.swapImage)
    }

    // processedCanvas is NOT saved (recomputable)
    return serialized
  })

  const projectData = {
    version: 1,
    imageInfo,
    baseImageDataURL,
    annotations,
    regions: serializedRegions,
    bgChromaKey: bgChromaKey || null,
  }

  const blob = new Blob([JSON.stringify(projectData)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  const baseName = imageInfo.filename ? imageInfo.filename.replace(/\.[^.]+$/, '') : 'project'
  link.download = `${baseName}_project.annotator`
  link.click()
  URL.revokeObjectURL(url)
}

/**
 * Load a project from a .annotator file.
 *
 * @param {File} file - the .annotator file
 * @returns {Promise<object>} Resolved with { imageInfo, imageUrl, baseImage, annotations, regions, bgChromaKey, processedBgCanvas }
 */
export function loadProject(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read project file'))
    reader.onload = async () => {
      try {
        const projectData = JSON.parse(reader.result)

        const { imageInfo, baseImageDataURL, annotations, regions: serializedRegions, bgChromaKey } = projectData

        // Reconstruct the base image
        const baseImage = await dataURLToImage(baseImageDataURL)
        const imageUrl = baseImageDataURL

        // Reconstruct regions with swapImage and processedCanvas
        const regions = await Promise.all(
          serializedRegions.map(async (sr) => {
            const region = {
              id: sr.id,
              type: sr.type,
              label: sr.label,
              x: sr.x,
              y: sr.y,
              width: sr.width,
              height: sr.height,
              layer: sr.layer,
              punchThrough: sr.punchThrough,
              overlay: sr.overlay || false,
              swapCrop: sr.swapCrop || null,
              chromaKey: sr.chromaKey || null,
              swapImage: null,
              processedCanvas: null,
            }

            // Circle-specific fields
            if (sr.cx !== undefined) region.cx = sr.cx
            if (sr.cy !== undefined) region.cy = sr.cy
            if (sr.radius !== undefined) region.radius = sr.radius

            // Reconstruct swapImage from data URL
            if (sr.swapImageDataURL) {
              region.swapImage = await dataURLToImage(sr.swapImageDataURL)
            }

            // Recompute processedCanvas if chromaKey is set
            if (region.swapImage && region.chromaKey) {
              region.processedCanvas = buildProcessedCanvas(region.swapImage, region.swapCrop, region.chromaKey)
            }

            return region
          })
        )

        // Recompute processedBgCanvas if bgChromaKey is set
        const processedBgCanvas = buildProcessedBgCanvas(baseImage, bgChromaKey)

        resolve({
          imageInfo,
          imageUrl,
          baseImage,
          annotations,
          regions,
          bgChromaKey,
          processedBgCanvas,
        })
      } catch (err) {
        reject(new Error('Invalid project file: ' + err.message))
      }
    }
    reader.readAsText(file)
  })
}
