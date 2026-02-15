import AnnotationList from './AnnotationList'
import RegionList from './RegionList'
import RegionPanel from './RegionPanel'
import BackgroundChromaPanel from './BackgroundChromaPanel'

function Sidebar({
  sidebarTab,
  setSidebarTab,
  // Region props
  regions,
  selectedRegionId,
  onSelectRegion,
  onDeleteRegion,
  onUpdateRegion,
  baseImage,
  activeTool,
  setActiveTool,
  // Background chroma key
  bgChromaKey,
  onUpdateBgChromaKey,
  eyedropperTarget,
  setEyedropperTarget,
  // Annotation props
  annotations,
  imageInfo,
  selectedAnnotationId,
  onSelectAnnotation,
  onDeleteAnnotation,
  onUpdateAnnotationLabel,
}) {
  const selectedRegion = regions.find((r) => r.id === selectedRegionId) || null

  return (
    <div className="annotation-sidebar">
      <div className="sidebar-tabs">
        <button
          className={`sidebar-tab ${sidebarTab === 'regions' ? 'active' : ''}`}
          onClick={() => setSidebarTab('regions')}
        >
          Regions ({regions.length})
        </button>
        <button
          className={`sidebar-tab ${sidebarTab === 'annotations' ? 'active' : ''}`}
          onClick={() => setSidebarTab('annotations')}
        >
          Annotations ({annotations.length})
        </button>
      </div>

      {sidebarTab === 'regions' ? (
        <div className="sidebar-tab-content">
          <BackgroundChromaPanel
            bgChromaKey={bgChromaKey}
            onUpdateBgChromaKey={onUpdateBgChromaKey}
            hasImage={!!baseImage}
            activeTool={activeTool}
            setActiveTool={setActiveTool}
            eyedropperTarget={eyedropperTarget}
            setEyedropperTarget={setEyedropperTarget}
          />
          <RegionList
            regions={regions}
            selectedRegionId={selectedRegionId}
            onSelect={onSelectRegion}
            onDelete={onDeleteRegion}
          />
          {selectedRegion && (
            <RegionPanel
              region={selectedRegion}
              baseImage={baseImage}
              onUpdateRegion={onUpdateRegion}
              activeTool={activeTool}
              setActiveTool={setActiveTool}
              eyedropperTarget={eyedropperTarget}
              setEyedropperTarget={setEyedropperTarget}
            />
          )}
        </div>
      ) : (
        <AnnotationList
          annotations={annotations}
          imageInfo={imageInfo}
          selectedId={selectedAnnotationId}
          onSelect={onSelectAnnotation}
          onDelete={onDeleteAnnotation}
          onUpdateLabel={onUpdateAnnotationLabel}
        />
      )}
    </div>
  )
}

export default Sidebar
