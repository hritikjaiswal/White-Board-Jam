import { useCallback, useEffect, useRef, useState } from 'react'
import { Ellipse, Layer, Line, Rect, Stage, Text } from 'react-konva'
import type Konva from 'konva'
import type { Drawing, DrawingType, ToolType } from '../types/whiteboard'
import { sendDrawing } from '../services/api'

interface WhiteboardProps {
  roomId: string
  drawings: Drawing[]
  onDrawingAdded: (drawing: Drawing) => void
  activeTool: ToolType
  strokeColor: string
  token: string
  canEdit: boolean
}

const STROKE_WIDTH = 3
const ERASER_WIDTH = 24
const FONT_SIZE = 24

interface TextInputState {
  x: number
  y: number
  value: string
}

function mapToolToDrawingType(tool: ToolType): DrawingType {
  if (tool === 'pencil') return 'line'
  if (tool === 'line') return 'straightLine'
  if (tool === 'eraser') return 'eraser'
  return tool
}

function renderDrawing(drawing: Drawing) {
  const { type, points, stroke, strokeWidth } = drawing
  const key = drawing.id

  if (type === 'line' || type === 'eraser') {
    return (
      <Line
        key={key}
        points={points}
        stroke={type === 'eraser' ? '#ffffff' : stroke}
        strokeWidth={strokeWidth}
        tension={0.4}
        lineCap="round"
        lineJoin="round"
        globalCompositeOperation={
          type === 'eraser' ? 'destination-out' : 'source-over'
        }
      />
    )
  }

  if (type === 'straightLine') {
    return (
      <Line
        key={key}
        points={points}
        stroke={stroke}
        strokeWidth={strokeWidth}
        lineCap="round"
      />
    )
  }

  if (type === 'rectangle') {
    const [x, y, width, height] = points
    return (
      <Rect
        key={key}
        x={x}
        y={y}
        width={width}
        height={height}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (type === 'circle') {
    const [x, y, radiusX, radiusY] = points
    return (
      <Ellipse
        key={key}
        x={x}
        y={y}
        radiusX={Math.abs(radiusX)}
        radiusY={Math.abs(radiusY)}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    )
  }

  if (type === 'text' && drawing.text) {
    const [x, y] = points
    return (
      <Text
        key={key}
        x={x}
        y={y}
        text={drawing.text}
        fill={stroke}
        fontSize={strokeWidth}
        fontFamily="Inter, system-ui, sans-serif"
      />
    )
  }

  return null
}

export default function Whiteboard({
  roomId,
  drawings,
  onDrawingAdded,
  activeTool,
  strokeColor,
  token,
  canEdit,
}: WhiteboardProps) {
  const isDrawing = useRef(false)
  const startPoint = useRef({ x: 0, y: 0 })
  const currentPoints = useRef<number[]>([])
  const textInputRef = useRef<HTMLInputElement>(null)

  const [size, setSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  })
  const [previewDrawing, setPreviewDrawing] = useState<Drawing | null>(null)
  const [textInput, setTextInput] = useState<TextInputState | null>(null)

  useEffect(() => {
    const handleResize = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight })
    }

    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    if (textInput && textInputRef.current) {
      // Defer focus so the stage mousedown does not steal it immediately
      const timer = window.setTimeout(() => textInputRef.current?.focus(), 0)
      return () => window.clearTimeout(timer)
    }
  }, [textInput])

  useEffect(() => {
    if (activeTool !== 'text') {
      setTextInput(null)
    }
  }, [activeTool])

  const getPointerPos = useCallback((stage: Konva.Stage) => {
    const pos = stage.getPointerPosition()
    return pos ?? { x: 0, y: 0 }
  }, [])

  const finishDrawing = useCallback(
    async (drawing: Drawing) => {
      onDrawingAdded(drawing)
      setPreviewDrawing(null)

      try {
        await sendDrawing(roomId, drawing, token)
      } catch (error) {
        console.error('Failed to send drawing:', error)
      }
    },
    [onDrawingAdded, roomId, token],
  )

  const submitText = useCallback(
    (x: number, y: number, value: string) => {
      const trimmed = value.trim()
      if (!trimmed) {
        setTextInput(null)
        return
      }

      const drawing: Drawing = {
        id: crypto.randomUUID(),
        type: 'text',
        points: [x, y],
        text: trimmed,
        stroke: strokeColor,
        strokeWidth: FONT_SIZE,
      }

      setTextInput(null)
      void finishDrawing(drawing)
    },
    [finishDrawing, strokeColor],
  )

  const handleMouseDown = (event: Konva.KonvaEventObject<MouseEvent>) => {
    if (!canEdit || textInput) return
    const stage = event.target.getStage()
    if (!stage) return

    const pos = getPointerPos(stage)

    if (activeTool === 'text') {
      setTextInput({ x: pos.x, y: pos.y, value: '' })
      return
    }

    isDrawing.current = true
    startPoint.current = pos
    currentPoints.current = [pos.x, pos.y]

    if (activeTool === 'pencil' || activeTool === 'eraser') {
      setPreviewDrawing({
        id: 'preview',
        type: mapToolToDrawingType(activeTool),
        points: [...currentPoints.current],
        stroke: activeTool === 'eraser' ? '#ffffff' : strokeColor,
        strokeWidth: activeTool === 'eraser' ? ERASER_WIDTH : STROKE_WIDTH,
      })
    }
  }

  const handleMouseMove = (event: Konva.KonvaEventObject<MouseEvent>) => {
    if (!canEdit || textInput) return
    if (!isDrawing.current) return

    const stage = event.target.getStage()
    if (!stage) return

    const pos = getPointerPos(stage)

    if (activeTool === 'pencil' || activeTool === 'eraser') {
      currentPoints.current = currentPoints.current.concat([pos.x, pos.y])
      setPreviewDrawing({
        id: 'preview',
        type: mapToolToDrawingType(activeTool),
        points: [...currentPoints.current],
        stroke: activeTool === 'eraser' ? '#ffffff' : strokeColor,
        strokeWidth: activeTool === 'eraser' ? ERASER_WIDTH : STROKE_WIDTH,
      })
      return
    }

    const { x: startX, y: startY } = startPoint.current

    if (activeTool === 'line') {
      setPreviewDrawing({
        id: 'preview',
        type: 'straightLine',
        points: [startX, startY, pos.x, pos.y],
        stroke: strokeColor,
        strokeWidth: STROKE_WIDTH,
      })
    }

    if (activeTool === 'rectangle') {
      setPreviewDrawing({
        id: 'preview',
        type: 'rectangle',
        points: [startX, startY, pos.x - startX, pos.y - startY],
        stroke: strokeColor,
        strokeWidth: STROKE_WIDTH,
      })
    }

    if (activeTool === 'circle') {
      setPreviewDrawing({
        id: 'preview',
        type: 'circle',
        points: [startX, startY, pos.x - startX, pos.y - startY],
        stroke: strokeColor,
        strokeWidth: STROKE_WIDTH,
      })
    }
  }

  const handleMouseUp = () => {
    if (!isDrawing.current) return
    isDrawing.current = false

    if (!previewDrawing) {
      return
    }

    const minPoints = activeTool === 'pencil' || activeTool === 'eraser' ? 4 : 4
    if (previewDrawing.points.length < minPoints) {
      setPreviewDrawing(null)
      return
    }

    const finalDrawing: Drawing = {
      ...previewDrawing,
      id: crypto.randomUUID(),
    }

    void finishDrawing(finalDrawing)
  }

  const cursorClass = !canEdit
    ? 'cursor-default'
    : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair'

  return (
    <div className="relative h-full w-full bg-white">
      <Stage
        width={size.width}
        height={size.height}
        onMouseDown={handleMouseDown}
        onMousemove={handleMouseMove}
        onMouseup={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className={cursorClass}
        listening={!textInput}
      >
        <Layer>
          {drawings.map((drawing) => renderDrawing(drawing))}
          {previewDrawing && renderDrawing(previewDrawing)}
        </Layer>
      </Stage>

      {textInput && (
        <div
          className="absolute z-20 flex items-center gap-1"
          style={{ left: textInput.x, top: textInput.y }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <input
            ref={textInputRef}
            type="text"
            value={textInput.value}
            placeholder="Type text..."
            maxLength={500}
            className="min-w-[12rem] rounded border-2 border-blue-500 bg-white px-2 py-1 text-base shadow-lg outline-none"
            style={{
              fontSize: FONT_SIZE,
              color: strokeColor,
            }}
            onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                submitText(textInput.x, textInput.y, textInput.value)
              }
              if (e.key === 'Escape') {
                setTextInput(null)
              }
            }}
          />
          <button
            type="button"
            className="rounded bg-blue-600 px-2 py-1 text-sm font-medium text-white shadow hover:bg-blue-700"
            onClick={() => submitText(textInput.x, textInput.y, textInput.value)}
          >
            Add
          </button>
          <button
            type="button"
            className="rounded bg-gray-200 px-2 py-1 text-sm text-gray-700 hover:bg-gray-300"
            onClick={() => setTextInput(null)}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  )
}
