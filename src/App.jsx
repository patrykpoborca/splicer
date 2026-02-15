import { useState, useCallback, useRef } from 'react'
import './App.css'
import Toolbar from './components/Toolbar'
import Canvas from './components/Canvas'
import Sidebar from './components/Sidebar'
import { exportComposition } from './utils/regionExport'
import { applyChromaKey } from './utils/chromaKey'
import { saveProject, loadProject } from './utils/projectFile'

let nextAnnotationId = 1
let nextRegionId = 1

function App() {
  const [image, setImage] = useState(null)
  const [imageInfo, setImageInfo] = useState(null)
  const [annotations, setAnnotations] = useState([])
  const [activeTool, setActiveTool] = useState('regionSquare')
  const [selectedId, setSelectedId] = useState(null)
  const fileInputRef = useRef(null)
  const projectFileInputRef = useRef(null)
  const imgRef = useRef(null)

  // Region state
  const [regions, setRegions] = useState([])
  const [selectedRegionId, setSelectedRegionId] = useState(null)
  const [sidebarTab, setSidebarTab] = useState('regions')
  const selectedRegionIdRef = useRef(null)

  // Background chroma key state
  const [bgChromaKey, setBgChromaKey] = useState(null)
  const [processedBgCanvas, setProcessedBgCanvas] = useState(null)
  // Track which target the eyedropper is sampling for: 'region' | 'background'
  const [eyedropperTarget, setEyedropperTarget] = useState('region')

  const handleImageLoad = useCallback((file) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setImageInfo({ filename: file.name, width: img.naturalWidth, height: img.naturalHeight })
      setImage(url)
      imgRef.current = img
      setAnnotations([])
      setSelectedId(null)
      setRegions([])
      setSelectedRegionId(null)
      selectedRegionIdRef.current = null
      setBgChromaKey(null)
      setProcessedBgCanvas(null)
    }
    img.src = url
  }, [])

  const handleFileSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    if (file && file.type.startsWith('image/')) {
      handleImageLoad(file)
    }
  }, [handleImageLoad])

  // ── Annotation callbacks ──
  const addAnnotation = useCallback((annotation) => {
    const id = `a${nextAnnotationId++}`
    setAnnotations((prev) => [...prev, { ...annotation, id }])
  }, [])

  const deleteAnnotation = useCallback((id) => {
    setAnnotations((prev) => prev.filter((a) => a.id !== id))
    setSelectedId((prev) => (prev === id ? null : prev))
  }, [])

  const updateAnnotationLabel = useCallback((id, label) => {
    setAnnotations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, label } : a))
    )
  }, [])

  const clearAll = useCallback(() => {
    setAnnotations([])
    setSelectedId(null)
  }, [])

  // ── Region callbacks ──
  const addRegion = useCallback((regionData) => {
    const id = `r${nextRegionId++}`
    setRegions((prev) => [...prev, {
      ...regionData,
      id,
      layer: 'front',
      punchThrough: false,
      swapImage: null,
      swapCrop: null,
      chromaKey: null,
      processedCanvas: null,
    }])
    setSelectedRegionId(id)
    selectedRegionIdRef.current = id
    setSidebarTab('regions')
  }, [])

  const deleteRegion = useCallback((id) => {
    setRegions((prev) => prev.filter((r) => r.id !== id))
    setSelectedRegionId((prev) => {
      const next = prev === id ? null : prev
      selectedRegionIdRef.current = next
      return next
    })
  }, [])

  const updateRegion = useCallback((id, updates) => {
    setRegions((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...updates } : r))
    )
  }, [])

  const selectRegion = useCallback((id) => {
    setSelectedRegionId(id)
    setSidebarTab('regions')
  }, [])

  // ── Background chroma key callbacks ──
  const updateBgChromaKey = useCallback((ck) => {
    setBgChromaKey(ck)
    if (!ck || !imgRef.current) {
      setProcessedBgCanvas(null)
      return
    }
    const img = imgRef.current
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = img.naturalWidth
    tempCanvas.height = img.naturalHeight
    const ctx = tempCanvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    setProcessedBgCanvas(applyChromaKey(tempCanvas, ck.color, ck.tolerance))
  }, [])

  // ── Eyedropper color sampling ──
  const handleColorSampled = useCallback((hex) => {
    if (eyedropperTarget === 'background') {
      // Apply to background chroma key
      const ck = bgChromaKey
        ? { ...bgChromaKey, color: hex }
        : { color: hex, tolerance: 30 }
      updateBgChromaKey(ck)
      return
    }

    const targetId = selectedRegionIdRef.current
    if (!targetId) return

    setRegions((prev) =>
      prev.map((r) => {
        if (r.id !== targetId || !r.swapImage) return r
        const ck = r.chromaKey
          ? { ...r.chromaKey, color: hex }
          : { color: hex, tolerance: 30 }
        const processed = buildProcessedCanvas(r.swapImage, r.swapCrop, ck)
        return { ...r, chromaKey: ck, processedCanvas: processed }
      })
    )
  }, [eyedropperTarget, bgChromaKey, updateBgChromaKey])

  // ── Export callbacks ──
  const exportJSON = useCallback(() => {
    if (!imageInfo) return
    const data = {
      image: {
        filename: imageInfo.filename,
        width: imageInfo.width,
        height: imageInfo.height,
      },
      annotations: annotations.map((a) => {
        const base = { id: a.id, type: a.type, label: a.label }
        if (a.type === 'point') {
          return {
            ...base,
            coordinates: {
              absolute: { x: a.x, y: a.y },
              normalized: {
                x: parseFloat((a.x / imageInfo.width).toFixed(3)),
                y: parseFloat((a.y / imageInfo.height).toFixed(3)),
              },
            },
          }
        } else {
          return {
            ...base,
            coordinates: {
              absolute: { x: a.x, y: a.y, width: a.width, height: a.height },
              normalized: {
                x: parseFloat((a.x / imageInfo.width).toFixed(3)),
                y: parseFloat((a.y / imageInfo.height).toFixed(3)),
                width: parseFloat((a.width / imageInfo.width).toFixed(3)),
                height: parseFloat((a.height / imageInfo.height).toFixed(3)),
              },
            },
          }
        }
      }),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${imageInfo.filename.replace(/\.[^.]+$/, '')}_annotations.json`
    link.click()
    URL.revokeObjectURL(url)
  }, [annotations, imageInfo])

  const handleExportImage = useCallback(() => {
    if (!imgRef.current || !imageInfo) return
    exportComposition(imgRef.current, regions, imageInfo.filename, processedBgCanvas)
  }, [regions, imageInfo, processedBgCanvas])

  // ── Project save/load callbacks ──
  const handleSaveProject = useCallback(() => {
    if (!imageInfo || !imgRef.current) return
    saveProject(imageInfo, imgRef.current, annotations, regions, bgChromaKey)
  }, [imageInfo, annotations, regions, bgChromaKey])

  const handleProjectFileSelect = useCallback((e) => {
    const file = e.target.files?.[0]
    if (!file) return
    loadProject(file).then((project) => {
      // Reset ID counters to avoid collisions
      const maxAnnotationId = project.annotations.reduce((max, a) => {
        const num = parseInt(a.id.replace(/^a/, ''), 10)
        return isNaN(num) ? max : Math.max(max, num)
      }, 0)
      const maxRegionId = project.regions.reduce((max, r) => {
        const num = parseInt(r.id.replace(/^r/, ''), 10)
        return isNaN(num) ? max : Math.max(max, num)
      }, 0)
      nextAnnotationId = maxAnnotationId + 1
      nextRegionId = maxRegionId + 1

      // Restore all state
      setImageInfo(project.imageInfo)
      setImage(project.imageUrl)
      imgRef.current = project.baseImage
      setAnnotations(project.annotations)
      setRegions(project.regions)
      setSelectedId(null)
      setSelectedRegionId(null)
      selectedRegionIdRef.current = null
      setBgChromaKey(project.bgChromaKey)
      setProcessedBgCanvas(project.processedBgCanvas)
    }).catch((err) => {
      console.error('Failed to load project:', err)
      alert('Failed to load project file: ' + err.message)
    })
    // Reset input so same file can be re-selected
    e.target.value = ''
  }, [])

  const hasSwappedRegions = regions.some((r) => r.swapImage !== null)

  // ── Drag & drop ──
  const handleDrop = useCallback((e) => {
    e.preventDefault()
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      handleImageLoad(file)
    }
  }, [handleImageLoad])

  const handleDragOver = useCallback((e) => {
    e.preventDefault()
  }, [])

  return (
    <div className="app" onDrop={handleDrop} onDragOver={handleDragOver}>
      <Toolbar
        activeTool={activeTool}
        setActiveTool={setActiveTool}
        onClear={clearAll}
        onExport={exportJSON}
        onExportImage={handleExportImage}
        onLoadImage={() => fileInputRef.current?.click()}
        hasImage={!!image}
        annotationCount={annotations.length}
        hasSwappedRegions={hasSwappedRegions}
        onSaveProject={handleSaveProject}
        onLoadProject={() => projectFileInputRef.current?.click()}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        style={{ display: 'none' }}
      />
      <input
        ref={projectFileInputRef}
        type="file"
        accept=".annotator"
        onChange={handleProjectFileSelect}
        style={{ display: 'none' }}
      />
      <div className="main-content">
        <Canvas
          image={image}
          imageInfo={imageInfo}
          annotations={annotations}
          activeTool={activeTool}
          selectedId={selectedId}
          onAddAnnotation={addAnnotation}
          onSelectAnnotation={setSelectedId}
          regions={regions}
          selectedRegionId={selectedRegionId}
          onAddRegion={addRegion}
          onSelectRegion={selectRegion}
          onColorSampled={handleColorSampled}
          processedBgCanvas={processedBgCanvas}
        />
        <Sidebar
          sidebarTab={sidebarTab}
          setSidebarTab={setSidebarTab}
          regions={regions}
          selectedRegionId={selectedRegionId}
          onSelectRegion={selectRegion}
          onDeleteRegion={deleteRegion}
          onUpdateRegion={updateRegion}
          baseImage={imgRef.current}
          activeTool={activeTool}
          setActiveTool={setActiveTool}
          bgChromaKey={bgChromaKey}
          onUpdateBgChromaKey={updateBgChromaKey}
          eyedropperTarget={eyedropperTarget}
          setEyedropperTarget={setEyedropperTarget}
          annotations={annotations}
          imageInfo={imageInfo}
          selectedAnnotationId={selectedId}
          onSelectAnnotation={setSelectedId}
          onDeleteAnnotation={deleteAnnotation}
          onUpdateAnnotationLabel={updateAnnotationLabel}
        />
      </div>
    </div>
  )
}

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

export default App
