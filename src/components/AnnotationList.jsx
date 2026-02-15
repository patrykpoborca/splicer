import { useState } from 'react'

function AnnotationList({ annotations, imageInfo, selectedId, onSelect, onDelete, onUpdateLabel }) {
  const [editingId, setEditingId] = useState(null)
  const [editValue, setEditValue] = useState('')

  const startEdit = (annotation) => {
    setEditingId(annotation.id)
    setEditValue(annotation.label)
  }

  const commitEdit = () => {
    if (editingId && editValue.trim()) {
      onUpdateLabel(editingId, editValue.trim())
    }
    setEditingId(null)
  }

  const formatCoords = (a) => {
    if (a.type === 'point') {
      return `(${a.x}, ${a.y})`
    }
    return `(${a.x}, ${a.y}) ${a.width}x${a.height}`
  }

  return (
    <div className="annotation-sidebar">
      <div className="sidebar-header">
        Annotations ({annotations.length})
      </div>
      <div className="annotation-list">
        {annotations.length === 0 ? (
          <div className="sidebar-empty">
            {imageInfo
              ? 'Click on the image to add annotations'
              : 'Load an image to start annotating'}
          </div>
        ) : (
          annotations.map((a) => (
            <div
              key={a.id}
              className={`annotation-item ${selectedId === a.id ? 'selected' : ''}`}
              onClick={() => onSelect(a.id)}
            >
              <div className={`annotation-icon ${a.type}`}>
                {a.type === 'point' ? '●' : '▢'}
              </div>
              <div className="annotation-details">
                {editingId === a.id ? (
                  <input
                    className="annotation-label-edit"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitEdit()
                      if (e.key === 'Escape') setEditingId(null)
                    }}
                    autoFocus
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <div
                    className="annotation-label"
                    onDoubleClick={() => startEdit(a)}
                    title="Double-click to edit label"
                  >
                    {a.label || '(unlabeled)'}
                  </div>
                )}
                <div className="annotation-coords">{formatCoords(a)}</div>
              </div>
              <button
                className="annotation-delete"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(a.id)
                }}
                title="Delete annotation"
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export default AnnotationList
